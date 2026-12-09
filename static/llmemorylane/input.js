// Mouse, trackpad, touch and keys, reduced to a few verbs: pan, fling, zoom, tap, swipe, step.
//
// Lessons from v1 (board r1/r3-engine): trackpads send noisy, fractional wheel deltas and an
// inertial tail; mouse wheels send whole notches. Here a two-finger trackpad scroll pans the map,
// a pinch (ctrlKey wheel) zooms, and a mouse wheel zooms around the cursor in eased notches.

export function bindInput(el, h) {
  const pts = new Map();
  let drag = null; // {x, y, sx, sy, t0, moved, samples}
  let pinch = null; // {d, cx, cy}

  const centroid = () => {
    let x = 0, y = 0;
    for (const p of pts.values()) { x += p.x; y += p.y; }
    return [x / pts.size, y / pts.size];
  };
  const spread = () => {
    const [a, b] = [...pts.values()];
    return Math.hypot(a.x - b.x, a.y - b.y);
  };

  el.addEventListener("pointerdown", (e) => {
    if (e.button !== 0 && e.pointerType === "mouse") return;
    if (e.target.closest("button")) return;
    pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
    h.grab();
    if (pts.size === 1) {
      drag = { x: e.clientX, y: e.clientY, sx: e.clientX, sy: e.clientY, t0: e.timeStamp, moved: false, samples: [[e.timeStamp, e.clientX, e.clientY]], touch: e.pointerType !== "mouse", target: e.target };
      pinch = null;
    } else if (pts.size === 2) {
      for (const id of pts.keys()) { try { el.setPointerCapture(id); } catch (err) { /* */ } }
      const [cx, cy] = centroid();
      pinch = { d: spread(), cx, cy };
      if (drag) drag.moved = true;
    }
  });

  el.addEventListener("pointermove", (e) => {
    const p = pts.get(e.pointerId);
    if (!p) return;
    p.x = e.clientX; p.y = e.clientY;
    if (pinch && pts.size >= 2) {
      const [cx, cy] = centroid(), d = spread();
      h.pan(cx - pinch.cx, cy - pinch.cy);
      if (pinch.d > 0 && d > 0) h.zoomAt(d / pinch.d, cx, cy);
      pinch = { d, cx, cy };
      return;
    }
    if (!drag) return;
    const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
    if (!drag.moved && Math.hypot(e.clientX - drag.sx, e.clientY - drag.sy) < (drag.touch ? 9 : 4)) return;
    if (!drag.moved) {
      drag.moved = true;
      el.classList.add("dragging");
      // capture only once it is a drag, so a plain click on a source link still lands on the link
      try { el.setPointerCapture(e.pointerId); } catch (err) { /* synthetic events */ }
    }
    drag.x = e.clientX; drag.y = e.clientY;
    drag.samples.push([e.timeStamp, e.clientX, e.clientY]);
    if (drag.samples.length > 8) drag.samples.shift();
    h.pan(dx, dy);
  });

  const end = (e) => {
    if (!pts.has(e.pointerId)) return;
    pts.delete(e.pointerId);
    if (pinch) {
      if (pts.size < 2) pinch = null;
      if (pts.size === 1) {
        // one finger left after a pinch: carry on dragging from where it is, no tap
        const [x, y] = centroid();
        drag = { x, y, sx: x, sy: y, t0: e.timeStamp, moved: true, samples: [[e.timeStamp, x, y]], touch: true };
      } else drag = null;
      return;
    }
    if (!drag) return;
    el.classList.remove("dragging");
    const d = drag;
    drag = null;
    if (e.type === "pointercancel") { h.fling(0, 0); return; }
    if (!d.moved) { if (!d.target.closest("a")) h.tap(d.target, e.clientX, e.clientY); return; }
    // velocity over the last ~90 ms
    const now = e.timeStamp, s = d.samples.filter((q) => now - q[0] < 90);
    let vx = 0, vy = 0;
    if (s.length >= 2) {
      const a = s[0], b = s[s.length - 1], dt = Math.max(8, b[0] - a[0]);
      vx = (b[1] - a[1]) / dt; vy = (b[2] - a[2]) / dt;
    }
    if (now - (d.samples[d.samples.length - 1][0]) > 70) vx = vy = 0; // held still before letting go
    // a quick sideways flick on a touch screen steps the walk instead of throwing the map
    const tx = e.clientX - d.sx, ty = e.clientY - d.sy;
    if (d.touch && now - d.t0 < 320 && Math.abs(tx) > 50 && Math.abs(tx) > 2 * Math.abs(ty) && h.swipe(tx < 0 ? 1 : -1)) return;
    h.fling(vx, vy);
  };
  el.addEventListener("pointerup", end);
  el.addEventListener("pointercancel", end);
  el.addEventListener("lostpointercapture", (e) => { if (pts.has(e.pointerId)) end(e); });

  // ---- wheel and trackpad ----
  let lastT = -1e9, mode = "";
  el.addEventListener("wheel", (e) => {
    e.preventDefault();
    const k = e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? innerHeight : 1;
    const dx = e.deltaX * k, dy = e.deltaY * k;
    h.grab();
    if (e.ctrlKey) { // trackpad pinch, or ctrl + wheel
      h.zoomAt(Math.exp(-Math.max(-40, Math.min(40, dy)) * 0.011), e.clientX, e.clientY);
      lastT = e.timeStamp; mode = "pinch";
      return;
    }
    // decide once per gesture whether this is a notched wheel or a trackpad
    if (e.timeStamp - lastT > 260) {
      mode = e.deltaMode !== 0 || (e.deltaX === 0 && Math.abs(e.deltaY) >= 40 && Number.isInteger(e.deltaY)) ? "wheel" : "pad";
    }
    lastT = e.timeStamp;
    if (mode === "wheel") h.zoomSmooth(Math.exp(-Math.max(-300, Math.min(300, dy)) * 0.0024), e.clientX, e.clientY);
    else h.pan(-dx, -dy);
  }, { passive: false });

  // ---- keys ----
  addEventListener("keydown", (e) => {
    if (e.altKey || e.ctrlKey || e.metaKey || e.defaultPrevented || document.querySelector("dialog[open]")) return;
    const t = e.target, tag = t && t.tagName;
    if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT" || (t && t.isContentEditable)) return;
    const onButton = tag === "BUTTON" || tag === "A";
    let act = null;
    switch (e.key) {
      case "ArrowRight": case "PageDown": act = "next"; break;
      case "ArrowLeft": case "PageUp": act = "prev"; break;
      case " ": if (!onButton) act = e.shiftKey ? "prev" : "next"; break;
      case "Home": act = "first"; break;
      case "End": act = "last"; break;
      case "o": case "O": act = "overview"; break;
      case "r": case "R": act = "resume"; break;
      case "+": case "=": act = "zoomin"; break;
      case "-": case "_": act = "zoomout"; break;
      case "ArrowUp": act = "up"; break;
      case "Escape": act = "less"; break;
      case "Enter": if (!onButton && !(t && t.closest && t.closest("#stops"))) act = "more"; break;
      case "ArrowDown": act = "down"; break;
    }
    if (act && h.key(act, e)) e.preventDefault();
  });
}
