// Geometry collector: every part is written into a named slot; each slot becomes one skinned mesh.
import * as THREE from 'three';
import { PI, TAU, lerp } from './wr_math.js';

export class Geo {
  constructor(body) { this.body = body; this.pos = []; this.nor = []; this.uv = []; this.idx = []; this.sk = []; this.sw = []; this.fixed = []; this.weld = []; }
  get count() { return this.pos.length / 3; }
  vert(p, uv, mode, n) {
    const i = this.count; this.pos.push(p[0], p[1], p[2]); this.uv.push(uv ? uv[0] : 0, uv ? uv[1] : 0);
    if (n) { this.nor.push(n[0], n[1], n[2]); this.fixed[i] = 1; } else this.nor.push(0, 0, 0);
    const W = Array.isArray(mode) ? mode : this.body.weights(p[0], p[1], p[2], mode);
    for (let k = 0; k < 4; k++) { this.sk.push(W[k] ? W[k][0] : 0); this.sw.push(W[k] ? W[k][1] : 0); }
    return i;
  }
  tri(a, b, c) { this.idx.push(a, b, c); }
  /**
   * Sheet of nu x nv quads. fn(u,v,i,j) returns {p,uv,n?} or [x,y,z]. closed joins the u ends (uv seam kept, normals welded).
   * opt: closed, flip, mode, keep(i,j) to drop quads
   */
  grid(nu, nv, fn, opt = {}) {
    const { closed, flip, mode = 'torso', keep } = opt, base = this.count, W = nu + 1;
    for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
      const r = fn(i / nu, j / nv, i, j), p = r.p || r;
      this.vert(p, r.uv || [i / nu, j / nv], r.mode || mode, r.n);
    }
    if (closed) for (let j = 0; j <= nv; j++) this.weld.push([base + j * W, base + j * W + nu]);
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) {
      if (keep && !keep(i, j)) continue;
      const a = base + j * W + i, b = a + 1, c = a + W, d = c + 1;
      if (flip) { this.tri(a, c, b); this.tri(b, c, d); } else { this.tri(a, b, c); this.tri(b, d, c); }
    }
    return base;
  }
  /** Tube along points [[x,y,z],...]; r(t) or number; opt: seg, mode, cap, closed, sq (x/y squash), up */
  tube(pts, r, opt = {}) {
    const { seg = 8, mode = 'torso', cap = true, closed = false, squash = 1, flat = 1, uvs = 4, twist = 0 } = opt, n = pts.length, R = typeof r === 'function' ? r : () => r;
    const V = pts.map(p => new THREE.Vector3(...p)), T = V.map((_, i) => { const a = V[closed ? (i - 1 + n) % n : Math.max(0, i - 1)], b = V[closed ? (i + 1) % n : Math.min(n - 1, i + 1)]; return b.clone().sub(a).normalize(); });
    let N = new THREE.Vector3(0, 1, 0); if (opt.up) N.set(...opt.up); if (Math.abs(N.dot(T[0])) > .9) N.set(0, 0, 1);
    N.sub(T[0].clone().multiplyScalar(N.dot(T[0]))).normalize();
    const F = T.map((t, i) => { if (i) { N = N.clone().sub(t.clone().multiplyScalar(N.dot(t))).normalize(); } return [N.clone(), t.clone().cross(N).normalize()]; });
    const rows = closed ? n : n - 1, ex = cap && !closed ? 2 : 0;
    this.grid(seg, rows + ex, (u, v, i, j) => {
      let k = ex ? j - 1 : j, z = 1; if (k < 0) { k = 0; z = 0; } if (!closed && k > n - 1) { k = n - 1; z = 0; } k %= n;
      const t = n > 1 ? k / (n - 1) : 0, a = u * TAU + twist * t, q = R(t, a) * z, [A, B] = F[k], c = Math.cos(a) * q * squash, s = Math.sin(a) * q * flat, o = V[k];
      return { p: [o.x + A.x * c + B.x * s, o.y + A.y * c + B.y * s, o.z + A.z * c + B.z * s], uv: [u, v * uvs] };
    }, { closed: true, mode });
  }
  /** Ellipsoid blob; opt.rot = Euler xyz, opt.shape(dir)->scale */
  ball(c, r, opt = {}) {
    const { nu = 14, nv = 10, mode = 'head', rot, shape, half } = opt, R = Array.isArray(r) ? r : [r, r, r], E = rot && new THREE.Euler(...rot), q = new THREE.Vector3();
    this.grid(nu, nv, (u, v) => {
      const a = u * TAU, b = (half ? v * .5 : v) * PI, d = [Math.sin(b) * Math.sin(a), Math.cos(b), Math.sin(b) * Math.cos(a)], k = shape ? shape(d) : 1;
      q.set(d[0] * R[0] * k, d[1] * R[1] * k, d[2] * R[2] * k); if (E) q.applyEuler(E);
      return { p: [c[0] + q.x, c[1] + q.y, c[2] + q.z], uv: [u, v] };
    }, { closed: true, mode, flip: true });
  }
  /** Rounded box; r = corner radius as a share of the smallest side */
  box(c, size, opt = {}) {
    const { mode = 'torso', rot, r = .25 } = opt, h = size.map(v => v / 2), R = Math.min(...h) * Math.min(1, r * 2), E = rot && new THREE.Euler(...rot), P = new THREE.Vector3(), N = new THREE.Vector3();
    for (let ax = 0; ax < 3; ax++) for (const sg of [-1, 1]) {
      const b = (ax + 1) % 3, d = (ax + 2) % 3, st = k => [-h[k], -h[k] + R * .42, -h[k] + R, h[k] - R, h[k] - R * .42, h[k]], sb = st(b), sd = st(d);
      this.grid(5, 5, (u, v, i, j) => { const q = [0, 0, 0]; q[ax] = sg * h[ax]; q[b] = sb[i]; q[d] = sd[j]; const inn = q.map((x, k) => Math.min(h[k] - R, Math.max(R - h[k], x))), n = q.map((x, k) => x - inn[k]), l = Math.hypot(...n) || 1; N.set(...n.map(x => x / l)); P.set(...inn.map((x, k) => x + n[k] / l * R)); if (E) { P.applyEuler(E); N.applyEuler(E); } return { p: [c[0] + P.x, c[1] + P.y, c[2] + P.z], n: [N.x, N.y, N.z], uv: [i / 5, j / 5] }; }, { mode, flip: sg < 0 });
    }
  }
  finish(double) {
    const n = this.count, P = this.pos, N = new Float32Array(n * 3), I = this.idx;
    for (let i = 0; i < I.length; i += 3) {
      const a = I[i] * 3, b = I[i + 1] * 3, c = I[i + 2] * 3, ux = P[b] - P[a], uy = P[b + 1] - P[a + 1], uz = P[b + 2] - P[a + 2], vx = P[c] - P[a], vy = P[c + 1] - P[a + 1], vz = P[c + 2] - P[a + 2];
      const x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx;
      for (const k of [a, b, c]) { N[k] += x; N[k + 1] += y; N[k + 2] += z; }
    }
    for (const [a, b] of this.weld) for (let k = 0; k < 3; k++) { const s = N[a * 3 + k] + N[b * 3 + k]; N[a * 3 + k] = N[b * 3 + k] = s; }
    for (let i = 0; i < n; i++) {
      if (this.fixed[i]) { N[i * 3] = this.nor[i * 3]; N[i * 3 + 1] = this.nor[i * 3 + 1]; N[i * 3 + 2] = this.nor[i * 3 + 2]; continue; }
      const l = Math.hypot(N[i * 3], N[i * 3 + 1], N[i * 3 + 2]); if (l < 1e-12) { N[i * 3 + 1] = 1; continue; }
      N[i * 3] /= l; N[i * 3 + 1] /= l; N[i * 3 + 2] /= l;
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(N, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2));
    g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(this.sk, 4)); g.setAttribute('skinWeight', new THREE.Float32BufferAttribute(this.sw, 4)); g.setIndex(I);
    return g;
  }
}
