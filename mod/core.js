// core.js - the engine. It saves settings and turns plugins on and off.
// Everything lives on one object, Ziftycord, which the other files share.

const Ziftycord = {
  plugins: [],
  running: new Map(), // plugin id -> list of clean-up functions

  settings: {
    theme: { on: true, accent: "#8b7cff", bg: "#14131c", text: "#e9e7f5", image: "", effect: "None", dim: 70, font: "", round: 8 },
    css: "",
    enabled: {}, // plugin id -> true/false
    options: {}, // plugin id -> { optionKey: value }
    themes: {}, // theme file name -> true/false
    dock: null, // where your own buttons sit
    made: [], // plugins from the Plugin maker
    profiles: [], // saved setups: { name, setup }
    pics: {}, // background pictures used by profiles
    seen: "", // the last version whose "What's new" you saw
    motion: true, // animations in the Ziftycord menu
  },

  // Called by plugin files to add themselves to the list.
  plugin(p) {
    this.plugins.push(p);
  },

  load() {
    const saved = ZiftycordNative.load();
    if (!saved) { this.settings.seen = this.version; this.save(); return; } // brand new, so nothing is "new"
    Object.assign(this.settings.theme, saved.theme);
    this.settings.css = saved.css || "";
    this.settings.enabled = saved.enabled || {};
    this.settings.options = saved.options || {};
    this.settings.themes = saved.themes || {};
    this.settings.dock = Number.isFinite(saved.dock?.x) && Number.isFinite(saved.dock?.y) ? saved.dock : null;
    this.settings.made = Array.isArray(saved.made) ? saved.made : [];
    this.settings.profiles = saved.profiles || [];
    this.settings.pics = saved.pics || {};
    this.settings.seen = saved.seen || "";
    this.settings.motion = saved.motion ?? true;
  },

  save() {
    clearTimeout(this.saveTimer);
    this.saveTimer = setTimeout(() => ZiftycordNative.save(this.settings), 200);
  },

  // A quick way to add a plugin that is only CSS. css can be text, or a function
  // that gets option("key") so people can customise it.
  cssPlugin(id, name, category, description, css, options) {
    this.plugin({
      id, name, category, description, options,
      start: (api) => api.addCSS(typeof css === "function" ? css(api.option) : css),
    });
  },

  // Adds a <style> to the page, or updates it if that id already exists.
  setStyle(id, css) {
    let el = document.getElementById("zc-" + id);
    if (!css) return el?.remove();
    if (!el) {
      el = document.createElement("style");
      el.id = "zc-" + id;
      document.documentElement.append(el);
    }
    el.textContent = css;
  },

  option(plugin, key) {
    const saved = this.settings.options[plugin.id]?.[key];
    return saved ?? plugin.options?.find((o) => o.key === key)?.default ?? "";
  },

  setOption(plugin, key, value) {
    (this.settings.options[plugin.id] ??= {})[key] = value;
    this.save();
    if (this.running.has(plugin.id)) {
      this.stop(plugin);
      this.start(plugin);
    }
  },

  start(plugin) {
    if (this.running.has(plugin.id)) return;
    const cleanups = [];
    this.running.set(plugin.id, cleanups);

    // The "api" is what each plugin gets to work with. Anything done through
    // it is undone automatically when the plugin is switched off.
    const api = {
      option: (key) => this.option(plugin, key),
      addCSS: (css) => {
        this.setStyle("plugin-" + plugin.id, css);
        cleanups.push(() => this.setStyle("plugin-" + plugin.id, ""));
      },
      addElement: (el) => {
        document.documentElement.append(el);
        cleanups.push(() => el.remove());
        return el;
      },
      every: (ms, fn) => {
        const timer = setInterval(fn, ms);
        cleanups.push(() => clearInterval(timer));
      },
      on: (event, fn) => {
        window.addEventListener(event, fn, true);
        cleanups.push(() => window.removeEventListener(event, fn, true));
      },
      // Runs fn now and whenever Discord changes the page (at most every 150ms).
      onPageChange: (fn) => {
        let timer = null;
        const observer = new MutationObserver(() => {
          timer ??= setTimeout(() => { timer = null; fn(); }, 150);
        });
        observer.observe(document.body, { childList: true, subtree: true, characterData: true });
        cleanups.push(() => { observer.disconnect(); clearTimeout(timer); });
        fn();
      },
      // Runs fn(messageElement) once for each message on screen.
      onMessage: (fn) => {
        const seen = new WeakSet();
        api.onPageChange(() => {
          for (const el of document.querySelectorAll('[id^="message-content-"]')) {
            if (seen.has(el)) continue;
            seen.add(el);
            fn(el);
          }
        });
      },
      onStop: (fn) => cleanups.push(fn),
    };

    try {
      plugin.start(api);
    } catch (err) {
      console.error(`[Ziftycord] plugin "${plugin.name}" crashed:`, err);
      this.stop(plugin);
    }
  },

  stop(plugin) {
    for (const undo of this.running.get(plugin.id) || []) undo();
    this.running.delete(plugin.id);
  },

  toggle(plugin, on) {
    this.settings.enabled[plugin.id] = on;
    this.save();
    on ? this.start(plugin) : this.stop(plugin);
  },
};
