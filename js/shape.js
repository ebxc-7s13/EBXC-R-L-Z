// Rounded bodies from a few cross-sections: limbs, bones, snakes, armoured plates.
import * as T from 'three';
import { vnoise } from './lib.js';
const V = () => new T.Vector3(), Y = new T.Vector3(0, 1, 0), Zed = new T.Vector3(0, 0, 1);
const cr = (a, b, c, d, u) => .5 * (2 * b + (c - a) * u + (2 * a - 5 * b + 4 * c - d) * u * u + (3 * b - a - 3 * c + d) * u * u * u);
// nodes: [x, y, z, half width, half height]. The skin runs smoothly through all of them and closes at both ends.
export function loft(nodes, seg = 10, sub = 3, up = null) {
  const L = [], at = i => nodes[Math.max(0, Math.min(nodes.length - 1, i))];
  for (let i = 0; i < nodes.length - 1; i++) for (let k = 0; k < sub; k++) { const u = k / sub, n = [0, 1, 2, 3, 4].map(j => cr(at(i - 1)[j], at(i)[j], at(i + 1)[j], at(i + 2)[j], u)); n[3] = Math.max(.001, n[3]); n[4] = Math.max(.001, n[4]); L.push(n); } L.push(at(nodes.length - 1));
  const P = [], I = [], t = V(), s = V(), w = V(), c = V(), R = L.length; let last = null;
  L.forEach((n, i) => {
    const a = L[Math.max(0, i - 1)], b = L[Math.min(R - 1, i + 1)]; t.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]).normalize(); const u = up || (Math.abs(t.y) > .82 ? Zed : Y); s.crossVectors(u, t); if (s.lengthSq() < 1e-6) s.set(1, 0, 0); s.normalize(); if (last && s.dot(last) < 0) s.negate(); last = (last || V()).copy(s); w.crossVectors(t, s);
    for (let k = 0; k < seg; k++) { const q = k / seg * Math.PI * 2; c.set(n[0], n[1], n[2]).addScaledVector(s, Math.cos(q) * n[3]).addScaledVector(w, Math.sin(q) * n[4]); P.push(c.x, c.y, c.z); }
  });
  for (let i = 0; i < R - 1; i++) for (let k = 0; k < seg; k++) { const a = i * seg + k, b = i * seg + (k + 1) % seg, d = a + seg, e = b + seg; I.push(a, b, d, b, e, d); }
  for (const [ring, n, flip] of [[0, L[0], 1], [R - 1, L[R - 1], 0]]) { const m = P.length / 3; P.push(n[0], n[1], n[2]); for (let k = 0; k < seg; k++) { const a = ring * seg + k, b = ring * seg + (k + 1) % seg; flip ? I.push(m, b, a) : I.push(m, a, b); } }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setIndex(I); g.computeVertexNormals(); return g;
}
// A plate cut to a side view [[z, y], ...] and as wide as asked, with its edges broken. wheels: [z, y, radius] cut out of it.
export function slab(outline, width, bevel = .04, wheels = [], fit = null) {
  const s = new T.Shape(); outline.forEach(([z, y], i) => i ? s.lineTo(z, y) : s.moveTo(z, y)); s.closePath();
  const g = new T.ExtrudeGeometry(s, { depth: width - bevel * 2, bevelEnabled: bevel > 0, bevelThickness: bevel, bevelSize: bevel, bevelOffset: -bevel, bevelSegments: 2, curveSegments: 10, steps: 1 });
  g.translate(0, 0, -width / 2 + bevel); g.rotateY(-Math.PI / 2); g.scale(1, 1, 1); if (fit) { const p = g.attributes.position; for (let i = 0; i < p.count; i++) { const q = fit(p.getX(i), p.getY(i), p.getZ(i)); p.setXYZ(i, q[0], q[1], q[2]); } } g.deleteAttribute('uv'); g.computeVertexNormals(); return g;
}
export const arch = (z, y, r, n = 9) => Array.from({ length: n }, (_, i) => { const a = Math.PI * (1 - i / (n - 1)); return [z + Math.cos(a) * r, y + Math.sin(a) * r]; });
// Uneven colour: patches, and dirt that comes up from the ground
export function weather(g, amount = .5, freq = 4, dirt = 0, high = .3) {
  const p = g.attributes.position, c = g.attributes.color; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), n = vnoise(x * freq + y * freq * .7 + 31, z * freq + y * freq * .4 + 17) * .65 + vnoise(x * freq * 3.1 + 5, (z + y) * freq * 3.1) * .35, k = 1 + (n - .5) * 2 * amount, d = dirt * Math.max(0, 1 - y / high); c.setXYZ(i, (c.getX(i) * k) * (1 - d) + .085 * d, (c.getY(i) * k) * (1 - d) + .058 * d, (c.getZ(i) * k) * (1 - d) + .034 * d); } return g;
}
