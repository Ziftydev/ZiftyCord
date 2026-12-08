// maker.js - the engine behind the plugin maker. A made plugin is one WHEN, maybe an ONLY IF, and some THENs.
// They're only data, never code, so a plugin from a friend can only do what's on these lists.
// Nothing here ever sends a message for you: Discord bans accounts that do that by themselves.
{
  const Z = Ziftycord;
  const EDITOR = '[data-slate-editor="true"]', MSG = 'li[id^="chat-messages-"]', REPLY = '[id^="message-reply-context-"]';
  const editorText = () => (document.querySelector(EDITOR)?.innerText || "").replace(/﻿/g, "").trim();
  const text = (key, label, normal, max = 60, hint = "") => ({ key, label, type: "text", default: normal, max, hint });
  const pick = (key, label, choices, normal = choices[0], more) => ({ key, label, type: "select", choices, default: normal, ...more });
  const slide = (key, label, min, max, normal, more) => ({ key, label, type: "range", min, max, default: normal, ...more });
  const colour = (normal, more) => ({ key: "colour", label: "Colour", type: "color", default: normal, ...more });
  const same = (a, b) => a.trim().toLowerCase() === b.trim().toLowerCase();
  const has = (a, b) => a.toLowerCase().includes(b.trim().toLowerCase());

  // ---------------- finding things out ----------------
  const inCall = () => !!document.querySelector('[aria-label="Disconnect"]');
  const DAYS = ["Every day", "Weekdays", "Weekends"];
  const rightDay = (days) => { const weekend = [0, 6].includes(new Date().getDay()); return days === "Every day" || (days === "Weekends") === weekend; };
  const clock = () => new Date().toTimeString().slice(0, 5);

  // Who wrote a message? Discord only puts the name on the first of a group, so look upwards.
  function author(m) {
    for (let li = m.closest("li"); li; li = li.previousElementSibling) {
      const name = [...li.querySelectorAll('[id^="message-username-"]')].find((n) => !n.closest(REPLY));
      if (name) return (name.querySelector('[class*="username"]') || name).textContent.replace(/^@/, "").trim();
    }
    return "";
  }

  Z.author = author;

  // Calls fn(message, fresh) for every message. fresh is true if it was only just sent.
  function messages(api, fn) {
    let last = { words: "", at: 0 };
    api.onMessage((m) => {
      if (m.closest(REPLY)) return;
      const id = m.id.match(/(\d{15,21})$/)?.[1];
      // Discord hides the time a message was sent inside its id number
      const age = id ? Date.now() - (Number(BigInt(id) >> 22n) + 1420070400000) : Infinity;
      let fresh = age < 20000 && age > -60000;
      if (fresh) {
        if (m.textContent === last.words && Date.now() - last.at < 3000) fresh = false; // your own message, before and after it sends
        last = { words: m.textContent, at: Date.now() };
      }
      fn(m, fresh);
    });
  }

  // Watches something that can be true or false.
  function watch(api, test, yes, no) {
    let was = false;
    const look = () => { const now = !!test(); if (now !== was) { was = now; now ? yes?.() : no?.(); } };
    look();
    api.every(700, look);
    return look;
  }

  // Swaps {time}, {date}, {from}, {message} and {count} for the real thing.
  const counts = {};
  const fill = (words, ctx) => words.replace(/\{(time|date|from|message|count)\}/g, (_, k) => ({
    time: () => clock(), date: () => new Date().toLocaleDateString(undefined, { weekday: "long", day: "numeric", month: "long" }),
    from: () => (ctx?.message ? author(ctx.message) : "someone"), message: () => (ctx?.message?.textContent || "").slice(0, 200), count: () => String(counts[ctx?.id] || 0),
  })[k]());

  // ---------------- your own buttons ----------------
  function dock() {
    let el = document.getElementById("zc-dock");
    if (el) return el;
    el = document.createElement("div");
    el.id = "zc-dock";
    const at = Z.settings.dock;
    el.style.cssText = "position:fixed;z-index:900;display:flex;gap:6px;padding:6px;border-radius:14px;background:#12101fe8;box-shadow:0 6px 24px #0008;cursor:grab;user-select:none;max-width:60vw;flex-wrap:wrap;" +
      (at ? `left:${Math.min(Math.max(0, at.x), innerWidth - 80)}px;top:${Math.min(Math.max(34, at.y), innerHeight - 50)}px` : "right:24px;top:92px");
    let grab = null;
    const move = (e) => {
      if (!grab) return;
      if (!grab.moved && Math.hypot(e.clientX - grab.sx, e.clientY - grab.sy) < 5) return;
      grab.moved = true;
      const x = Math.min(Math.max(0, e.clientX - grab.x), innerWidth - el.offsetWidth), y = Math.min(Math.max(34, e.clientY - grab.y), innerHeight - el.offsetHeight);
      Object.assign(el.style, { left: x + "px", top: y + "px", right: "auto" });
      Z.settings.dock = { x, y };
    };
    const drop = () => { if (grab?.moved) { el.dataset.moved = "1"; setTimeout(() => delete el.dataset.moved); Z.save(); } grab = null; };
    el.addEventListener("mousedown", (e) => { const r = el.getBoundingClientRect(); grab = { x: e.clientX - r.left, y: e.clientY - r.top, sx: e.clientX, sy: e.clientY }; });
    window.addEventListener("mousemove", move, true);
    window.addEventListener("mouseup", drop, true);
    document.documentElement.append(el);
    return el;
  }

  // ---------------- WHEN ----------------
  // Each has a label, a group, boxes to fill in, words to describe it, and start(api, values, run, id, over).
  // Call run({ message, fresh }) when it happens, and over() if it stops being true.
  const started = new Set();
  const FROM = text("from", "From", "", 40, "Leave empty for anyone");
  const fromWords = (v) => (v.from ? v.from : "someone");
  const isFrom = (v, m) => !v.from.trim() || same(author(m), v.from);
  Z.whens = {
    button: {
      group: "Me", label: "I click my own button", fields: [text("name", "Button", "Focus", 20)], words: (v) => `I click my “${v.name}” button`,
      start: (api, v, run) => {
        const b = document.createElement("button");
        b.textContent = v.name || "Button";
        b.style.cssText = "padding:8px 14px;border:0;border-radius:9px;background:linear-gradient(100deg,#7d22e8,#2360e0);color:#fff;font:600 14px system-ui;cursor:pointer";
        b.onclick = () => { if (!dock().dataset.moved) run(); };
        dock().append(b);
        api.onStop(() => { const d = b.parentNode; b.remove(); if (d && !d.children.length) d.remove(); });
      },
    },
    key: {
      group: "Me", label: "I press a shortcut", fields: [pick("key", "Alt +", [..."ACEGHIJKLMNOPQRSTUVWXY"], "G")], words: (v) => `I press Alt+${v.key}`,
      start: (api, v, run) => api.on("keydown", (e) => {
        if (!e.altKey || e.ctrlKey || e.repeat || e.code !== "Key" + v.key) return;
        e.preventDefault(); e.stopImmediatePropagation();
        run({ message: document.querySelector(MSG + ":hover")?.querySelector(`[id^="message-content-"]:not(${REPLY} *)`), fresh: true }); // the message you're pointing at
      }),
    },
    typed: {
      group: "Me", label: "I type a shortcut word", fields: [text("word", "Word", ";brb", 30)], words: (v) => `I type “${v.word}”`,
      start: (api, v, run) => { let before = false; api.on("keyup", (e) => { if (!v.word || !e.target.closest?.(EDITOR)) return; const now = editorText().toLowerCase().endsWith(v.word.toLowerCase()); if (now && !before) run({ typed: v.word }); before = now; }); },
    },
    send: {
      group: "Me", label: "I send a message", fields: [], words: () => "I send a message",
      start: (api, v, run) => api.on("keydown", (e) => { if (e.key === "Enter" && !e.shiftKey && !e.isComposing && e.target.closest?.(EDITOR) && editorText()) run(); }),
    },
    away: {
      group: "Me", label: "I click off Discord", fields: [], lasts: true, words: () => "I click off Discord",
      start: (api, v, run, id, over) => { let away = false; api.every(400, () => { const now = !document.hasFocus(); if (now !== away) { away = now; now ? run() : over(); } }); },
    },
    idle: {
      group: "Me", label: "I'm not doing anything", fields: [slide("mins", "For minutes", 1, 60, 5)], lasts: true, words: (v) => `I do nothing for ${v.mins} min`,
      start: (api, v, run, id, over) => {
        let last = Date.now(), idle = false;
        const busy = () => { last = Date.now(); if (idle) { idle = false; over(); } };
        for (const type of ["mousemove", "keydown", "wheel", "mousedown"]) api.on(type, busy);
        api.every(1000, () => { if (!idle && Date.now() - last > v.mins * 60000) { idle = true; run(); } });
      },
    },
    message: {
      group: "Messages", label: "Someone says something", fields: [text("word", "Word", "", 60, "Leave empty for anything"), FROM], words: (v) => `${fromWords(v)} ${v.word ? `says “${v.word}”` : "sends a message"}`,
      start: (api, v, run) => messages(api, (message, fresh) => { if (has(message.textContent, v.word) && isFrom(v, message)) run({ message, fresh }); }),
    },
    kind: {
      group: "Messages", label: "A message has something in it", fields: [pick("what", "It has", ["A link", "A picture", "A question", "All capitals", "Over 300 letters"]), FROM], words: (v) => `${fromWords(v)} sends ${{ "A link": "a link", "A picture": "a picture", "A question": "a question", "All capitals": "something in all capitals", "Over 300 letters": "a long message" }[v.what]}`,
      start: (api, v, run) => messages(api, (message, fresh) => {
        const t = message.textContent, letters = t.replace(/[^a-z]/gi, "");
        const yes = { "A link": () => message.querySelector('a[href^="http"]'), "A picture": () => message.closest("li")?.querySelector('[id^="message-accessories-"] :is(img, video)'), "A question": () => /\?\s*$/.test(t), "All capitals": () => letters.length > 7 && letters === letters.toUpperCase(), "Over 300 letters": () => t.length > 300 }[v.what]();
        if (yes && isFrom(v, message)) run({ message, fresh });
      }),
    },
    ping: {
      group: "Messages", label: "Someone pings me in this channel", fields: [], words: () => "someone pings me in this channel",
      start: (api, v, run) => messages(api, (message, fresh) => { if (message.closest('[class*="mentioned"]') || message.closest("li")?.querySelector('[class*="mentioned"]')) run({ message, fresh }); }),
    },
    unread: {
      group: "Messages", label: "I get a ping or DM anywhere", fields: [], words: () => "I get a ping or DM anywhere",
      start: (api, v, run) => { const n = () => +(document.title.match(/^\((\d+)\)/)?.[1] || 0); let was = n(); api.every(800, () => { const now = n(); if (now > was) run(); was = now; }); },
    },
    place: {
      group: "Places", label: "I open a channel or server", fields: [text("name", "Name", "", 40, "Leave empty for any")], lasts: true, words: (v) => (v.name ? `I open “${v.name}”` : "I switch channel"),
      start: (api, v, run, id, over) => { let was = null; api.every(500, () => { const now = v.name ? has(document.title, v.name) : location.pathname; if (was !== null && now !== was) { if (!v.name || now) run(); else over(); } else if (was === null && v.name && now) run(); was = now; }); },
    },
    call: {
      group: "Places", label: "I join a voice call", fields: [], lasts: true, words: () => "I join a call",
      start: (api, v, run, id, over) => watch(api, inCall, run, over),
    },
    hangup: {
      group: "Places", label: "I leave a voice call", fields: [], words: () => "I leave a call",
      start: (api, v, run) => watch(api, inCall, null, run),
    },
    time: {
      group: "Time", label: "It's a certain time", fields: [{ key: "time", label: "Time", type: "time", default: "22:00" }, pick("days", "Days", DAYS)], words: (v) => `it's ${v.time}${v.days === "Every day" ? "" : " on " + v.days.toLowerCase()}`,
      start: (api, v, run) => {
        let done = clock(); // don't go off if you switch it on during that very minute
        api.every(4000, () => { const t = clock(); if (t !== done) { done = t; if (t === v.time && rightDay(v.days)) run(); } });
      },
    },
    every: {
      group: "Time", label: "Every few minutes", fields: [slide("mins", "Minutes", 1, 120, 30)], words: (v) => (+v.mins === 1 ? "a minute passes" : `${v.mins} minutes pass`),
      start: (api, v, run) => api.every(v.mins * 60000, () => run()),
    },
    open: {
      group: "Time", label: "Discord opens", fields: [], words: () => "Discord opens",
      start: (api, v, run, id) => { if (started.has(id)) return; started.add(id); const t = setTimeout(run, 4000); api.onStop(() => clearTimeout(t)); },
    },
    always: {
      group: "Time", label: "Always, while this plugin is on", fields: [], words: () => "this is on",
      start: (api, v, run) => run(),
    },
    // Not on the menu any more, but old plugins still use them
    channel: { old: true, label: "I switch channel", fields: [], words: () => "I switch channel", start: (api, v, run) => Z.whens.place.start(api, { name: "" }, run, "", () => {}) },
    double: { old: true, label: "I double-click", fields: [], words: () => "I double-click", start: (api, v, run) => api.on("dblclick", (e) => { if (!e.target.closest?.("#ziftycord")) run(); }) },
  };

  // ---------------- ONLY IF ----------------
  Z.ifs = {
    call: { label: "I'm in a call", fields: [], words: () => "I'm in a call", test: () => inCall() },
    nocall: { label: "I'm not in a call", fields: [], words: () => "I'm not in a call", test: () => !inCall() },
    looking: { label: "I'm looking at Discord", fields: [], words: () => "I'm looking at Discord", test: () => document.hasFocus() },
    notlooking: { label: "I'm not looking at Discord", fields: [], words: () => "I'm not looking at Discord", test: () => !document.hasFocus() },
    place: { label: "I'm in a channel or server", fields: [text("name", "Name", "general", 40)], words: (v) => `I'm in “${v.name}”`, test: (v) => has(document.title, v.name) },
    between: {
      label: "It's between two times", fields: [{ key: "from", label: "From", type: "time", default: "09:00" }, { key: "to", label: "To", type: "time", default: "15:30" }], words: (v) => `it's between ${v.from} and ${v.to}`,
      test: (v) => { const t = clock(); return v.from <= v.to ? t >= v.from && t < v.to : t >= v.from || t < v.to; }, // works past midnight too
    },
    days: { label: "It's a certain day", fields: [pick("days", "Days", DAYS.slice(1))], words: (v) => `it's ${v.days === "Weekends" ? "the weekend" : "a weekday"}`, test: (v) => rightDay(v.days) },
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


  const say = (words, ctx) => Z.thens.note.run({ words }, ctx);
  const HOW = pick("how", "Do what", ["Turn on", "Turn off", "Flip", "Only while it lasts"], "Turn on");
  const howWords = (v) => ({ "Turn on": "", "Turn off": " (switch it off)", Flip: " (on/off)", "Only while it lasts": " while it lasts" })[v.how];
  // Works out on or off, and puts it back afterwards for "Only while it lasts".
  function doHow(v, ctx, isOn, set) {
    if (v.how === "Only while it lasts") { if (!isOn()) { set(true); const back = () => set(false); ctx?.onOver?.(back); ctx?.api?.onStop(back); } return; }
    set(v.how === "Flip" ? !isOn() : v.how === "Turn on");
  }

  // Parts of Discord you can change the look of
  const PARTS = {
    "Whole app": "#app-mount", Chat: '[data-list-id="chat-messages"]', "Message text": `${MSG} [id^="message-content-"]`, Usernames: '[id^="message-username-"] *', "Profile pictures": `${MSG} img[class*="avatar"]`, "Pictures and videos": '[id^="message-accessories-"] :is(img, video)',
    Reactions: '[id^="message-reactions-"]', Times: `${MSG} time`, "Typing box": '[class*="channelTextArea"]', "Server list": 'nav:has([data-list-id="guildsnav"])', "Channel list": '[class*="sidebarList_"]', "Member list": '[class*="membersWrap"]', "Red badges": '[class*="numberBadge"]',
  };
  const CHANGES = {
    Hide: () => "display: none !important", Blur: (v) => `filter: blur(${v.size / 3}px) !important`, Fade: (v) => `opacity: ${Math.max(0.05, 1 - v.size / 42)} !important`, "Text colour": (v) => `color: ${v.colour} !important`, "Background colour": (v) => `background: ${v.colour} !important`,
    "Text size": (v) => `font-size: ${v.size}px !important; line-height: 1.4 !important`, "Round corners": (v) => `border-radius: ${v.size}px !important`, Outline: (v) => `outline: 2px solid ${v.colour} !important; outline-offset: 2px`, "Black and white": () => "filter: grayscale(1) !important",
  };
  const lookOwners = new Map(); // which plugin switched each look on

  // Discord's own mute and deafen buttons
  function voiceButton(names, v, ctx) {
    const find = () => document.querySelector(names.map((n) => `button[aria-label="${n}"]`).join(", "));
    const isOn = () => { const b = find(); return !!b && (b.getAttribute("aria-checked") === "true" || /^Un/.test(b.getAttribute("aria-label"))); };
    if (!find()) return say("I couldn't find that button in Discord.", ctx);
    doHow(v, ctx, isOn, (on) => { if (isOn() !== on) find()?.click(); });
  }
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));

  Z.thens = {
    // ---- the message ----
    hide: {
      group: "The message", label: "Hide, blur or fade the message", quiet: true, fields: [pick("how", "Do what", ["Hide", "Blur", "Fade"])], words: (v) => `${v.how.toLowerCase()} the message`,
      run: (v, ctx) => {
        const li = ctx?.message?.closest("li");
        if (!li) return;
        const [prop, value] = { Hide: ["display", "none"], Blur: ["filter", "blur(7px)"], Fade: ["opacity", ".25"] }[v.how];
        li.style[prop] = value;
        ctx.api?.onStop(() => (li.style[prop] = ""));
      },
    },
    highlight: {
      group: "The message", label: "Highlight the message", quiet: true, fields: [colour("#ffd84d")], words: () => "highlight the message",
      run: (v, ctx) => {
        const li = (ctx instanceof Element ? ctx : ctx?.message)?.closest("li");
        if (!li) return;
        li.style.background = v.colour + "33"; li.style.boxShadow = `inset 4px 0 ${v.colour}`;
        ctx.api?.onStop(() => { li.style.background = li.style.boxShadow = ""; });
      },
    },
    copy: {
      group: "The message", label: "Copy the message", fields: [], words: () => "copy the message",
      run: (v, ctx) => { if (!ctx?.message) return say("Point your mouse at a message first."); navigator.clipboard.writeText(ctx.message.innerText).then(() => say("Copied!"), () => say("Couldn't copy that.")); },
    },
    read: {
      group: "The message", label: "Read the message out loud", fields: [], words: () => "read it out loud",
      run: (v, ctx) => { if (!ctx?.message) return say("Point your mouse at a message first."); speechSynthesis.cancel(); speechSynthesis.speak(new SpeechSynthesisUtterance(ctx.message.textContent.slice(0, 300))); },
    },
    // ---- chat ----
    write: {
      group: "Chat", label: "Type something for me", fields: [text("words", "Text", "Be right back, 5 mins!", 500)], words: (v) => `type “${v.words.length > 40 ? v.words.slice(0, 40) + "…" : v.words}”`,
      run: async (v, ctx) => { // types it, but leaves sending it to you
        const box = document.querySelector(EDITOR);
        if (!box) return say("Open a chat first.");
        box.focus();
        for (let i = 0; i < (ctx?.typed?.length || 0); i++) { document.execCommand("delete"); await wait(8); } // rub out the shortcut word
        document.execCommand("insertText", false, fill(v.words, ctx).replace(/\s+/g, " "));
      },
    },
    goto: {
      group: "Chat", label: "Go to a channel", fields: [text("link", "Channel link", "", 120, "Right-click a channel, Copy Link")], words: () => "go to a channel",
      run: (v) => {
        const path = v.link.match(/(?:^|discord\.com)(\/channels\/(?:@me|\d+)(?:\/\d+)?)/)?.[1];
        if (!path) return say("That isn't a channel link. Right-click a channel and pick Copy Link.");
        if (location.pathname === path) return;
        const a = document.querySelector(`a[href="${path}"]`);
        if (a) a.click();
        else { history.pushState(null, "", path); dispatchEvent(new PopStateEvent("popstate")); }
      },
    },
    website: {
      group: "Chat", label: "Open a website", local: true, fields: [text("url", "Website", "https://", 200)], words: (v) => `open ${v.url}`,
      run: (v) => { if (/^https:\/\/[^\s]+\.[^\s]+$/.test(v.url)) window.open(v.url, "_blank", "noopener"); else say("Website links need to start with https://"); },
    },
    // ---- voice ----
    mute: { group: "Voice", label: "Mute my mic", fields: [HOW], words: (v) => `mute my mic${howWords(v)}`, run: (v, ctx) => voiceButton(["Mute", "Unmute"], v, ctx) },
    deafen: { group: "Voice", label: "Deafen me", fields: [HOW], words: (v) => `deafen me${howWords(v)}`, run: (v, ctx) => voiceButton(["Deafen", "Undeafen"], v, ctx) },
    leave: { group: "Voice", label: "Leave the call", fields: [], words: () => "leave the call", run: () => document.querySelector('[aria-label="Disconnect"]')?.click() },
    // ---- alerts ----
    notify: {
      group: "Alerts", label: "Send a Windows notification", fields: [text("words", "Text", "{from}: {message}", 100)], words: (v) => `send a notification saying “${v.words}”`,
      run: (v, ctx) => { const body = fill(v.words, ctx); try { if (Notification.permission !== "granted") throw 0; new Notification("ZiftyCord", { body }); } catch { say(body); } },
    },
    note: {
      group: "Alerts", label: "Show a pop-up note", fields: [text("words", "Note", "Nice one!", 100)], words: (v) => `show “${v.words}”`,
      run: (v, ctx) => {
        document.getElementById("zc-made-note")?.remove();
        const el = layer("left:50%;bottom:96px;padding:13px 22px;border-radius:14px;max-width:420px;background:linear-gradient(100deg,#7d22e8,#2360e0);color:#fff;font:600 16px system-ui;box-shadow:0 12px 40px #000a;transform:translateX(-50%)");
        el.id = "zc-made-note"; el.textContent = fill(v.words, ctx);
        const at = "translateX(-50%) ";
        animate(el, [{ opacity: 0, transform: at + "translateY(20px)" }, { opacity: 1, transform: at, offset: 0.06 }, { opacity: 1, transform: at, offset: 0.92 }, { opacity: 0, transform: at + "translateY(10px)" }], 4000);
      },
    },
    sound: {
      group: "Alerts", label: "Play a sound", fields: [pick("sound", "Sound", Object.keys(SOUNDS))], words: (v) => `play ${v.sound}`,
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
    remind: {
      group: "Alerts", label: "Remind me later", fields: [text("words", "Reminder", "Check on that thing", 100), slide("mins", "In minutes", 1, 120, 10)], words: (v) => `remind me in ${v.mins} min`,
      run: (v, ctx) => { const words = fill(v.words, ctx); say(`I'll remind you in ${v.mins} min.`); setTimeout(() => { Z.thens.notify.run({ words }); Z.thens.sound.run({ sound: "Ding" }); say(words); }, v.mins * 60000); },
    },
    speak: {
      group: "Alerts", label: "Say something out loud", fields: [text("words", "Words", "Message from {from}", 100)], words: (v) => `say “${v.words}” out loud`,
      run: (v, ctx) => { speechSynthesis.cancel(); speechSynthesis.speak(new SpeechSynthesisUtterance(fill(v.words, ctx))); },
    },
    // ---- how Discord looks ----
    look: {
      group: "How Discord looks", label: "Change part of Discord", fields: [pick("part", "Part", Object.keys(PARTS), "Member list"), pick("change", "Change", Object.keys(CHANGES), "Hide", { redraw: true }),
        colour("#8a5bff", { show: (v) => /colour|Outline/.test(v.change) }), slide("size", "Amount", 4, 40, 18, { show: (v) => /Blur|Fade|size|corners/.test(v.change) }), HOW],
      words: (v) => `${{ Hide: "hide", Blur: "blur", Fade: "fade" }[v.change] || "change the " + v.change.toLowerCase() + " of"} the ${v.part.toLowerCase()}${howWords(v)}`,
      run: (v, ctx) => {
        if (v.part === "Whole app" && v.change === "Hide") v = { ...v, change: "Blur", size: 40 }; // never lock yourself out
        const id = `look-${v.part}-${v.change}`;
        const set = (on) => { Z.setStyle(id, on ? `${PARTS[v.part]} { ${CHANGES[v.change](v)}; }` : ""); if (on) lookOwners.set(id, ctx?.id); };
        doHow(v, ctx, () => !!document.getElementById("zc-" + id), set);
        ctx?.api?.onStop(() => { if (lookOwners.get(id) === ctx.id) Z.setStyle(id, ""); });
      },
    },
    widget: {
      group: "How Discord looks", label: "Put text on the screen", fields: [text("words", "Text", "It's {time}", 100), pick("where", "Where", ["Top right", "Top left", "Bottom right", "Bottom left"])], words: (v) => `put “${v.words}” on the screen`,
      run: (v, ctx) => {
        const id = "zc-widget-" + (ctx?.id || "test");
        let el = document.getElementById(id);
        if (el) { el.update(); return; }
        el = document.createElement("div");
        el.id = id;
        const [y, x] = v.where.toLowerCase().split(" ");
        el.style.cssText = `position:fixed;z-index:899;${y}:${y === "top" ? 48 : 88}px;${x}:24px;max-width:280px;padding:9px 15px;border-radius:12px;background:#12101fe8;color:#f0eef8;font:600 14px/1.4 system-ui;font-variant-numeric:tabular-nums;box-shadow:0 6px 24px #0008;pointer-events:none`;
        el.update = () => (el.textContent = fill(v.words, ctx));
        el.update();
        document.documentElement.append(el);
        const t = setInterval(el.update, 1000), end = () => { clearInterval(t); el.remove(); };
        if (ctx?.api) ctx.api.onStop(end); else setTimeout(end, 4000);
      },
    },
    // ---- ZiftyCord ----
    profile: {
      group: "ZiftyCord", label: "Switch profile", fields: [{ key: "name", label: "Profile", type: "profile", default: "" }], words: (v) => (v.name ? `switch to ${v.name}` : "switch profile"),
      run: (v) => { const p = Z.settings.profiles.find((x) => x.name === v.name); if (p && !Z.isCurrent(p)) Z.useSetup(Z.profileSetup(p)); },
    },
    plugin: {
      group: "ZiftyCord", label: "Switch a plugin", fields: [{ key: "id", label: "Plugin", type: "plugin", default: "streamer-blur" }, pick("how", "Do what", ["On", "Off", "Flip"], "Flip")], words: (v) => `${v.how === "Flip" ? "flip" : "turn " + v.how.toLowerCase()} ${Z.plugins.find((p) => p.id === v.id)?.name || "a plugin"}`,
      run: (v) => { const p = Z.plugins.find((x) => x.id === v.id && !x.made); if (p) Z.toggle(p, v.how === "Flip" ? !Z.settings.enabled[p.id] : v.how === "On"); },
    },
    // Not on the menu any more, but old plugins still use them
    confetti: {
      old: true, label: "Shoot confetti", fields: [slide("amount", "Amount", 20, 120, 70)], words: () => "shoot confetti",
      run: (v) => {
        for (let i = 0; i < v.amount && room(); i++) {
          const el = layer(`left:50%;top:60%;width:${rand(6, 12)}px;height:${rand(6, 14)}px;border-radius:2px;background:hsl(${rand(0, 360)} 95% 62%)`);
          const x = rand(-innerWidth / 2, innerWidth / 2), up = rand(-innerHeight * 0.6, -60);
          animate(el, [{ transform: "none" }, { transform: `translate(${x * 0.7}px, ${up}px) rotate(${rand(0, 500)}deg)`, offset: 0.4, easing: "ease-in" }, { transform: `translate(${x}px, ${innerHeight * 0.5}px) rotate(${rand(500, 1400)}deg)` }], rand(1600, 2800), { easing: "ease-out" });
        }
      },
    },
    rain: {
      old: true, label: "Rain emojis", fields: [text("emoji", "Emoji", "🔥", 8)], words: (v) => `rain ${v.emoji}`,
      run: (v) => {
        for (let i = 0; i < 36 && room(); i++) {
          const el = layer(`left:${rand(0, 98)}%;top:-60px;font-size:${rand(22, 46)}px`);
          el.textContent = v.emoji;
          animate(el, [{ transform: "none" }, { transform: `translateY(${innerHeight + 120}px) rotate(${rand(-200, 200)}deg)` }], rand(1500, 3200), { delay: rand(0, 900), easing: "ease-in" });
        }
      },
    },
    big: {
      old: true, label: "Show giant text", fields: [text("words", "Text", "GG!", 24), colour("#b36bff")], words: (v) => `show giant “${v.words}”`,
      run: (v) => {
        const el = layer(`inset:0;display:grid;place-items:center;text-align:center;font:900 min(15vw,180px)/1 system-ui;letter-spacing:-.04em;color:${v.colour};text-shadow:0 8px 50px #000`);
        el.textContent = v.words;
        animate(el, [{ opacity: 0, scale: 0.3 }, { opacity: 1, scale: 1.1, offset: 0.15 }, { opacity: 1, scale: 1, offset: 0.75 }, { opacity: 0, scale: 1.3 }], 1900);
      },
    },
    shake: {
      old: true, label: "Shake the screen", fields: [], words: () => "shake the screen",
      run: () => (document.getElementById("app-mount") || document.body).animate(Array.from({ length: 9 }, (_, i) => ({ transform: i === 8 ? "none" : `translate(${rand(-9, 9)}px, ${rand(-7, 7)}px)` })), 420),
    },
    glow: {
      old: true, label: "Glow the screen edges", fields: [colour("#8a5bff")], words: () => "glow the screen edges",
      run: (v) => animate(layer(`inset:0;box-shadow:inset 0 0 160px 20px ${v.colour}`), [{ opacity: 0 }, { opacity: 1, offset: 0.3 }, { opacity: 0 }], 1800),
    },
    accent: {
      old: true, label: "Change my accent colour", fields: [colour("#ff5fa8")], words: () => "change the accent colour",
      run: (v) => { Object.assign(Z.settings.theme, { accent: v.colour, on: true }); Z.applyTheme(); Z.save(); },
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
    const only = Z.cleanBlock(Z.ifs, m?.only);
    return { name: String(m.name || "").trim().slice(0, 30) || "My plugin", when, ...(only && { only }), then };
  };

  Z.describeMade = (m) => `When ${Z.whens[m.when.type].words(m.when.values)}${m.only ? ` (only if ${Z.ifs[m.only.type].words(m.only.values)})` : ""}, ${m.then.map((b) => Z.thens[b.type].words(b.values)).join(", then ")}.`;
  Z.runThens = (m, ctx) => {
    for (const b of m.then) try {
      const then = Z.thens[b.type];
      if (ctx?.message && !ctx.fresh && !then.quiet) continue; // old messages can be hidden or highlighted, but don't set off alarms
      const r = then.run(b.values, ctx);
      r?.catch?.((err) => console.error("[Ziftycord] made plugin:", err));
    } catch (err) { console.error("[Ziftycord] made plugin:", err); }
  };

  // Everything a THEN needs to know about what just happened.
  const overs = {};
  Z.context = (id, api, what) => {
    if (!what?.message || what.fresh) counts[id] = (counts[id] || 0) + 1;
    return { ...(what?.constructor === Object ? what : {}), id, api, onOver: (fn) => (overs[id] ??= []).push(fn) };
  };
  Z.over = (id) => { for (const fn of (overs[id] || []).splice(0)) fn(); };

  // Turns a made plugin into a real one on the Plugins page.
  const register = (m) => Z.plugin({
    id: m.id, name: m.name, category: "Made", description: Z.describeMade(m), made: true,
    start: (api) => {
      let last = 0;
      Z.whens[m.when.type].start(api, m.when.values, (what) => {
        const oldMessage = what?.message && !what.fresh;
        if (m.only && !Z.ifs[m.only.type].test(m.only.values)) return;
        if (!oldMessage && m.then.some((b) => !Z.thens[b.type].quiet)) { // don't let noisy things spam you
          const gap = what?.message ? 1000 : 250;
          if (Date.now() - last < gap) { Z.runThens({ then: m.then.filter((b) => Z.thens[b.type].quiet) }, Z.context(m.id, api, what)); return; }
          last = Date.now();
        }
        Z.runThens(m, Z.context(m.id, api, what));
      }, m.id, () => Z.over(m.id));
      api.onStop(() => { delete overs[m.id]; });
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

  Z.makePluginCode = (m) => {
    if (m.then.some((b) => Z.thens[b.type].local)) throw new Error("Plugins that open websites can't be shared, so nobody can trick people into opening bad links.");
    return Z.packCode("ZCP1-", { n: m.name, ...(m.only && { o: [m.only.type, m.only.values] }), w: [m.when.type, m.when.values], t: m.then.map((b) => [b.type, b.values]) });
  };
  Z.readPluginCode = async (words) => {
    const d = await Z.unpackCode("ZCP1-", words, "That isn't a plugin code. They start with ZCP1-");
    const block = (b) => (Array.isArray(b) ? { type: b[0], values: b[1] } : null);
    const m = Z.cleanMade({ name: d?.n, when: block(d?.w), only: block(d?.o), then: (Array.isArray(d?.t) ? d.t.map(block) : []).filter((b) => b && !(Object.hasOwn(Z.thens, b.type) && Z.thens[b.type].local)) });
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
    Ziftycord.whens.${m.when.type}.start(api, ${js(m.when.values)}, (what) => {
      const ctx = Ziftycord.context(this.id, api, what);
${m.only ? `\n      // ONLY IF ${comment(Z.ifs[m.only.type].words(m.only.values))}\n      if (!Ziftycord.ifs.${m.only.type}.test(${js(m.only.values)})) return;\n` : ""}${m.then.map((b) => `\n      // THEN ${comment(Z.thens[b.type].words(b.values))}\n${!Z.thens[b.type].quiet && ["message", "kind", "ping"].includes(m.when.type) ? "      if (ctx.fresh) " : "      "}Ziftycord.thens.${b.type}.run(${js(b.values)}, ctx);`).join("\n")}
    }, this.id, () => Ziftycord.over(this.id));
  },
});
`;
  };
}
