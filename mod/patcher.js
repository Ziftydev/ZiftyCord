// patcher.js - runs inside Discord when it starts, before Discord's own code.
// It starts Discord as normal, then adds your mod files to Discord's window.
const fs = require("fs");
const path = require("path");

const log = (...words) => {
  try { fs.appendFileSync(path.join(__dirname, "log.txt"), new Date().toLocaleTimeString() + " " + words.join(" ") + "\n"); } catch {}
};
try { fs.writeFileSync(path.join(__dirname, "log.txt"), ""); } catch {}

const { app, shell } = require("electron");
const realDiscord = path.join(path.dirname(require.main.filename), "..", "_app.asar");
log("loader started, electron", process.versions.electron);

// Your mod runs in its own "isolated world": it can change how the page looks,
// but Discord's page (and other people's messages) can't touch it.
const WORLD = 999;
const pluginDir = path.join(__dirname, "plugins");
const themeDir = path.join(__dirname, "themes");
const soundDir = path.join(__dirname, "sounds");
const settingsFile = path.join(__dirname, "settings.json");

const originOf = (url) => { try { return new URL(url).origin; } catch { return ""; } };
const isDiscord = (contents) => /^https:\/\/((ptb|canary)\.)?discord\.com$/.test(originOf(contents.getURL()));

function modFileNames() {
  let plugins = [];
  try { plugins = fs.readdirSync(pluginDir).filter((f) => f.endsWith(".js")).sort(); } catch {}
  return ["core.js", "logo.js", "background.js", "theme.js", "profiles.js", "auto.js", "maker.js", "saved.js", "whatsnew.js", ...plugins.map((f) => path.join("plugins", f)), "panel.js"];
}

function readThemes() {
  try {
    return fs.readdirSync(themeDir).filter((f) => f.endsWith(".css")).sort().flatMap((file) => {
      try {
        const full = path.join(themeDir, file);
        if (fs.statSync(full).size > 3e6) return [];
        return [{ file, css: fs.readFileSync(full, "utf8").replace(/^\uFEFF/, "") }];
      } catch { return []; }
    });
  } catch { return []; }
}

// Your own sounds: type, click, enter or delete (.mp3, .wav or .ogg) in the sounds folder.
function readSounds() {
  const out = {};
  try {
    fs.mkdirSync(soundDir, { recursive: true });
    for (const file of fs.readdirSync(soundDir)) {
      const name = file.toLowerCase().match(/^(type|click|enter|delete)\.(mp3|wav|ogg)$/)?.[1];
      const full = path.join(soundDir, file);
      if (name && fs.statSync(full).size < 1e6) out[name] = fs.readFileSync(full).toString("base64");
    }
  } catch (err) { log("PROBLEM reading sounds", err); }
  return out;
}

// When a theme is added to the folder, show it in Discord straight away.
const windows = new Set();
try {
  fs.mkdirSync(themeDir, { recursive: true });
  let timer;
  fs.watch(themeDir, () => {
    clearTimeout(timer);
    timer = setTimeout(() => {
      const list = JSON.stringify(readThemes());
      for (const contents of windows) {
        if (contents.isDestroyed()) windows.delete(contents);
        else contents.executeJavaScriptInIsolatedWorld(WORLD, [{ code: `Ziftycord.gotThemes(${list}); 0` }]).catch(() => {});
      }
    }, 300);
  });
} catch (err) { log("PROBLEM watching themes", err); }

// Discord only allows styles, pictures and fonts from its own sites. Most themes keep
// theirs on GitHub and similar, so allow those too. (Never scripts!)
const THEME_SITES = ["https://*.github.io", "https://raw.githubusercontent.com", "https://*.githubusercontent.com", "https://cdn.jsdelivr.net",
  "https://cdnjs.cloudflare.com", "https://fonts.googleapis.com", "https://fonts.gstatic.com", "https://*.gitlab.io", "https://i.imgur.com",
  "https://files.catbox.moe", "https://i.ibb.co", "https://images.unsplash.com", "https://*.pages.dev", "https://betterdiscord.app"].join(" ");

function allowThemeSites(session) {
  const edit = (csp) => {
    const rules = csp.split(";").map((r) => r.trim()).filter(Boolean);
    const fallback = rules.find((r) => /^default-src\s/i.test(r))?.replace(/^default-src\s+/i, "") || "'self'";
    for (const name of ["style-src", "img-src", "font-src"]) {
      const at = rules.findIndex((r) => r.toLowerCase().startsWith(name + " "));
      const base = (at < 0 ? name + " " + fallback : rules[at]).replace(/\s'none'/g, "");
      if (at < 0) rules.push(base + " " + THEME_SITES);
      else rules[at] = base + " " + THEME_SITES;
    }
    return rules.join("; ");
  };
  session.webRequest.onHeadersReceived((details, done) => {
    const headers = details.responseHeaders || {};
    try {
      const find = (name) => Object.keys(headers).find((h) => h.toLowerCase() === name);
      if (details.resourceType === "mainFrame" && /^https:\/\/((ptb|canary)\.)?discord\.com\//.test(details.url)) {
        const key = find("content-security-policy");
        if (key) headers[key] = headers[key].map(edit);
      } else if (details.resourceType === "stylesheet" && /^https:\/\/raw\.githubusercontent\.com\//.test(details.url)) {
        headers[find("content-type") || "content-type"] = ["text/css"]; // GitHub sends CSS as plain text
      }
    } catch (err) { log("PROBLEM in headers", err); }
    done({ cancel: false, responseHeaders: headers });
  });
  // Only one listener is allowed, so stop Discord replacing ours.
  session.webRequest.onHeadersReceived = () => {};
}
app.on("session-created", (session) => { try { allowThemeSites(session); } catch (err) { log("PROBLEM theme sites", err); } });

// The page side of the bridge: load() and save() for your settings.
function bridgeCode() {
  let saved = null;
  try { saved = JSON.parse(fs.readFileSync(settingsFile, "utf8")); } catch {}
  return `globalThis.ZiftycordNative = (() => {
    const queue = []; let wake = null;
    const send = (msg) => { queue.push(msg); if (wake) { wake(queue.shift()); wake = null; } };
    return {
      load: () => (${JSON.stringify(saved)}),
      save: (settings) => send({ type: "save", json: JSON.stringify(settings) }),
      themes: ${JSON.stringify(readThemes())},
      sounds: ${JSON.stringify(readSounds())},
      backup: (type, code) => send({ type, code }),
      open: (what) => send({ type: "open", what }),
      openFiles: () => send({ type: "open", what: "plugins" }),
      next: () => new Promise((done) => { if (queue.length) done(queue.shift()); else wake = done; }),
    };
  })(); 0`;
}

async function inject(contents, when) {
  if (contents.isDestroyed() || !isDiscord(contents)) return;
  const run = (code) => contents.executeJavaScriptInIsolatedWorld(WORLD, [{ code }]);
  try {
    // Only once per page load
    if (!(await run("globalThis.ZC_LOADED ? false : (globalThis.ZC_LOADED = true)"))) return;
    log("adding mod at", when);
    await run(bridgeCode());
    for (const name of modFileNames()) {
      // One at a time, so a typo in one plugin can't break the others.
      try { await run(fs.readFileSync(path.join(__dirname, name), "utf8") + "\n;0"); }
      catch (err) { log("PROBLEM in", name, err); }
    }
    windows.add(contents);
    log("mod added");
    for (;;) {
      const msg = await run("ZiftycordNative.next()");
      if (msg?.type === "save") fs.writeFileSync(settingsFile, JSON.stringify(JSON.parse(msg.json), null, 2));
      else if (msg?.type === "open" && msg.what === "server") shell.openExternal("https://discord.gg/p7dUxK2eGj");
      else if (msg?.type === "open") shell.openPath({ themes: themeDir, sounds: soundDir }[msg.what] || pluginDir);
      else if (["backup", "open-backup", "restore"].includes(msg?.type)) {
        let reply;
        try { reply = await require("./backup.js").handle(msg, contents, { settings: settingsFile, themes: themeDir, sounds: soundDir, plugins: pluginDir }); }
        catch (err) { log("PROBLEM with backup", err); reply = { say: "Something went wrong with the backup. Check the file isn't open somewhere else, then try again.", bad: true }; }
        if (reply.reload) { contents.reload(); break; }
        await run(`Ziftycord.onBackup?.(${JSON.stringify(reply)}); 0`);
      }
      else break;
    }
  } catch (err) {
    log("PROBLEM at", when, err);
  }
}

app.on("web-contents-created", (_event, contents) => {
  for (const when of ["did-navigate", "dom-ready", "did-finish-load"]) {
    contents.on(when, () => {
      log("window", when, originOf(contents.getURL()));
      inject(contents, when);
    });
  }
});

// Start the real Discord.
const pkg = require(path.join(realDiscord, "package.json"));
require.main.filename = path.join(realDiscord, pkg.main);
app.setAppPath(realDiscord);
log("starting Discord");
require(require.main.filename);
