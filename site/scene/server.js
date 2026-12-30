// The server at home, and the cable that can come out.
import { T, C, clamp, enamel, group, matte, mesh, mix, painted, sheet, slab } from "./kit.js";
import { PORT } from "./stick.js";
export const HOME = [4.9, 0, -6.6], SOCKET = [6.5, 1.35, -3.92];
const LOOSE = [7.0, 0.42, -0.3];

export function makeServer(scene) {
  const root = group(scene, ...HOME), ivory = enamel(C.ivory), dark = matte("#2b2430"), ink = enamel(C.ink, { envMapIntensity: 0.4 });
  const box = slab(5.4, 8.6, 0.55, 5.2, 0.16); mesh(root, box, ivory, 0, 4.55, 2.6); for (const x of [-2, 2]) for (const z of [-1.9, 1.9]) mesh(root, new T.CylinderGeometry(0.34, 0.28, 0.4, 20), ink, x, 0.2, z);
  const front = group(root, 0, 4.55, 2.6); mesh(front, slab(4.5, 2.35, 0.42, 0.1, 0.04), ink, 0, 2.6, 0.05);
  const lamps = [-0.98, 0.98].map((x) => { const m = new T.MeshPhysicalMaterial({ color: C.off, roughness: 0.25, clearcoat: 0.8, emissive: C.glow, emissiveIntensity: 0 }); const o = mesh(front, new T.SphereGeometry(0.55, 28, 18), m, x, 2.6, 0.06, false); o.scale.z = 0.5; return { o, m }; });
  const rail = slab(4.1, 0.26, 0.13, 0.12, 0.03); for (let i = 0; i < 6; i++) mesh(front, rail, dark, 0, 0.7 - i * 0.5, 0.04, false);
  mesh(front, slab(0.95, 0.72, 0.12, 0.2, 0.04), ink, SOCKET[0] - HOME[0], SOCKET[1] - 4.55, 0.1, false);
  return { root, /** on: 0 dark, 1 lit; busy: how hard it is thinking */
    pose(on, busy, time) { lamps.forEach(({ o, m }, i) => { const b = busy * (0.5 + 0.5 * Math.sin(time * 9 + i * Math.PI)), blink = time % 5.3 < 0.13 ? 0.12 : 1; m.emissiveIntensity = on * mix(0.95, 1.5, b); o.scale.set(1, mix(0.18, 1, Math.max(0, on) * (busy > 0.1 ? 1 : blink)), 0.5); }); root.position.x = HOME[0] + Math.sin(time * 41) * 0.018 * busy; } };
}

export function makeCable(scene) {
  const mat = enamel(C.ink, { roughness: 0.5, envMapIntensity: 0.4 }), gold = new T.MeshPhysicalMaterial({ color: C.gold, metalness: 0.55, roughness: 0.32 }), tube = mesh(scene, new T.BufferGeometry(), mat), plug = group(scene); tube.frustumCulled = false;
  mesh(plug, slab(0.78, 0.56, 0.12, 1.0, 0.06), mat, 0, 0, 0.5); mesh(plug, slab(0.5, 0.28, 0.05, 0.5, 0.02), gold, 0, 0, -0.45);
  { const p = group(scene, ...PORT); p.rotation.y = 0.3; mesh(p, slab(0.7, 0.5, 0.12, 0.8, 0.05), mat, 0.1, 0, 0.4); }
  const beads = Array.from({ length: 7 }, () => mesh(scene, new T.SphereGeometry(0.27, 20, 14), new T.MeshPhysicalMaterial({ color: C.glow, emissive: C.glow, emissiveIntensity: 0.75, roughness: 0.4 }), 0, 0, 0, false));
  let was = -1, curve = null; const v = new T.Vector3();
  return {
    /** out: 0 in the socket, 1 lying on the floor. */
    pose(out) {
      if (Math.abs(out - was) < 0.0005) return; was = out; const hop = Math.sin(clamp(out) * Math.PI) * 1.1, p = SOCKET.map((s, i) => mix(s, LOOSE[i], out)); p[1] += hop; p[2] += 0.4 * (1 - out);
      plug.position.set(...p); plug.rotation.set(0.12 * out, mix(0, 0.95, out), -0.4 * out); v.set(0, 0, 1.0).applyEuler(plug.rotation).add(plug.position); const w = new T.Vector3(0, 0, 2.0).applyEuler(plug.rotation).add(plug.position); w.y = mix(0.75, 0.3, out);
      curve = new T.CatmullRomCurve3([new T.Vector3(...PORT), new T.Vector3(6.3, 2.3, -0.2), new T.Vector3(7.3, 0.8, 0.9), new T.Vector3(mix(8.3, 8.6, out), 0.2, mix(0.9, 1.9, out)), new T.Vector3(mix(8.0, 9.3, out), mix(0.2, 0.2, out), mix(-0.9, 1.0, out)), w, v.clone()], false, "centripetal");
      tube.geometry.dispose(); tube.geometry = new T.TubeGeometry(curve, 90, 0.17, 12, false);
    },
    /** Lights that travel: each from 0 (stick) to 1 (server), outside that it is hidden. */
    beads(at) { beads.forEach((b, i) => { const k = at[i]; b.visible = k !== undefined && k > 0 && k < 1; if (b.visible) { curve.getPointAt(k, v); b.position.copy(v); b.scale.setScalar(Math.min(1, k * 14, (1 - k) * 14)); } }); },
  };
}

/** Spoken words as little signs. */
export function makeWords(scene, list) {
  return list.map((w, i) => {
    const long = Math.max(1.55, w.length * 0.36 + 0.7), g = group(scene), map = painted(Math.round(long * 140), 154, (c, a, b) => { c.fillStyle = C.lilac; c.fillRect(0, 0, a, b); c.fillStyle = C.ink; c.textAlign = "center"; c.textBaseline = "middle"; c.font = `700 96px "Figtree", system-ui, sans-serif`; c.fillText(w, a / 2, b / 2 + 4); });
    mesh(g, slab(long + 0.1, 1.2, 0.38, 0.3, 0.05), enamel(C.lilac, { roughness: 0.6 }), 0, 0, 0); mesh(g, sheet(long, 1.1, 0.34), new T.MeshPhysicalMaterial({ map, roughness: 0.6, specularIntensity: 0.2 }), 0, 0, 0.006, false); g.visible = false; return { g, w, i, long };
  });
}

/** The voice: bars like the ones beside the logo, on their way into the key. */
export function makeVoice(scene, from, to, count = 22) {
  const m = new T.InstancedMesh(new T.CapsuleGeometry(0.15, 0.3, 6, 14), new T.MeshPhysicalMaterial({ color: C.lilac, roughness: 0.45, emissive: C.lilac, emissiveIntensity: 0.25 }), count), t = new T.Matrix4(); m.frustumCulled = false; m.castShadow = true; scene.add(m);
  const curve = new T.CatmullRomCurve3([from, [from[0] + 2.6, from[1] + 0.25, from[2]], [to[0] - 0.9, from[1] - 0.7, to[2] + 0.3], [to[0], to[1] + 0.35, to[2] + 0.1]].map((p) => new T.Vector3(...p)), false, "centripetal"), p = new T.Vector3();
  /** loud: 0 to 1; time makes it speak */
  return (loud, time) => {
    m.visible = loud > 0.01; if (!m.visible) return;
    for (let i = 0; i < count; i++) { const k = (i + 0.5) / count, s = time * 2.6 - k * 7, say = Math.abs(Math.sin(s * 1.9) * Math.sin(s * 0.83 + 1) * 0.8 + Math.sin(s * 3.7) * 0.3), ends = Math.min(1, k * 5, (1 - k) * 4.5); curve.getPointAt(k, p); const w = ends * loud; t.makeScale(Math.max(0.001, w), Math.max(0.001, w * (0.5 + 3.4 * say * (1 - 0.55 * k))), Math.max(0.001, w)); t.setPosition(p.x, p.y, p.z); m.setMatrixAt(i, t); }
    m.instanceMatrix.needsUpdate = true;
  };
}
