// One stick, one server, one light, one camera. Everything is worked out from a single number, the place in the
// story `u`, and from how long the visitor has held the key.
import { T, C, arc, clamp, damp, hump, image, io3, lanes, mix, out3, ramp, rnd, seg, spring, texture } from "./kit.js";
import { KEY, SLOT, makeStick, slip } from "./stick.js";
import { makeCable, makeServer, makeVoice, makeWords } from "./server.js";
import { makeRoom, shadowsWork, studio } from "./light.js";

export const END = 7;
export const REST = { top: 0, say: 1.12, server: 2.42, gone: 3.32, small: 4.42, pack: 5.36, back: 6.75 };
export const U = { drop: [1.22, 1.5], there: [1.62, 1.92], crumbs: 1.9, home: [2.08, 2.28], slip1: [2.24, 2.4], out: [2.78, 3.02], talk: [3.74, 4.12], slip2: [4.16, 4.34], chips: 4.86, plug: [5.98, 6.2] };
export const LANGS = [["EN", "English"], ["हि", "Hindi"], ["ES", "Spanish"], ["日本", "Japanese"]];
export const WORDS = ["um", "so", "let’s meet", "at four", "no", "at five", "uh", "at the bakery"];
/** What the visitor's own key presses write. */
export const LINES = ["Running five minutes late. Save me a seat.", "Can you send the slides before lunch?", "Thursday works. Let’s say ten.", "Please don’t water the cactus. I mean it.", "Cake is in the fridge. Act surprised.", "It builds. I’m going home."];
const FOV = 27;

// ------------------------------------------------------------------ the camera: what has to be in the picture, and from where
// [when, box middle x y z, half width, half height, angle, height]
const STOPS = [
  [0, 1.05, 4.5, -1, 6.5, 5.0, 15, 15], [0.35, 1.05, 4.5, -1, 6.5, 5.0, 13, 15],
  [0.95, 0, 5.4, 0, 6.0, 5.5, 5, 12], [1.45, 0, 5.2, 0, 6.0, 5.5, 1, 12],
  [1.9, 1.9, 4.2, -2.4, 7.3, 5.2, 21, 15], [2.55, 1.8, 4.2, -2.4, 7.3, 5.2, 24, 15],
  [3.0, 2.3, 3.9, -2.6, 7.2, 5.1, 28, 17], [3.45, 2.3, 3.9, -2.6, 7.2, 5.1, 31, 17],
  [3.9, 0, 4.6, 0, 5.9, 4.9, 8, 13], [4.5, 0, 4.6, 0, 5.9, 4.9, 1, 13],
  [5.0, 0, 2.9, 0.3, 6.2, 4.3, -13, 36], [5.55, 0, 2.9, 0.3, 6.2, 4.3, -17, 36],
  [6.2, 1.05, 4.5, -1, 6.5, 5.0, 14, 15], [END, 1.05, 4.5, -1, 6.5, 5.0, 17, 15],
];
// on a phone the camera goes closer to the server and its plug
const NARROW = { 3: [5.4, 3.7, -3.2, 5.4, 4.9, 28, 17], 3.45: [5.4, 3.7, -3.2, 5.4, 4.9, 31, 17] };
// which part of the window the box may fill: x0, y0, x1, y1
export const PLACES = { wide: [0.455, 0.1, 0.985, 0.95], tall: [0.03, 0.46, 0.97, 0.95], low: [0.48, 0.12, 0.99, 0.96], still: [0.04, 0.05, 0.96, 0.95] };

export async function createScene({ canvas }) {
  const phone = matchMedia("(pointer: coarse)").matches, mark = await image("mark.webp", new URL("./", import.meta.url));
  const renderer = new T.WebGLRenderer({ canvas, antialias: true, powerPreference: "high-performance" });
  renderer.toneMapping = T.NoToneMapping; renderer.shadowMap.enabled = true; renderer.shadowMap.type = T.PCFShadowMap;
  let dpr = Math.min(devicePixelRatio || 1, phone ? 1.75 : 2); renderer.setPixelRatio(dpr);
  const scene = new T.Scene(), camera = new T.PerspectiveCamera(FOV, 1, 0.5, 260);

  const pm = new T.PMREMGenerator(renderer); scene.environment = pm.fromScene(studio(), 0.02).texture; pm.dispose();
  const key = new T.DirectionalLight("#fff3e6", 2.2); key.castShadow = true; key.shadow.mapSize.setScalar(phone ? 1024 : 2048); key.shadow.radius = 2.4; key.shadow.bias = -0.0004; key.shadow.normalBias = 0.03; Object.assign(key.shadow.camera, { left: -13, right: 14, top: 13, bottom: -9, near: 1, far: 130 });
  const sky = new T.HemisphereLight("#ffffff", "#8a3a2a", 1.1), spot = new T.PointLight(C.glow, 0, 14, 1.4); spot.position.set(0, 6.2, 3.4); key.position.set(-25, 40, 34); key.target.position.set(1, 3, -2); scene.add(key, key.target, sky, spot);
  if (!shadowsWork(renderer)) { renderer.shadowMap.type = T.VSMShadowMap; key.shadow.radius = 4; key.shadow.blurSamples = 10; if (!shadowsWork(renderer)) { renderer.shadowMap.enabled = false; key.castShadow = false; } }
  const room = makeRoom(scene, C.room), BRIGHT = new T.Color(C.room), DUSK = new T.Color(C.dusk);

  const stick = makeStick(scene, mark, LANGS), server = makeServer(scene), cable = makeCable(scene), words = makeWords(scene, WORDS), voice = makeVoice(scene, [-5.6, 7.3, 1.6], KEY);
  const LATER = slip("Let’s meet at five, at the bakery.", "tidied up by your server"), SMALL = slip("On the train now. Start without me.", "written on this Mac"), OWN = LINES.map((t) => slip(t, "")), HELLO = slip("Hold the big key. Say anything.", "then let go"), BACK = slip("Home. Did the cactus make it?", "tidied up by your server");
  for (const t of [LATER, SMALL, HELLO, BACK, ...OWN]) renderer.initTexture(t); scene.traverse((o) => { if (o.material?.map) renderer.initTexture(o.material.map); });

  // ---------------------------------------------------------------- the window
  const view = { w: 1, h: 1, layout: "wide" }; let path = null;
  function resize(w, h, layout, from = 0, to = 1) {
    Object.assign(view, { w, h, layout }); renderer.setSize(w, h, false); camera.aspect = w / h;
    path = lanes(STOPS.map(([t, ...r]) => {
      const [x, y, z, hw, hh, az, el] = (layout === "tall" && NARROW[t]) || r;
      const [x0, top, x1, low] = PLACES[layout], first = layout === "tall" && t < 0.5, y0 = first ? Math.max(top, from + 0.02) : top, y1 = first ? Math.min(low, to) - 0.035 : low, unit = Math.min(((x1 - x0) * w) / (2 * hw), ((y1 - y0) * h) / (2 * hh));
      return [t, x, y, z, Math.log(h / unit), az, el, (x0 + x1) / 2 - 0.5, (y0 + y1) / 2 - 0.5];
    }));
  }

  // ---------------------------------------------------------------- the key under the visitor's finger
  const hand = { down: false, k: 0, since: -9, made: 0, up: -9, loud: 0 };
  const ptr = { x: 0, y: 0, sx: 0, sy: 0, inside: false }, eye = new T.Vector3(), aim = new T.Vector3(), ray = new T.Raycaster(), at2 = new T.Vector2(), v = new T.Vector3();
  let u = 0, uS = 0, time = 0, hover = "", onFrame = () => {}, onLine = () => {};

  // where the spoken words hang before the key takes them
  const HANG = [[-4.6, 9.7, 0.4], [-2.6, 9.55, 0.6], [1.2, 9.75, 0.3], [-3.4, 8.1, 0.8], [-0.9, 8.2, 0.9], [1.6, 8.05, 0.7], [4.2, 8.3, 0.4], [0.7, 6.5, 1.0]], WASTE = [0, 1, 3, 4, 6];
  const CRUMB = [[9.0, 0.24, -1.6], [7.5, 0.24, -2.2], [0, 0, 0], [10.2, 0.24, -0.4], [8.6, 0.24, -3.0], [0, 0, 0], [9.6, 0.55, -2.2]];

  function pose(dt) {
    // camera
    const [x, y, z, lh, az, el, sx, sy] = path(uS), high = Math.exp(lh), d = high / 2 / Math.tan((FOV * Math.PI) / 360), a = ((az + ptr.sx * 4) * Math.PI) / 180, e = ((el - ptr.sy * 2) * Math.PI) / 180;
    aim.set(x, y, z); eye.set(Math.sin(a) * Math.cos(e), Math.sin(e), Math.cos(a) * Math.cos(e)).multiplyScalar(d).add(aim); if (eye.y < 0.4) eye.y = 0.4;
    camera.position.copy(eye); camera.lookAt(aim); camera.near = Math.max(0.3, d * 0.2); camera.far = d + 190; camera.setViewOffset(view.w, view.h, -sx * view.w, -sy * view.h, view.w, view.h); camera.updateMatrixWorld();

    // the server: there, gone, there again
    const out = io3(seg(uS, ...U.out)) * (1 - io3(seg(uS, ...U.plug))), on = uS < 4 ? 1 - seg(uS, U.out[0] + 0.03, U.out[0] + 0.06) : seg(uS, U.plug[1], U.plug[1] + 0.05), dusk = ramp(U.out[0] + 0.03, U.out[1] + 0.12, uS) * (1 - ramp(U.plug[1] - 0.03, U.plug[1] + 0.22, uS));
    key.intensity = mix(2.2, 0.5, dusk); sky.intensity = mix(1.1, 0.42, dusk); scene.environmentIntensity = mix(0.42, 0.2, dusk); room.material.color.lerpColors(BRIGHT, DUSK, dusk);
    const small = dusk * ramp(3.62, 3.86, uS) * (1 - ramp(5.9, 6.1, uS)); spot.intensity = small * 34;
    const think = ramp(U.there[1] - 0.08, U.there[1], uS) * (1 - ramp(U.home[0], U.home[0] + 0.06, uS)); server.pose(on, think, time); cable.pose(out);
    cable.beads([0, 1, 2, 3, 4].map((i) => { const go = seg(uS, U.there[0] + i * 0.025, U.there[1] - 0.1 + i * 0.025), back = seg(uS, U.home[0] + i * 0.02, U.home[1] - 0.08 + i * 0.02); return back > 0 ? 1 - back : go; }));

    // the key, by hand or by the story
    const mine = uS < 0.5 ? 1 : 0; if (!mine) hand.down = false;
    hand.k = damp(hand.k, hand.down ? 1 : 0, hand.down ? 26 : 16, dt); hand.loud = damp(hand.loud, hand.down ? 1 : 0, hand.down ? 9 : 14, dt);
    const press = Math.max(hand.k * mine, ramp(1.12, 1.2, uS) * (1 - ramp(1.5, 1.58, uS)), ramp(U.talk[0] - 0.05, U.talk[0], uS) * (1 - ramp(U.talk[1], U.talk[1] + 0.05, uS))); stick.press(press);
    stick.led(Math.max(hand.k * mine, press, small * 0.8)); voice(Math.max(hand.loud * mine, ramp(U.talk[0], U.talk[0] + 0.1, uS) * (1 - ramp(U.talk[1] - 0.04, U.talk[1] + 0.03, uS)), 0.42 * ramp(0.62, 0.8, uS) * 0), time);

    // slips of paper
    const t1 = seg(uS, ...U.slip1), t2 = seg(uS, ...U.slip2);
    if (uS < 0.6) {
      const n = hand.made - 1, age = time - hand.since, leave = Math.max(ramp(0.1, 0.5, uS), hand.down ? out3(clamp((time - hand.up) / 0.5)) : 0);
      stick.paper(0, n < 0 ? HELLO : OWN[n % OWN.length], n < 0 ? 1 : spring(age, 1.5, 0.62), leave, Math.sin(time * 1.1) * 0.012); stick.paper(1, HELLO, 0);
    } else if (uS > 5.5) { stick.paper(0, BACK, out3(seg(uS, 6.36, 6.54)), 0, Math.sin(time * 1.1) * 0.01); stick.paper(1, SMALL, 0); }
    else { stick.paper(0, LATER, out3(t1), ramp(2.6, 2.76, uS), Math.sin(time * 1.1) * 0.01); stick.paper(1, SMALL, out3(t2), ramp(4.6, 4.8, uS), Math.sin(time * 1.1) * 0.01); }

    // the words: they hang in the air, the key takes them, and what nobody needs falls out at the server
    words.forEach(({ g, long }, i) => {
      const come = seg(uS, 0.62 + i * 0.045, 0.86 + i * 0.045), go = seg(uS, U.drop[0] + i * 0.02, U.drop[0] + 0.12 + i * 0.02), waste = WASTE.indexOf(i), fall = waste < 0 ? 0 : seg(uS, U.crumbs + waste * 0.035, U.crumbs + 0.16 + waste * 0.035);
      if (go < 1) { const h = HANG[i], s = spring(come * 1.2, 1.6, 0.6); g.visible = come > 0; const p = arc([h[0], h[1] + Math.sin(time * 1.1 + i * 2) * 0.09, h[2]], [0, KEY[1] + 0.3, KEY[2]], go * go, 0.7); g.position.set(...p); g.rotation.set(0, 0, (rnd(i) - 0.5) * 0.26 + Math.sin(time * 0.9 + i) * 0.02 + go * 0.9 * (i % 2 ? 1 : -1)); g.scale.setScalar(Math.max(0.001, s * (1 - go * 0.85))); }
      else if (fall > 0 && uS < 6.05) { const c = CRUMB[i]; g.visible = true; g.position.set(...arc([5.6 + (rnd(i * 3) - 0.5) * 1.6, 2.4, -3.9], c, fall, 1.5 * (1 - fall * 0.5))); g.rotation.set(-Math.PI / 2 * io3(clamp(fall * 1.2)) + (1 - fall) * 3, 0, (rnd(i * 5) - 0.5) * 1.6); g.scale.setScalar(0.8 * Math.min(1, fall * 5) * (1 - ramp(5.8, 6.02, uS))); g.visible = uS < 6.02; }
      else g.visible = false; void long;
    });

    // languages: English is there from the start, the others are packed
    stick.chips.forEach((c, i) => { const k = i === 0 ? 1 : seg(uS, U.chips + (i - 1) * 0.13, U.chips + 0.2 + (i - 1) * 0.13), land = i === 0 ? 0 : hump(uS, U.chips + 0.2 + (i - 1) * 0.13, 0.05); c.g.visible = k > 0; const q = 1 - io3(k); c.g.position.set(c.home[0] + q * (i > 1 ? 3 : -3), c.home[1] + q * 3.5, c.home[2] + q * 5 - land * 0.05); c.g.rotation.set(q * -1.1, q * (i > 1 ? 1.2 : -1.2), q * 0.6); c.glow(i === 0 ? small : small * k * ramp(0.95, 1, k)); });
    return { dusk, hover };
  }

  // ---------------------------------------------------------------- running
  let raf = 0, running = false, prev = 0, slow = 0, count = 0;
  function frame(now) {
    if (!running) return; raf = requestAnimationFrame(frame);
    const t = now / 1000, real = t - prev, dt = Math.min(0.05, real || 0.016); prev = t; time += dt;
    uS = Math.abs(u - uS) < 0.0003 ? u : damp(uS, u, 9, dt); ptr.sx = damp(ptr.sx, ptr.inside ? ptr.x : 0, 5, dt); ptr.sy = damp(ptr.sy, ptr.inside ? ptr.y : 0, 5, dt);
    const state = pose(dt); renderer.render(scene, camera); onFrame(uS, state);
    if (++count > 60 && real < 0.2) { slow = slow * 0.95 + (real > 0.026 ? 0.05 : 0); if (slow > 0.6 && dpr > 1) { dpr = Math.max(1, dpr * 0.75); slow = 0; count = 0; renderer.setPixelRatio(dpr); renderer.setSize(view.w, view.h, false); } }   // too slow here: draw fewer pixels
  }
  const usable = () => uS < 0.45;
  return {
    resize, renderer, get shadows() { return renderer.shadowMap.enabled ? renderer.shadowMap.type : "off"; }, get made() { return hand.made; }, get held() { return hand.down; },
    set onFrame(f) { onFrame = f; }, set onLine(f) { onLine = f; },
    setScroll(x, jump) { u = clamp(x, 0, END); if (jump) uS = u; },
    pointer(x, y, inside) {
      ptr.x = (x / view.w) * 2 - 1; ptr.y = (y / view.h) * 2 - 1; ptr.inside = inside; if (hand.down) return;
      hover = ""; if (inside && usable()) { at2.set(ptr.x, -ptr.y); ray.setFromCamera(at2, camera); if (ray.intersectObject(stick.cap, true)[0]) hover = "key"; }
    },
    get hover() { return hover; },
    press() { if (!usable() || hand.down) return false; hand.down = true; hand.up = time; return true; },
    /** Lets go. A tap that is too short writes nothing, like in the app. */
    release() { if (!hand.down) return; hand.down = false; if (time - hand.up < 0.25) { hand.since = time - 9; return onLine(0); } hand.made++; hand.since = time + 0.12; onLine(hand.made); },
    /** One picture on its own, for the stills of the page without 3D. */
    still(x, line = 0) { time = 20.6; u = uS = x; hand.made = line; hand.since = 0; for (let i = 0; i < 4; i++) pose(0.05); renderer.render(scene, camera); },
    talk(x) { hand.loud = x; hand.k = x; pose(0); voice(x, 20.6); renderer.render(scene, camera); },
    start() { if (!running) { running = true; prev = performance.now() / 1000; raf = requestAnimationFrame(frame); } },
    stop() { running = false; cancelAnimationFrame(raf); },
  };
}
