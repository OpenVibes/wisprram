// The memory stick on its stand: one big key, sockets for languages, and a slot where the text comes out.
import { T, C, clamp, enamel, group, matte, mesh, mix, painted, plate, rounded, sheet, slab } from "./kit.js";

export const TILT = 0.75, W = 11.4, H = 4.5;
/** Middle of the key's top in the world, where the voice goes in. */
export const KEY = [0, 3.15, 1.35], SLOT = [0, 3.75, -2.2], PORT = [5.2, 2.65, -0.7];
const FONT = '"Figtree", system-ui, sans-serif';

function boardShape(s = 0) {                                       // a memory module: a notch in the contacts, one at each side
  const a = W / 2 - s, b = H / 2 - s, r = 0.16, n = 0.75, q = Math.PI / 2, p = new T.Shape();
  p.moveTo(-a + r, -b); p.lineTo(n - 0.17, -b); p.lineTo(n - 0.17, -b + 0.42); p.absarc(n, -b + 0.42, 0.17, Math.PI, 0, true); p.lineTo(n + 0.17, -b); p.lineTo(a - r, -b);
  p.absarc(a - r, -b + r, r, -q, 0); p.lineTo(a, 0.1); p.absarc(a, 0.35, 0.25, -q, q, true); p.lineTo(a, b - r); p.absarc(a - r, b - r, r, 0, q);
  p.lineTo(-a + r, b); p.absarc(-a + r, b - r, r, q, 2 * q); p.lineTo(-a, 0.6); p.absarc(-a, 0.35, 0.25, q, -q, true); p.lineTo(-a, -b + r); p.absarc(-a + r, -b + r, r, 2 * q, 3 * q); return p;
}
const label = (big, small) => painted(256, 470, (c, w, h) => {
  c.fillStyle = "#000"; c.fillRect(0, 0, w, h); c.fillStyle = "#fff"; c.textAlign = "center"; c.textBaseline = "alphabetic";
  let px = 150; do c.font = `750 ${px}px ${FONT}`; while (c.measureText(big).width > w * 0.8 && (px -= 6)); c.fillText(big, w / 2, h * 0.53); c.font = `600 37px ${FONT}`; c.fillText(small, w / 2, h * 0.69);
});
/** The slip that comes out: words, and in small who wrote them. */
export function slip(text, by) {
  return painted(1480, 640, (c, w, h) => {
    c.fillStyle = C.paper; c.fillRect(0, 0, w, h); c.fillStyle = C.ink; c.textBaseline = "alphabetic"; c.font = `650 122px ${FONT}`;
    const lines = [""]; for (const word of text.split(" ")) { const t = (lines.at(-1) + " " + word).trim(); if (c.measureText(t).width > w - 170) lines.push(word); else lines[lines.length - 1] = t; }
    const y0 = lines.length === 1 ? 260 : 190; lines.forEach((t, i) => c.fillText(t, 92, y0 + i * 136));
    const x = 92 + c.measureText(lines.at(-1)).width + 14; c.fillStyle = C.board; c.fillRect(x, y0 + (lines.length - 1) * 136 - 98, 9, 122);
    if (by) { c.font = `600 46px ${FONT}`; c.fillStyle = "#7b6f78"; c.fillText(by, 94, 478); }
  });
}

export function makeStick(scene, mark, langs) {
  const root = group(scene), ivory = enamel(C.ivory), shade = matte(C.shade), ink = enamel(C.ink, { roughness: 0.42, envMapIntensity: 0.3 }), gold = new T.MeshPhysicalMaterial({ color: C.gold, metalness: 0.55, roughness: 0.32, clearcoat: 0.4 }), violet = enamel(C.board, { roughness: 0.46 }), deep = matte(C.socket);
  // the stand, seen from the side: a slope in front, a box for the paper behind
  const side = new T.Shape(); [[2.15, 0], [2.15, 0.25], [1.95, 0.5], [-1.3, 3.5], [-1.45, 3.72], [-3.0, 3.72], [-3.15, 3.55], [-3.3, 0]].forEach(([z, y], i) => (i ? side.lineTo(z, y) : side.moveTo(z, y)));
  const wide = 10.2, g = new T.ExtrudeGeometry(side, { depth: wide - 0.24, bevelEnabled: true, bevelThickness: 0.12, bevelSize: 0.1, bevelSegments: 4 }); g.translate(0, 0, -wide / 2 + 0.12); g.rotateY(-Math.PI / 2); mesh(root, g, ivory);
  mesh(root, slab(8.3, 0.62, 0.3, 0.1, 0.04), shade, 0, 3.86, SLOT[2]).rotation.x = -Math.PI / 2; const gap = mesh(root, sheet(7.8, 0.26, 0.12), new T.MeshBasicMaterial({ color: "#0c0810" }), 0, 3.872, SLOT[2], false); gap.rotation.x = -Math.PI / 2;

  const board = group(root, 0, 2.05, 0.35); board.rotation.x = -TILT;
  mesh(board, plate(boardShape(0.05), 0.34, 0.05), violet, 0, 0, 0.17);
  { // contacts and small parts
    const one = slab(0.2, 0.62, 0.05, 0.06, 0.015), n = 40, m = new T.InstancedMesh(one, gold, n), t = new T.Matrix4(); let k = 0;
    for (let i = 0; i < n; i++) { const x = -5.3 + i * 0.272; if (Math.abs(x - 0.75) < 0.36) continue; t.makeTranslation(x, -H / 2 + 0.42, 0.2); m.setMatrixAt(k++, t); } m.count = k; m.receiveShadow = true; m.frustumCulled = false; board.add(m);
    const bit = slab(0.26, 0.14, 0.03, 0.14, 0.02), bits = new T.InstancedMesh(bit, enamel(C.shade), 22); k = 0;
    for (const x of [-5.05, -3.45, 3.45, 5.05]) for (const y of [1.88]) for (let j = 0; j < 3; j++) { t.makeTranslation(x + (j - 1) * 0.42 + (x > 0 ? -0.15 : 0.15), y, 0.3); bits.setMatrixAt(k++, t); } bits.count = k; bits.castShadow = true; bits.frustumCulled = false; board.add(bits);
  }
  const led = new T.MeshPhysicalMaterial({ color: C.off, roughness: 0.3, emissive: C.glow, emissiveIntensity: 0 }); const lamp = mesh(board, new T.CapsuleGeometry(0.1, 0.5, 6, 14), led, 0, 2.0, 0.24, false); lamp.rotation.z = Math.PI / 2;

  // the key: the app's own icon as something to press
  mesh(board, slab(3.5, 3.1, 0.42, 0.3, 0.07), deep, 0, 0.2, 0.42); const cap = group(board, 0, 0.2, 0.95);
  const hood = new T.ExtrudeGeometry(rounded(2.42, 2.02, 0.5), { depth: 0.42, bevelEnabled: true, bevelThickness: 0.3, bevelSize: 0.3, bevelSegments: 8, curveSegments: 14 }); hood.translate(0, 0, -0.42 - 0.02); mesh(cap, hood, ink, 0, 0, 0);
  { const i = mark, map = painted(1024, 860, (c, w, h) => { c.fillStyle = C.ink; c.fillRect(0, 0, w, h); const k = Math.min((w * 0.9) / i.width, (h * 0.8) / i.height); c.drawImage(i, (w - i.width * k) / 2, (h - i.height * k) / 2, i.width * k, i.height * k); });
    const face = new T.MeshPhysicalMaterial({ map, roughness: 0.42, clearcoat: 0.3, clearcoatRoughness: 0.3, emissive: "#ffffff", emissiveMap: map, emissiveIntensity: 0.16, envMapIntensity: 0.3 }); cap.face = mesh(cap, sheet(2.4, 2.0, 0.48), face, 0, 0, 0.287, false); }

  // four sockets, and what fits into them
  const PLACE = [-4.42, -2.78, 2.78, 4.42], pins = new T.InstancedMesh(slab(0.13, 0.1, 0.03, 0.1, 0.02), gold, 4 * 14), t = new T.Matrix4(); let k = 0;
  PLACE.forEach((x) => { mesh(board, slab(1.24, 2.6, 0.12, 0.1, 0.03), deep, x, 0.2, 0.24, false); for (const s of [-1, 1]) for (let j = 0; j < 7; j++) { t.makeTranslation(x + s * 0.67, 0.2 + (j - 3) * 0.33, 0.24); pins.setMatrixAt(k++, t); } }); pins.frustumCulled = false; board.add(pins);
  const chips = langs.map(([big, small], i) => {
    const c = group(board), map = label(big, small), face = new T.MeshPhysicalMaterial({ color: "#0b0810", roughness: 0.6, emissive: "#ffffff", emissiveMap: map, emissiveIntensity: 0.55, envMapIntensity: 0.3 }); mesh(c, slab(1.14, 2.44, 0.12, 0.4, 0.06), ink, 0, 0, 0.2); mesh(c, sheet(1.0, 2.28, 0.08), face, 0, 0, 0.205, false);
    return { g: c, home: [PLACE[i], 0.2, 0.42], glow(v) { face.emissive.set(C.ivory).lerp(new T.Color(C.glow), clamp(v)); face.emissiveIntensity = mix(0.55, 1.15, clamp(v)); } };
  });

  // paper: two sheets, so one can leave while the next one comes
  const body = slab(7.4, 3.2, 0.1, 0.05, 0.015), white = matte(C.paper), papers = [0, 1].map(() => { const p = group(root), f = new T.MeshPhysicalMaterial({ roughness: 0.85, specularIntensity: 0.15 }); mesh(p, body, white, 0, 0, 0); mesh(p, sheet(7.36, 3.16, 0.1), f, 0, 0, 0.004, false); p.visible = false; return { g: p, f }; });
  return {
    root, board, cap, chips,
    press(k) { cap.position.z = 0.95 - 0.46 * k; cap.face.material.emissiveIntensity = 0.16 + 0.5 * k; },
    led(v) { led.emissiveIntensity = v * 1.6; },
    /** k: 0 inside the stand, 1 all the way up. gone: 0 to 1, torn off and away. */
    paper(n, map, k, gone = 0, sway = 0) {
      const { g, f } = papers[n]; g.visible = k > 0.005 && gone < 1; if (!g.visible) return; if (f.map !== map) { f.map = map; f.needsUpdate = true; }
      g.position.set(gone * 1.4, SLOT[1] - 1.5 + 3.0 * k + gone * 9.5, SLOT[2] + gone * 1.6); g.rotation.set(-0.06 * k + sway - gone * 0.4, 0, gone * -0.32);
    },
  };
}
