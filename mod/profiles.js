// profiles.js - saving whole setups, and turning them into codes you can share.
{
  const Z = Ziftycord;
  const MAX_PICS = 12e6; // biggest total size of saved background pictures
  const on = (obj) => Object.keys(obj || {}).filter((k) => obj[k]).sort();

  // Plugins from the Plugin maker aren't part of a setup, so they can switch profiles without turning themselves off.
  const isMade = (id) => id.startsWith("made-");
  const notMade = (obj) => Object.fromEntries(Object.entries(obj).filter(([id]) => !isMade(id)));

  // ---------------- Profiles ----------------
  // Everything that makes up your setup right now.
  Z.snapshot = function () {
    const s = this.settings;
    return structuredClone({ theme: s.theme, css: s.css, enabled: notMade(s.enabled), options: s.options, themes: s.themes });
  };

  // Switches to a setup.
  Z.useSetup = function (setup) {
    const s = this.settings, copy = structuredClone(setup);
    const made = Object.fromEntries(Object.entries(s.enabled).filter(([id]) => isMade(id)));
    for (const p of this.plugins) if (!p.made) this.stop(p);
    Object.assign(s.theme, copy.theme);
    s.css = copy.css; s.enabled = { ...notMade(copy.enabled), ...made }; s.options = copy.options; s.themes = copy.themes;
    for (const p of this.plugins) if (s.enabled[p.id] && !p.made) this.start(p);
    this.applyTheme();
    this.applyThemeFiles();
    this.applyCSS();
    this.save();
  };

  // Pictures are big, so each one is stored once and profiles just point to it.
  const usedPics = () => new Set(Z.settings.profiles.map((p) => p.setup.theme.image));
  const tidyPics = () => { const used = usedPics(); for (const id of Object.keys(Z.settings.pics)) if (!used.has(id)) delete Z.settings.pics[id]; };

  Z.saveProfile = function (name) {
    const s = this.settings, setup = this.snapshot(), image = setup.theme.image;
    const old = s.profiles.find((p) => p.name.toLowerCase() === name.toLowerCase());
    if (!old && s.profiles.length >= 30) throw new Error("You've got 30 profiles already. Delete one first.");
    if (image) {
      let id = Object.keys(s.pics).find((k) => s.pics[k] === image);
      if (!id) {
        const total = Object.values(s.pics).reduce((n, p) => n + p.length, image.length);
        if (total > MAX_PICS) throw new Error("Your saved background pictures are too big. Use a smaller one, or delete a profile.");
        id = "pic" + Date.now();
        s.pics[id] = image;
      }
      setup.theme.image = id;
    }
    if (old) old.setup = setup;
    else s.profiles.push({ name, setup });
    tidyPics();
    this.save();
  };

  // A profile's setup, with its picture put back.
  Z.profileSetup = function (profile) {
    const setup = structuredClone(profile.setup);
    if (setup.theme.image) setup.theme.image = this.settings.pics[setup.theme.image] || "";
    return setup;
  };

  Z.deleteProfile = function (profile) {
    this.settings.profiles = this.settings.profiles.filter((p) => p !== profile);
    tidyPics();
    this.save();
  };

  // Is this setup the same as what's on now?
  const flat = (x) => JSON.stringify([Object.entries(x.theme).sort(), x.css, on(x.enabled), on(x.themes), on(x.enabled).map((id) => Object.entries(x.options[id] || {}).sort())]);
  Z.isCurrent = function (profile) { return flat(this.profileSetup(profile)) === flat(this.snapshot()); };

  // ---------------- Share codes ----------------
  // Codes hold colours, effects, and which plugins are on. They never hold your pictures,
  // custom CSS, theme files, or anything you've typed (like your sticky note).
  const HEX = /^#[0-9a-f]{6}$/i;
  const shareable = (p) => !!p.category && !p.made; // not your own home-made plugins
  const clean = {
    color: (v) => (typeof v === "string" && HEX.test(v) ? v : undefined),
    range: (v, o) => (v !== "" && v !== null && Number.isFinite(+v) ? String(Math.min(o.max, Math.max(o.min, +v))) : undefined),
    select: (v, o) => (o.choices.includes(v) ? v : undefined),
  };
  // Keeps only option values that are safe to use.
  const cleanOptions = (p, values) => {
    const out = {};
    for (const o of p.options || []) {
      const value = Object.hasOwn(values || {}, o.key) ? clean[o.type]?.(values[o.key], o) : undefined;
      if (value !== undefined) out[o.key] = value;
    }
    return out;
  };
  const number = (v, min, max, normal) => (typeof v === "number" && Number.isFinite(v) ? Math.min(max, Math.max(min, v)) : normal);

  // Squashes or unsquashes bytes. Stops if it gets silly big.
  async function pipe(bytes, stream, limit) {
    const reader = new Blob([bytes]).stream().pipeThrough(stream).getReader();
    const parts = [];
    let size = 0;
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.length;
      if (size > limit) { reader.cancel().catch(() => {}); throw new Error("too big"); }
      parts.push(value);
    }
    return new Uint8Array(await new Blob(parts).arrayBuffer());
  }

  Z.makeCode = async function (setup) {
    const t = setup.theme, plugins = {};
    for (const p of this.plugins) if (setup.enabled[p.id] && shareable(p)) plugins[p.id] = cleanOptions(p, setup.options[p.id]);
    const data = { t: [t.on ? 1 : 0, t.accent, t.bg, t.text, t.font, t.round, t.effect, t.dim], p: plugins };
    return this.packCode("ZC1-", data);
  };

  // Any data -> a short code, and back again.
  Z.packCode = async function (start, data) {
    const small = await pipe(new TextEncoder().encode(JSON.stringify(data)), new CompressionStream("deflate-raw"), 1e5);
    return start + btoa(String.fromCharCode(...small)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
  };

  Z.unpackCode = async function (start, text, wrong) {
    const code = text.match(new RegExp(start + "([\\w-]{4,6000})"))?.[1];
    if (!code) throw new Error(wrong);
    try {
      const bytes = Uint8Array.from(atob(code.replace(/-/g, "+").replace(/_/g, "/")), (c) => c.charCodeAt(0));
      const data = JSON.parse(new TextDecoder().decode(await pipe(bytes, new DecompressionStream("deflate-raw"), 1e5)));
      if (!data || typeof data !== "object") throw new Error("wrong shape");
      return data;
    } catch { throw new Error("That code is broken. Check you copied all of it."); }
  };

  // Reads a code. Anything odd in it is thrown away, so a code can't do anything sneaky.
  Z.readCode = async function (text) {
    if (/ZCP1-/.test(text)) throw new Error("That's a plugin code. Paste it on the Plugin maker page.");
    const data = await this.unpackCode("ZC1-", text, "That isn't a ZiftyCord code. They start with ZC1-");
    try {
      if (!Array.isArray(data.t) || !data.p || typeof data.p !== "object") throw new Error("wrong shape");
    } catch { throw new Error("That code is broken. Check you copied all of it."); }

    const now = this.snapshot();
    const [isOn, accent, bg, text2, font, round, effect, dim] = data.t;
    const theme = {
      ...now.theme,
      on: !!isOn,
      accent: clean.color(accent) || now.theme.accent,
      bg: clean.color(bg) || now.theme.bg,
      text: clean.color(text2) || now.theme.text,
      font: typeof font === "string" && /^[\w .-]{0,40}$/.test(font) ? font : "",
      round: number(round, 0, 20, 8),
      effect: Object.hasOwn(this.effects, effect) ? effect : "None",
      dim: number(dim, 20, 95, 70),
      image: "",
    };
    const enabled = {}, options = now.options;
    for (const p of this.plugins) {
      if (!shareable(p)) { if (now.enabled[p.id]) enabled[p.id] = true; continue; } // leave your own plugins alone
      if (!Object.hasOwn(data.p, p.id)) continue;
      enabled[p.id] = true;
      // Their look, but your own typed-in words.
      const mine = Object.fromEntries(Object.entries(options[p.id] || {}).filter(([k]) => !clean[p.options?.find((o) => o.key === k)?.type]));
      options[p.id] = { ...mine, ...cleanOptions(p, data.p[p.id]) };
    }
    return { theme, css: now.css, enabled, options, themes: isOn ? {} : now.themes };
  };
}
