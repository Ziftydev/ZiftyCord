// saved.js - bookmarking messages. Hover over a message and click the bookmark to keep it.
{
  const Z = Ziftycord;
  const MSG = 'li[id^="chat-messages-"]', REPLY = '[id^="message-reply-context-"]', MAX = 500;
  const ids = (li) => { const m = li?.id.match(/^chat-messages-(\d+)-(\d+)$/); return m && { channel: m[1], id: m[2] }; };

  // Takes you to a channel or message.
  Z.goTo = (path) => {
    if (!/^\/channels\/(@me|\d+)\/\d+(\/\d+)?$/.test(path) || location.pathname === path) return;
    const link = document.querySelector(`a[href="${path}"]`);
    if (link) link.click();
    else { history.pushState(null, "", path); dispatchEvent(new PopStateEvent("popstate")); }
  };

  Z.isSaved = (id) => Z.settings.saved.some((s) => s.id === id);
  Z.unsave = (id) => { Z.settings.saved = Z.settings.saved.filter((s) => s.id !== id); Z.save(); };

  // Returns an error message if it couldn't save it.
  Z.saveMessage = (li) => {
    const at = ids(li);
    if (!at) return "That message can't be saved.";
    if (Z.settings.saved.length >= MAX) return `You've saved ${MAX} messages. Remove some first.`;
    const body = [...li.querySelectorAll('[id^="message-content-"]')].find((m) => !m.closest(REPLY));
    const server = location.pathname.match(/^\/channels\/(@me|\d+)/)?.[1] || "@me";
    Z.settings.saved.unshift({
      id: at.id, path: `/channels/${server}/${at.channel}/${at.id}`,
      from: Z.author(li).slice(0, 60) || "Someone",
      text: (body?.innerText || "").trim().slice(0, 2000),
      pics: li.querySelectorAll('[id^="message-accessories-"] :is(img, video)').length,
      where: document.title.replace(/^\(\d+\)\s*/, "").replace(/^•?\s*Discord\s*\|\s*/, "").replace(/\s*-\s*Discord$/, "").slice(0, 80),
    });
    Z.save();
  };

  // When a message was sent. Discord hides it inside the id number.
  Z.sentAt = (id) => new Date(Number(BigInt(id) >> 22n) + 1420070400000);

  // ---------------- the bookmark button ----------------
  // One button that jumps to whichever message you're pointing at.
  let stop = null;
  Z.startSaved = () => {
    stop?.();
    stop = null;
    if (!Z.settings.saveButton) return;
    const b = document.createElement("button");
    b.id = "zc-save";
    b.innerHTML = '<svg viewBox="0 0 24 24" width="18" height="18" stroke="currentColor" stroke-width="2.2" stroke-linejoin="round"><path d="M6 3h12v18l-6-4.5L6 21z"/></svg>';
    b.style.cssText = "position:fixed;z-index:800;display:none;place-items:center;width:32px;height:32px;padding:0;border:1px solid #ffffff1f;border-radius:8px;background:#1d1b28;color:#cfcbe4;cursor:pointer;box-shadow:0 2px 8px #0006";
    document.documentElement.append(b);
    let current = null;
    const hide = () => { current = null; b.style.display = "none"; };
    const paint = () => {
      const saved = Z.isSaved(ids(current)?.id);
      b.querySelector("svg").setAttribute("fill", saved ? "#a06bff" : "none");
      b.title = saved ? "Remove from saved messages" : "Save message";
      b.setAttribute("aria-label", b.title);
    };
    const place = () => {
      if (!current?.isConnected) return hide();
      const r = current.getBoundingClientRect();
      // Sit next to Discord's own message buttons if they're showing
      const tools = [...current.querySelectorAll('[class*="buttonContainer"] [role="group"], [aria-label="Message Actions"]')].map((t) => t.getBoundingClientRect()).find((t) => t.width > 20 && t.width < 420);
      b.style.left = (tools ? tools.left - 38 : r.right - 60) + "px";
      b.style.top = Math.max(60, tools ? tools.top : r.top - 12) + "px";
    };
    const move = (e) => {
      if (b.contains(e.target) || e.target.closest?.("#zc-hide")) return;
      const li = e.target.closest?.(MSG);
      if (!li || !ids(li) || li.querySelector('[class*="isSending"]')) return hide();
      if (li === current) return;
      current = li;
      b.style.display = "grid";
      paint(); place();
      setTimeout(place, 70); // Discord's buttons take a moment to appear
    };
    b.onclick = (e) => {
      e.stopPropagation();
      const at = ids(current);
      if (!at) return hide();
      const problem = Z.isSaved(at.id) ? Z.unsave(at.id) : Z.saveMessage(current);
      paint();
      if (problem) b.title = problem;
      b.animate(problem ? [{ translate: "-4px" }, { translate: "4px" }, { translate: "0" }] : [{ scale: 1 }, { scale: 1.35 }, { scale: 1 }], 260);
    };
    window.addEventListener("mousemove", move, true);
    window.addEventListener("scroll", hide, true);
    stop = () => { window.removeEventListener("mousemove", move, true); window.removeEventListener("scroll", hide, true); b.remove(); };
  };
}
