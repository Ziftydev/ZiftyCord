// pack-hide.js - Delete for me: get rid of a message on your screen only.
// Nothing is sent to Discord. Your settings file just remembers which messages to hide.
{
  const Z = Ziftycord;
  const MSG = 'li[id^="chat-messages-"]', REPLY = '[id^="message-reply-context-"]', MAX = 3000;
  const hidden = () => Z.settings.hidden; // a list of "channel-message" ids, newest first
  const key = (li) => li?.id.match(/^chat-messages-(\d+-\d+)$/)?.[1];
  const hasName = (li) => [...li.querySelectorAll('[id^="message-username-"]')].some((n) => !n.closest(REPLY));
  let redraw = () => {}, toast = () => {}; // filled in while the plugin is on

  Ziftycord.plugin({
    id: "delete-for-me",
    name: "Delete for me",
    category: "Chat",
    description: "Point at any message and click the bin to remove it from your screen. Everyone else still sees it.",
    options: [
      { key: "back", label: "Messages you've deleted for yourself", type: "button", text: "Bring them all back", run: () => {
        const old = hidden();
        if (!old.length) return toast("You haven't deleted any messages");
        Z.settings.hidden = [];
        Z.save(); redraw();
        toast(old.length === 1 ? "1 message is back" : old.length + " messages are back", () => { Z.settings.hidden = old; });
      } },
    ],
    start(api) {
      api.onStop(() => { Z.setStyle("hidden", ""); redraw = toast = () => {}; });

      // ---------------- hiding ----------------
      // This is CSS, so messages stay hidden even when Discord redraws the chat.
      let css = "";
      redraw = () => {
        const gone = new Set(hidden()), keepName = new Set();
        for (const li of document.querySelectorAll(MSG)) {
          if (!gone.has(key(li)) || !hasName(li)) continue;
          // Discord only puts the name on the first message of a group. If the next one you
          // can see is in the same group, keep the name or it would look like someone else said it.
          let next = li.nextElementSibling;
          while (next && (!next.matches(MSG) || gone.has(key(next)))) next = next.nextElementSibling;
          if (next && !hasName(next)) keepName.add(key(li));
        }
        const all = [...gone], rows = all.filter((k) => !keepName.has(k)).map((k) => "#chat-messages-" + k);
        // The words are also hidden inside other people's replies to that message
        const parts = all.map((k) => `#message-content-${k.split("-")[1]}`);
        for (const k of keepName) { const id = k.split("-")[1]; parts.push("#message-accessories-" + id, "#message-reply-context-" + id); }
        const now = all.length ? [...rows, ...parts].join(",\n") + " { display: none !important; }" : "";
        if (now !== css) { css = now; Z.setStyle("hidden", css); }
      };
      api.onPageChange(() => redraw());

      // ---------------- the "Undo" message ----------------
      let timer;
      const note = api.addElement(document.createElement("div"));
      note.id = "zc-hide-note";
      note.setAttribute("role", "status");
      note.style.display = "none";
      api.onStop(() => clearTimeout(timer));
      toast = (words, undo) => {
        note.replaceChildren(words);
        if (undo) {
          const b = document.createElement("button");
          b.textContent = "Undo";
          b.onclick = () => { undo(); Z.save(); redraw(); note.style.display = "none"; };
          note.append(b);
        }
        note.style.display = "flex";
        clearTimeout(timer);
        timer = setTimeout(() => (note.style.display = "none"), 6000);
      };

      // ---------------- the bin button ----------------
      api.addCSS(`
        #zc-hide { position: fixed; z-index: 800; display: none; place-items: center; width: 32px; height: 32px; padding: 0; border: 1px solid #ffffff1f; border-radius: 8px; background: #1d1b28; color: #cfcbe4; cursor: pointer; box-shadow: 0 2px 8px #0006; }
        #zc-hide:hover { color: #ff7d8a; }
        #zc-hide-note { position: fixed; z-index: 10001; left: 50%; bottom: 90px; translate: -50% 0; align-items: center; gap: 14px; padding: 10px 18px; border-radius: 12px; background: #15151b; color: #fff; font: 600 14px system-ui; box-shadow: 0 8px 30px #0009; }
        #zc-hide-note button { padding: 0; border: 0; background: none; color: #b79bff; font: inherit; cursor: pointer; }
        #zc-hide-note button:hover { text-decoration: underline; }
      `);
      const bin = api.addElement(document.createElement("button"));
      bin.id = "zc-hide";
      bin.title = "Delete for me";
      bin.setAttribute("aria-label", bin.title);
      bin.innerHTML = '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v5M14 11v5"/></svg>';
      let current = null;
      const away = () => { current = null; bin.style.display = "none"; };
      const place = () => {
        if (!current?.isConnected) return away();
        const r = current.getBoundingClientRect();
        // Sit next to Discord's own message buttons, and leave room for the bookmark
        const tools = [...current.querySelectorAll('[class*="buttonContainer"] [role="group"], [aria-label="Message Actions"]')].map((t) => t.getBoundingClientRect()).find((t) => t.width > 20 && t.width < 420);
        bin.style.left = (tools ? tools.left - 38 : r.right - 60) - (Z.settings.saveButton ? 38 : 0) + "px";
        bin.style.top = Math.max(60, tools ? tools.top : r.top - 12) + "px";
      };
      api.on("mousemove", (e) => {
        if (e.target.closest?.("#zc-hide, #zc-save")) return;
        const li = e.target.closest?.(MSG), k = key(li);
        if (!k || hidden().includes(k) || li.querySelector('[class*="isSending"]')) return away();
        if (li === current) return;
        current = li;
        bin.style.display = "grid";
        place();
        setTimeout(place, 70); // Discord's buttons take a moment to appear
      });
      api.on("scroll", away);
      bin.onclick = (e) => {
        e.stopPropagation();
        const k = key(current);
        away();
        if (!k || hidden().includes(k)) return;
        Z.settings.hidden = [k, ...hidden()].slice(0, MAX);
        Z.save(); redraw();
        toast("Deleted for you", () => { Z.settings.hidden = hidden().filter((x) => x !== k); });
      };
    },
  });
}
