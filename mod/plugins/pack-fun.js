// pack-fun.js - effects drawn on top of Discord, and handy tools.
{
  const add = (id, name, category, description, start, options) => Ziftycord.plugin({ id, name, category, description, start, options });
  const rand = (a, b) => a + Math.random() * (b - a);
  const slider = (key, label, min, max, def) => [{ key, label, type: "range", min, max, default: def }];

  // A see-through canvas over Discord. draw(ctx, width, height, time) runs every frame.
  function canvas(api, draw) {
    const el = api.addElement(document.createElement("canvas")), ctx = el.getContext("2d");
    el.style.cssText = "position:fixed;inset:0;z-index:9995;pointer-events:none";
    const size = () => { el.width = innerWidth; el.height = innerHeight; };
    size();
    api.on("resize", size);
    let frame;
    const loop = (t) => { ctx.clearRect(0, 0, el.width, el.height); draw(ctx, el.width, el.height, t); frame = requestAnimationFrame(loop); };
    frame = requestAnimationFrame(loop);
    api.onStop(() => cancelAnimationFrame(frame));
  }

  // Things that drift across the screen forever.
  const drift = (make, move, paint) => (api) => {
    const bits = Array.from({ length: +api.option("n") }, () => make(innerWidth, innerHeight));
    canvas(api, (ctx, w, h, t) => {
      for (const b of bits) {
        move(b, w, h, t);
        ctx.globalAlpha = b.a ?? 1;
        paint(ctx, b);
      }
      ctx.globalAlpha = 1;
    });
  };
  const dot = (ctx, b) => { ctx.fillStyle = b.c; ctx.beginPath(); ctx.arc(b.x, b.y, b.r, 0, 7); ctx.fill(); };
  const fall = (b, w, h) => { b.y += b.v; b.x += Math.sin(b.y / 60 + b.p) * 0.6; if (b.y > h + 30) { b.y = -30; b.x = rand(0, w); } };
  const rise = (b, w, h) => { b.y -= b.v; b.x += Math.sin(b.y / 50 + b.p) * 0.5; if (b.y < -30) { b.y = h + 30; b.x = rand(0, w); } };
  const emoji = (ctx, b) => { ctx.font = b.r * 6 + "px sans-serif"; ctx.fillText(b.c, b.x, b.y); };
  const bit = (more) => (w, h) => ({ x: rand(0, w), y: rand(0, h), p: rand(0, 7), v: rand(0.4, 1.6), r: rand(1.5, 4), a: rand(0.4, 0.9), c: "#fff", ...more?.() });
  const amount = (n) => slider("n", "Amount", 5, 200, n);

  add("snow", "Snow", "Fun", "It snows on Discord.", drift(bit(), fall, dot), amount(90));
  add("sakura", "Cherry blossom", "Fun", "Petals drift down.", drift(bit(() => ({ c: "🌸", r: rand(1.8, 3.5) })), fall, emoji), amount(25));
  add("leaves", "Autumn leaves", "Fun", "Leaves fall down.", drift(bit(() => ({ c: ["🍂", "🍁", "🍃"][rand(0, 3) | 0], r: rand(2, 4) })), fall, emoji), amount(25));
  add("bubbles-up", "Bubbles", "Fun", "Bubbles float up.", drift(bit(() => ({ r: rand(4, 16), a: 0.5 })), rise, (ctx, b) => { ctx.strokeStyle = "#9fdcff"; ctx.beginPath(); ctx.arc(b.x, b.y, b.r, 0, 7); ctx.stroke(); }), amount(40));
  add("embers", "Embers", "Fun", "Glowing sparks rise up.", drift(bit(() => ({ c: `hsl(${rand(10, 45)} 100% 60%)`, r: rand(1, 2.6) })), rise, dot), amount(70));
  add("hearts", "Hearts", "Fun", "Hearts float up.", drift(bit(() => ({ c: "💜", r: rand(2, 4) })), rise, emoji), amount(20));
  add("fireflies", "Fireflies", "Fun", "Little lights wander about.", drift(bit(() => ({ c: "#d8ff6b", r: rand(1.5, 3) })), (b, w, h, t) => { b.x = (b.x + Math.cos(t / 900 + b.p) + w) % w; b.y = (b.y + Math.sin(t / 700 + b.p * 2) + h) % h; b.a = 0.5 + Math.sin(t / 400 + b.p) / 2; }, dot), amount(40));
  add("stars", "Shooting through space", "Fun", "Stars fly past.", drift(bit(() => ({ v: rand(2, 8), r: rand(0.6, 1.6) })), (b, w, h) => { b.x -= b.v; if (b.x < 0) { b.x = w; b.y = rand(0, h); } }, (ctx, b) => { ctx.fillStyle = "#fff"; ctx.fillRect(b.x, b.y, b.v * 3, b.r); }), amount(80));
  add("rain", "Rain", "Fun", "It rains on Discord.", drift(bit(() => ({ v: rand(9, 16), a: 0.4 })), (b, w, h) => { b.y += b.v; if (b.y > h) { b.y = -20; b.x = rand(0, w); } }, (ctx, b) => { ctx.fillStyle = "#8fc7ff"; ctx.fillRect(b.x, b.y, 1.4, b.v); }), amount(120));

  add("matrix", "Digital rain", "Fun", "Green code rains down.", (api) => {
    const drops = [];
    canvas(api, (ctx, w, h) => {
      ctx.font = "15px Consolas";
      for (let i = 0; i * 18 < w; i++) {
        drops[i] = (drops[i] ?? rand(-60, 0)) + 0.25;
        for (let k = 0; k < 14; k++) {
          ctx.fillStyle = `rgba(70,255,130,${0.4 - k * 0.028})`;
          ctx.fillText(String.fromCharCode(0x30a0 + ((i * 7 + Math.floor(drops[i] - k) * 13) % 90 + 90) % 90), i * 18, (Math.floor(drops[i]) - k) * 18);
        }
        if (drops[i] * 18 > h + 260) drops[i] = rand(-40, 0);
      }
    });
  });

  // Little bursts that fly out and fade.
  function burster(api) {
    let bits = [];
    canvas(api, (ctx) => {
      bits = bits.filter((b) => (b.life -= 0.02) > 0);
      for (const b of bits) { b.x += b.vx; b.y += b.vy; b.vy += b.g; ctx.globalAlpha = Math.min(1, b.life); ctx.fillStyle = b.c; ctx.fillRect(b.x, b.y, b.s, b.s); }
      ctx.globalAlpha = 1;
    });
    return (x, y, n, power, g = 0.18) => { for (let i = 0; i < n; i++) bits.push({ x, y, g, vx: rand(-power, power), vy: rand(-power, power), s: rand(3, 7), life: 1, c: `hsl(${rand(0, 360)} 95% 62%)` }); };
  }
  add("confetti", "Click confetti", "Fun", "Confetti wherever you click.", (api) => { const go = burster(api); api.on("click", (e) => go(e.clientX, e.clientY, 34, 6)); });
  add("trail", "Mouse trail", "Fun", "Rainbow sparks follow your mouse.", (api) => { const go = burster(api); api.on("mousemove", (e) => go(e.clientX, e.clientY, 2, 1, 0.03)); });
  add("type-sparks", "Typing sparks", "Fun", "Sparks fly as you type.", (api) => {
    const go = burster(api);
    api.on("keydown", (e) => { const r = e.key.length === 1 && e.target.closest?.('[data-slate-editor="true"]')?.getBoundingClientRect(); if (r) go(rand(r.left, r.left + 320), r.top + 10, 10, 4); });
  });
  add("shake", "Typing shake", "Fun", "The screen shakes as you type.", (api) => {
    const app = document.getElementById("app-mount") || document.body;
    api.on("keydown", (e) => { if (e.key.length === 1 && e.target.closest?.('[data-slate-editor="true"]')) app.animate([{ transform: `translate(${rand(-4, 4)}px, ${rand(-3, 3)}px)` }, { transform: "none" }], 90); });
  });
  add("dvd", "Bouncing logo", "Fun", "A bouncing word. Will it hit the corner?", (api) => {
    const b = { x: 100, y: 100, dx: 2, dy: 2, hue: 0 };
    canvas(api, (ctx, w, h) => {
      ctx.font = "800 34px system-ui";
      const word = api.option("word"), wide = ctx.measureText(word).width;
      b.x += b.dx; b.y += b.dy;
      if (b.x < 0 || b.x + wide > w) { b.dx = b.x < 0 ? 2 : -2; b.hue += 70; }
      if (b.y < 30 || b.y > h) { b.dy = b.y < 30 ? 2 : -2; b.hue += 70; }
      ctx.fillStyle = `hsl(${b.hue} 90% 65%)`;
      ctx.fillText(word, b.x, b.y);
    });
  }, [{ key: "word", label: "Word", default: "ZIFTY" }]);
  add("pet", "Desktop pet", "Fun", "A pet chases your mouse.", (api) => {
    const pet = { x: 60, y: innerHeight - 60 }, mouse = { x: 300, y: 300 };
    api.on("mousemove", (e) => { mouse.x = e.clientX; mouse.y = e.clientY; });
    canvas(api, (ctx, w, h, t) => {
      const dx = mouse.x - pet.x, dy = mouse.y - pet.y, far = Math.hypot(dx, dy), moving = far > 50;
      if (moving) { pet.x += (dx / far) * 3; pet.y += (dy / far) * 3; }
      ctx.save(); ctx.translate(pet.x, pet.y + (moving ? Math.abs(Math.sin(t / 90)) * -8 : 0)); if (dx > 0) ctx.scale(-1, 1);
      ctx.font = "34px sans-serif"; ctx.textAlign = "center"; ctx.fillText(api.option("pet"), 0, 0); ctx.restore();
    });
  }, [{ key: "pet", label: "Pet", type: "select", default: "🐈", choices: ["🐈", "🐕", "🦆", "🐢", "🦖", "🐌", "🦀"] }]);
  add("disco", "Disco lights", "Fun", "Slow coloured lights sweep the screen.", (api) => canvas(api, (ctx, w, h, t) => {
    for (let i = 0; i < 4; i++) {
      const x = w / 2 + Math.cos(t / 2600 + i * 1.6) * w / 2, y = h / 2 + Math.sin(t / 2100 + i * 2) * h / 2, g = ctx.createRadialGradient(x, y, 0, x, y, 380);
      g.addColorStop(0, `hsla(${(t / 60 + i * 90) % 360} 100% 60% / .22)`); g.addColorStop(1, "transparent");
      ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
    }
  }));

  // ---------------- Tools ----------------
  // A little label in a corner that you can drag around.
  function label(api, corner) {
    const el = api.addElement(document.createElement("div"));
    el.style.cssText = `position:fixed;${corner};z-index:9994;padding:6px 12px;border-radius:10px;background:#15151bea;color:#f1f1f5;font:600 13px system-ui;font-variant-numeric:tabular-nums;box-shadow:0 4px 14px #0006;cursor:grab;user-select:none`;
    let grab = null;
    el.addEventListener("mousedown", (e) => { const r = el.getBoundingClientRect(); grab = { x: e.clientX - r.left, y: e.clientY - r.top }; });
    api.on("mousemove", (e) => { if (grab) Object.assign(el.style, { left: e.clientX - grab.x + "px", top: e.clientY - grab.y + "px", right: "auto", bottom: "auto" }); });
    api.on("mouseup", () => (grab = null));
    return el;
  }
  const clock = (s) => [s / 3600, (s / 60) % 60, s % 60].map((n) => String(Math.floor(n)).padStart(2, "0")).join(":");
  const typed = () => document.querySelector('[data-slate-editor="true"]')?.innerText.replace(/﻿/g, "").trim() || "";
  const beep = (pitch, secs = 0.08, loud = 0.05) => {
    const ac = (beep.ac ??= new AudioContext()), o = ac.createOscillator(), g = ac.createGain();
    o.frequency.value = pitch; g.gain.setValueAtTime(loud, ac.currentTime); g.gain.exponentialRampToValueAtTime(0.0001, ac.currentTime + secs);
    o.connect(g).connect(ac.destination); o.start(); o.stop(ac.currentTime + secs);
  };
  let toastTimer;
  const toast = (text) => {
    let el = document.getElementById("zc-toast");
    if (!el) { el = document.createElement("div"); el.id = "zc-toast"; el.setAttribute("role", "status"); document.documentElement.append(el); }
    el.style.cssText = "position:fixed;left:50%;bottom:90px;translate:-50% 0;z-index:9999;padding:10px 18px;border-radius:12px;background:#15151b;color:#fff;font:600 14px system-ui;box-shadow:0 8px 30px #0009;pointer-events:none";
    el.textContent = text;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.remove(), 2500);
  };

  add("word-count", "Word counter", "Tools", "Counts words and letters as you type.", (api) => { const el = label(api, "right:24px;bottom:84px"); api.every(250, () => { const t = typed(); el.style.display = t ? "" : "none"; el.textContent = `${t.split(/\s+/).filter(Boolean).length} words, ${t.length} letters`; }); });
  add("wpm", "Typing speed", "Tools", "Shows your words per minute.", (api) => {
    const el = label(api, "right:24px;bottom:124px"); let keys = [];
    api.on("keydown", (e) => { if (e.key.length === 1 && e.target.closest?.('[data-slate-editor="true"]')) keys.push(Date.now()); });
    api.every(500, () => { keys = keys.filter((k) => k > Date.now() - 10000); const secs = Math.max(2, (Date.now() - keys[0]) / 1000); el.style.display = keys.length > 3 ? "" : "none"; el.textContent = Math.round(keys.length / 5 / (secs / 60)) + " WPM"; });
  });
  add("session", "Session timer", "Tools", "How long you've had Discord open.", (api) => { const el = label(api, "left:24px;top:44px"), from = performance.timeOrigin; const tick = () => (el.textContent = "Open for " + clock((Date.now() - from) / 1000)); tick(); api.every(1000, tick); });
  add("stopwatch", "Stopwatch", "Tools", "Double-click it to start and stop.", (api) => { const el = label(api, "right:24px;top:84px"); let total = 0, from = 0; el.title = "Double-click to start or stop"; el.addEventListener("dblclick", () => { if (from) { total = 0; from = 0; } else from = Date.now(); }); api.every(200, () => (el.textContent = "⏱ " + clock((total + (from ? Date.now() - from : 0)) / 1000))); });
  add("fps", "FPS counter", "Tools", "Shows how smoothly Discord is running.", (api) => { const el = label(api, "right:24px;top:44px"); let n = 0; canvas(api, () => n++); api.every(1000, () => { el.textContent = n + " FPS"; n = 0; }); });
  add("notes", "Sticky note", "Tools", "A note that stays on screen. Type it in the box below.", (api) => { const el = label(api, "right:24px;top:130px"); el.style.background = "#ffe27a"; el.style.color = "#2b2400"; el.style.maxWidth = "220px"; el.style.whiteSpace = "pre-wrap"; el.textContent = api.option("text"); }, [{ key: "text", label: "Note", default: "Don't forget!" }]);
  add("type-sound", "Keyboard sounds", "Tools", "Clicky sounds as you type.", (api) => api.on("keydown", (e) => { if (e.target.closest?.('[data-slate-editor="true"]')) beep(e.key === "Enter" ? 320 : rand(700, 900), 0.04, 0.03); }));
  add("break", "Break reminder", "Tools", "Tells you to take a break.", (api) => api.every(+api.option("mins") * 60000, () => { toast("Time for a break! Stretch and get a drink."); beep(660, 0.4); }), slider("mins", "Every (minutes)", 10, 120, 45));
  add("mute-words", "Mute words", "Tools", "Blurs messages with words you don't want to see.", (api) => {
    const words = api.option("words").toLowerCase().split(",").map((w) => w.trim()).filter(Boolean);
    api.addCSS(`.zc-muted { filter: blur(7px); transition: filter .15s; } .zc-muted:hover { filter: none; }`);
    api.onPageChange(() => { for (const m of document.querySelectorAll('[id^="message-content-"]')) m.classList.toggle("zc-muted", words.some((w) => m.textContent.toLowerCase().includes(w))); });
    api.onStop(() => document.querySelectorAll(".zc-muted").forEach((m) => m.classList.remove("zc-muted")));
  }, [{ key: "words", label: "Words", default: "spoiler, leak" }]);
  add("calm-caps", "Calm down caps", "Tools", "TURNS SHOUTING into normal text.", (api) => { api.addCSS(".zc-calm { text-transform: lowercase !important; }"); api.onMessage((m) => { const t = m.textContent.replace(/[^a-z]/gi, ""); if (t.length > 7 && t === t.toUpperCase()) { m.classList.add("zc-calm"); api.onStop(() => m.classList.remove("zc-calm")); } }); });
  add("safe-links", "Link checker", "Tools", "Marks links in chat that aren't secure or look odd.", (api) => {
    api.addCSS('.zc-risky { outline: 2px dashed #ff5f5f; outline-offset: 2px; border-radius: 3px; } .zc-risky::after { content: " ⚠ check this link"; font-size: 12px; color: #ff8a8a; }');
    api.onMessage((m) => { for (const a of m.querySelectorAll("a[href]")) if (/^http:/.test(a.href) || /xn--|@/.test(a.hostname) || (/(d[il1]sc[o0]r[dcl]|st[e3]am|r[o0]bl[o0]x)/i.test(a.hostname) && !/(^|\.)(discord\.(com|gg|gift|new|dev)|discordapp\.(com|net)|steampowered\.com|steamcommunity\.com|roblox\.com)$/i.test(a.hostname))) { a.classList.add("zc-risky"); api.onStop(() => a.classList.remove("zc-risky")); } });
  });
  add("boss-key", "Boss key", "Tools", "Press Alt+B to hide Discord behind a blank page.", (api) => {
    const el = api.addElement(document.createElement("div"));
    el.style.cssText = "position:fixed;inset:0;z-index:99999;background:#fff;display:none";
    api.on("keydown", (e) => { if (e.altKey && e.code === "KeyB") { e.preventDefault(); e.stopImmediatePropagation(); el.style.display = el.style.display === "none" ? "block" : "none"; } });
  });
  add("read-aloud", "Read aloud", "Tools", "Alt+click a message to hear it.", (api) => { api.on("click", (e) => { const m = e.altKey && e.target.closest?.('li[id^="chat-messages-"]')?.querySelector('[id^="message-content-"]'); if (m) { e.preventDefault(); e.stopPropagation(); speechSynthesis.cancel(); speechSynthesis.speak(new SpeechSynthesisUtterance(m.textContent)); } }); api.onStop(() => speechSynthesis.cancel()); });
  add("quick-copy", "Quick copy", "Tools", "Ctrl+click a message to copy its text.", (api) => api.on("click", (e) => { const m = e.ctrlKey && !e.target.closest?.("a") && e.target.closest?.('li[id^="chat-messages-"]')?.querySelector('[id^="message-content-"]'); if (m) { e.preventDefault(); e.stopPropagation(); navigator.clipboard.writeText(m.innerText).then(() => toast("Copied!"), () => toast("Couldn't copy that")); } }));
  add("dice", "Dice roller", "Tools", "Press Alt+D to roll a dice.", (api) => api.on("keydown", (e) => { if (e.altKey && e.code === "KeyD") { e.preventDefault(); e.stopImmediatePropagation(); toast("🎲 You rolled a " + (1 + Math.floor(Math.random() * +api.option("sides")))); } }), slider("sides", "Sides", 2, 100, 6));
  add("ruler", "Reading ruler", "Tools", "A bar follows your mouse to help you read.", (api) => { const el = api.addElement(document.createElement("div")); el.style.cssText = "position:fixed;left:0;right:0;height:34px;z-index:9993;pointer-events:none;background:#ffe27a22;border-block:1px solid #ffe27a66"; api.on("mousemove", (e) => (el.style.top = e.clientY - 17 + "px")); });
  add("ping-sound", "Name alert", "Tools", "Plays a sound when someone says your word.", (api) => { let ready = false; setTimeout(() => (ready = true), 2500); api.onMessage((m) => { const li = m.closest("li"); if (ready && li && !li.nextElementSibling?.matches('li[id^="chat-messages-"]') && m.textContent.toLowerCase().includes(api.option("word").toLowerCase())) { beep(880, 0.15, 0.1); setTimeout(() => beep(1180, 0.25, 0.1), 130); } }); }, [{ key: "word", label: "Word", default: "zifty" }]);
}
