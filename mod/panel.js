// panel.js - Ziftycord's pages inside Discord's settings, and the code that starts everything.
(() => {
  const Z = Ziftycord;
  let host, root, nav, page = "Plugins", mode = "", slot = null; // mode: "" closed, "slot" in settings, "solo" on its own
  const ui = { search: "", category: "All" };

  // Small helper: h("div", { class: "x" }, child, child)
  const h = (tag, props = {}, ...kids) => {
    const el = document.createElement(tag);
    for (const [k, v] of Object.entries(props)) {
      if (k.startsWith("on")) el.addEventListener(k.slice(2), v);
      else if (k in el && k !== "list") el[k] = v;
      else el.setAttribute(k, v);
    }
    el.append(...kids);
    return el;
  };

  const ICONS = {
    Plugins: "M9 2v5M15 2v5M6 7h12v4a6 6 0 0 1-12 0zM12 17v5",
    "Saved messages": "M6 3h12v18l-6-4.500L6 21z",
    Profiles: "M12 3l9 5-9 5-9-5zM3 12.500l9 5 9-5M3 17l9 5 9-5",
    Themes: "M3 17c3 0 2-4 5-4a3 3 0 0 1 0 6c-2 0-4 0-5-2zM10 13 19 3l2 2-9 10",
    Colours: "M12 3s6 6.5 6 11a6 6 0 0 1-12 0c0-4.500 6-11 6-11z",
    "Custom CSS": "M8 4c-3 0-2 3-2 5s-2 3-3 3c1 0 3 1 3 3s-1 5 2 5M16 4c3 0 2 3 2 5s2 3 3 3c-1 0-3 1-3 3s1 5-2 5",
  };
  const icon = (name) => {
    const s = h("span", { class: "ico", "aria-hidden": "true" });
    const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    for (const [k, v] of Object.entries({ viewBox: "0 0 24 24", width: 20, height: 20, fill: "none", stroke: "currentColor", "stroke-width": 2.2, "stroke-linecap": "round", "stroke-linejoin": "round" })) svg.setAttribute(k, v);
    const p = document.createElementNS("http://www.w3.org/2000/svg", "path");
    p.setAttribute("d", ICONS[name]);
    svg.append(p); s.append(svg);
    return s;
  };

  const logo = (size) => h("img", { class: "logo", src: Z.logo || "", alt: "", width: size, height: size, draggable: false });

  // ---------- how the menu looks ----------
  const STYLE = `
    :host { all: initial; }
    [hidden] { display: none !important; }
    * { box-sizing: border-box; font-family: var(--font-primary, "gg sans"), "Segoe UI", system-ui, sans-serif; }
    button, input, textarea, select { font-size: 14px; color: inherit; }
    button { cursor: pointer; }
    :focus-visible { outline: 2px solid var(--a); outline-offset: 2px; }
    .shade { position: absolute; inset: 0; background: #000a; }
    .wrap { position: absolute; inset: 0; display: flex; color: var(--text-default, #dfe0e4); background: var(--pane, #1c1c21); overflow: hidden; --line: color-mix(in srgb, currentColor 11%, transparent); --lift: color-mix(in srgb, currentColor 5%, transparent); }
    .solo .wrap { inset: 50% auto auto 50%; width: min(1060px, 94vw); height: min(740px, 90vh); margin: 0; translate: -50% -50%; border-radius: 16px; box-shadow: 0 30px 80px #000b; border: 1px solid #fff1; }
    aside { width: 220px; padding: 26px 12px; border-right: 1px solid var(--line); display: none; flex-direction: column; gap: 2px; }
    .solo aside { display: flex; }
    .logo { flex: none; border-radius: 22%; }
    aside b { display: flex; align-items: center; gap: 10px; padding: 0 10px 18px; font-size: 20px; letter-spacing: -.02em; }
    aside button { display: flex; align-items: center; gap: 10px; padding: 9px 10px; border: 0; border-radius: 8px; background: none; font-size: 15px; font-weight: 500; text-align: left; opacity: .72; }
    aside button:hover { background: var(--lift); opacity: 1; }
    aside button[aria-current] { background: color-mix(in srgb, var(--a) 22%, transparent); opacity: 1; }
    .ico { display: inline-flex; }
    main { flex: 1; min-width: 0; overflow: auto; padding: 34px 36px 60px; scrollbar-width: thin; scrollbar-color: color-mix(in srgb, currentColor 30%, transparent) transparent; }
    .top { display: flex; align-items: flex-start; gap: 16px; margin-bottom: 20px; }
    .top > .grow { flex: 1; min-width: 0; }
    .msg { padding: 16px 18px; margin-bottom: 10px; border-radius: 12px; background: var(--lift); } .msg b { font-size: 15px; } .msg small { margin-left: 8px; font-size: 13px; opacity: .7; } .msg div.txt { margin: 4px 0 0; font-size: 15px; line-height: 1.45; white-space: pre-wrap; overflow-wrap: anywhere; max-height: 200px; overflow: auto; user-select: text; } .msg .acts { margin: 12px 0 0; gap: 6px; } .msg .btn { padding: 7px 12px; font-size: 13px; }
    .rule { display: flex; flex-wrap: wrap; align-items: center; gap: 10px; padding: 14px 16px; margin-bottom: 10px; border-radius: 12px; background: var(--lift); border: 1px solid transparent; font-size: 15px; } .rule.on { border-color: color-mix(in srgb, var(--a) 65%, transparent); } .rule select { width: auto; max-width: 220px; } .rule input[type=time] { padding: 9px 10px; border-radius: 10px; border: 1px solid var(--line); background: var(--lift); color-scheme: dark; } .rule .rm { margin-left: auto; width: 32px; height: 32px; border: 0; border-radius: 50%; background: none; font-size: 18px; line-height: 1; } .rule .rm:hover { background: var(--line); }
    .tip { display: flex; align-items: center; gap: 14px; padding: 14px 16px; margin-bottom: 18px; border-radius: 12px; background: color-mix(in srgb, var(--a) 18%, transparent); font-size: 14px; line-height: 1.4; } .tip span { flex: 1; } .tick { display: flex; gap: 10px; align-items: flex-start; margin: 0 0 14px; } .tick input { width: 18px; height: 18px; flex: none; accent-color: var(--a); }
    .seg { display: flex; flex: none; padding: 4px; border-radius: 12px; background: var(--lift); } .seg button { padding: 8px 18px; border: 0; border-radius: 9px; background: none; font-weight: 600; transition: background .2s; } .seg button[aria-pressed=true] { background: linear-gradient(100deg, #7d22e8, #2360e0); color: #fff; }
    h1 { margin: 0 0 4px; font-size: 26px; font-weight: 700; letter-spacing: -.02em; }
    p { margin: 0; font-size: 14px; line-height: 1.45; opacity: .72; max-width: 62ch; }
    .x { width: 36px; height: 36px; border-radius: 50%; border: 1px solid var(--line); background: none; font-size: 20px; line-height: 1; }
    .x:hover { background: var(--lift); }
    .bar { position: sticky; top: -34px; z-index: 2; padding: 12px 0; margin-bottom: 6px; background: var(--pane, #1c1c21); display: flex; flex-direction: column; gap: 12px; }
    .find, .in, textarea, select { width: 100%; padding: 10px 14px; border-radius: 10px; border: 1px solid var(--line); background: var(--lift); transition: border-color .15s; }
    .find:focus, .in:focus, textarea:focus { border-color: var(--a); outline: none; }
    ::placeholder { color: inherit; opacity: .55; }
    select option, select optgroup { color: #111; background: #fff; }
    .chips { display: flex; flex-wrap: wrap; gap: 6px; }
    .chips button { padding: 6px 12px; border: 0; border-radius: 8px; background: var(--lift); font-weight: 500; transition: background .15s; }
    .chips button:hover { background: var(--line); }
    .chips button[aria-pressed=true] { background: var(--a); color: var(--on-a); }
    .grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(270px, 1fr)); gap: 10px; align-items: start; }
    .feat { display: flex; align-items: center; gap: 20px; margin-bottom: 12px; padding: 24px 26px; border-radius: 16px; color: #fff; background: radial-gradient(120% 160% at 100% 100%, #1f6fe8, transparent 60%), radial-gradient(120% 160% at 0 0, #7a22e8, #14082e 75%); }
    .feat[hidden] { display: none; } .feat .t { flex: 1; } .feat small { font-size: 13px; opacity: .85; } .feat b { display: block; margin: 2px 0; font-size: 22px; letter-spacing: -.02em; } .feat i { font-style: normal; font-size: 14px; }
    .feat .sw { background: #fff5; } .feat .sw:checked { background: #3ddc84; }
    .blk { max-width: 620px; padding: 18px 20px; border-radius: 16px; color: #fff; } .arrow { width: 3px; height: 22px; margin-left: 40px; background: var(--line); }
    .blk.w { background: linear-gradient(120deg, #7a22e8, #5a2bd8); } .blk.t { background: linear-gradient(120deg, #2452d6, #1a6fd0); }
    .blk > div { display: flex; align-items: center; gap: 12px; } .blk.o { background: linear-gradient(120deg, #4a2f9c, #3a3aa8); }
    .blk > div b { flex: none; width: 62px; font-size: 16px; } .blk select, .blk .in { background: #0003; border-color: #fff3; color: #fff; } .blk :focus-visible, .blk select:focus, .blk .in:focus { border-color: #fff; outline-color: #fff; }
    .blk label { display: flex; align-items: center; gap: 12px; margin: 12px 0 0 74px; font-size: 14px; } .blk label > span:first-child { flex: none; min-width: 84px; } .blk label .in, .blk label select { flex: 1; min-width: 0; } .blk output { min-width: 32px; }
    .blk .rm { flex: none; width: 34px; height: 34px; border: 0; border-radius: 50%; background: #0003; font-size: 18px; line-height: 1; } .blk .rm:hover { background: #0006; }
    .ideas { display: grid; grid-template-columns: repeat(auto-fill, minmax(220px, 1fr)); gap: 10px; } .ideas button { display: flex; flex-direction: column; justify-content: flex-start; padding: 16px; border: 0; border-radius: 12px; background: var(--lift); text-align: left; font-size: 13px; line-height: 1.4; } .ideas button:hover { background: var(--line); } .ideas b { display: block; margin-bottom: 2px; font-size: 15px; }
    .js { height: 360px; max-width: 720px; white-space: pre; }
    .save { display: flex; gap: 8px; margin-bottom: 18px; max-width: 560px; } .save .btn { flex: none; }
    h2 { margin: 30px 0 4px; font-size: 18px; letter-spacing: -.01em; } h2 + p { margin-bottom: 12px; }
    .prof { padding: 16px; } .prof .sws { display: flex; margin-bottom: 12px; } .prof .sws em { width: 26px; height: 26px; border-radius: 50%; border: 2px solid var(--pane, #1c1c21); margin-right: -8px; }
    .prof .acts { margin: 14px 0 0; gap: 6px; } .prof .btn { padding: 7px 12px; font-size: 13px; }
    .code { height: 84px; min-height: 0; max-width: 560px; display: block; margin-bottom: 10px; word-break: break-all; }
    .note { min-height: 21px; margin: 0 0 12px; opacity: 1; } .note.bad { color: #ff8a94; }
    .preview { max-width: 560px; padding: 16px; margin-bottom: 14px; border-radius: 12px; background: var(--lift); font-size: 14px; line-height: 1.5; } .preview p { margin: 4px 0 14px; }
    .card { border-radius: 12px; background: var(--lift); border: 1px solid transparent; transition: background .2s, border-color .2s, transform .2s; }
    .card:hover { background: color-mix(in srgb, currentColor 8%, transparent); }
    .card.on { border-color: color-mix(in srgb, var(--a) 65%, transparent); background: color-mix(in srgb, var(--a) 10%, transparent); }
    .card > label { display: flex; gap: 14px; padding: 14px 16px; cursor: pointer; min-height: 76px; }
    .card span.t { flex: 1; min-width: 0; font-size: 13px; line-height: 1.4; overflow-wrap: anywhere; }
    .card b { display: block; font-size: 15px; font-weight: 600; margin-bottom: 2px; }
    .card i { font-style: normal; opacity: .72; }
    .opts { display: grid; grid-template-rows: 0fr; transition: grid-template-rows .25s; }
    .on .opts { grid-template-rows: 1fr; }
    .opts > div { overflow: hidden; visibility: hidden; }
    .on .opts > div { visibility: visible; }
    .opts label { display: flex; align-items: center; justify-content: space-between; gap: 12px; padding: 4px 16px 12px; font-size: 13px; }
    .opts .in, .opts select { width: 55%; padding: 6px 10px; }
    .sw { appearance: none; flex: none; width: 40px; height: 24px; margin: 0; border-radius: 12px; background: color-mix(in srgb, currentColor 28%, transparent); position: relative; cursor: pointer; transition: background .2s; }
    .sw::after { content: ""; position: absolute; top: 3px; left: 3px; width: 18px; height: 18px; border-radius: 9px; background: #fff; box-shadow: 0 1px 3px #0005; transition: left .25s cubic-bezier(.3,1.6,.5,1), width .15s; }
    .sw:active::after { width: 22px; }
    .sw:checked { background: var(--a); }
    .sw:checked::after { left: 19px; }
    .sw:checked:active::after { left: 15px; }
    .btn { padding: 9px 16px; border-radius: 9px; border: 0; background: var(--line); font-weight: 600; transition: filter .15s, transform .1s; }
    .btn:hover { filter: brightness(1.25); } .btn:active { transform: scale(.97); }
    .btn.go { background: var(--a); color: var(--on-a); }
    .acts { display: flex; flex-wrap: wrap; gap: 8px; margin: 0 0 20px; }
    .presets { display: grid; grid-template-columns: repeat(auto-fill, minmax(150px, 1fr)); gap: 12px; margin-bottom: 26px; }
    .preset { padding: 0; border: 2px solid transparent; border-radius: 12px; overflow: hidden; text-align: left; transition: transform .2s, border-color .2s; background: none; }
    .preset:hover { transform: translateY(-3px); }
    .preset[aria-pressed=true] { border-color: var(--a); }
    .preset span { display: block; height: 84px; position: relative; }
    .preset em { position: absolute; font-style: normal; border-radius: 4px; }
    .preset b { position: absolute; left: 12px; bottom: 9px; font-size: 14px; }
    .rows { max-width: 560px; }
    .row { display: flex; align-items: center; justify-content: space-between; gap: 16px; padding: 13px 0; border-bottom: 1px solid var(--line); font-size: 15px; min-height: 56px; }
    .row:last-child { border: 0; } .row .in { width: 220px; }
    input[type=color] { width: 46px; height: 32px; padding: 0; border: 0; background: none; cursor: pointer; }
    input[type=range] { accent-color: var(--a); width: 180px; } .opts input[type=range] { width: 55%; }
    textarea { height: calc(100% - 100px); min-height: 320px; resize: vertical; font: 14px/1.6 Consolas, monospace; tab-size: 2; }
    .empty { padding: 46px 20px; text-align: center; border: 2px dashed var(--line); border-radius: 14px; font-size: 15px; line-height: 1.5; grid-column: 1 / -1; }
    .motion .enter { animation: up .35s cubic-bezier(.2,.8,.2,1) backwards; animation-delay: calc(var(--i, 0) * 22ms); }
    .motion.solo .wrap { animation: pop .28s cubic-bezier(.2,1.2,.4,1); } .motion.solo .shade { animation: fade .2s; }
    @keyframes up { from { opacity: 0; transform: translateY(12px); } }
    @keyframes pop { from { opacity: 0; scale: .95; } }
    @keyframes fade { from { opacity: 0; } }
    .frame:not(.motion) * { transition: none !important; animation: none !important; }
    @media (max-width: 800px) { main { padding: 24px 18px 40px; } .solo aside { width: 64px; } aside b, aside button span:last-child { display: none; } }
  `;

  // The section inside Discord's own settings list.
  const NAV_STYLE = `
    #zc-nav { font-family: var(--font-primary, "gg sans"), sans-serif; color: var(--text-default, #dfe0e4); padding-bottom: 8px; flex: none; }
    #zc-nav .zc-line { height: 1px; margin: 8px 8px 0; background: color-mix(in srgb, currentColor 13%, transparent); }
    #zc-nav h2 img { border-radius: 22%; }
    #zc-nav h2 { display: flex; align-items: center; gap: 8px; margin: 0; padding: 14px 8px 8px; font: 500 14px/18px var(--font-primary, sans-serif); opacity: .72; }
    #zc-nav button { all: unset; box-sizing: border-box; display: flex; align-items: center; gap: 8px; width: 100%; height: 36px; margin-bottom: 4px; padding: 0 8px; border-radius: 8px; cursor: pointer; font: 500 16px/20px var(--font-primary, sans-serif); opacity: .68; }
    #zc-nav button:hover { opacity: 1; background: color-mix(in srgb, currentColor 7%, transparent); }
    #zc-nav button:focus-visible { outline: 2px solid var(--brand-500, #5865f2); }
    #zc-nav button[aria-current] { opacity: 1; background: color-mix(in srgb, currentColor 13%, transparent); }
    #zc-nav .ico { display: inline-flex; }
    .zc-busy :is([aria-current="page"], [aria-selected="true"], [class*="selected"]):not(#zc-nav *) { background: transparent !important; }
  `;

  function paint() {
    const t = Z.currentTheme();
    Z.applyTheme();
    const accent = t.on ? t.accent : "#7c83ff";
    const n = parseInt(accent.slice(1), 16);
    const bright = ((n >> 16) * 299 + ((n >> 8) & 255) * 587 + (n & 255) * 114) / 1000 > 140;
    host.style.setProperty("--a", accent);
    host.style.setProperty("--on-a", bright ? "#111" : "#fff");
  }
  const setTheme = (changes) => { Object.assign(Z.settings.theme, changes); paint(); Z.save(); };

  // ---------- pages ----------
  const toggleSwitch = (checked, label, onchange) =>
    h("input", { type: "checkbox", class: "sw", role: "switch", checked, "aria-label": label, onchange: (e) => onchange(e.target.checked) });

  // The Browse / Make switch at the top right of Plugins
  const seg = (key, off, on) => h("div", { class: "seg" }, ...[[off, false], [on, true]].map(([words, v]) =>
    h("button", { "aria-pressed": String(!!ui[key] === v), onclick: () => { ui[key] = v; draw(); } }, words)));
  const side = () => seg("maker", "Browse", "Make");
  const themeSide = () => seg("auto", "Mine", "Auto");

  // Shown on Themes and Colours while an auto theme is in charge
  const autoTip = () => (Z.lookNow ? [h("div", { class: "tip" }, h("span", {}, `An auto theme is showing ${Z.lookNow.name} right now, so changes here won't show until it ends.`),
    h("button", { class: "btn", onclick: () => { Z.settings.auto.on = false; Z.save(); Z.checkAuto(); paint(); draw(); } }, "Pause auto themes"))] : []);

  const heading = (title, text, extra) => h("div", { class: "top" }, logo(52), h("div", { class: "grow" }, h("h1", {}, title), h("p", {}, text)), ...(extra ? [extra] : []),
    h("button", { class: "x", "aria-label": "Close", onclick: close }, "×"));

  function optionInput(p, o) {
    const value = Z.option(p, o.key), change = (e) => Z.setOption(p, o.key, e.target.value);
    if (o.type === "select") {
      const s = h("select", { onchange: change }, ...o.choices.map((c) => h("option", { value: c }, c)));
      s.value = value;
      return s;
    }
    if (o.type === "range") return h("input", { type: "range", min: o.min, max: o.max, step: o.step || 1, value, onchange: change });
    if (o.type === "button") return h("button", { class: "btn", type: "button", onclick: (e) => { e.preventDefault(); o.run(); } }, o.text);
    if (o.type === "color") return h("input", { type: "color", value, onchange: change });
    return h("input", { type: "text", class: "in", value, onchange: change });
  }

  function pluginCard(p, i) {
    const on = () => !!Z.settings.enabled[p.id];
    const card = h("div", { class: "card enter" + (on() ? " on" : "") },
      h("label", {}, h("span", { class: "t" }, h("b", {}, p.name), h("i", {}, p.description || "")),
        toggleSwitch(on(), p.name, (v) => { Z.toggle(p, v); card.classList.toggle("on", v); const f = root.querySelector(`.feat .sw[aria-label="Featured: ${p.name}"]`); if (f) f.checked = v; })),
      ...(p.options ? [h("div", { class: "opts" }, h("div", {}, ...p.options.map((o) => h("label", {}, o.label, optionInput(p, o)))))] : []));
    card.style.setProperty("--i", Math.min(i, 14));
    return card;
  }

  const pages = {
    Plugins() {
      if (ui.maker) return ui.draft ? makerEditor() : makerList();
      const cats = ["All", "On", ...new Set(Z.plugins.map((p) => p.category || "Mine"))];
      const grid = h("div", { class: "grid" });
      // A different featured plugin every day
      const picks = Z.featured.map((id) => Z.plugins.find((p) => p.id === id)).filter(Boolean);
      const pick = picks[Math.floor(Date.now() / 864e5) % picks.length];
      const featured = h("div", { class: "feat enter", hidden: !pick });
      if (pick) featured.append(h("span", { class: "t" }, h("small", {}, "Featured today"), h("b", {}, pick.name), h("i", {}, pick.description)),
        toggleSwitch(!!Z.settings.enabled[pick.id], "Featured: " + pick.name, (v) => { Z.toggle(pick, v); fill(); }));
      const fill = () => {
        const q = ui.search.toLowerCase();
        const list = Z.plugins.filter((p) =>
          (ui.category === "All" || (ui.category === "On" ? Z.settings.enabled[p.id] : (p.category || "Mine") === ui.category)) &&
          (p.name + " " + p.description).toLowerCase().includes(q));
        featured.hidden = !!q || ui.category !== "All";
        grid.replaceChildren(...list.map(pluginCard));
        if (!list.length) grid.append(h("div", { class: "empty" }, ui.category === "On" && !q ? "Nothing is on yet. Switch some plugins on and they'll show up here." : "No plugins match that. Try another word."));
      };
      const chips = h("div", { class: "chips" }, ...cats.map((c) => h("button", {
        "aria-pressed": String(c === ui.category),
        onclick: (e) => { ui.category = c; for (const b of chips.children) b.setAttribute("aria-pressed", String(b === e.target)); fill(); },
      }, c)));
      fill();
      return [
        heading("Plugins", `${Z.plugins.length} plugins. Switch one on and it works straight away.`, side()),
        h("div", { class: "bar" }, h("input", { class: "find", type: "search", placeholder: "Search plugins", "aria-label": "Search plugins", value: ui.search, oninput: (e) => { ui.search = e.target.value; fill(); } }), chips),
        featured,
        grid,
        h("div", { class: "acts", style: "margin-top:24px" },
          h("button", { class: "btn go", onclick: () => ZiftycordNative.open("server") }, "Join our Discord"),
          h("button", { class: "btn", onclick: () => ZiftycordNative.open("plugins") }, "Open plugins folder"),
          h("button", { class: "btn", onclick: () => { for (const p of Z.plugins) if (Z.settings.enabled[p.id]) Z.toggle(p, false); draw(); } }, "Turn all off"),
          h("button", { class: "btn", onclick: () => location.reload() }, "Reload Discord"),
          h("button", { class: "btn", onclick: showNews }, "What's new")),
      ];
    },

    "Saved messages"() {
      const list = h("div", {}), note = h("p", { class: "note", role: "status" });
      const undo = (m, at) => h("button", { class: "btn", onclick: () => { Z.settings.saved.splice(at, 0, m); Z.save(); note.replaceChildren(); fill(); } }, "Undo");
      const fill = () => {
        const words = (ui.savedSearch || "").toLowerCase().split(/\s+/).filter(Boolean);
        const found = Z.settings.saved.filter((m) => { const all = (m.from + " " + m.where + " " + m.text).toLowerCase(); return words.every((w) => all.includes(w)); });
        list.replaceChildren(...found.map((m, i) => {
          const card = h("div", { class: "msg enter" }, h("b", {}, m.from), h("small", {}, [m.where, Z.sentAt(m.id).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" })].filter(Boolean).join(", ")),
            h("div", { class: "txt" }, m.text || (m.pics ? "" : "(no text)"), ...(m.pics ? [(m.text ? "\n" : "") + (m.pics === 1 ? "(1 picture or video)" : `(${m.pics} pictures or videos)`)] : [])),
            h("div", { class: "acts" },
              h("button", { class: "btn go", onclick: () => { close(); setTimeout(() => Z.goTo(m.path), 400); } }, "Go to message"),
              ...(m.text ? [h("button", { class: "btn", onclick: (e) => navigator.clipboard.writeText(m.text).then(() => (e.target.textContent = "Copied"), () => (e.target.textContent = "Couldn't copy")) }, "Copy")] : []),
              h("button", { class: "btn", onclick: () => { const at = Z.settings.saved.indexOf(m); Z.unsave(m.id); note.replaceChildren("Removed. ", undo(m, at)); fill(); } }, "Remove")));
          card.style.setProperty("--i", Math.min(i, 10));
          return card;
        }));
        if (!found.length) list.append(h("div", { class: "empty" }, Z.settings.saved.length ? "No saved messages match that. Try another word." : "Nothing saved yet. Point at any message in chat and click the bookmark next to it."));
      };
      fill();
      return [
        heading("Saved messages", "Only you can see these. They stay on this PC, even if the message gets deleted."),
        h("div", { class: "bar" }, h("input", { class: "find", type: "search", placeholder: "Search by word, person or channel", "aria-label": "Search saved messages", value: ui.savedSearch || "", oninput: (e) => { ui.savedSearch = e.target.value; fill(); } })),
        note, list,
        h("div", { class: "rows" }, h("label", { class: "row" }, h("span", {}, "Show the bookmark button on messages"), toggleSwitch(Z.settings.saveButton, "Show the bookmark button on messages", (v) => { Z.settings.saveButton = v; Z.save(); Z.startSaved(); }))),
      ];
    },

    Profiles() {
      const note = h("p", { class: "note", role: "status" });
      const say = (words, bad) => { note.textContent = words; note.classList.toggle("bad", !!bad); };
      if (ui.note) { say(ui.note); ui.note = ""; }
      const done = (words) => { ui.note = words; paint(); draw(); };
      const switchTo = (setup, words) => { ui.undo = Z.snapshot(); Z.useSetup(setup); done(words); };
      const plugins = (setup) => { const n = Z.plugins.filter((p) => setup.enabled[p.id]).length; return n === 1 ? "1 plugin on" : n + " plugins on"; };
      const swatches = (t) => h("div", { class: "sws", "aria-hidden": "true" }, ...[t.accent, t.bg, t.text].map((c) => { const e = h("em"); e.style.background = c; return e; }));

      // ---- saving ----
      const name = h("input", { class: "in", type: "text", maxLength: 30, placeholder: "Name it, like Gaming or Streaming", "aria-label": "Profile name" });
      const save = () => {
        const n = name.value.trim();
        if (!n) { say("Give your profile a name first.", true); name.focus(); return; }
        if (Z.settings.profiles.some((p) => p.name.toLowerCase() === n.toLowerCase())) { say("You already have one called that. Pick another name, or use its Update button.", true); return; }
        try { Z.saveProfile(n); done(`Saved ${n}.`); } catch (e) { say(e.message, true); }
      };

      // ---- sharing ----
      const out = h("textarea", { class: "code", readOnly: true, hidden: true, "aria-label": "Your share code" });
      const share = async (setup) => {
        try {
          out.value = await Z.makeCode(setup); out.hidden = false;
          await navigator.clipboard.writeText(out.value);
          say("Code copied! Paste it to a friend.");
        } catch { if (out.value) { out.select(); say("Here's your code. Press Ctrl+C to copy it."); } else say("Couldn't make a code. Try again.", true); }
        (out.hidden ? note : out).scrollIntoView({ block: "center" });
      };

      const grid = h("div", { class: "grid" }, ...Z.settings.profiles.map((p, i) => {
        const current = Z.isCurrent(p), btn = (words, run, go) => h("button", { class: "btn" + (go ? " go" : ""), onclick: run }, words);
        let sure = false;
        const card = h("div", { class: "card prof enter" + (current ? " on" : "") }, swatches(p.setup.theme),
          h("span", { class: "t" }, h("b", {}, p.name), h("i", {}, plugins(p.setup) + (current ? ", in use now" : ""))),
          h("div", { class: "acts" },
            ...(current ? [] : [btn("Use", () => switchTo(Z.profileSetup(p), `Switched to ${p.name}.`), true),
              btn("Update", () => { try { Z.saveProfile(p.name); done(`${p.name} now matches your current setup.`); } catch (e) { say(e.message, true); } })]),
            btn("Share", () => share(Z.profileSetup(p))),
            btn("Delete", (e) => { if (sure) { Z.deleteProfile(p); done(`Deleted ${p.name}.`); } else { sure = true; e.target.textContent = "Really delete?"; } })));
        card.style.setProperty("--i", i);
        return card;
      }));
      if (!Z.settings.profiles.length) grid.append(h("div", { class: "empty" }, "No profiles yet. Set Discord up how you like it, give it a name, and save it."));

      // ---- using someone's code ----
      const paste = h("textarea", { class: "code", spellcheck: false, placeholder: "Paste a code that starts with ZC1-", "aria-label": "Paste a share code" });
      const preview = h("div", { class: "preview", hidden: true });
      const look = async () => {
        preview.hidden = true;
        try {
          const setup = await Z.readCode(paste.value);
          const names = Z.plugins.filter((p) => setup.enabled[p.id]).map((p) => p.name);
          preview.replaceChildren(swatches(setup.theme), h("b", {}, plugins(setup)),
            h("p", {}, (names.length ? names.join(", ") + ". " : "") + (setup.theme.effect !== "None" ? `Background: ${setup.theme.effect}. ` : "") + "This replaces your colours, background and plugins. You can undo it."),
            h("button", { class: "btn go", onclick: () => switchTo(setup, "You're using their setup now. Save it as a profile to keep it.") }, "Use this setup"));
          preview.hidden = false;
          say("");
        } catch (e) { say(e.message, true); note.scrollIntoView({ block: "center" }); }
      };
      return [
        heading("Profiles", "Save your whole setup and switch in one click."),
        h("div", { class: "save" }, name, h("button", { class: "btn go", onclick: save }, "Save setup")),
        note,
        ...(ui.undo ? [h("div", { class: "acts" }, h("button", { class: "btn", onclick: () => { const u = ui.undo; ui.undo = null; Z.useSetup(u); done("Put back how it was."); } }, "Undo last switch"))] : []),
        grid,
        h("h2", {}, "Share your setup"),
        h("p", {}, "Makes a code with your colours and plugins. Your pictures, theme files, CSS and anything you've typed stay private."),
        out,
        h("button", { class: "btn", onclick: () => share(Z.snapshot()) }, "Copy my code"),
        h("h2", {}, "Use a friend's code"),
        h("p", {}, "You'll see what it does before anything changes."),
        paste, preview,
        h("button", { class: "btn", onclick: look }, "Check code"),
        ...backupSection(),
      ];
    },

    Themes() {
      if (ui.auto) return autoPage();
      const grid = h("div", { class: "grid" }, ...Z.themeFiles.map((f, i) => {
        const on = () => !!Z.settings.themes[f.file];
        const card = h("div", { class: "card enter" + (on() ? " on" : "") }, h("label", {},
          h("span", { class: "t" }, h("b", {}, f.name), h("i", {}, [f.author && "by " + f.author, f.description].filter(Boolean).join(". ") || f.file)),
          toggleSwitch(on(), f.name, (v) => {
            Z.settings.themes[f.file] = v;
            if (v) setTheme({ on: false }); // so your Colours don't fight with the theme
            Z.applyThemeFiles(); Z.save(); card.classList.toggle("on", v);
          })));
        card.style.setProperty("--i", Math.min(i, 14));
        return card;
      }));
      if (!Z.themeFiles.length) grid.append(h("div", { class: "empty" }, "No themes yet. Download one from betterdiscord.app/themes, then drop the .css file in your themes folder. It shows up here by itself."));
      return [
        heading("Themes", "BetterDiscord themes work here. Switching one on turns off your own Colours so they don't clash.", themeSide()),
        ...autoTip(),
        h("div", { class: "acts" }, h("button", { class: "btn go", onclick: () => ZiftycordNative.open("themes") }, "Open themes folder")),
        grid,
      ];
    },

    Colours() {
      const t = Z.settings.theme;
      const row = (label, control) => h("label", { class: "row" }, h("span", {}, label), control);
      const colour = (key) => h("input", { type: "color", value: t[key], oninput: (e) => setTheme({ [key]: e.target.value, on: true }) });
      const range = (key, min, max) => h("input", { type: "range", min, max, value: t[key], oninput: (e) => setTheme({ [key]: +e.target.value }) });
      const status = h("p", { role: "status" });
      const file = h("input", { type: "file", accept: "image/*", hidden: true, onchange: (e) => e.target.files[0] && pickImage(e.target.files[0]).catch(() => (status.textContent = "I can't use that one. Try a PNG, JPG or a GIF under 6 MB.")) });
      const presets = h("div", { class: "presets" }, ...Object.entries(Z.presets).map(([name, [accent, bg, text]], i) => {
        const bit = (css) => { const e = h("em"); e.style.cssText = css; return e; };
        const pic = h("span", {}, bit(`left:12px;top:14px;width:44px;height:7px;background:${accent}`), bit(`left:12px;top:27px;width:78px;height:5px;background:${text};opacity:.5`), bit(`left:12px;top:38px;width:60px;height:5px;background:${text};opacity:.3`), bit(`right:12px;top:14px;width:20px;height:20px;border-radius:50%;background:${accent}`), h("b", {}, name));
        pic.style.cssText = `background:${bg};color:${text}`;
        const b = h("button", { class: "preset enter", "aria-pressed": String(t.on && t.accent === accent && t.bg === bg), onclick: () => { setTheme({ accent, bg, text, on: true }); draw(); } }, pic);
        b.style.setProperty("--i", i);
        return b;
      }));
      return [
        heading("Colours", "Pick a set, or mix your own."),
        ...autoTip(),
        presets,
        h("div", { class: "rows" },
          row("Use my colours", toggleSwitch(t.on, "Use my colours", (on) => setTheme({ on }))),
          row("Accent", colour("accent")), row("Background", colour("bg")), row("Text", colour("text")),
          row("Font", h("input", { class: "in", type: "text", value: t.font, placeholder: "e.g. Comic Sans MS", onchange: (e) => setTheme({ font: e.target.value.trim() }) })),
          row("Roundness", range("round", 0, 20)),
          h("div", { class: "row" }, h("span", {}, "Background picture or GIF"), h("span", {}, h("button", { class: "btn", onclick: () => file.click() }, t.image ? "Change" : "Choose"), " ",
            ...(t.image ? [h("button", { class: "btn", onclick: () => { setTheme({ image: "" }); draw(); } }, "Remove")] : []), file)),
          row("Moving background", (() => {
            const s = h("select", { class: "in", onchange: (e) => { setTheme({ effect: e.target.value, on: true }); draw(); } }, ...["None", ...Object.keys(Z.effects)].map((n) => h("option", { value: n }, n)));
            s.value = t.effect;
            return s;
          })()),
          ...(t.image || t.effect !== "None" ? [row("Background dimness", range("dim", 20, 95))] : []),
          row("Menu animations", toggleSwitch(Z.settings.motion, "Menu animations", (v) => { Z.settings.motion = v; Z.save(); root.querySelector(".frame").classList.toggle("motion", v); })),
          status),
      ];
    },

    "Custom CSS"() {
      return [
        heading("Custom CSS", "Type CSS here and Discord changes as you type."),
        h("textarea", { spellcheck: false, value: Z.settings.css, "aria-label": "Custom CSS", placeholder: '[id^="message-content-"] {\n  font-size: 18px;\n}', oninput: (e) => { Z.settings.css = e.target.value; Z.applyCSS(); Z.save(); } }),
      ];
    },
  };

  // ---------- Auto themes ----------
  function autoPage() {
    const auto = Z.settings.auto, now = Z.autoRule();
    const changed = () => { Z.save(); Z.checkAuto(true); paint(); draw(); };
    const looks = (r) => {
      const group = (label, list) => (list.length ? [h("optgroup", { label }, ...list.map(([v, words]) => h("option", { value: v }, words)))] : []);
      const s = h("select", { "aria-label": "Look", onchange: (e) => { r.use = e.target.value; changed(); } },
        ...group("Colours", Object.keys(Z.presets).map((n) => ["preset:" + n, n])), ...group("Your profiles (just the look)", Z.settings.profiles.map((p) => ["profile:" + p.name, p.name])), ...group("Your themes", Z.themeFiles.map((f) => ["file:" + f.file, f.name])));
      if (!Z.findLook(r.use)) s.prepend(h("option", { value: r.use }, "Missing, pick another"));
      s.value = r.use;
      return s;
    };
    const time = (r, key, label) => h("input", { type: "time", value: r[key], "aria-label": label, onchange: (e) => { if (e.target.value) { r[key] = e.target.value; changed(); } } });
    const rules = auto.rules.map((r) => {
      let start;
      if (r.type === "time") start = ["From", time(r, "from", "From"), "to", time(r, "to", "To"), "use"];
      else {
        const s = h("select", { "aria-label": "Server", onchange: (e) => { r.id = e.target.value; r.name = e.target.selectedOptions[0].textContent; changed(); } }, ...[...Z.serverList()].map(([id, name]) => h("option", { value: id }, name)));
        s.value = r.id;
        start = ["In", s, "use"];
      }
      return h("div", { class: "rule" + (r === now ? " on" : "") }, ...start, looks(r), h("button", { class: "rm", "aria-label": "Remove", onclick: () => { auto.rules = auto.rules.filter((x) => x !== r); changed(); } }, "×"));
    });
    const add = (...list) => { if (auto.rules.length + list.length <= 30) { auto.rules.push(...list); changed(); } };
    return [
      heading("Auto themes", "Discord changes its look by itself.", themeSide()),
      h("div", { class: "rows" }, h("label", { class: "row" }, h("span", {}, "Use auto themes"), toggleSwitch(auto.on, "Use auto themes", (v) => { auto.on = v; changed(); }))),
      h("div", { style: "height:8px" }),
      ...(rules.length ? rules : [h("div", { class: "empty", style: "margin-bottom:14px" }, "Nothing set up yet. Try Day and night, or give a server its own look.")]),
      h("div", { class: "acts" },
        h("button", { class: "btn go", onclick: () => add({ type: "time", from: "08:00", to: "18:00", use: "preset:Paper" }, { type: "time", from: "18:00", to: "08:00", use: "preset:Dusk" }) }, "Day and night"),
        h("button", { class: "btn", onclick: () => add({ type: "time", from: "22:00", to: "07:00", use: "preset:Deep" }) }, "Add a time"),
        h("button", { class: "btn", onclick: () => { const all = Z.serverList(), id = all.has(Z.serverHere()) ? Z.serverHere() : "@me"; add({ type: "server", id, name: all.get(id), use: "preset:Ember" }); } }, "Add a server")),
      h("p", {}, "Servers beat times. If two match, the one nearest the top wins. The rest of the time, Discord uses your normal colours and themes."),
    ];
  }

  // ---------- Backups ----------
  function backupSection() {
    const b = ui.backup || {}, f = b.found;
    const start = (type, code) => { ui.backup = {}; ZiftycordNative.backup(type, code); };
    const out = [h("h2", {}, "Back up everything"), h("p", {}, "Saves your settings, profiles, saved messages, DM folders, themes, sounds and plugins in one file. Keep it private.")];
    if (b.say) out.push(h("p", { class: "note" + (b.bad ? " bad" : ""), role: "status" }, b.say));
    if (f) {
      const n = (count, one, many) => (count ? [`${count} ${count === 1 ? one : many}`] : []);
      const has = [...n(f.profiles, "profile", "profiles"), ...n(f.saved, "saved message", "saved messages"), ...n(f.made, "made plugin", "made plugins"), ...n(f.themes, "theme", "themes"), ...n(f.sounds, "sound", "sounds")];
      const code = h("input", { type: "checkbox" });
      out.push(h("div", { class: "preview" }, h("b", {}, "Backup" + (f.when ? " from " + f.when : "")), h("p", {}, (has.length ? "It has " + has.join(", ") + ". " : "") + "Restoring replaces your settings and reloads Discord."),
        ...(f.code.length ? [h("label", { class: "tick" }, code, h("span", {}, `Also restore plugin code (${f.code.join(", ")}). Only tick this if you made this backup yourself, because code can do anything in Discord.`))] : []),
        h("div", { class: "acts" }, h("button", { class: "btn go", onclick: () => { clearTimeout(Z.saveTimer); Z.save = () => {}; start("restore", code.checked); } }, "Restore"), h("button", { class: "btn", onclick: () => { ui.backup = {}; draw(); } }, "Cancel"))));
    }
    out.push(h("div", { class: "acts" }, h("button", { class: "btn", onclick: () => { clearTimeout(Z.saveTimer); ZiftycordNative.save(Z.settings); start("backup"); } }, "Save a backup"), h("button", { class: "btn", onclick: () => start("open-backup") }, "Restore a backup")));
    return out;
  }

  // ---------- Plugin maker ----------
  const IDEAS = [
    { name: "Quick replies", about: "Type ;brb and it turns into a full message, ready for you to send.", when: { type: "typed", values: { word: ";brb" } }, then: [{ type: "write", values: { words: "Be right back, 5 mins!" } }] },
    { name: "Privacy guard", about: "Blurs your chat when you click onto something else.", when: { type: "away" }, then: [{ type: "look", values: { part: "Chat", change: "Blur", size: 30, how: "Only while it lasts" } }] },
    { name: "Best friend alert", about: "A Windows notification when one person messages the chat you've got open.", when: { type: "message", values: { word: "", from: "" } }, only: { type: "notlooking" }, then: [{ type: "notify" }] },
    { name: "Sleep timer", about: "Leaves your call at bedtime, in case you fall asleep.", when: { type: "time", values: { time: "23:00" } }, only: { type: "call" }, then: [{ type: "leave" }] },
    { name: "Focus button", about: "Your own button that hides the server and member lists.", when: { type: "button", values: { name: "Focus" } }, then: [{ type: "look", values: { part: "Server list", change: "Hide", how: "Flip" } }, { type: "look", values: { part: "Member list", change: "Hide", how: "Flip" } }] },
    { name: "Message filter", about: "Hides messages with a word you're sick of seeing.", when: { type: "message", values: { word: "spoiler" } }, then: [{ type: "hide", values: { how: "Hide" } }] },
    { name: "Copy key", about: "Point at any message and press Alt+C to copy it.", when: { type: "key", values: { key: "C" } }, then: [{ type: "copy" }] },
    { name: "Remind me", about: "A button that reminds you about something in 10 minutes.", when: { type: "button", values: { name: "Remind me" } }, then: [{ type: "remind" }] },
  ];
  const fresh = (list, type) => Z.cleanBlock(list, { type });
  const startDraft = (m, id) => { ui.draft = { id, name: m?.name || "", ...structuredClone(m ? Z.cleanMade(m) : { when: fresh(Z.whens, "button"), then: [fresh(Z.thens, "look")] }) }; draw(); };

  function fieldInput(f, values) {
    const set = (v) => (values[f.key] = v);
    if (f.type === "text") return h("input", { class: "in", type: "text", maxLength: f.max, placeholder: f.hint || "", value: values[f.key], oninput: (e) => set(e.target.value) });
    if (f.type === "time") return h("input", { class: "in", type: "time", value: values[f.key], oninput: (e) => e.target.value && set(e.target.value) });
    if (f.type === "color") return h("input", { type: "color", value: values[f.key], oninput: (e) => set(e.target.value) });
    if (f.type === "range") {
      const out = h("output", {}, String(values[f.key]));
      return h("span", { style: "display:flex;gap:10px" }, h("input", { type: "range", min: f.min, max: f.max, value: values[f.key], oninput: (e) => { set(+e.target.value); out.textContent = e.target.value; } }), out);
    }
    const choices = f.type === "select" ? f.choices.map((c) => [c, c])
      : f.type === "plugin" ? Z.plugins.filter((p) => !p.made).map((p) => [p.id, p.name]).sort((a, b) => a[1].localeCompare(b[1]))
      : [["", Z.settings.profiles.length ? "Pick a profile" : "Save a profile first"], ...Z.settings.profiles.map((p) => [p.name, p.name])];
    const s = h("select", { onchange: (e) => { set(e.target.value); if (f.redraw) draw(); } }, ...choices.map(([v, words]) => h("option", { value: v }, words)));
    s.value = values[f.key];
    return s;
  }

  function block(kind, list, b, change, remove) {
    const choose = h("select", { "aria-label": kind, onchange: (e) => { change(e.target.value ? fresh(list, e.target.value) : null); draw(); } });
    if (kind === "Only if") choose.append(h("option", { value: "" }, "Anytime"));
    const groups = new Map();
    for (const [id, d] of Object.entries(list)) {
      if (d.old && id !== b?.type) continue; // retired blocks only show in plugins that already use them
      const name = d.old ? "Old" : d.group || "";
      if (!groups.has(name)) { groups.set(name, name ? h("optgroup", { label: name }) : choose); if (name) choose.append(groups.get(name)); }
      groups.get(name).append(h("option", { value: id }, d.label));
    }
    choose.value = b?.type || "";
    return h("div", { class: "blk " + kind[0].toLowerCase() }, h("div", {}, h("b", {}, kind), choose, ...(remove ? [h("button", { class: "rm", "aria-label": "Remove this then", onclick: remove }, "×")] : [])),
      ...(b ? list[b.type].fields.filter((f) => !f.show || f.show(b.values)).map((f) => h("label", {}, h("span", {}, f.label), fieldInput(f, b.values))) : []));
  }

  function makerEditor() {
    const d = ui.draft, note = h("p", { class: "note", role: "status" });
    const say = (words, bad) => { note.textContent = words; note.classList.toggle("bad", !!bad); };
    const name = h("input", { class: "in", type: "text", maxLength: 30, value: d.name, placeholder: "Name your plugin", "aria-label": "Plugin name", style: "max-width:620px;margin-bottom:16px", oninput: (e) => (d.name = e.target.value) });
    const aboutMessage = ["message", "kind", "ping"].includes(d.when.type), uses = (...types) => d.then.some((b) => types.includes(b.type));
    const wordy = uses("notify", "note", "remind", "speak", "widget", "write");
    const tips = [];
    if (uses("hide", "highlight", "copy", "read") && !aboutMessage && d.when.type !== "key") tips.push("The message blocks need a “when” from the Messages list, or a shortcut while you point at a message.");
    if (d.then.some((b) => b.values.how === "Only while it lasts") && !Z.whens[d.when.type].lasts) tips.push("“Only while it lasts” works with: clicking off Discord, not doing anything, opening a channel, and joining a call.");
    if (uses("write")) tips.push("ZiftyCord types it but never sends it. Discord bans accounts that send messages by themselves, so you press Enter.");
    if (wordy) tips.push("In any text you can use {time}, {date}, {from}, {message} and {count}.");
    return [
      heading(d.id ? "Edit plugin" : "New plugin", "Choose what sets it off, then what happens.", side()),
      name,
      block("When", Z.whens, d.when, (b) => (d.when = b)),
      h("div", { class: "arrow" }),
      block("Only if", Z.ifs, d.only, (b) => { if (b) d.only = b; else delete d.only; }),
      ...d.then.flatMap((b, i) => [h("div", { class: "arrow" }),
        block("Then", Z.thens, b, (n) => (d.then[i] = n), d.then.length > 1 && (() => { d.then.splice(i, 1); draw(); }))]),
      h("div", { class: "acts", style: "margin:14px 0 8px" }, ...(d.then.length < 5 ? [h("button", { class: "btn", onclick: () => { d.then.push(fresh(Z.thens, "note")); draw(); } }, "Add another then")] : []),
        h("button", { class: "btn", onclick: () => {
          const all = document.querySelectorAll('[id^="message-content-"]');
          const real = ["profile", "plugin", "accent", "leave", "mute", "deafen", "goto", "website", "look", "write", "hide", "highlight", "remind"]; // these change things, so save them for real use
          Z.runThens({ then: d.then.map((b) => Z.cleanBlock(Z.thens, b)).filter((b) => !real.includes(b.type)) }, { message: all[all.length - 1], fresh: true });
          const look = d.then.filter((b) => b.type === "look").map((b) => Z.cleanBlock(Z.thens, b));
          if (look.length) { const undo = []; for (const b of look) Z.thens.look.run({ ...b.values, how: "Only while it lasts" }, { id: "test", onOver: (fn) => undo.push(fn) }); setTimeout(() => undo.forEach((fn) => fn()), 3000); }
          say(uses("look") ? "Showing you for 3 seconds." : uses(...real) ? "Save it to try that for real." : "That's what it does!");
        } }, "Test it")),
      ...tips.map((words) => h("p", { style: "margin-bottom:8px" }, words)),
      note,
      h("div", { class: "acts" },
        h("button", { class: "btn go", onclick: () => {
          if (!d.name.trim()) { say("Give your plugin a name first.", true); name.focus(); return; }
          try { const m = Z.saveMade(d, d.id, d.id ? undefined : true); ui.draft = null; ui.note = d.id ? `Saved ${m.name}.` : `${m.name} is on!`; draw(); } catch (e) { say(e.message, true); }
        } }, "Save plugin"),
        h("button", { class: "btn", onclick: () => { ui.draft = null; draw(); } }, "Cancel")),
    ];
  }

  function makerList() {
    const note = h("p", { class: "note", role: "status" });
    const say = (words, bad) => { note.textContent = words; note.classList.toggle("bad", !!bad); note.scrollIntoView({ block: "center" }); };
    if (ui.note) { note.textContent = ui.note; ui.note = ""; }
    const out = h("textarea", { class: "code", readOnly: true, hidden: true, spellcheck: false, "aria-label": "Code" });
    const show = async (words, isJS, message) => {
      out.value = words; out.hidden = false; out.className = isJS ? "js" : "code";
      try { await navigator.clipboard.writeText(words); say(message + " It's copied too."); } catch { out.select(); say(message + " Press Ctrl+C to copy it."); }
    };
    const cards = Z.settings.made.map((m, i) => {
      const p = Z.plugins.find((x) => x.id === m.id);
      let sure = false;
      const card = h("div", { class: "card prof enter" + (Z.settings.enabled[m.id] ? " on" : "") },
        h("label", { style: "display:flex;gap:14px" }, h("span", { class: "t" }, h("b", {}, m.name), h("i", {}, Z.describeMade(m))), toggleSwitch(!!Z.settings.enabled[m.id], m.name, (v) => { Z.toggle(p, v); card.classList.toggle("on", v); })),
        h("div", { class: "acts" },
          h("button", { class: "btn", onclick: () => startDraft(m, m.id) }, "Edit"),
          h("button", { class: "btn", onclick: async () => { try { await show(await Z.makePluginCode(m), false, `Here's the code for ${m.name}.`); } catch (e) { say(e.message, true); } } }, "Share"),
          h("button", { class: "btn", onclick: () => show(Z.codeFor(m), true, `Here's the JavaScript for ${m.name}.`) }, "Show code"),
          h("button", { class: "btn", onclick: (e) => { if (sure) { Z.deleteMade(m.id); ui.note = `Deleted ${m.name}.`; draw(); } else { sure = true; e.target.textContent = "Really delete?"; } } }, "Delete")));
      card.style.setProperty("--i", i);
      return card;
    });
    const paste = h("textarea", { class: "code", spellcheck: false, placeholder: "Paste a code that starts with ZCP1-", "aria-label": "Paste a plugin code" });
    const preview = h("div", { class: "preview", hidden: true });
    const check = async () => {
      preview.hidden = true;
      try {
        const m = await Z.readPluginCode(paste.value);
        preview.replaceChildren(h("b", {}, m.name), h("p", {}, Z.describeMade(m)), h("button", { class: "btn go", onclick: () => { try { Z.saveMade(m, null, false); ui.note = `Added ${m.name}. Switch it on when you're ready.`; draw(); } catch (e) { say(e.message, true); } } }, "Add plugin"));
        preview.hidden = false;
      } catch (e) { say(e.message, true); }
    };
    return [
      heading("Make a plugin", "Build your own tools for Discord. No coding needed.", side()),
      h("div", { class: "acts" }, h("button", { class: "btn go", onclick: () => startDraft() }, "New plugin")),
      note, out,
      h("div", { class: "grid" }, ...cards),
      h("h2", {}, cards.length ? "More ideas" : "Start with an idea"), h("p", {}, "Pick one, then change it however you like."),
      h("div", { class: "ideas" }, ...IDEAS.map((m) => h("button", { onclick: () => startDraft(m) }, h("b", {}, m.name), m.about))),
      h("h2", {}, "Add a friend's plugin"), h("p", {}, "You'll see what it does first, and it starts switched off."),
      paste, preview, h("button", { class: "btn", onclick: check }, "Check code"),
    ];
  }

  // Shrinks a picture so the settings file stays small.
  async function pickImage(file) {
    const pic = await createImageBitmap(file);
    if (/gif|webp|apng/.test(file.type)) { // keep it moving
      if (file.size > 6e6) throw new Error("too big");
      const url = await new Promise((ok, no) => { const r = new FileReader(); r.onload = () => ok(r.result); r.onerror = no; r.readAsDataURL(file); });
      setTheme({ image: url, on: true });
      draw();
      return;
    }
    const scale = Math.min(1, 1920 / pic.width);
    const c = h("canvas", { width: Math.round(pic.width * scale), height: Math.round(pic.height * scale) });
    c.getContext("2d").drawImage(pic, 0, 0, c.width, c.height);
    setTheme({ image: c.toDataURL("image/jpeg", 0.85), on: true });
    draw();
  }

  // ---------- showing and hiding ----------
  function draw() {
    root.querySelector(".frame")?.remove();
    for (const b of nav.querySelectorAll("button")) b.toggleAttribute("aria-current", mode === "slot" && b.dataset.page === page);
    slot?.sidebar.classList.toggle("zc-busy", mode === "slot");
    if (!mode) { host.remove(); return; }
    const main = h("main", {}, ...pages[page]());
    const frame = h("div", { class: "frame " + mode + (Z.settings.motion ? " motion" : "") },
      ...(mode === "solo" ? [h("div", { class: "shade", onclick: close })] : []),
      h("div", { class: "wrap", role: "dialog", "aria-label": "ZiftyCord" },
        h("aside", {}, h("b", {}, logo(30), "ZiftyCord"), ...Object.keys(pages).map((name) => {
          const b = h("button", { onclick: () => { page = name; ui.maker = ui.auto = false; draw(); } }, icon(name), h("span", {}, name));
          b.toggleAttribute("aria-current", name === page);
          return b;
        })), main));
    root.append(frame);
    place();
  }

  // Puts our page exactly over the right-hand side of Discord's settings.
  function place() {
    const s = host.style;
    s.position = "fixed"; s.display = "block"; s.zIndex = mode === "solo" ? "9999" : "50";
    if (mode === "solo") {
      s.inset = "0"; s.width = s.height = "auto"; s.setProperty("--pane", "var(--background-surface-high, #1c1c21)");
      if (host.parentNode !== document.documentElement) document.documentElement.append(host);
      return;
    }
    if (!slot?.box.isConnected) return;
    if (host.parentNode !== slot.box) slot.box.append(host);
    const b = slot.box.getBoundingClientRect(), side = slot.sidebar.getBoundingClientRect();
    s.inset = "auto"; s.left = side.right + "px"; s.top = b.top + "px"; s.width = b.right - side.right + "px"; s.height = b.height + "px";
    s.borderRadius = "0 8px 8px 0"; s.overflow = "hidden";
    const now = host.getBoundingClientRect(); // fix the position if Discord has moved or scaled its window
    if (Math.abs(now.left - side.right) > 1) s.left = side.right * 2 - now.left + "px";
    if (Math.abs(now.top - b.top) > 1) s.top = b.top * 2 - now.top + "px";
    let bg = "";
    for (let el = slot.sidebar; el && !bg; el = el.parentElement) {
      const c = getComputedStyle(el).backgroundColor;
      if (/^rgb\(/.test(c) || (/^(color|oklab|oklch|lab|lch)\(/.test(c) && !c.includes("/"))) bg = c;
    }
    s.setProperty("--pane", bg || "var(--background-surface-high, #1c1c21)");
  }

  function close() {
    const was = mode;
    mode = "";
    const box = slot?.box;
    draw();
    if (was === "slot" && box) {
      const x = box.querySelector('[aria-label="Close"]') || box.closest('[role="dialog"]')?.querySelector('[aria-label="Close"]');
      if (x) x.click();
      else document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", code: "Escape", keyCode: 27, which: 27, bubbles: true }));
    }
  }

  // ---------- the "What's new" pop-up ----------
  const NEWS_STYLE = `
    :host { all: initial; position: fixed; inset: 0; z-index: 10000; display: grid; place-items: center; background: #04030ab8; }
    * { box-sizing: border-box; font-family: var(--font-primary, "gg sans"), "Segoe UI", system-ui, sans-serif; }
    .news { width: min(460px, 92vw); max-height: 90vh; overflow: auto; border-radius: 20px; background: #0c0a17; color: #f0eef8; box-shadow: 0 30px 90px #000c; }
    .hero { display: flex; align-items: center; gap: 18px; padding: 30px 30px 26px; background: radial-gradient(120% 160% at 100% 100%, #1f6fe8, transparent 60%), radial-gradient(120% 160% at 0 0, #7a22e8, #14082e 75%); }
    .hero img { border-radius: 22%; flex: none; } h1 { margin: 0; font-size: 26px; letter-spacing: -.02em; line-height: 1.15; } .hero span { font-size: 14px; opacity: .9; }
    ul { list-style: none; margin: 0; padding: 22px 30px 4px; } li { padding-bottom: 16px; font-size: 14px; line-height: 1.45; color: #bab6cc; } li b { display: block; font-size: 16px; color: #f0eef8; }
    div.b { padding: 6px 30px 28px; display: flex; gap: 10px; } button { flex: 1; padding: 12px; border: 0; border-radius: 12px; font-size: 15px; font-weight: 600; color: #fff; background: #26233a; cursor: pointer; } button.go { background: linear-gradient(100deg, #8426f0, #2b62ea); } button:hover { filter: brightness(1.15); } button:focus-visible { outline: 2px solid #fff; outline-offset: 2px; }
    .motion .news { animation: pop .4s cubic-bezier(.2,1.3,.4,1); } .motion li { animation: up .4s calc(.15s + var(--i) * 70ms) backwards; } @keyframes pop { from { opacity: 0; scale: .9; } } @keyframes up { from { opacity: 0; translate: 0 10px; } }
  `;
  let news = null;
  function closeNews() { news?.remove(); news = null; }
  function showNews() {
    closeNews();
    if (mode) { mode = ""; draw(); }
    news = h("div", { id: "ziftycord-news", onclick: (e) => { if (e.composedPath()[0] === news) closeNews(); } });
    const inside = news.attachShadow({ mode: "open" });
    const ok = h("button", { class: "go", onclick: closeNews }, "Nice");
    inside.append(h("style", {}, NEWS_STYLE), h("div", { class: Z.settings.motion ? "motion" : "" }, h("div", { class: "news", role: "dialog", "aria-modal": "true", "aria-label": "What's new in ZiftyCord" },
      h("div", { class: "hero" }, logo(72), h("div", {}, h("h1", {}, "What's new"), h("span", {}, "ZiftyCord " + Z.version))),
      h("ul", {}, ...Z.whatsNew.map(([title, words], i) => { const li = h("li", {}, h("b", {}, title), words); li.style.setProperty("--i", i); return li; })),
      h("div", { class: "b" }, h("button", { onclick: () => { closeNews(); if (Z.newsOpen) { ZiftycordNative.open(Z.newsOpen); return; } lookForSettings(); mode = slot ? "slot" : "solo"; page = Z.newsPage; ui.maker = !!Z.newsMaker; draw(); } }, Z.newsButton || "Try it"), ok))));
    // Inside an open Discord settings window, so Discord doesn't steal the focus back
    (slot?.list.isConnected ? slot.box : document.documentElement).append(news);
    ok.focus();
    if (Z.settings.seen !== Z.version) { Z.settings.seen = Z.version; Z.save(); }
  }
  // Waits until Discord has properly loaded, then shows it once per version.
  function newsWhenReady(tries = 0) {
    if (Z.settings.seen === Z.version || tries > 120) return;
    if (document.querySelector('[data-list-id="guildsnav"]')) setTimeout(showNews, 1500);
    else setTimeout(() => newsWhenReady(tries + 1), 1000);
  }

  // ---------- finding Discord's settings ----------
  const withText = (text) => {
    const found = document.evaluate(`//*[normalize-space(text())="${text}"]`, document, null, XPathResult.ORDERED_NODE_SNAPSHOT_TYPE, null);
    const out = [];
    for (let i = 0; i < found.snapshotLength; i++) if (!found.snapshotItem(i).closest('[id^="message-content-"]') && found.snapshotItem(i).getClientRects().length) out.push(found.snapshotItem(i));
    return out;
  };
  const childHolding = (parent, el) => { while (el && el.parentElement !== parent) el = el.parentElement; return el; };

  function findSettings() {
    const bottom = withText("Voice & Video");
    if (!bottom.length) return null;
    const top = ["Data & Privacy", "Notifications", "Privacy & Safety"].flatMap(withText);
    let list = null;
    for (const a of top) for (const b of bottom) {
      let el = a;
      while (el && !el.contains(b)) el = el.parentElement;
      if (el && el.clientWidth < 420 && (!list || list.contains(el))) list = el;
    }
    if (!list) return null;
    // Climb until there's a wide box with room for a page beside the list.
    let sidebar = list, box = list.parentElement;
    while (box && box !== document.body && box.getBoundingClientRect().right - sidebar.getBoundingClientRect().right < 400) { sidebar = box; box = box.parentElement; }
    if (!box || box === document.documentElement || box === document.body) return null;
    const billing = withText("Billing").map((el) => childHolding(list, el)).find(Boolean);
    return { list, sidebar, box, before: billing || childHolding(list, bottom.find((b) => list.contains(b))) };
  }

  function lookForSettings() {
    if (slot?.list.isConnected && nav.isConnected && nav.getClientRects().length) { if (mode === "slot") place(); return; }
    slot?.sidebar.classList.remove("zc-busy");
    slot = findSettings();
    if (slot) slot.list.insertBefore(nav, slot.before);
    else nav.remove();
    if (mode === "slot") { if (!slot || !slot.box.contains(host)) { mode = ""; draw(); } else place(); }
  }

  // ---------- keys ----------
  // Stops Discord grabbing what you type in the menu and putting it in chat.
  for (const type of ["keydown", "keypress", "keyup", "paste"]) {
    window.addEventListener(type, (e) => {
      if (!host) return;
      if (type === "keydown" && e.altKey && e.code === "KeyZ") {
        e.preventDefault(); e.stopImmediatePropagation();
        if (e.shiftKey) { // emergency: switch everything off
          for (const p of Z.plugins) Z.toggle(p, false);
          Z.settings.themes = {}; Z.settings.css = ""; Z.settings.theme.on = false; Z.settings.auto.on = false; Z.checkAuto();
          Z.applyThemeFiles(); Z.applyCSS(); paint(); Z.save(); if (mode) draw();
          return;
        }
        lookForSettings();
        mode = mode ? "" : slot ? "slot" : "solo";
        draw();
        return;
      }
      if (type === "keydown" && e.key === "Escape" && news) { e.stopImmediatePropagation(); closeNews(); return; }
      if (news && e.composedPath().includes(news)) { e.stopImmediatePropagation(); return; }
      if (type === "keydown" && e.key === "Escape" && mode === "solo") { e.stopImmediatePropagation(); close(); return; }
      if (e.composedPath().includes(host) && e.key !== "Escape") e.stopImmediatePropagation();
    }, true);
  }

  // ---------- start ----------
  function boot() {
    Z.load();
    Z.loadMade();
    host = h("div", { id: "ziftycord" });
    root = host.attachShadow({ mode: "open" });
    root.append(h("style", {}, STYLE));
    Z.setStyle("settings-list", NAV_STYLE);
    nav = h("div", { id: "zc-nav" }, h("h2", {}, logo(20), "ZiftyCord"),
      ...Object.keys(pages).map((name) => {
        const b = h("button", { onclick: (e) => { e.stopPropagation(); page = name; ui.maker = ui.auto = false; mode = "slot"; draw(); } }, icon(name), name);
        b.dataset.page = name;
        return b;
      }), h("div", { class: "zc-line" }));
    Z.lookNow = null;
    paint();
    Z.applyCSS();
    Z.onBackup = (reply) => { ui.backup = reply; if (mode && page === "Profiles") { const at = root.querySelector("main").scrollTop; draw(); root.querySelector("main").scrollTop = at + 400; } };
    Z.onThemesChanged = () => { if (mode && page === "Themes") draw(); };
    Z.gotThemes(ZiftycordNative.themes || []);
    for (const p of Z.plugins) if (Z.settings.enabled[p.id]) Z.start(p);

    Z.startSaved();
    Z.checkAuto();
    Z.onAutoChanged = () => { paint(); if (mode && ["Colours", "Themes"].includes(page) && !root.activeElement) draw(); };
    setInterval(() => Z.checkAuto(), 800);
    newsWhenReady();

    // Clicking any of Discord's own settings hides our page.
    document.addEventListener("click", (e) => {
      if (mode === "slot" && slot?.sidebar.contains(e.target) && !nav.contains(e.target)) { mode = ""; draw(); }
    }, true);
    let timer = null;
    new MutationObserver(() => (timer ??= setTimeout(() => { timer = null; lookForSettings(); }, 120)))
      .observe(document.body, { childList: true, subtree: true });
    window.addEventListener("resize", () => mode && place());
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot);
  else boot();
})();
