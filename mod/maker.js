// maker.js - the engine behind the Plugin maker. A made plugin is one "when" and some "thens".
// They're only data, never code, so a plugin from a friend can only do what's on these lists.
{
  const Z = Ziftycord;
  const EDITOR = '[data-slate-editor="true"]';
  const editorText = () => (document.querySelector(EDITOR)?.innerText || "").replace(/\uFEFF/g, "").trim();
  const text = (key, label, normal, max = 60) => ({ key, label, type: "text", default: normal, max });
  const pick = (key, label, choices, normal = choices[0]) => ({ key, label, type: "select", choices, default: normal });
  const slide = (key, label, min, max, normal) => ({ key, label, type: "range", min, max, default: normal });
  const colour = (normal) => ({ key: "colour", label: "Colour", type: "color", default: normal });

  // Calls fn for messages that were only just sent (not old ones loading in).
  function newMessages(api, fn) {
    let last = { words: "", at: 0 };
    api.onMessage((m) => {
      const id = m.id.match(/(\d{15,21})$/)?.[1];
      if (!id) return;
      // Discord hides the time a message was sent inside its id number
      const age = Date.now() - (Number(BigInt(id) >> 22n) + 1420070400000);
      if (age > 20000 || age < -60000) return;
      const words = m.textContent;
      const twice = words === last.words && Date.now() - last.at < 3000; // your own message, before and after it sends
      last = { words, at: Date.now() };
      if (!twice) fn(m);
    });
  }

  // ---------------- WHEN ----------------
  // Each has a label, boxes to fill in, words to describe it, and start(api, values, run).
  const started = new Set();
  Z.whens = {
    message: {
      label: "Someone says a word", fields: [text("word", "Word", "gg")], words: (v) => (v.word ? `someone says “${v.word}”` : "anyone sends a message"),
      start: (api, v, run) => newMessages(api, (m) => { if (m.textContent.toLowerCase().includes(v.word.toLowerCase())) run(m); }),
    },
    ping: {
      label: "Someone pings me", fields: [], words: () => "someone pings me in this channel",
      start: (api, v, run) => newMessages(api, (m) => { if (m.closest('[class*="mentioned"]') || m.closest("li")?.querySelector('[class*="mentioned"]')) run(m); }),
    },
    typed: {
      label: "I type a word", fields: [text("word", "Word", "wow")], words: (v) => `I type “${v.word}”`,
      start: (api, v, run) => { let before = false; api.on("keyup", (e) => { if (!v.word || !e.target.closest?.(EDITOR)) return; const now = editorText().toLowerCase().endsWith(v.word.toLowerCase()); if (now && !before) run(); before = now; }); },
    },
    send: {
      label: "I send a message", fields: [], words: () => "I send a message",
      start: (api, v, run) => api.on("keydown", (e) => { if (e.key === "Enter" && !e.shiftKey && !e.isComposing && e.target.closest?.(EDITOR) && editorText()) run(); }),
    },
    key: {
      label: "I press a shortcut", fields: [pick("key", "Alt +", [..."ACEGHIJKLMNOPQRSTUVWXY"], "G")], words: (v) => `I press Alt+${v.key}`,
      start: (api, v, run) => api.on("keydown", (e) => { if (e.altKey && !e.ctrlKey && e.code === "Key" + v.key) { e.preventDefault(); e.stopImmediatePropagation(); run(); } }),
    },
    time: {
      label: "It's a certain time", fields: [{ key: "time", label: "Time", type: "time", default: "22:00" }], words: (v) => `it's ${v.time}`,
      start: (api, v, run) => {
        const now = () => new Date().toTimeString().slice(0, 5);
        let done = now(); // don't go off if you switch it on during that very minute
        api.every(4000, () => { const t = now(); if (t !== done) { done = t; if (t === v.time) run(); } });
      },
    },
    every: {
      label: "Every few minutes", fields: [slide("mins", "Minutes", 1, 120, 30)], words: (v) => (+v.mins === 1 ? "a minute passes" : `${v.mins} minutes pass`),
      start: (api, v, run) => api.every(v.mins * 60000, () => run()),
    },
    channel: {
      label: "I switch channel", fields: [], words: () => "I switch channel",
      start: (api, v, run) => { let place = location.pathname; api.onPageChange(() => { if (location.pathname !== place) { place = location.pathname; run(); } }); },
    },
    open: {
      label: "Discord opens", fields: [], words: () => "Discord opens",
      start: (api, v, run, id) => { if (started.has(id)) return; started.add(id); const t = setTimeout(run, 4000); api.onStop(() => clearTimeout(t)); },
    },
    double: {
      label: "I double-click", fields: [], words: () => "I double-click",
      start: (api, v, run) => api.on("dblclick", (e) => { if (!e.target.closest?.("#ziftycord")) run(); }),
    },
  };

  // ---------------- THEN ----------------
  const layer = (css) => { const el = document.createElement("div"); el.className = "zc-made"; el.style.cssText = "position:fixed;z-index:10001;pointer-events:none;" + css; document.documentElement.append(el); return el; };
  const animate = (el, frames, ms, more) => { const a = el.animate(frames, { duration: ms, fill: "forwards", ...more }); a.onfinish = () => el.remove(); return a; };
  const rand = (a, b) => a + Math.random() * (b - a);
  const room = () => document.querySelectorAll(".zc-made").length < 160; // don't let things pile up
  const SOUNDS = { // pitch, seconds in, how long
    Coin: [[988, 0, 0.09], [1319, 0.09, 0.35]], Tada: [[523, 0, 0.14], [659, 0.12, 0.14], [784, 0.24, 0.5]], Pop: [[500, 0, 0.08]],
    Alarm: [[880, 0, 0.18], [660, 0.2, 0.18], [880, 0.4, 0.18], [660, 0.6, 0.18]], Ding: [[1568, 0, 0.7]], "Sad trombone": [[311, 0, 0.3], [294, 0.32, 0.3], [277, 0.64, 0.3], [262, 0.96, 0.8]], Laser: [[1800, 0, 0.25]],
  };
  let audio;

  Z.thens = {
    confetti: {
      label: "Shoot confetti", fields: [slide("amount", "Amount", 20, 120, 70)], words: () => "shoot confetti",
      run: (v) => {
        for (let i = 0; i < v.amount && room(); i++) {
          const el = layer(`left:50%;top:60%;width:${rand(6, 12)}px;height:${rand(6, 14)}px;border-radius:2px;background:hsl(${rand(0, 360)} 95% 62%)`);
          const x = rand(-innerWidth / 2, innerWidth / 2), up = rand(-innerHeight * 0.6, -60);
          animate(el, [{ transform: "none" }, { transform: `translate(${x * 0.7}px, ${up}px) rotate(${rand(0, 500)}deg)`, offset: 0.4, easing: "ease-in" }, { transform: `translate(${x}px, ${innerHeight * 0.5}px) rotate(${rand(500, 1400)}deg)` }], rand(1600, 2800), { easing: "ease-out" });
        }
      },
    },
    rain: {
      label: "Rain emojis", fields: [text("emoji", "Emoji", "🔥", 8)], words: (v) => `rain ${v.emoji}`,
      run: (v) => {
        for (let i = 0; i < 36 && room(); i++) {
          const el = layer(`left:${rand(0, 98)}%;top:-60px;font-size:${rand(22, 46)}px`);
          el.textContent = v.emoji;
          animate(el, [{ transform: "none" }, { transform: `translateY(${innerHeight + 120}px) rotate(${rand(-200, 200)}deg)` }], rand(1500, 3200), { delay: rand(0, 900), easing: "ease-in" });
        }
      },
    },
    sound: {
      label: "Play a sound", fields: [pick("sound", "Sound", Object.keys(SOUNDS))], words: (v) => `play ${v.sound}`,
      run: (v) => {
        audio ??= new AudioContext();
        audio.resume();
        for (const [pitch, at, secs] of SOUNDS[v.sound]) {
          const o = audio.createOscillator(), g = audio.createGain(), t = audio.currentTime + at;
          o.type = v.sound === "Laser" || v.sound === "Alarm" ? "square" : "triangle";
          o.frequency.setValueAtTime(pitch, t);
          if (v.sound === "Laser" || v.sound === "Pop") o.frequency.exponentialRampToValueAtTime(120, t + secs);
          g.gain.setValueAtTime(0.12, t); g.gain.exponentialRampToValueAtTime(0.0001, t + secs);
          o.connect(g).connect(audio.destination); o.start(t); o.stop(t + secs);
        }
      },
    },
    note: {
      label: "Show a pop-up note", fields: [text("words", "Note", "Nice one!", 100)], words: (v) => `show “${v.words}”`,
      run: (v) => {
        document.getElementById("zc-made-note")?.remove();
        const el = layer("left:50%;bottom:96px;padding:13px 22px;border-radius:14px;max-width:420px;background:linear-gradient(100deg,#7d22e8,#2360e0);color:#fff;font:600 16px system-ui;box-shadow:0 12px 40px #000a;transform:translateX(-50%)");
        el.id = "zc-made-note"; el.textContent = v.words;
        const at = "translateX(-50%) ";
        animate(el, [{ opacity: 0, transform: at + "translateY(20px)" }, { opacity: 1, transform: at, offset: 0.06 }, { opacity: 1, transform: at, offset: 0.92 }, { opacity: 0, transform: at + "translateY(10px)" }], 4000);
      },
    },
    big: {
      label: "Show giant text", fields: [text("words", "Text", "GG!", 24), colour("#b36bff")], words: (v) => `show giant “${v.words}”`,
      run: (v) => {
        const el = layer(`inset:0;display:grid;place-items:center;text-align:center;font:900 min(15vw,180px)/1 system-ui;letter-spacing:-.04em;color:${v.colour};text-shadow:0 8px 50px #000`);
        el.textContent = v.words;
        animate(el, [{ opacity: 0, scale: 0.3 }, { opacity: 1, scale: 1.1, offset: 0.15 }, { opacity: 1, scale: 1, offset: 0.75 }, { opacity: 0, scale: 1.3 }], 1900);
      },
    },
    shake: {
      label: "Shake the screen", fields: [], words: () => "shake the screen",
      run: () => (document.getElementById("app-mount") || document.body).animate(Array.from({ length: 9 }, (_, i) => ({ transform: i === 8 ? "none" : `translate(${rand(-9, 9)}px, ${rand(-7, 7)}px)` })), 420),
    },
    glow: {
      label: "Glow the screen edges", fields: [colour("#8a5bff")], words: () => "glow the screen edges",
      run: (v) => animate(layer(`inset:0;box-shadow:inset 0 0 160px 20px ${v.colour}`), [{ opacity: 0 }, { opacity: 1, offset: 0.3 }, { opacity: 0 }], 1800),
    },
    highlight: {
      label: "Highlight the message", fields: [colour("#ffd84d")], words: () => "highlight the message",
      run: (v, message) => { const li = message?.closest("li"); if (li) { li.style.background = v.colour + "33"; li.style.boxShadow = `inset 4px 0 ${v.colour}`; } },
    },
    speak: {
      label: "Say something out loud", fields: [text("words", "Words", "Good game", 100)], words: (v) => `say “${v.words}” out loud`,
      run: (v) => { speechSynthesis.cancel(); speechSynthesis.speak(new SpeechSynthesisUtterance(v.words)); },
    },
    accent: {
      label: "Change my accent colour", fields: [colour("#ff5fa8")], words: () => "change the accent colour",
      run: (v) => { Object.assign(Z.settings.theme, { accent: v.colour, on: true }); Z.applyTheme(); Z.save(); },
    },
    profile: {
      label: "Switch profile", fields: [{ key: "name", label: "Profile", type: "profile", default: "" }], words: (v) => (v.name ? `switch to ${v.name}` : "switch profile"),
      run: (v) => { const p = Z.settings.profiles.find((x) => x.name === v.name); if (p && !Z.isCurrent(p)) Z.useSetup(Z.profileSetup(p)); },
    },
    plugin: {
      label: "Switch a plugin", fields: [{ key: "id", label: "Plugin", type: "plugin", default: "snow" }, pick("how", "Do what", ["On", "Off", "Flip"], "Flip")], words: (v) => `${v.how === "Flip" ? "flip" : "turn " + v.how.toLowerCase()} ${Z.plugins.find((p) => p.id === v.id)?.name || "a plugin"}`,
      run: (v) => { const p = Z.plugins.find((x) => x.id === v.id && !x.made); if (p) Z.toggle(p, v.how === "Flip" ? !Z.settings.enabled[p.id] : v.how === "On"); },
    },
  };

  // ---------------- putting them together ----------------
  // Keeps only values that make sense, and fills in anything missing.
  const ok = {
    text: (v, f) => typeof v === "string" && v.slice(0, f.max),
    select: (v, f) => f.choices.includes(v) && v,
    range: (v, f) => v !== "" && v !== null && typeof v !== "object" && Number.isFinite(+v) && Math.min(f.max, Math.max(f.min, +v)),
    color: (v) => typeof v === "string" && /^#[0-9a-f]{6}$/i.test(v) && v,
    time: (v) => typeof v === "string" && /^([01]\d|2[0-3]):[0-5]\d$/.test(v) && v,
    profile: (v) => typeof v === "string" && v.slice(0, 30),
    plugin: (v) => Z.plugins.some((p) => p.id === v && !p.made) && v,
  };
  Z.cleanBlock = (list, block) => {
    if (!block || !Object.hasOwn(list, block.type)) return null;
    const values = {};
    for (const f of list[block.type].fields) {
      const v = Object.hasOwn(block.values || {}, f.key) ? ok[f.type](block.values[f.key], f) : false;
      values[f.key] = v === false ? f.default : v;
    }
    return { type: block.type, values };
  };
  // Returns a tidy made plugin, or null if it's nonsense.
  Z.cleanMade = (m) => {
    const when = Z.cleanBlock(Z.whens, m?.when);
    const then = (Array.isArray(m?.then) ? m.then : []).slice(0, 5).map((b) => Z.cleanBlock(Z.thens, b)).filter(Boolean);
    if (!when || !then.length) return null;
    return { name: String(m.name || "").trim().slice(0, 30) || "My plugin", when, then };
  };

  Z.describeMade = (m) => `When ${Z.whens[m.when.type].words(m.when.values)}, ${m.then.map((b) => Z.thens[b.type].words(b.values)).join(", then ")}.`;
  Z.runThens = (m, message) => {
    for (const b of m.then) try { Z.thens[b.type].run(b.values, message); } catch (err) { console.error("[Ziftycord] made plugin:", err); }
  };

  // Turns a made plugin into a real one on the Plugins page.
  const register = (m) => Z.plugin({
    id: m.id, name: m.name, category: "Made", description: Z.describeMade(m), made: true,
    start: (api) => {
      let last = 0;
      Z.whens[m.when.type].start(api, m.when.values, (message) => {
        if (Date.now() - last < 1000) return; // once a second at most
        last = Date.now();
        Z.runThens(m, message instanceof Element ? message : null);
      }, m.id);
    },
  });
  const unregister = (id) => { const p = Z.plugins.find((x) => x.id === id); if (p) { Z.stop(p); Z.plugins.splice(Z.plugins.indexOf(p), 1); } };

  Z.loadMade = () => {
    Z.settings.made = Z.settings.made.flatMap((m) => { const c = Z.cleanMade(m); return c && /^made-[\w-]+$/.test(m.id) ? [{ id: m.id, ...c }] : []; });
    Z.settings.made.forEach(register);
  };
  Z.saveMade = (draft, id, on) => {
    const c = Z.cleanMade(draft);
    if (!c) throw new Error("It needs a “when” and at least one “then”.");
    const list = Z.settings.made, at = list.findIndex((m) => m.id === id);
    if (at < 0 && list.length >= 50) throw new Error("You've made 50 plugins already. Delete one first.");
    const m = { id: at < 0 ? "made-" + Date.now() + "-" + Math.floor(Math.random() * 1e4) : id, ...c };
    unregister(m.id);
    if (at < 0) list.push(m); else list[at] = m;
    register(m);
    if (on !== undefined) Z.settings.enabled[m.id] = on;
    if (Z.settings.enabled[m.id]) Z.start(Z.plugins.find((p) => p.id === m.id));
    Z.save();
    return m;
  };
  Z.deleteMade = (id) => {
    unregister(id);
    Z.settings.made = Z.settings.made.filter((m) => m.id !== id);
    delete Z.settings.enabled[id];
    Z.save();
  };

  Z.makePluginCode = (m) => Z.packCode("ZCP1-", { n: m.name, w: [m.when.type, m.when.values], t: m.then.map((b) => [b.type, b.values]) });
  Z.readPluginCode = async (words) => {
    const d = await Z.unpackCode("ZCP1-", words, "That isn't a plugin code. They start with ZCP1-");
    const block = (b) => (Array.isArray(b) ? { type: b[0], values: b[1] } : null);
    const m = Z.cleanMade({ name: d?.n, when: block(d?.w), then: Array.isArray(d?.t) ? d.t.map(block) : [] });
    if (!m) throw new Error("That code doesn't work with your version of ZiftyCord. Try updating.");
    return m;
  };

  // The JavaScript version of a made plugin, for learning. It really works as a plugin file!
  Z.codeFor = (m) => {
    const js = (x) => JSON.stringify(x);
    const comment = (s) => s.replace(/\s+/g, " ");
    return `// ${comment(Z.describeMade(m))}
Ziftycord.plugin({
  id: ${js("my-" + (m.name.toLowerCase().replace(/[^a-z0-9]+/g, "-") || "plugin"))},
  name: ${js(m.name)},
  description: ${js(Z.describeMade(m))},

  start(api) {
    // WHEN ${comment(Z.whens[m.when.type].words(m.when.values))}
    Ziftycord.whens.${m.when.type}.start(api, ${js(m.when.values)}, (message) => {
${m.then.map((b) => `      // THEN ${comment(Z.thens[b.type].words(b.values))}\n      Ziftycord.thens.${b.type}.run(${js(b.values)}, message);`).join("\n\n")}
    }, this.id);
  },
});
`;
  };
}
