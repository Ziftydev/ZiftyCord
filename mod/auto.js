// auto.js - Auto themes: a different look at different times, or in different servers.
{
  const Z = Ziftycord;
  Z.lookNow = null; // the look an auto theme is showing, or null for your normal one

  // What's on screen right now. Your own settings never get changed by an auto theme.
  Z.currentTheme = () => Z.lookNow?.theme || Z.settings.theme;
  Z.currentThemeFiles = () => Z.lookNow?.themes || Z.settings.themes;

  // "preset:Dusk", "profile:Gaming" or "file:Cool.theme.css" -> a look
  Z.findLook = (use) => {
    const [, kind, name] = use.match(/^(preset|profile|file):(.*)$/) || [];
    const mine = Z.settings.theme;
    if (kind === "preset" && Object.hasOwn(Z.presets, name)) {
      const [accent, bg, text] = Z.presets[name];
      return { name, theme: { ...mine, on: true, accent, bg, text }, themes: {} };
    }
    if (kind === "profile") {
      const p = Z.settings.profiles.find((x) => x.name === name);
      if (!p) return null;
      const setup = Z.profileSetup(p);
      return { name, theme: { ...mine, ...setup.theme }, themes: setup.themes };
    }
    if (kind === "file") {
      const f = Z.themeFiles.find((x) => x.file === name);
      return f ? { name: f.name, theme: { ...mine, on: false }, themes: { [name]: true } } : null;
    }
    return null;
  };

  const here = () => location.pathname.match(/^\/channels\/(@me|\d+)/)?.[1] || "";
  const during = (r) => {
    const now = new Date().toTimeString().slice(0, 5);
    if (r.from === r.to) return true; // all day
    return r.from < r.to ? now >= r.from && now < r.to : now >= r.from || now < r.to; // works past midnight
  };
  // Servers beat times. After that, the one nearest the top wins.
  Z.autoRule = () => {
    if (!Z.settings.auto.on) return null;
    const works = Z.settings.auto.rules.filter((r) => Z.findLook(r.use));
    return works.find((r) => r.type === "server" && r.id === here()) || works.find((r) => r.type === "time" && during(r)) || null;
  };

  let last = "";
  Z.checkAuto = (force) => {
    const rule = Z.autoRule();
    const key = rule ? rule.use + JSON.stringify({ ...Z.settings.theme, image: Z.settings.theme.image.length }) : "";
    if (key === last && !force) return;
    last = key;
    Z.lookNow = rule ? Z.findLook(rule.use) : null;
    Z.applyTheme();
    Z.applyThemeFiles();
    Z.onAutoChanged?.();
  };

  // The servers Discord is showing, for the list to pick from.
  Z.serverList = () => {
    const out = new Map([["@me", "Direct messages"]]);
    for (const el of document.querySelectorAll('[data-list-item-id^="guildsnav___"]')) {
      const id = el.dataset.listItemId.match(/___(\d{15,})$/)?.[1];
      const name = (el.getAttribute("aria-label") || el.textContent || "").replace(/^\s*(unread messages?,?|\d+ mentions?,?)\s*/i, "").trim();
      if (id && name) out.set(id, name.slice(0, 60));
    }
    for (const r of Z.settings.auto.rules) if (r.type === "server" && !out.has(r.id)) out.set(r.id, r.name); // ones hidden in a folder
    return out;
  };
  Z.serverHere = here;
}
