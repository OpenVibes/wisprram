// Joins the page and the stick: the scroll goes in, words come out, and the big key is under the visitor's finger.
import { END, REST, createScene } from "./scene/scene.js";
const $ = (s, el = document) => el.querySelector(s), $$ = (s, el = document) => [...el.querySelectorAll(s)];
const ramp = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
// when each text is there, in the story's own measure: it comes, stays, goes
const WHEN = { say: [0.6, 0.84, 1.36, 1.54], server: [1.66, 1.88, 2.56, 2.74], gone: [2.86, 3.06, 3.46, 3.62], small: [3.7, 3.92, 4.52, 4.7], pack: [4.82, 5.02, 5.6, 5.78], back: [6.0, 6.26, 99, 100] };
const SCREENS = 7.4;                                    // the whole story, in screens of scrolling

export async function startStory() {
  const root = document.documentElement, story = $(".story"), stage = $(".stage"), hero = $(".hero"), steps = $$(".step"), counted = $("#counted");
  await Promise.all(['700 40px "Figtree"', '600 40px "Figtree"'].map((f) => document.fonts.load(f))).catch(() => {});   // the slips are printed in the page's own type
  const scene = await createScene({ canvas: $("#scene") });
  let top = 0, screen = 1;
  const at = (y) => ((y - top) / screen) * (END / SCREENS);
  function measure() {
    const w = stage.clientWidth, h = stage.clientHeight, layout = window.stageLayout(w, h); screen = (story.offsetHeight - h) / SCREENS; top = story.offsetTop; root.dataset.layout = layout;
    const a = $(".actions", hero), was = a.style.transform; a.style.transform = "none"; const text = (a.getBoundingClientRect().bottom - stage.getBoundingClientRect().top) / h; a.style.transform = was;
    const hint = $(".hint", hero); scene.resize(w, h, layout, text, (hero.offsetHeight - hint.offsetHeight - 4) / h);   // a phone's browser bars make the hero shorter than the stage
  }
  const show = (el, k, y) => { el.style.opacity = k.toFixed(3); el.style.visibility = k < 0.004 ? "hidden" : "visible"; const [a, b] = (el.parts ||= [el.firstElementChild, [...el.children].slice(1)]); a.style.transform = `translateY(${y.toFixed(1)}px)`; for (const e of b) e.style.transform = `translateY(${(y * 1.7).toFixed(1)}px)`; };   // near things move faster
  scene.onFrame = (u, s) => {
    const go = ramp(0.12, 0.5, u); show(hero, 1 - go, -go * 130);
    for (const el of steps) { const [a, b, c, d] = WHEN[el.dataset.step], i = ramp(a, b, u), o = ramp(c, d, u); show(el, i * (1 - o), (1 - i) * 70 - o * 90); }
    stage.classList.toggle("hand", s.hover === "key" && u < 0.45); if (s.dusk > 0.5 !== root.classList.contains("dusk")) { root.classList.toggle("dusk"); dispatchEvent(new Event("dusk")); }
  };
  scene.onLine = (n) => { counted.textContent = n === 0 ? "A little longer. Like you mean it." : n === 1 ? "That’s all it takes." : n < 5 ? "And again. It doesn’t mind." : "You’re good at this. Try the real one?"; };
  measure(); scene.setScroll(at(scrollY), true); root.dataset.shadows = scene.shadows;
  new ResizeObserver(() => { measure(); scene.setScroll(at(scrollY)); }).observe(stage);

  const tell = (e, inside) => { const r = stage.getBoundingClientRect(); scene.pointer(e.clientX - r.left, e.clientY - r.top, inside && e.clientY < r.bottom); };
  addEventListener("pointermove", (e) => { if (e.pointerType !== "touch") tell(e, true); }, { passive: true });
  root.addEventListener("pointerleave", (e) => tell(e, false));
  // a finger on the stick holds the key; everywhere else it scrolls the page
  stage.addEventListener("pointerdown", (e) => { if (e.target.closest("a, button") || e.button) return; tell(e, true); if (scene.hover === "key" && scene.press()) { stage.setPointerCapture(e.pointerId); e.preventDefault(); } });
  for (const n of ["touchstart", "touchmove"]) stage.addEventListener(n, (e) => { if (scene.held) e.preventDefault(); }, { passive: false });
  const drop = (e) => { scene.release(); if (e.pointerType === "touch") tell(e, false); };
  stage.addEventListener("pointerup", drop); stage.addEventListener("pointercancel", drop); stage.addEventListener("contextmenu", (e) => { if (scene.held || scene.hover === "key") e.preventDefault(); });
  // the real key works, too
  const real = (e) => e.code === "AltRight" || (e.code === "ControlRight" && root.dataset.os !== "mac");
  addEventListener("keydown", (e) => { if (real(e) && !e.repeat) scene.press(); else if (scene.held && !real(e)) scene.release(); }); addEventListener("keyup", (e) => { if (real(e)) scene.release(); }); addEventListener("blur", () => scene.release());
  const forMe = $("#hold"); forMe.addEventListener("click", () => { if (scene.press()) setTimeout(() => scene.release(), 1300); });

  let near = true;
  const run = () => (near && !document.hidden && !root.classList.contains("reading") ? scene.start() : scene.stop());
  new IntersectionObserver(([e]) => { near = e.isIntersecting; run(); }).observe(stage);
  document.addEventListener("visibilitychange", run); addEventListener("reading", run); run();
  requestAnimationFrame(() => root.classList.add("ready"));
  return { scene, scroll: (y) => scene.setScroll(at(y)), over: (y) => at(y) < END + 0.75, places: () => Object.fromEntries(Object.entries(REST).map(([k, v]) => [k, top + ((v * SCREENS) / END) * screen])) };
}
