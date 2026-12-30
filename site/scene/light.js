// Light and room, shared by the page and the film.
import { T, C } from "./kit.js";
/** Draws a small plate under a lamp: is it lit, and is it dark where something is in the way? */
export function shadowsWork(renderer) {
  const s = new T.Scene(), cam = new T.PerspectiveCamera(40, 1, 0.1, 20), sun = new T.DirectionalLight("#ffffff", 3), white = new T.MeshPhysicalMaterial({ color: "#ffffff", roughness: 1 }), r = 32;
  sun.position.set(0, 0, 5); sun.castShadow = true; sun.shadow.mapSize.setScalar(256); sun.shadow.bias = -0.002; Object.assign(sun.shadow.camera, { left: -3, right: 3, top: 3, bottom: -3, near: 0.5, far: 12 });
  const back = new T.Mesh(new T.PlaneGeometry(6, 6), white), lid = new T.Mesh(new T.BoxGeometry(1.4, 6, 0.1), white); back.receiveShadow = true; lid.castShadow = true; lid.position.set(-1.4, 0, 3); s.add(back, lid, sun, sun.target);
  const size = renderer.getSize(new T.Vector2()), ratio = renderer.getPixelRatio(), gl = renderer.getContext(), px = new Uint8Array(4); renderer.setPixelRatio(1); renderer.setSize(r, r, false);
  cam.position.set(4, 0, 5); cam.lookAt(-0.4, 0, 0); renderer.render(s, cam);
  const read = (x) => { const p = new T.Vector3(x, 0, 0).project(cam); gl.readPixels(Math.round((p.x * 0.5 + 0.5) * r), r / 2, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); return px[0]; };
  const lit = read(1), shade = read(-1.4); renderer.setPixelRatio(ratio); renderer.setSize(size.x, size.y, false); back.geometry.dispose(); lid.geometry.dispose(); white.dispose(); sun.shadow.map?.dispose();
  return lit > 120 && shade < lit * 0.6;
}

/** Floor and wall in one bent sheet, as in a photo studio. Its light is that of a sheet without a bend. */
export function makeRoom(scene, color) {
  const back = -16, R = 9, line = [[120, 0], [30, 0], [back + R, 0]], pos = [], idx = [], X = [-160, -40, 0, 40, 160], n = X.length;
  for (let i = 1; i <= 24; i++) { const a = ((i / 24) * Math.PI) / 2; line.push([back + R - Math.sin(a) * R, R - Math.cos(a) * R]); } line.push([back, 26], [back, 120]);
  for (const [z, y] of line) for (const x of X) pos.push(x, y, z);
  for (let j = 0; j < line.length - 1; j++) for (let i = 0; i < n - 1; i++) { const a = j * n + i; idx.push(a, a + 1, a + n, a + 1, a + n + 1, a + n); }
  const g = new T.BufferGeometry(), m = new T.MeshPhysicalMaterial({ color, roughness: 0.96, specularIntensity: 0.06 }); g.setAttribute("position", new T.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.setAttribute("normal", new T.Float32BufferAttribute(pos.map((_, i) => [0, 0.707, 0.707][i % 3]), 3));
  const o = new T.Mesh(g, m); o.receiveShadow = true; o.frustumCulled = false; scene.add(o); return o;
}
export function studio() {
  const s = new T.Scene(), lamp = (w, h, x, y, z, v) => { const o = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ color: new T.Color(v, v * 0.96, v * 0.88), side: T.DoubleSide })); o.position.set(x, y, z); o.lookAt(0, 0, 0); s.add(o); };
  s.add(new T.Mesh(new T.SphereGeometry(30, 24, 12), new T.MeshBasicMaterial({ color: new T.Color(0.72, 0.62, 0.6), side: T.BackSide }))); lamp(15, 9, -8, 13, 5, 6); lamp(4, 16, 15, 7, 3, 3); lamp(18, 3, 2, 12, 16, 1.5); return s;
}

