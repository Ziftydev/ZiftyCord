// built-in.js - the plugins Ziftycord comes with.

Ziftycord.plugin({
  id: "declutter",
  category: "Hide stuff",
  name: "Declutter",
  description: "Hides the Nitro, Shop, Quests and gift buttons.",
  start(api) {
    api.addCSS(`
      li:has(> div a[href="/store"]), li:has(> div a[href="/shop"]), li:has(> div a[href="/quest-home"]),
      a[href="/store"], a[href="/shop"], a[href="/quest-home"],
      [aria-label="Send a gift"] { display: none !important; }
    `);
  },
});

Ziftycord.plugin({
  id: "streamer-blur",
  category: "Tools",
  name: "Streamer blur",
  description: "Blurs names, avatars and pictures until you hover over them.",
  start(api) {
    api.addCSS(`
      [id^="message-username-"], [class*="messageListItem"] img, [class*="messageListItem"] video, nav img {
        filter: blur(8px); transition: filter .15s;
      }
      [id^="message-username-"]:hover, [class*="messageListItem"] img:hover, [class*="messageListItem"] video:hover, nav img:hover {
        filter: none;
      }
    `);
  },
});

Ziftycord.plugin({
  id: "word-highlight",
  category: "Tools",
  name: "Word highlighter",
  description: "Lights up words you care about in chat.",
  options: [{ key: "words", label: "Words, separated by commas", default: "zifty" }],
  start(api) {
    const words = api.option("words").toLowerCase().split(",").map((w) => w.trim()).filter(Boolean);
    const highlight = new Highlight();
    CSS.highlights.set("zc-words", highlight);
    api.onStop(() => CSS.highlights.delete("zc-words"));
    api.addCSS(`::highlight(zc-words) { background: #ffd84d; color: #1b1600; }`);

    api.onPageChange(() => {
      highlight.clear();
      for (const msg of document.querySelectorAll('[id^="message-content-"]')) {
        const walker = document.createTreeWalker(msg, NodeFilter.SHOW_TEXT);
        while (walker.nextNode()) {
          const text = walker.currentNode.data.toLowerCase();
          for (const word of words) {
            let at = -1;
            while ((at = text.indexOf(word, at + 1)) !== -1) {
              if (at + word.length > walker.currentNode.length) break;
              const range = new Range();
              range.setStart(walker.currentNode, at);
              range.setEnd(walker.currentNode, at + word.length);
              highlight.add(range);
            }
          }
        }
      }
    });
  },
});

Ziftycord.plugin({
  id: "focus-mode",
  category: "Tools",
  name: "Focus mode",
  description: "Press Alt+F to hide the sidebars and see only the chat.",
  start(api) {
    const root = document.documentElement;
    api.addCSS(`
      .zc-focus [class*="sidebarList_"], .zc-focus nav[class*="guilds_"], .zc-focus [class*="membersWrap_"] { display: none !important; }
    `);
    api.on("keydown", (e) => {
      if (e.altKey && e.code === "KeyF") {
        e.preventDefault();
        e.stopImmediatePropagation();
        root.classList.toggle("zc-focus");
      }
    });
    api.onStop(() => root.classList.remove("zc-focus"));
  },
});

Ziftycord.plugin({
  id: "rainbow-names",
  category: "Fun",
  name: "Rainbow names",
  description: "Usernames in chat cycle through every colour.",
  options: [{ key: "speed", label: "Speed", type: "range", min: 1, max: 10, default: 4 }],
  start(api) {
    // The colours are changed by code instead of a CSS animation, because Windows
    // and Discord can both switch CSS animations off ("reduce motion").
    const groups = 6;
    let css = "";
    for (let i = 0; i < groups; i++) css += `li:nth-child(${groups}n+${i}) [id^="message-username-"] * { color: red !important; -webkit-text-fill-color: currentColor !important; }\n`;
    api.addCSS(css);
    const rules = document.getElementById("zc-plugin-rainbow-names").sheet.cssRules;
    let hue = 0;
    api.every(50, () => {
      hue = (hue + +api.option("speed")) % 360;
      for (let i = 0; i < rules.length; i++) rules[i].style.setProperty("color", `hsl(${(hue + i * 60) % 360} 95% 68%)`, "important");
    });
  },
});

Ziftycord.plugin({
  id: "clock",
  category: "Tools",
  name: "Clock",
  description: "Shows the time at the top of the window.",
  start(api) {
    const clock = api.addElement(document.createElement("div"));
    clock.style.cssText =
      "position:fixed;top:6px;left:50%;transform:translateX(-50%);z-index:9998;pointer-events:none;" +
      "font:600 13px system-ui;color:var(--text-default);font-variant-numeric:tabular-nums";
    const tick = () => (clock.textContent = new Date().toLocaleTimeString());
    tick();
    api.every(1000, tick);
  },
});
