// pack-new.js - Sound packs, Keep deleted messages, and the featured list.

// One of these is shown at the top of the Plugins page each day. Add any plugin's id!
Ziftycord.featured = ["delete-for-me", "dm-folders", "speaking-glow", "sound-pack", "keep-deleted", "pet", "bubbles", "confetti", "sakura", "rainbow-names", "glass", "fireflies"];

// ---------------- Sound packs ----------------
{
  // Each sound is a list of notes: [pitch, pitch at the end, seconds, loudness, shape, delay]
  const PACKS = {
    "Thocky keyboard": { type: [[190, 90, 0.06, 0.5, "triangle"]], enter: [[140, 60, 0.1, 0.6, "triangle"]], delete: [[230, 120, 0.06, 0.4, "triangle"]], click: [[300, 150, 0.04, 0.4, "triangle"]] },
    Bubbles: { type: [[420, 900, 0.07, 0.3, "sine"]], enter: [[300, 1200, 0.16, 0.35, "sine"]], delete: [[900, 350, 0.08, 0.3, "sine"]], click: [[600, 1100, 0.05, 0.3, "sine"]] },
    Arcade: { type: [[520, 520, 0.04, 0.1, "square"]], enter: [[520, 520, 0.07, 0.12, "square"], [780, 780, 0.12, 0.12, "square", 0.07]], delete: [[260, 130, 0.08, 0.12, "square"]], click: [[880, 880, 0.04, 0.1, "square"]] },
    Typewriter: { type: [[2100, 700, 0.025, 0.25, "sawtooth"]], enter: [[1900, 1900, 0.4, 0.25, "sine"]], delete: [[1200, 500, 0.03, 0.25, "sawtooth"]], click: [[2600, 1500, 0.02, 0.2, "sawtooth"]] },
    Piano: { type: "scale", enter: [[262, 262, 0.5, 0.25, "triangle"], [330, 330, 0.5, 0.25, "triangle"], [392, 392, 0.5, 0.25, "triangle"]], delete: [[196, 196, 0.3, 0.3, "triangle"]], click: [[523, 523, 0.2, 0.25, "triangle"]] },
  };
  const SCALE = [262, 294, 330, 392, 440, 523, 587, 659];

  Ziftycord.plugin({
    id: "sound-pack",
    name: "Sound packs",
    category: "Tools",
    description: "Sounds for typing, clicking, sending and deleting. Add your own too!",
    options: [
      { key: "pack", label: "Pack", type: "select", default: "Thocky keyboard", choices: [...Object.keys(PACKS), "My own sounds"] },
      { key: "volume", label: "Volume", type: "range", min: 5, max: 100, default: 40 },
      { key: "folder", label: "Your sounds: name them type, click, enter or delete (mp3, wav or ogg), then reload Discord", type: "button", text: "Open folder", run: () => ZiftycordNative.open("sounds") },
    ],
    start(api) {
      const audio = new AudioContext(), volume = audio.createGain();
      volume.gain.value = api.option("volume") / 100;
      volume.connect(audio.destination);
      api.onStop(() => audio.close());

      const mine = {};
      for (const [name, data] of Object.entries(ZiftycordNative.sounds || {})) {
        const bytes = Uint8Array.from(atob(data), (c) => c.charCodeAt(0));
        audio.decodeAudioData(bytes.buffer).then((s) => (mine[name] = s), () => console.warn("[Ziftycord] can't play sound", name));
      }

      const play = (name) => {
        audio.resume();
        const pack = PACKS[api.option("pack")];
        if (!pack) {
          if (!mine[name]) return;
          const s = audio.createBufferSource();
          s.buffer = mine[name]; s.connect(volume); s.start();
          return;
        }
        const pitch = SCALE[Math.floor(Math.random() * SCALE.length)];
        const notes = pack[name] === "scale" ? [[pitch, pitch, 0.3, 0.3, "triangle"]] : pack[name];
        for (const [from, to, secs, loud, shape, delay = 0] of notes) {
          const o = audio.createOscillator(), g = audio.createGain(), at = audio.currentTime + delay;
          o.type = shape;
          o.frequency.setValueAtTime(from * (0.96 + Math.random() * 0.08), at);
          o.frequency.exponentialRampToValueAtTime(to, at + secs);
          g.gain.setValueAtTime(loud, at);
          g.gain.exponentialRampToValueAtTime(0.0001, at + secs);
          o.connect(g).connect(volume); o.start(at); o.stop(at + secs);
        }
      };

      api.on("keydown", (e) => {
        if (!e.target.closest?.('[data-slate-editor="true"], input, textarea')) return;
        if (e.key === "Enter") play("enter");
        else if (e.key === "Backspace" || e.key === "Delete") play("delete");
        else if (e.key.length === 1) play("type");
      });
      api.on("mousedown", (e) => { if (e.button === 0) play("click"); });
    },
  });
}

// ---------------- Keep deleted messages ----------------
// Keeps a red copy of a message that disappears while you're looking at it. The copies
// only live on your screen: nothing is saved, and they go when you change channel.
Ziftycord.plugin({
  id: "keep-deleted",
  name: "Keep deleted messages",
  category: "Chat",
  description: "Deleted messages turn red instead of vanishing. Right-click one to remove it.",
  start(api) {
    api.addCSS(`
      .zc-deleted { list-style: none; background: #ff38481f !important; box-shadow: inset 3px 0 #ff4d5e; }
      .zc-deleted, .zc-deleted * { color: #ff6b78 !important; }
      .zc-deleted img, .zc-deleted video { opacity: .55; }
      .zc-deleted [class*="buttonContainer"] { display: none !important; }
      #zc-deleted-menu { position: fixed; z-index: 9999; padding: 10px 16px; border: 1px solid #ffffff24; border-radius: 8px; background: #1b1a22; color: #ff7d8a; font: 600 14px system-ui; cursor: pointer; box-shadow: 0 8px 26px #000a; }
      #zc-deleted-menu:hover { background: #2a2833; }
    `);
    const ISMSG = 'li[id^="chat-messages-"]';
    const words = (li) => li.querySelector('[id^="message-content-"]')?.textContent || "";
    let place = location.pathname;
    let gone = []; // messages that just vanished
    let fresh = []; // messages that just appeared
    let timer = null;

    const clear = () => document.querySelectorAll(".zc-deleted").forEach((el) => el.remove());
    const menu = () => document.getElementById("zc-deleted-menu")?.remove();

    function sort() {
      timer = null;
      const batch = gone, added = fresh;
      gone = []; fresh = [];
      if (location.pathname !== place) { place = location.pathname; clear(); return; }
      // Lots at once means Discord is tidying away old messages, not someone deleting them.
      if (batch.length > 3) return;
      for (const m of batch) {
        if (document.getElementById(m.li.id)) continue; // it came straight back
        if (added.some((li) => words(li) === m.text)) continue; // your own message finishing sending
        if (!m.list.isConnected) continue;
        if (Ziftycord.running.has("delete-for-me") && Ziftycord.settings.hidden.includes(m.li.id.replace("chat-messages-", ""))) continue; // you already got rid of it
        const copy = m.li.cloneNode(true);
        copy.removeAttribute("id");
        copy.querySelectorAll("[id]").forEach((el) => el.removeAttribute("id"));
        copy.className += " zc-deleted";
        copy.title = "Deleted message. Right-click to remove it.";
        if (m.next?.parentNode === m.list) m.list.insertBefore(copy, m.next);
        else if (m.before?.parentNode === m.list) m.before.after(copy);
      }
    }

    const observer = new MutationObserver((changes) => {
      for (const c of changes) {
        for (const el of c.addedNodes) if (el.nodeName === "LI" && el.matches(ISMSG)) fresh.push(el);
        for (const el of c.removedNodes) {
          // Only real messages, with another message still above them
          if (el.nodeName === "LI" && el.matches(ISMSG) && c.previousSibling) gone.push({ li: el, text: words(el), list: c.target, before: c.previousSibling, next: c.nextSibling });
        }
      }
      if (location.pathname !== place || gone.length || fresh.length) timer ??= setTimeout(sort, 350);
    });
    observer.observe(document.body, { childList: true, subtree: true });

    api.on("contextmenu", (e) => {
      menu();
      const copy = e.target.closest?.(".zc-deleted");
      if (!copy) return;
      e.preventDefault();
      e.stopImmediatePropagation();
      const b = document.createElement("button");
      b.id = "zc-deleted-menu";
      b.textContent = "Remove message";
      b.style.left = Math.min(e.clientX, innerWidth - 170) + "px";
      b.style.top = Math.min(e.clientY, innerHeight - 50) + "px";
      b.onclick = () => { copy.remove(); menu(); };
      document.documentElement.append(b);
    });
    api.on("mousedown", (e) => { if (e.target.id !== "zc-deleted-menu") menu(); });
    api.onStop(() => { observer.disconnect(); clearTimeout(timer); clear(); menu(); });
  },
});

// ---------------- Speaking glow ----------------
{
  // Discord adds these to whoever is talking: small avatars in the channel list, and big tiles in a call
  const SMALL = '[class*="avatarSpeaking"]', TILE = '[class*="speaking_"]:not([class*="username"])';
  Ziftycord.cssPlugin("speaking-glow", "Speaking glow", "Chat", "An animated ring around whoever's talking in voice.", (o) => {
    const a = o("a"), b = o("b"), s = +o("size"), secs = 2.2 - o("speed") * 0.18;
    const ring = (c, w, glow) => `0 0 0 ${w}px ${c}, 0 0 ${glow}px ${w}px ${c}`;
    const inside = (c, w, glow) => `inset 0 0 0 ${w}px ${c}, inset 0 0 ${glow}px ${c}`;
    return `
      @keyframes zc-speak { from { box-shadow: ${ring(a, s * 0.4, s)}; } to { box-shadow: ${ring(b, s * 0.7, s * 3)}; } }
      @keyframes zc-speak-tile { from { box-shadow: ${inside(a, s, s * 3)}; } to { box-shadow: ${inside(b, s * 1.6, s * 8)}; } }
      ${SMALL} { border-radius: 50% !important; box-shadow: ${ring(a, s * 0.5, s * 2)}; animation: zc-speak ${secs}s ease-in-out infinite alternate !important; }
      ${TILE} { box-shadow: ${inside(a, s, s * 4)}; animation: zc-speak-tile ${secs}s ease-in-out infinite alternate !important; }
      [class*="usernameSpeaking"] { color: ${b} !important; text-shadow: 0 0 10px ${a}; }
    `;
  }, [
    { key: "a", label: "First colour", type: "color", default: "#a02bff" },
    { key: "b", label: "Second colour", type: "color", default: "#2aa8ff" },
    { key: "size", label: "Size", type: "range", min: 2, max: 10, default: 4 },
    { key: "speed", label: "Speed", type: "range", min: 1, max: 10, default: 7 },
  ]);
}
