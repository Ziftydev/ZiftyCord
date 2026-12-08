// background.js - background pictures, GIFs, and effects that follow your mouse.

// Each effect gets (ctx, width, height, time, mouse, accent) and draws one frame.
Ziftycord.effects = {
  // Dots that drift about and join up with lines near your mouse
  Constellation: () => {
    let dots;
    return (ctx, w, h, t, m, accent) => {
      dots ??= Array.from({ length: 90 }, () => ({ x: Math.random() * w, y: Math.random() * h, vx: Math.random() - 0.5, vy: Math.random() - 0.5 }));
      ctx.fillStyle = ctx.strokeStyle = accent;
      for (const d of dots) {
        d.x = (d.x + d.vx + w) % w; d.y = (d.y + d.vy + h) % h;
        ctx.globalAlpha = 0.8;
        ctx.fillRect(d.x - 1.5, d.y - 1.5, 3, 3);
        const toMouse = Math.hypot(d.x - m.x, d.y - m.y);
        if (toMouse < 220) { ctx.globalAlpha = 1 - toMouse / 220; ctx.beginPath(); ctx.moveTo(d.x, d.y); ctx.lineTo(m.x, m.y); ctx.stroke(); }
        for (const o of dots) {
          const far = Math.hypot(d.x - o.x, d.y - o.y);
          if (o !== d && far < 110) { ctx.globalAlpha = (1 - far / 110) * 0.35; ctx.beginPath(); ctx.moveTo(d.x, d.y); ctx.lineTo(o.x, o.y); ctx.stroke(); }
        }
      }
    };
  },
  // Soft coloured clouds, one of which chases your mouse
  Aurora: () => (ctx, w, h, t, m, accent) => {
    const blob = (x, y, r, colour, a) => {
      const g = ctx.createRadialGradient(x, y, 0, x, y, r);
      g.addColorStop(0, colour); g.addColorStop(1, "transparent");
      ctx.globalAlpha = a; ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
    };
    blob(w * (0.3 + 0.2 * Math.sin(t / 3000)), h * (0.3 + 0.2 * Math.cos(t / 4100)), w * 0.45, accent, 0.5);
    blob(w * (0.7 + 0.2 * Math.cos(t / 3600)), h * (0.7 + 0.2 * Math.sin(t / 2900)), w * 0.45, "#1fb6ff", 0.4);
    blob(m.sx, m.sy, w * 0.28, "#d946ef", 0.5);
  },
  // Rings spread out wherever you move
  Ripples: () => {
    const rings = [];
    let last = { x: 0, y: 0 };
    return (ctx, w, h, t, m, accent) => {
      if (Math.hypot(m.x - last.x, m.y - last.y) > 45) { rings.push({ x: m.x, y: m.y, r: 4 }); last = { x: m.x, y: m.y }; }
      if (rings.length > 40) rings.shift();
      ctx.strokeStyle = accent; ctx.lineWidth = 2;
      for (const r of rings) { r.r += 2.5; ctx.globalAlpha = Math.max(0, 1 - r.r / 160); ctx.beginPath(); ctx.arc(r.x, r.y, r.r, 0, 7); ctx.stroke(); }
    };
  },
  // Fly through stars, steering with your mouse
  Hyperspace: () => {
    const stars = Array.from({ length: 260 }, () => ({ x: Math.random() - 0.5, y: Math.random() - 0.5, z: Math.random() }));
    return (ctx, w, h, t, m) => {
      const cx = w / 2 + (w / 2 - m.sx) * 0.4, cy = h / 2 + (h / 2 - m.sy) * 0.4;
      ctx.fillStyle = "#fff";
      for (const s of stars) {
        s.z -= 0.006;
        if (s.z <= 0.02) { s.z = 1; s.x = Math.random() - 0.5; s.y = Math.random() - 0.5; }
        const size = (1 - s.z) * 3;
        ctx.globalAlpha = 1 - s.z;
        ctx.fillRect(cx + (s.x / s.z) * w, cy + (s.y / s.z) * h, size, size);
      }
    };
  },
  // A grid of dots that bends away from your mouse
  "Bendy grid": () => (ctx, w, h, t, m, accent) => {
    ctx.fillStyle = accent;
    for (let x = 20; x < w; x += 36) for (let y = 20; y < h; y += 36) {
      const dx = x - m.sx, dy = y - m.sy, far = Math.hypot(dx, dy) || 1, push = Math.max(0, 1 - far / 200);
      ctx.globalAlpha = 0.25 + push * 0.75;
      const size = 2 + push * 4;
      ctx.fillRect(x + (dx / far) * push * 34, y + (dy / far) * push * 34, size, size);
    }
  },
};

Ziftycord.applyBackground = function () {
  const t = this.currentTheme();

  // The picture has its own <style>, so a big GIF isn't reloaded when you change a colour.
  const image = t.on ? t.image : "";
  if (image !== this.shownImage) {
    this.shownImage = image;
    this.setStyle("picture", image && `html { background-image: url("${image}") !important; background-position: center !important; background-size: cover !important; background-attachment: fixed !important; }`);
  }

  const effect = t.on && this.effects[t.effect] ? t.effect : "None";
  if (effect === this.shownEffect) return;
  this.shownEffect = effect;
  this.stopEffect?.();
  this.stopEffect = null;
  if (effect === "None") return;

  const el = document.createElement("canvas"), ctx = el.getContext("2d");
  el.id = "zc-background";
  el.style.cssText = "position:fixed;inset:0;z-index:-1;pointer-events:none";
  document.documentElement.append(el);
  const size = () => { el.width = innerWidth; el.height = innerHeight; };
  const mouse = { x: innerWidth / 2, y: innerHeight / 2, sx: innerWidth / 2, sy: innerHeight / 2 };
  const move = (e) => { mouse.x = e.clientX; mouse.y = e.clientY; };
  size();
  addEventListener("resize", size);
  addEventListener("mousemove", move, true);
  const draw = this.effects[effect]();
  let frame, before = 0;
  const loop = (time) => {
    frame = requestAnimationFrame(loop);
    if (time - before < 30) return; // about 30 frames a second, to go easy on your PC
    before = time;
    mouse.sx += (mouse.x - mouse.sx) * 0.12; mouse.sy += (mouse.y - mouse.sy) * 0.12;
    ctx.globalAlpha = 1;
    ctx.clearRect(0, 0, el.width, el.height);
    draw(ctx, el.width, el.height, time, mouse, this.currentTheme().accent);
  };
  frame = requestAnimationFrame(loop);
  this.stopEffect = () => { cancelAnimationFrame(frame); removeEventListener("resize", size); removeEventListener("mousemove", move, true); el.remove(); };
};
