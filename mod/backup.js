// backup.js - runs inside Discord's main program. Saves everything to one file, and puts it back.
const fs = require("fs");
const path = require("path");
const { app, dialog, BrowserWindow } = require("electron");

// ZiftyCord's own plugin files don't need backing up.
const OURS = new Set(["built-in.js", "pack-css.js", "pack-fun.js", "pack-new.js", "pack-folders.js", "pack-hide.js"]);
const MAX = 100e6;
// Only plain file names, so a backup can't write anywhere it shouldn't.
const safe = (name, end) => typeof name === "string" && name.length < 120 && end.test(name) && !/[\\/:*?"<>|\x00-\x1f]/.test(name) && !name.startsWith(".") && path.basename(name) === name;
const KINDS = {
  themes: { end: /\.css$/i, as: "utf8" },
  sounds: { end: /^(type|click|enter|delete)\.(mp3|wav|ogg)$/i, as: "base64" },
  plugins: { end: /\.js$/, as: "utf8" },
};
const isObject = (x) => !!x && typeof x === "object" && !Array.isArray(x);

function readFolder(dir, kind) {
  const out = {};
  try {
    for (const name of fs.readdirSync(dir)) if (safe(name, KINDS[kind].end) && !OURS.has(name)) out[name] = fs.readFileSync(path.join(dir, name), KINDS[kind].as);
  } catch {}
  return out;
}

let pending = null; // a backup that's been opened, but not used yet

// dirs = { settings, themes, sounds, plugins }. Returns something to tell the page.
async function handle(msg, contents, dirs) {
  const win = BrowserWindow.fromWebContents(contents) || undefined;
  const filters = [{ name: "ZiftyCord backup", extensions: ["json"] }];

  if (msg.type === "backup") {
    const pick = await dialog.showSaveDialog(win, { title: "Save your ZiftyCord backup", filters, defaultPath: path.join(app.getPath("documents"), `ZiftyCord backup ${new Date().toISOString().slice(0, 10)}.json`) });
    if (pick.canceled || !pick.filePath) return { say: "" };
    const backup = { ziftycord: "backup", version: 1, when: new Date().toISOString(), settings: JSON.parse(fs.readFileSync(dirs.settings, "utf8")) };
    for (const kind of Object.keys(KINDS)) backup[kind] = readFolder(dirs[kind], kind);
    fs.writeFileSync(pick.filePath, JSON.stringify(backup));
    return { say: "Backup saved. Keep it somewhere safe, like a USB stick or your cloud drive." };
  }

  if (msg.type === "open-backup") {
    pending = null;
    const pick = await dialog.showOpenDialog(win, { title: "Open a ZiftyCord backup", filters, properties: ["openFile"] });
    if (pick.canceled || !pick.filePaths[0]) return { say: "" };
    let b;
    try {
      if (fs.statSync(pick.filePaths[0]).size > MAX) throw new Error("too big");
      b = JSON.parse(fs.readFileSync(pick.filePaths[0], "utf8"));
    } catch { b = null; }
    if (b?.ziftycord !== "backup" || !isObject(b.settings)) return { say: "That isn't a ZiftyCord backup.", bad: true };
    const files = {};
    for (const [kind, { end }] of Object.entries(KINDS)) files[kind] = Object.entries(isObject(b[kind]) ? b[kind] : {}).filter(([name, data]) => safe(name, end) && !OURS.has(name) && typeof data === "string");
    pending = { settings: b.settings, files };
    const count = (x) => (Array.isArray(x) ? x.length : 0);
    return { found: {
      when: String(b.when || "").slice(0, 10), profiles: count(b.settings.profiles), saved: count(b.settings.saved), made: count(b.settings.made),
      themes: files.themes.length, sounds: files.sounds.length, code: files.plugins.map(([name]) => name),
    } };
  }

  if (msg.type === "restore") {
    if (!pending) return { say: "Open a backup first.", bad: true };
    const { settings, files } = pending;
    pending = null;
    if (fs.existsSync(dirs.settings)) fs.copyFileSync(dirs.settings, dirs.settings.replace(/\.json$/, "") + ".before-restore.json"); // just in case
    for (const kind of Object.keys(KINDS)) {
      if (kind === "plugins" && msg.code !== true) continue; // code only if you said so
      fs.mkdirSync(dirs[kind], { recursive: true });
      for (const [name, data] of files[kind]) fs.writeFileSync(path.join(dirs[kind], name), data, KINDS[kind].as);
    }
    fs.writeFileSync(dirs.settings, JSON.stringify(settings, null, 2));
    return { reload: true };
  }
}

module.exports = { handle };
