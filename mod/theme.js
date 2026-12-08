// theme.js - turns your 3 colours into a whole Discord theme.
// Discord's colours are CSS variables (--brand-500 and so on), so we override them.

// Add your own preset here: name: [accent, background, text]
Ziftycord.presets = {
  Dusk: ["#8b7cff", "#14131c", "#e9e7f5"],
  Bubblegum: ["#ff5fa8", "#24111d", "#ffe6f1"],
  Reactor: ["#5df08a", "#0b1410", "#dff5e6"],
  Ember: ["#ff7a3d", "#1a100c", "#f8e8df"],
  Deep: ["#36b8ff", "#081521", "#dcecf8"],
  Paper: ["#3f5bd8", "#f4f1ea", "#24222b"],
};

Ziftycord.applyTheme = function () {
  const t = this.currentTheme();
  this.applyBackground();
  if (!t.on) return this.setStyle("theme", "");
  const alpha = t.image || t.effect !== "None" ? t.dim : 100;

  // Mix a little text colour into the background to get lighter/darker layers.
  const layer = (pct) => `color-mix(in srgb, ${t.bg}, ${t.text} ${pct}%)`;
  const glass = (pct) => `color-mix(in srgb, ${layer(pct)} ${alpha}%, transparent)`;
  const faded = (pct) => `color-mix(in srgb, ${t.text} ${pct}%, transparent)`;

  const vars = {
    // main surfaces (these go see-through when you use a background picture)
    "background-base-lowest": glass(0),
    "background-base-lower": glass(3),
    "background-base-low": glass(5),
    "background-primary": glass(3),
    "background-secondary": glass(5),
    "background-tertiary": glass(0),
    "chat-background-default": glass(8),
    "channeltextarea-background": glass(8),
    // pop-ups and menus (always solid, so they stay readable)
    "background-surface-high": layer(7),
    "background-surface-higher": layer(9),
    "background-surface-highest": layer(11),
    "background-secondary-alt": layer(7),
    "background-floating": layer(7),
    "modal-background": layer(5),
    "modal-footer-background": layer(7),
    "input-background": layer(2),
    // text
    "text-normal": t.text,
    "text-default": t.text,
    "text-strong": t.text,
    "text-primary": t.text,
    "text-secondary": faded(75),
    "text-subtle": faded(75),
    "text-muted": faded(62),
    "header-primary": t.text,
    "header-secondary": faded(75),
    "channels-default": faded(68),
    "interactive-normal": faded(75),
    "interactive-hover": t.text,
    "interactive-active": t.text,
    "interactive-text-default": faded(75),
    "interactive-text-hover": t.text,
    "interactive-text-active": t.text,
    "icon-default": faded(75),
    "border-subtle": faded(10),
    "border-faint": faded(7),
    // accent
    "brand-360": t.accent,
    "brand-500": t.accent,
    "brand-560": `color-mix(in srgb, ${t.accent}, black 15%)`,
    "brand-600": `color-mix(in srgb, ${t.accent}, black 25%)`,
    "control-brand-foreground": t.accent,
    "control-primary-background-default": t.accent,
    "button-filled-brand-background": t.accent,
    "text-link": t.accent,
    "text-brand": t.accent,
    // corners
    "radius-xs": t.round / 2 + "px",
    "radius-sm": t.round + "px",
    "radius-md": t.round * 1.25 + "px",
    "radius-lg": t.round * 1.5 + "px",
  };

  let css = `:root, html[class], html .theme-dark, html .theme-darker, html .theme-midnight, html .theme-light, html .visual-refresh {\n`;
  for (const [name, value] of Object.entries(vars)) css += `  --${name}: ${value} !important;\n`;
  css += `}\n`;

  if (t.font) {
    const safe = t.font.replace(/["\\;{}<>]/g, "");
    css += `html { --font-primary: "${safe}", sans-serif !important; --font-display: "${safe}", sans-serif !important; }\n`;
  }
  if (alpha < 100) {
    css += `html { background-color: ${t.bg} !important; }
      body, #app-mount, #app-mount > [class*="appAsidePanelWrapper"], #app-mount [class^="app_"], #app-mount [class^="layers_"], #app-mount [class^="bg_"] { background: transparent !important; }\n`;
  }
  this.setStyle("theme", css);
};

Ziftycord.applyCSS = function () {
  this.setStyle("quickcss", this.settings.css);
};

// ---- Theme files (including BetterDiscord themes) from the themes folder ----
Ziftycord.themeFiles = [];

Ziftycord.gotThemes = function (files) {
  for (const old of this.themeFiles) if (!files.some((f) => f.file === old.file)) this.setStyle("file-" + old.file, "");
  this.themeFiles = files.map((f) => {
    const meta = (key) => f.css.slice(0, 4000).match(new RegExp("@" + key + "[ \\t]+([^\\r\\n*]+)"))?.[1].trim() || "";
    return { ...f, name: meta("name") || f.file.replace(/(\.theme)?\.css$/, ""), author: meta("author"), description: meta("description"), version: meta("version") };
  });
  this.applyThemeFiles();
  this.onThemesChanged?.();
};

Ziftycord.applyThemeFiles = function () {
  for (const f of this.themeFiles) this.setStyle("file-" + f.file, this.currentThemeFiles()[f.file] ? f.css : "");
};
