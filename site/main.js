// WisprRam's page. This file starts everything: the stick is in story.js, the keys that open are in tiles.js.
import { startTiles } from "./tiles.js";
const $ = (s, el = document) => el.querySelector(s), $$ = (s, el = document) => [...el.querySelectorAll(s)], root = document.documentElement;
const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;

{ // Copy buttons. Plain http has no clipboard API, so there is a second way.
  const copy = async (text) => {
    try { await navigator.clipboard.writeText(text); return true; } catch {}
    const t = Object.assign(document.createElement("textarea"), { value: text }); t.style.cssText = "position:fixed;opacity:0"; document.body.append(t); t.select(); const ok = document.execCommand("copy"); t.remove(); return ok;
  };
  for (const box of $$(".cmd")) {
    const b = document.createElement("button"), pre = $("pre", box); b.type = "button"; b.textContent = "Copy";
    b.addEventListener("click", async () => { const ok = await copy(pre.textContent); b.textContent = ok ? "Copied" : "Select it"; if (!ok) getSelection().selectAllChildren(pre); clearTimeout(b.timer); b.timer = setTimeout(() => { b.textContent = "Copy"; }, 1800); });
    box.append(b);
  }
}

{ // The bench: one sentence, with the server and without it
  const LINES = [
    ["um so let’s meet at four, no, at five, uh, at the bakery", "Let’s meet at five, at the bakery.", "So let’s meet it for, no, at five, ah, at the bakery."],
    ["remember to buy milk eggs bread and coffee", "Remember to buy:\n- Milk\n- Eggs\n- Bread\n- Coffee", "Remember to buy milk, eggs, bread and coffee."],
    ["dear team, new paragraph, thanks for the quick turnaround on the release", "Dear team,\n\nThanks for the quick turnaround on the release.", "Dear Team,\n\nThanks for the quick turnaround on the release."],
    ["माफ़ कीजिए, मैं पाँच मिनट देर से आऊँगा", "माफ़ कीजिए, मैं पाँच मिनट देर से आऊँगा।", "माफ़ कीजिए मैं 5 मिनट देर से आऊँगा."],
  ];
  const box = $("#lines"), text = $("#note-text"), by = $("#note-by"), pill = $("#pill"), bench = $(".bench"), cord = $("#cord"), talk = $("#talk"); let now = 0, there = true, since = 0, run = 0, down = false;
  pill.append(...Array.from({ length: 17 }, (_, i) => { const e = document.createElement("i"); e.style.cssText = `--i:${i};--h:${(0.35 + 0.65 * Math.abs(Math.sin(i * 1.7) * Math.cos(i * 0.6))).toFixed(2)}`; return e; }));
  const say = (s) => { $("b", pill).textContent = s; };
  const buttons = LINES.map(([said], i) => { const b = document.createElement("button"); b.type = "button"; b.setAttribute("role", "radio"); b.textContent = `“${said}”`; if (i === 3) b.lang = "hi"; b.addEventListener("click", () => pick(i)); b.addEventListener("keydown", (e) => { const d = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 }[e.key]; if (d) { e.preventDefault(); pick((now + d + LINES.length) % LINES.length); buttons[now].focus(); } }); return b; });
  box.append(...buttons);
  function pick(i) { now = i; buttons.forEach((b, n) => { b.setAttribute("aria-checked", n === i); b.tabIndex = n === i ? 0 : -1; }); }
  async function write() {
    const mine = ++run, away = !there, out = LINES[now][away ? 2 : 1]; say(away ? "Writing on this computer" : "Writing"); await new Promise((r) => setTimeout(r, calm ? 0 : 420)); if (mine !== run) return;
    text.lang = now === 3 ? "hi" : "en"; const parts = out.split(/(?<=\s)/); for (let i = 1; i <= parts.length; i++) { text.textContent = parts.slice(0, i).join(""); if (!calm) await new Promise((r) => setTimeout(r, 46)); if (mine !== run) return; }
    by.textContent = away ? "Written on this computer" : "Tidied up by your server"; const n = out.split(/\s+/).filter((w) => w !== "-").length; say(away ? `${n} words on this computer` : `${n} words`);
  }
  const press = () => { if (down) return; down = true; run++; since = performance.now(); bench.classList.add("talking"); text.textContent = ""; by.textContent = ""; };
  const let_go = () => { if (!down) return; down = false; const wait = Math.max(0, 700 - (performance.now() - since)); setTimeout(() => { if (down) return; bench.classList.remove("talking"); write(); }, calm ? 0 : wait); };
  talk.addEventListener("pointerdown", (e) => { if (e.button) return; talk.setPointerCapture(e.pointerId); press(); }); talk.addEventListener("pointerup", let_go); talk.addEventListener("pointercancel", let_go); talk.addEventListener("contextmenu", (e) => e.preventDefault());
  talk.addEventListener("keydown", (e) => { if ((e.key === " " || e.key === "Enter") && !e.repeat) { e.preventDefault(); press(); } }); talk.addEventListener("keyup", (e) => { if (e.key === " " || e.key === "Enter") let_go(); }); talk.addEventListener("blur", let_go);
  talk.addEventListener("click", (e) => { if (e.detail === 0 && !down) { press(); let_go(); } });   // screen readers click without a pointer
  cord.addEventListener("click", () => { there = !there; cord.setAttribute("aria-checked", there); $("span", cord).textContent = there ? "The server is there" : "The server is gone"; bench.classList.toggle("away", !there); if (!down) write(); });
  pick(0); text.textContent = LINES[0][1]; by.textContent = "Tidied up by your server";
}

(async () => { // Downloads: the right file for this computer, straight from the latest release
  const cfg = window.WISPRRAM || { owner: "OpenVibes", repo: "wisprram" }, os = root.dataset.os, kind = { mac: "mac", win: "win", linux: "deb" }[os], NAME = { mac: "Download for Mac", win: "Download for Windows", deb: "Download for Linux" };
  const IS = { mac: /-arm64\.dmg$/i, win: /\.exe$/i, deb: /_amd64\.deb$/i, appimage: /\.AppImage$/i }, main = $$('[data-get="main"]');
  $(`[data-for="${os}"]`)?.classList.add("yours"); for (const a of main) { if (kind) $("span", a).textContent = NAME[kind]; else a.href = "#setup"; }
  const KEEP = "wr-latest-2"; let rel = null; try { const k = JSON.parse(sessionStorage.getItem(KEEP)); if (k && Date.now() - k.t < 6e5) rel = k.v; } catch {}
  try {
    if (!rel) { const r = await fetch(`https://api.github.com/repos/${cfg.owner}/${cfg.repo}/releases/latest`); if (!r.ok) throw r.status; const j = await r.json(); rel = { v: j.tag_name, files: j.assets.map((a) => [a.name, a.browser_download_url, a.size]) }; try { sessionStorage.setItem(KEEP, JSON.stringify({ t: Date.now(), v: rel })); } catch {} }
    for (const [k, is] of Object.entries(IS)) { const f = rel.files.find(([n]) => is.test(n)), a = $(`[data-asset="${k}"]`); if (!f) continue; a.href = f[1]; $("span", a).textContent += `, ${Math.round(f[2] / 1e6)} MB`; if (k === kind) for (const m of main) m.href = f[1]; }
  } catch {}   // every button already leads to the release page
})();

{ // The film
  const stage = $("#film-stage"), video = $("#film-video"), fail = () => { stage.classList.remove("playing"); $("#film-err").hidden = false; };
  $("#film-play").addEventListener("click", () => { video.controls = true; video.play().catch(fail); });
  video.addEventListener("play", () => stage.classList.add("playing")); video.addEventListener("ended", () => { video.controls = false; stage.classList.remove("playing"); video.load(); });
  $("source", video).addEventListener("error", fail);
}

// ------------------------------------------------------------------ the bar, the links and the story
const tiles = startTiles({ calm }), nav = $(".nav"), theme = $("meta[name=theme-color]"); let story = null, last = scrollY;
const colour = () => { theme.content = root.dataset.at !== "story" ? "#f8f1e4" : root.classList.contains("dusk") ? "#2d1119" : "#b83d24"; }; addEventListener("dusk", colour);
function onScroll() {
  const y = scrollY; story?.scroll(y);
  if (Math.abs(y - last) > 6) { nav.classList.toggle("away", y > last && y > innerHeight * 0.4); last = y; }
  const at = (story ? story.over(y) : y < $(".story").offsetHeight - 80) ? "story" : "calm"; if (root.dataset.at !== at) { root.dataset.at = at; colour(); }
}
addEventListener("scroll", onScroll, { passive: true }); addEventListener("resize", onScroll);
const jump = (id, smooth = true) => {
  if (id === "download") id = "setup"; if (tiles.open(id)) return; const y = story?.places()[id], how = smooth && !calm ? "smooth" : "instant";
  if (y !== undefined) scrollTo({ top: y, behavior: how }); else (id === "top" ? document.body : document.getElementById(id))?.scrollIntoView({ behavior: how });
};
document.addEventListener("click", (e) => {
  const a = e.target.closest('a[href^="#"]'); if (!a) return;
  e.preventDefault(); const id = a.getAttribute("href").slice(1); history.replaceState(null, "", id === "top" ? location.pathname : "#" + id); jump(id);
  if (a.classList.contains("skip")) $("#talk").focus({ preventScroll: true });
});
addEventListener("hashchange", () => jump(decodeURIComponent(location.hash.slice(1)) || "top"));
if (root.classList.contains("live")) {
  try { const { startStory } = await import("./story.js"); story = await startStory(); }
  catch (e) { console.warn("3D is off:", e); root.classList.remove("live", "ready"); }
}
onScroll();
if (location.hash.length > 1) jump(decodeURIComponent(location.hash.slice(1)), false);
