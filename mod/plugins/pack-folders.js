// pack-folders.js - DM folders: sort your direct messages into groups.
Ziftycord.plugin({
  id: "dm-folders",
  name: "DM folders",
  category: "Sidebars",
  description: "Sort your DMs into folders like Friends, Work and Bots. Click Direct Messages to see them.",
  start(api) {
    const Z = Ziftycord, folders = () => Z.settings.dmFolders;
    let open = null; // the folder you're looking in
    let editing = false; // choosing which chats go in it
    let adding = false; // typing a new folder's name
    let sure = false; // asked to delete once

    api.addCSS(`
      #zc-dms { flex: none; padding: 8px 8px 4px; font-family: var(--font-primary, sans-serif); color: var(--text-default, #dfe0e4); }
      #zc-dms[data-open] { flex: 1 1 0; min-height: 0; overflow-y: auto; scrollbar-width: thin; }
      #zc-dms[data-open] + * { display: none !important; }
      #zc-dms button { font: 500 14px/18px var(--font-primary, sans-serif); color: inherit; border: 0; cursor: pointer; }
      #zc-dms button:focus-visible, #zc-dms input:focus-visible { outline: 2px solid #8a5bff; }
      #zc-dms .tabs { display: flex; flex-wrap: wrap; gap: 5px; }
      #zc-dms .tabs button, #zc-dms .tools button { padding: 6px 11px; border-radius: 8px; background: color-mix(in srgb, currentColor 9%, transparent); }
      #zc-dms .tabs button:hover, #zc-dms .tools button:hover { background: color-mix(in srgb, currentColor 16%, transparent); }
      #zc-dms .tabs button[aria-pressed=true] { background: linear-gradient(100deg, #7d22e8, #2360e0); color: #fff; }
      #zc-dms input { width: 100%; margin-top: 8px; padding: 8px 10px; border: 1px solid color-mix(in srgb, currentColor 22%, transparent); border-radius: 8px; background: transparent; color: inherit; font: 14px var(--font-primary, sans-serif); }
      #zc-dms p { margin: 10px 4px; font-size: 14px; line-height: 1.4; opacity: .8; }
      #zc-dms .tools { display: flex; gap: 5px; margin-top: 8px; }
      #zc-dms .chat { display: flex; align-items: center; gap: 12px; width: 100%; height: 44px; margin-top: 2px; padding: 0 8px; border-radius: 8px; background: none; text-align: left; font-size: 16px !important; opacity: .75; }
      #zc-dms .chat:hover, #zc-dms .chat[aria-current] { background: color-mix(in srgb, currentColor 9%, transparent); opacity: 1; }
      #zc-dms .chat img, #zc-dms .chat i { flex: none; width: 32px; height: 32px; border-radius: 50%; background: #4b3a8c; display: grid; place-items: center; font-style: normal; color: #fff; }
      #zc-dms .chat span { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
      #zc-dms .chat.new { opacity: 1; font-weight: 700 !important; } #zc-dms .chat.new::after { content: ""; flex: none; margin-left: auto; width: 8px; height: 8px; border-radius: 50%; background: #ff5f7a; }
    `);

    const el = (tag, props = {}, ...kids) => { const e = Object.assign(document.createElement(tag), props); e.append(...kids); return e; };
    const bar = el("div", { id: "zc-dms" });
    api.onStop(() => { bar.remove(); Z.setStyle("dm-picked", ""); });

    const linkFor = (id) => document.querySelector(`[data-list-id^="private-channels"] a[href="/channels/@me/${id}"]`);
    const chatId = (a) => a?.getAttribute("href")?.match(/^\/channels\/@me\/(\d+)$/)?.[1];
    // Reads a chat's name and picture from Discord's list.
    function read(a) {
      const label = (a.getAttribute("aria-label") || "").replace(/^(unread,?|\d+ mentions?,?)\s*/i, "").replace(/\s*\((direct|group) message\).*$/i, "").trim();
      const name = (label || a.querySelector('[class*="name"]')?.textContent || a.textContent || "Chat").trim().slice(0, 60);
      const pic = a.querySelector("img")?.src || "";
      return { id: chatId(a), name, pic: /^https:\/\/((cdn|media)\.discordapp\.(com|net)|discord\.com)\//.test(pic) ? pic : "" };
    }
    const unread = (id) => /unread|mention/i.test(linkFor(id)?.getAttribute("aria-label") || "");

    function draw() {
      const folder = open;
      bar.toggleAttribute("data-open", !!folder && !editing);
      Z.setStyle("dm-picked", editing && folder ? folder.chats.map((c) => `[data-list-id^="private-channels"] a[href="/channels/@me/${c.id}"]`).join(", ") + (folder.chats.length ? " { box-shadow: inset 4px 0 #8a5bff; background: #8a5bff33 !important; border-radius: 8px; }" : "") : "");
      const tab = (words, on, run, title) => { const b = el("button", { onclick: run, title: title || "" }, words); b.setAttribute("aria-pressed", String(on)); return b; };
      const show = (f) => { open = f; editing = adding = sure = false; draw(); };
      const tabs = el("div", { className: "tabs" }, tab("All", !folder && !adding, () => show(null)), ...folders().map((f) => tab(f.name, f === folder, () => show(f))));
      if (folders().length < 12) tabs.append(tab("+", adding, () => { show(null); adding = true; draw(); bar.querySelector("input")?.focus(); }, "New folder"));
      const out = [tabs];
      if (adding) out.push(el("input", { id: "zc-dms-name", maxLength: 20, placeholder: "Folder name, then press Enter" }));
      if (folder && editing) out.push(el("p", {}, `Click chats below to put them in ${folder.name}, or take them out.`), el("div", { className: "tools" }, el("button", { onclick: () => { editing = false; draw(); } }, "Done")));
      if (folder && !editing) {
        out.push(el("div", { className: "tools" }, el("button", { onclick: () => { editing = true; sure = false; draw(); } }, "Choose chats"),
          el("button", { onclick: () => { if (!sure) { sure = true; draw(); return; } Z.settings.dmFolders = folders().filter((f) => f !== folder); Z.save(); show(null); } }, sure ? "Really delete?" : "Delete folder")));
        if (!folder.chats.length) out.push(el("p", {}, "Nothing in here yet. Click Choose chats to add some."));
        for (const c of folder.chats) {
          const b = el("button", { className: "chat" + (unread(c.id) ? " new" : ""), onclick: () => Z.goTo("/channels/@me/" + c.id) }, c.pic ? el("img", { src: c.pic, alt: "" }) : el("i", {}, [...c.name][0] || "?"), el("span", {}, c.name));
          b.toggleAttribute("aria-current", location.pathname === "/channels/@me/" + c.id);
          out.push(b);
        }
      }
      bar.replaceChildren(...out);
    }

    // Keeps the bar at the top of the DM list, and names and pictures up to date.
    let before = "";
    api.onPageChange(() => {
      const list = document.querySelector('[data-list-id^="private-channels"]');
      if (!list) return;
      const scroller = list.closest('[class*="scroller"]') || list.parentElement;
      if (bar.nextElementSibling !== scroller) scroller.before(bar);
      let changed = false;
      for (const f of folders()) for (const c of f.chats) {
        const a = linkFor(c.id), now = a && read(a);
        if (now && (now.name !== c.name || (now.pic && now.pic !== c.pic))) { c.name = now.name; c.pic = now.pic || c.pic; changed = true; }
      }
      if (changed) Z.save();
      const state = location.pathname + (open?.chats.map((c) => c.id + c.name + c.pic + unread(c.id)).join() || "");
      if (state !== before) { before = state; if (!adding) draw(); }
    });
    draw();

    // Choosing chats
    api.on("click", (e) => {
      if (!editing) return;
      const a = e.target.closest?.('[data-list-id^="private-channels"] a[href^="/channels/@me/"]'), id = chatId(a);
      if (!id) return;
      e.preventDefault();
      e.stopImmediatePropagation();
      if (open.chats.some((c) => c.id === id)) open.chats = open.chats.filter((c) => c.id !== id);
      else if (open.chats.length < 100) open.chats.push(read(a));
      Z.save();
      draw();
    });

    // Naming a folder (and stopping Discord putting what you type into chat)
    for (const type of ["keydown", "keypress", "keyup", "paste"]) api.on(type, (e) => {
      if (e.target.id !== "zc-dms-name") return;
      e.stopImmediatePropagation();
      if (type !== "keydown") return;
      if (e.key === "Escape") { adding = false; draw(); }
      if (e.key !== "Enter" || e.isComposing) return;
      const name = e.target.value.trim();
      if (!name) return;
      const there = folders().find((f) => f.name.toLowerCase() === name.toLowerCase());
      if (there) { open = there; editing = false; } else { open = { name, chats: [] }; folders().push(open); Z.save(); editing = true; }
      adding = false;
      draw();
    });
  },
});
