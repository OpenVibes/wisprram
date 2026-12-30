// The tiles: they grow into their details from where they lie, and shrink back into their place.
const $ = (s, el = document) => el.querySelector(s), $$ = (s, el = document) => [...el.querySelectorAll(s)];
/** A spring as a CSS linear() curve. */
function curve(bounce) {
  const z = 1 - bounce, w = 9.2, out = [];
  for (let i = 0; i <= 40; i++) { const t = i / 40; let x; if (z < 1) { const d = w * Math.sqrt(1 - z * z); x = 1 - Math.exp(-z * w * t) * (Math.cos(d * t) + ((z * w) / d) * Math.sin(d * t)); } else x = 1 - Math.exp(-w * t) * (1 + w * t); out.push(i === 40 ? 1 : +x.toFixed(4)); }
  return `linear(${out.join(",")})`;
}
const OPEN = { duration: 720, easing: curve(0.2), fill: "both" }, CLOSE = { duration: 420, easing: curve(0), fill: "both" };

export function startTiles({ calm }) {
  const root = document.documentElement, dialog = $("#page-open"), inside = $("#po-in"), cover = $("#po-cover"), skin = $("#po-skin"), tiles = $$(".tile");
  let now = null, closing = false, moves = [];
  const face = (t) => $(".face", t);
  function fill(t) {
    if (now) now.append(inside.firstElementChild);
    now = t; inside.append($(".detail", t)); inside.scrollTop = dialog.scrollTop = 0; dialog.setAttribute("aria-label", $("h3", inside).textContent);
    dialog.style.cssText = t.style.cssText; cover.replaceChildren($(".face img", t).cloneNode()); skin.replaceChildren(...[...face(t).childNodes].map((n) => n.cloneNode(true)));
    history.replaceState(null, "", "#" + t.id);
  }
  /** What makes the big page look like the small one. */
  function small(t) {
    const a = face(t).getBoundingClientRect(), b = dialog.getBoundingClientRect(), w = dialog.offsetWidth, h = dialog.offsetHeight, x = (innerWidth - w) / 2, y = (innerHeight - h) / 2, s = Math.max(a.width / w, a.height / h), wide = a.width / s, high = a.height / s;
    return { transform: `translate(${a.left - x}px, ${a.top - y}px) scale(${s})`, clipPath: `inset(0px ${w - wide}px ${h - high}px 0px round ${16 / s}px)`, s, wide, high };
  }
  const flat = { transform: "translate(0px, 0px) scale(1)", clipPath: "inset(0px 0px 0px 0px round 22px)" };
  const stop = () => { const c = getComputedStyle(dialog), k = { transform: c.transform === "none" ? flat.transform : c.transform, clipPath: c.clipPath === "none" ? flat.clipPath : c.clipPath }, o = getComputedStyle(skin).opacity; moves.forEach((m) => m.cancel()); moves = []; return [k, +o]; };
  function push(t, on) {   // the neighbours make room
    if (calm) return; const a = face(t).getBoundingClientRect(), x = a.left + a.width / 2, y = a.top + a.height / 2;
    for (const o of tiles) { if (o === t) continue; const b = o.getBoundingClientRect(), dx = b.left + b.width / 2 - x, dy = b.top + b.height / 2 - y, d = Math.hypot(dx, dy) || 1, k = on ? Math.max(0, 1 - d / 620) * 26 : 0; o.style.transform = k ? `translate(${(dx / d) * k}px, ${(dy / d) * k}px)` : ""; }
  }
  const reading = (on) => { root.classList.toggle("reading", on); dispatchEvent(new Event("reading")); };
  function open(t) {
    if (dialog.open && !closing) return step(t);
    const again = closing; closing = false; let from = null, seen = 1;
    if (again) { [from, seen] = stop(); if (now !== t) { now.classList.remove("out"); from = null; seen = 1; } }
    if (now !== t || !dialog.open) fill(t); if (!dialog.open) dialog.showModal(); inside.focus({ preventScroll: true });
    push(t, true); t.classList.add("out"); reading(true); if (calm) { skin.style.opacity = 0; return; }
    const k = small(t); skin.style.setProperty("--s", 1 / k.s); skin.style.width = k.wide + "px"; skin.style.height = k.high + "px"; from ||= { transform: k.transform, clipPath: k.clipPath };
    moves = [dialog.animate([from, flat], OPEN), skin.animate([{ opacity: seen }, { opacity: 0 }], { duration: 200, delay: 40, easing: "ease-out", fill: "both" })];
    if (!again) {
      $$(".say > *, .say li", inside).forEach((e, i) => e.animate([{ opacity: 0, transform: "translateY(18px)" }, { opacity: 1, transform: "none" }], { duration: 420, delay: 150 + i * 32, easing: "cubic-bezier(.2,.7,.2,1)", fill: "backwards" }));
      $(".media", inside).animate([{ opacity: 0, transform: "perspective(1400px) rotateY(-16deg) translateX(60px)" }, { opacity: 1, transform: "perspective(1400px) rotateY(0) translateX(0)" }], { duration: 620, delay: 130, easing: "cubic-bezier(.2,.8,.2,1)", fill: "backwards" });
    }
  }
  function close() {
    if (!dialog.open || closing) return; const t = now; push(t, false); reading(false); history.replaceState(null, "", location.pathname + location.search);
    const done = () => { closing = false; moves.forEach((m) => m.cancel()); moves = []; dialog.close(); t.classList.remove("out"); t.append(inside.firstElementChild); now = null; face(t).focus({ preventScroll: true }); };
    const r = face(t).getBoundingClientRect(); if (r.bottom < 80 || r.top > innerHeight - 80) t.scrollIntoView({ block: "center", behavior: "instant" });
    if (calm) return done();
    closing = true; const [from, seen] = stop(), k = small(t); skin.style.setProperty("--s", 1 / k.s); skin.style.width = k.wide + "px"; skin.style.height = k.high + "px";
    moves = [dialog.animate([from, { transform: k.transform, clipPath: k.clipPath }], CLOSE), skin.animate([{ opacity: seen }, { opacity: 1 }], { duration: 170, delay: 40, fill: "both" })];
    const mine = moves[0]; mine.finished.then(() => { if (closing && moves[0] === mine) done(); }).catch(() => {});
  }
  function step(t, way = 1) {
    if (t === now) return; push(now, false); now.classList.remove("out"); stop(); skin.style.opacity = 0; fill(t); push(t, true); t.classList.add("out"); dispatchEvent(new Event("reading"));
    if (!calm) { inside.firstElementChild.animate([{ opacity: 0, transform: `translateX(${way * 70}px)` }, { opacity: 1, transform: "none" }], { duration: 380, easing: "cubic-bezier(.2,.8,.2,1)" }); cover.animate([{ opacity: 0.2 }, { opacity: 1 }], { duration: 300 }); }
  }
  const go = (d) => step(tiles[(tiles.indexOf(now) + d + tiles.length) % tiles.length], d);
  for (const t of tiles) {
    const f = face(t);
    f.addEventListener("click", () => open(t));
    f.addEventListener("pointermove", (e) => { if (e.pointerType === "touch" || calm) return; const r = f.getBoundingClientRect(); f.style.setProperty("--rx", (((e.clientY - r.top) / r.height - 0.5) * -9).toFixed(2) + "deg"); f.style.setProperty("--ry", (((e.clientX - r.left) / r.width - 0.5) * 11).toFixed(2) + "deg"); });
    f.addEventListener("pointerleave", () => { f.style.setProperty("--rx", "0deg"); f.style.setProperty("--ry", "0deg"); });
  }
  dialog.addEventListener("cancel", (e) => { e.preventDefault(); close(); });
  dialog.addEventListener("click", (e) => {
    const b = e.target.closest("button"); if (b?.dataset.go) go(+b.dataset.go); else if (b && "close" in b.dataset) close();
    else if (e.target === dialog) { const r = dialog.getBoundingClientRect(); if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) close(); }
  });
  dialog.addEventListener("keydown", (e) => { const d = { ArrowRight: 1, ArrowLeft: -1 }[e.key]; if (d && !e.target.closest("input, video")) { e.preventDefault(); go(d); } if (e.key === "Escape") { e.preventDefault(); close(); } });
  return { open(id) { const t = tiles.find((x) => x.id === id); if (!t) return false; if (!dialog.open) t.scrollIntoView({ block: "center", behavior: "instant" }); open(t); return true; } };
}
