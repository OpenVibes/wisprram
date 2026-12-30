// Small helpers for the stick: easing, colours, rounded solids and painted pictures. The film uses the same file.
import * as T from "../vendor/three.js";
export { T };
export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), mix = (a, b, k) => a + (b - a) * k, seg = (x, a, b) => clamp((x - a) / (b - a));
export const ramp = (a, b, x) => { const k = seg(x, a, b); return k * k * (3 - 2 * k); };
export const damp = (a, b, rate, dt) => a + (b - a) * (1 - Math.exp(-rate * dt));
export const out3 = (x) => 1 - (1 - x) ** 3, in2 = (x) => x * x, io3 = (x) => (x < 0.5 ? 4 * x ** 3 : 1 - (2 - 2 * x) ** 3 / 2);
/** From a to b in an arc `up` high. */
export const arc = (a, b, k, up) => { const p = a.map((v, i) => mix(v, b[i], k)); p[1] += 4 * k * (1 - k) * up; return p; };
export const spring = (t, f = 2, z = 0.45) => { if (t <= 0) return 0; const w = 2 * Math.PI * f, d = w * Math.sqrt(1 - z * z); return 1 - Math.exp(-z * w * t) * (Math.cos(d * t) + ((z * w) / d) * Math.sin(d * t)); };
/** Up and down again round `at`, `w` wide on each side. */
export const hump = (x, at, w) => { const k = Math.abs(x - at) / w; return k >= 1 ? 0 : (1 - k * k) ** 2; };
export const rnd = (n) => { const x = Math.sin(n * 91.7 + 13.1) * 47453.545; return x - Math.floor(x); };

export const C = { room: "#98321d", dusk: "#3d1a26", board: "#5b3fe0", socket: "#3f28b4", gold: "#d9972e", ink: "#17131f", ivory: "#efe4d2", shade: "#e3d5bf", lilac: "#c3adff", glow: "#ffb45e", off: "#4a4048", paper: "#fffaf0" };
export const enamel = (color, o = {}) => new T.MeshPhysicalMaterial({ color, roughness: 0.38, clearcoat: 0.55, clearcoatRoughness: 0.25, ...o });
export const matte = (color, o = {}) => new T.MeshPhysicalMaterial({ color, roughness: 0.82, specularIntensity: 0.3, ...o });

export const mesh = (parent, geo, mat, x = 0, y = 0, z = 0, cast = true) => { const o = new T.Mesh(geo, mat); o.position.set(x, y, z); o.castShadow = cast; o.receiveShadow = true; parent.add(o); return o; };
export const group = (parent, x = 0, y = 0, z = 0) => { const g = new T.Group(); g.position.set(x, y, z); parent.add(g); return g; };

/** A rectangle with round corners, as an outline or as a hole (`Kind` = T.Path). */
export function rounded(w, h, r, Kind = T.Shape, cx = 0, cy = 0) {
  const s = new Kind(), a = w / 2, b = h / 2, q = Math.PI / 2;
  s.moveTo(cx - a + r, cy - b); s.lineTo(cx + a - r, cy - b); s.absarc(cx + a - r, cy - b + r, r, -q, 0); s.lineTo(cx + a, cy + b - r); s.absarc(cx + a - r, cy + b - r, r, 0, q);
  s.lineTo(cx - a + r, cy + b); s.absarc(cx - a + r, cy + b - r, r, q, 2 * q); s.lineTo(cx - a, cy - b + r); s.absarc(cx - a + r, cy - b + r, r, 2 * q, 3 * q); return s;
}
/** Any outline as a plate with soft edges, its middle at 0 and its front at z = 0. */
export function plate(shape, thick, bevel = 0.05, curve = 14) {
  const g = new T.ExtrudeGeometry(shape, { depth: thick - bevel * 2, bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 4, curveSegments: curve });
  g.translate(0, 0, -thick + bevel); return g;
}
export const slab = (w, h, r, thick, bevel = 0.05) => plate(rounded(w - bevel * 2, h - bevel * 2, Math.max(0.01, r - bevel)), thick, bevel);
/** Something turned on a lathe: points as [radius, height], with every corner rounded off a little. */
export function turned(points, parts = 56, soft = 0.06) {
  const out = [];
  points.forEach((p, i) => {
    const a = points[i - 1], b = points[i + 1]; if (!a || !b) return out.push(new T.Vector2(...p));
    const to = (q) => { const l = Math.hypot(q[0] - p[0], q[1] - p[1]), k = Math.min(soft, l * 0.45) / l; return [mix(p[0], q[0], k), mix(p[1], q[1], k)]; }, s = to(a), e = to(b);
    for (let j = 0; j <= 4; j++) { const t = j / 4, u = 1 - t; out.push(new T.Vector2(u * u * s[0] + 2 * u * t * p[0] + t * t * e[0], u * u * s[1] + 2 * u * t * p[1] + t * t * e[1])); }
  });
  return new T.LatheGeometry(out, parts);
}
/** A flat picture with round corners, uv from 0 to 1 across it. */
export function sheet(w, h, r, only = "") {
  const s = rounded(w, h, r), g = new T.ShapeGeometry(only === "top" ? topRounded(w, h, r) : s, 10), p = g.attributes.position, uv = g.attributes.uv;
  for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / w + 0.5, p.getY(i) / h + 0.5);
  return g;
}
function topRounded(w, h, r) { const s = new T.Shape(), a = w / 2, b = h / 2, q = Math.PI / 2; s.moveTo(-a, -b); s.lineTo(a, -b); s.lineTo(a, b - r); s.absarc(a - r, b - r, r, 0, q); s.lineTo(-a + r, b); s.absarc(-a + r, b - r, r, q, 2 * q); s.lineTo(-a, -b); return s; }

export function painted(w, h, draw) {
  const c = Object.assign(document.createElement("canvas"), { width: w, height: h }); draw(c.getContext("2d"), w, h);
  const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; return t;
}
const HERE = new URL("./img/", import.meta.url);
export async function image(name, base = HERE) { const i = new Image(); i.src = new URL(name, base); await i.decode(); return i; }
export function texture(img) { const t = new T.Texture(img); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; t.minFilter = T.LinearMipmapLinearFilter; t.needsUpdate = true; return t; }

/** Runs smoothly through rows of numbers, [when, ...values], and never swings past one (monotone cubic). */
export function lanes(rows) {
  const t = rows.map((r) => r[0]), all = rows[0].slice(1).map((_, c) => {
    const y = rows.map((r) => r[c + 1]), k = y.slice(1).map((v, i) => (v - y[i]) / (t[i + 1] - t[i])), m = y.map(() => 0);
    for (let i = 1; i < y.length - 1; i++) { const a = k[i - 1], b = k[i], h0 = t[i] - t[i - 1], h1 = t[i + 1] - t[i]; m[i] = a * b <= 0 ? 0 : (3 * (h0 + h1)) / ((2 * h1 + h0) / a + (h1 + 2 * h0) / b); }
    return { y, m };
  }), v = all.map(() => 0);
  return (u) => {
    let i = 0; while (i < t.length - 2 && u > t[i + 1]) i++;
    const h = t[i + 1] - t[i], x = clamp((u - t[i]) / h), x2 = x * x, x3 = x2 * x;
    all.forEach(({ y, m }, c) => { v[c] = (2 * x3 - 3 * x2 + 1) * y[i] + (x3 - 2 * x2 + x) * h * m[i] + (3 * x2 - 2 * x3) * y[i + 1] + (x3 - x2) * h * m[i + 1]; });
    return v;
  };
}
