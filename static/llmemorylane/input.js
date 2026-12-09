// Wheel, trackpad, keyboard and swipe, all reduced to "go one stop", "go to stop i" or a live drag.

const THRESHOLD = 46; // px of accumulated scroll that counts as one stop

// Can this element (or a parent inside the stage) still scroll vertically in direction dy?
function scrollsY(node, dy, stop) {
  for (let n = node; n && n !== stop; n = n.parentElement) {
    if (n.scrollHeight > n.clientHeight + 1) {
      const oy = getComputedStyle(n).overflowY;
      if (oy === "auto" || oy === "scroll") {
        if (dy > 0 && n.scrollTop + n.clientHeight < n.scrollHeight - 1) return true;
        if (dy < 0 && n.scrollTop > 0) return true;
      }
    }
  }
  return false;
}

export function bindInput({ stage, step, go, count, drag }) {
  // ---- wheel and trackpad ----
  // A notched mouse wheel steps once per notch, never swallowed. A trackpad flick steps once:
  // after a step we lock while the inertial tail decays, but keep listening, so a fresh flick
  // or a steady push (fingers still moving) steps again. That steady push is how you coast.
  let acc = 0, lastT = -1e9, lastMag = 0, locked = false, lockT = 0, ema = 0, peak = 0, winT = 0;
  addEventListener("wheel", (e) => {
    if (e.ctrlKey) return; // pinch zoom
    const k = e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? innerHeight : 1;
    const dx = e.deltaX * k, dy = e.deltaY * k;
    const horiz = Math.abs(dx) > Math.abs(dy);
    if (!horiz && scrollsY(e.target, dy, stage.parentElement)) return;
    e.preventDefault();
    const d = horiz ? dx : dy, mag = Math.abs(d), now = e.timeStamp, dir = Math.sign(d);
    if (!mag) return;
    const gap = now - lastT;
    const prevMag = lastMag;
    lastT = now;
    lastMag = mag;
    // notches: line/page mode, or big discrete pixel deltas with a real pause before them
    if (e.deltaMode !== 0 || (mag >= 50 && gap > 40)) {
      step(dir);
      locked = true; lockT = winT = now; acc = 0; ema = peak = mag;
      return;
    }
    ema = gap > 220 ? mag : ema * 0.75 + mag * 0.25; // smoothed, so trackpad jitter doesn't matter
    if (gap > 220) { locked = false; acc = 0; }
    if (locked) {
      if (now - lockT > 260 && mag > prevMag * 1.7 && mag > 14) { locked = false; acc = 0; } // a new flick
      else {
        // An inertial tail decays: 300 ms after its peak it is well under 85% of it. A steady push
        // (fingers still moving) holds its level, so it coasts on to the next stop.
        peak = Math.max(peak, ema);
        if (now - winT >= 300) {
          if (ema >= peak * 0.85 && ema >= 2) { step(dir); lockT = now; }
          winT = now;
          peak = ema;
        }
        return;
      }
    }
    if (Math.sign(acc) !== dir) acc = 0;
    acc += d;
    if (Math.abs(acc) >= THRESHOLD) {
      step(dir);
      acc = 0;
      locked = true;
      lockT = winT = now;
      peak = ema;
    }
  }, { passive: false });

  // ---- keyboard ----
  addEventListener("keydown", (e) => {
    if (e.altKey || e.ctrlKey || e.metaKey || e.defaultPrevented) return;
    const t = e.target;
    const tag = t && t.tagName;
    if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT" || (t && t.isContentEditable)) return;
    let dir = 0;
    switch (e.key) {
      case "ArrowRight": case "ArrowDown": case "PageDown": dir = 1; break;
      case "ArrowLeft": case "ArrowUp": case "PageUp": dir = -1; break;
      case " ":
        if (tag === "BUTTON" || tag === "SUMMARY" || tag === "A") return; // let Space press the button
        dir = e.shiftKey ? -1 : 1; break;
      case "Home": e.preventDefault(); go(0); return;
      case "End": e.preventDefault(); go(count() - 1); return;
      default: return;
    }
    // let arrows scroll a long text on small screens
    if ((e.key === "ArrowDown" || e.key === "ArrowUp") && scrollsY(t, dir, stage.parentElement)) return;
    e.preventDefault();
    step(dir);
  });

  // ---- swipe (touch and pen) ----
  let p = null;
  stage.addEventListener("pointerdown", (e) => {
    if (e.pointerType === "mouse" || !e.isPrimary) return;
    p = { id: e.pointerId, x: e.clientX, y: e.clientY, t: e.timeStamp, mode: null, vx: 0, lx: e.clientX, lt: e.timeStamp };
  });
  stage.addEventListener("pointermove", (e) => {
    if (!p || e.pointerId !== p.id) return;
    const dx = e.clientX - p.x, dy = e.clientY - p.y;
    if (!p.mode) {
      if (Math.abs(dx) < 8 && Math.abs(dy) < 8) return;
      p.mode = Math.abs(dx) > Math.abs(dy) * 1.1 ? "x" : "y";
      if (p.mode === "x") { stage.setPointerCapture(e.pointerId); drag.start(); }
    }
    if (p.mode !== "x") return;
    const dt = e.timeStamp - p.lt;
    if (dt > 0) p.vx = 0.7 * ((e.clientX - p.lx) / dt) + 0.3 * p.vx;
    p.lx = e.clientX; p.lt = e.timeStamp;
    drag.move(dx);
  });
  const end = (e) => {
    if (!p || e.pointerId !== p.id) return;
    // the last move, not the up event: some touch stacks report pointerup at (0, 0)
    if (p.mode === "x") drag.end(p.lx - p.x, e.type === "pointercancel" ? 0 : p.vx);
    p = null;
  };
  stage.addEventListener("pointerup", end);
  stage.addEventListener("pointercancel", end);
}
