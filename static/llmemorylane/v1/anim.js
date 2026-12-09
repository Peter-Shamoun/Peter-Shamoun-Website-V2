// Animated illustrations: swaps a stop's drawing for illus/<id>.anim.svg while the stop is the
// active one, and back to the still illus/<id>.svg when it isn't.
//
// The roughen build writes <id>.anim.svg (CSS animation inside the SVG, so it plays inside
// <img>) only for the few ids listed in illus/anim.json. That file is fetched once, lazily.
//
// Reduced motion: an SVG shown through <img> can't be trusted to see the page's
// prefers-reduced-motion, so this module never shows an .anim.svg while the media query
// matches. It listens for changes and drops back to the stills at once if the setting turns on.
//
// Restarting: changing an <img> src restarts the SVG's animation clock, even for the same file,
// so each activation adds a fresh #r<n> fragment (no refetch).
//
//   const anim = createAnim({ base: "../illus/" });
//   anim.onActive(stopEl);        // the stop came to rest; its drawing starts moving
//   anim.onInactive(stopEl);      // it stopped being the current stop; back to the still
//   anim.preload(nextStopEl);     // warm the cache for the stop we'll probably visit next

export function createAnim({ base = "../illus/", list = "anim.json", media = "(prefers-reduced-motion: reduce)" } = {}) {
  const mq = typeof matchMedia === "function" ? matchMedia(media) : { matches: true };
  let ids = null;        // Set of animated ids once anim.json has arrived
  let loading = null;    // the pending fetch
  let n = 0;             // restart counter for the #r<n> fragment
  let active = null;     // the stop element currently showing an .anim.svg
  let wanted = null;     // the stop that should be animating (kept while anim.json loads)

  const still = (id) => `${base}${id}.svg`;
  const moving = (id) => `${base}${id}.anim.svg`;

  // The stop's illustration and the id it shows (from src, or data-src before stage.load ran).
  function art(stopEl) {
    const img = stopEl && stopEl.querySelector(".frame > img:not(.alt-art)");
    if (!img) return null;
    const url = img.getAttribute("src") || img.dataset.src || "";
    const m = url.match(/([^/]+?)(?:\.anim)?\.svg(?:#.*)?$/);
    return m ? { img, id: m[1] } : null;
  }

  function load() {
    if (ids || loading) return loading;
    // after first paint: the list is tiny, but nothing on the first view needs it
    const idle = new Promise((r) => (typeof requestAnimationFrame === "function" ? requestAnimationFrame(() => setTimeout(r, 0)) : setTimeout(r, 0)));
    loading = idle.then(() => fetch(base + list))
      .then((r) => (r.ok ? r.json() : []))
      .catch(() => [])
      .then((a) => { ids = new Set(Array.isArray(a) ? a : []); return ids; });
    return loading;
  }

  function stop(stopEl) {
    const a = art(stopEl);
    if (a && a.img.dataset.anim) {
      delete a.img.dataset.anim;
      if (a.img.dataset.src) a.img.dataset.src = still(a.id);
      else a.img.src = still(a.id);
    }
    if (active === stopEl) active = null;
  }

  function start(stopEl) {
    if (mq.matches || !ids) return;
    const a = art(stopEl);
    if (!a || !ids.has(a.id)) return;
    if (active && active !== stopEl) stop(active);
    const url = `${moving(a.id)}#r${++n}`;
    a.img.dataset.anim = "1";
    if (a.img.dataset.src) { a.img.dataset.src = url; return; } // stage.load will set it
    // if the animated file is missing, quietly go back to the still one
    a.img.addEventListener("error", () => { if (a.img.dataset.anim) { delete a.img.dataset.anim; a.img.src = still(a.id); } }, { once: true });
    a.img.src = url;
    active = stopEl;
  }

  const onChange = () => {
    if (mq.matches) { if (active) stop(active); }
    else if (wanted) start(wanted);
  };
  if (mq.addEventListener) mq.addEventListener("change", onChange);
  else if (mq.addListener) mq.addListener(onChange);

  return {
    onActive(stopEl) {
      wanted = stopEl;
      if (mq.matches || !stopEl) return;
      if (ids) start(stopEl);
      else load().then(() => { if (wanted === stopEl) start(stopEl); });
    },
    onInactive(stopEl) {
      if (wanted === stopEl) wanted = null;
      if (stopEl) stop(stopEl);
    },
    preload(stopEl) {
      if (mq.matches || !stopEl) return;
      load().then(() => {
        const a = art(stopEl);
        if (a && ids.has(a.id)) { const i = new Image(); i.decoding = "async"; i.src = moving(a.id); }
      });
    },
    // for tests
    get ids() { return ids; },
    get reduced() { return mq.matches; },
  };
}
