// What can actually be seen from here? Every tower blocks a slice of the horizon up to its roofline;
// anything further away and lower than that slice is skipped before it reaches the graphics card.
import { CY } from './env.js';
const NB = 900, K = 5, TAU = Math.PI * 2, W = TAU / NB, CX = new Float32Array(NB + 1), CZ = new Float32Array(NB + 1); for (let i = 0; i <= NB; i++) { CX[i] = Math.sin(i * W - Math.PI); CZ[i] = Math.cos(i * W - Math.PI); }
export class Occluder {
  constructor(list) { this.b = Float32Array.from(list.flat()); this.n = list.length; this.D = new Float32Array(NB * K); this.T = new Float32Array(NB * K); this.c = new Uint8Array(NB); this.key = new Float64Array(this.n); this.x = 1e9; this.y = this.z = 0; this.on = false; this.v = 0; }
  update(x, y, z, on) {
    if (!on) { if (this.on) { this.on = false; this.v++; } return; } if (this.on && Math.abs(x - this.x) + Math.abs(z - this.z) < 2.4 && Math.abs(y - this.y) < .5) return; this.on = true; this.x = x; this.y = y; this.z = z; this.v++; const { b, D, T, c, key } = this; c.fill(0); let m = 0;
    for (let i = 0; i < this.n; i++) { const o = i * 5, dx = Math.max(b[o] - x, x - b[o + 2], 0), dz = Math.max(b[o + 1] - z, z - b[o + 3], 0), d = dx * dx + dz * dz; if (d < .05 || d > 250000 || b[o + 4] < y + 1) continue; key[m++] = Math.floor(d) * 8192 + i; } const S = key.subarray(0, m).sort();
    for (let q = 0; q < m; q++) {
      const o = (S[q] % 8192) * 5, x0 = b[o] - x, z0 = b[o + 1] - z, x1 = b[o + 2] - x, z1 = b[o + 3] - z, h = b[o + 4] - y, a = Math.atan2((x0 + x1) / 2, (z0 + z1) / 2); let lo = 0, hi = 0; for (let k = 0; k < 4; k++) { let d = Math.atan2(k & 1 ? x1 : x0, k & 2 ? z1 : z0) - a; if (d > Math.PI) d -= TAU; else if (d < -Math.PI) d += TAU; if (d < lo) lo = d; else if (d > hi) hi = d; } if (hi - lo > 3) continue;
      const i0 = Math.ceil((a + lo + Math.PI) / W + .02), i1 = Math.floor((a + hi + Math.PI) / W - .02);
      for (let i = i0; i < i1; i++) { const j = (i % NB + NB) % NB; let te = 0, tx = 0; for (let e = 0; e < 2; e++) { const ux = CX[j + e], uz = CZ[j + e], ax = x0 / ux, bx = x1 / ux, az = z0 / uz, bz = z1 / uz, n = Math.max(Math.min(ax, bx), Math.min(az, bz)), f = Math.min(Math.max(ax, bx), Math.max(az, bz)); if (n > te) te = n; if (f > tx) tx = f; } const t = h / te, p = j * K; let k = c[j]; if (k && T[p + k - 1] >= t && D[p + k - 1] <= tx) continue; if (k === K) k = K - 1; else c[j]++; D[p + k] = tx; T[p + k] = t; }
    }
  }
  // Is an upright cylinder (centre x,z, radius r, top height) possibly visible?
  sees(x, z, r, top) {
    if (!this.on) return true; const dx = x - this.x, dz = z - this.z, d = Math.sqrt(dx * dx + dz * dz); r += 2.4; if (d < r + 3) return true; const n = d - r, t = (top + .5 - this.y) / n, a = Math.atan2(dx, dz) + Math.PI, s = Math.asin(r / d), i0 = Math.floor((a - s) / W), i1 = Math.floor((a + s) / W), { D, T, c } = this;
    for (let i = i0; i <= i1; i++) { const j = (i % NB + NB) % NB, p = j * K; let hid = false; for (let k = c[j] - 1; k >= 0; k--) if (T[p + k] > t && D[p + k] < n) { hid = true; break; } if (!hid) return true; } return false;
  }
}
