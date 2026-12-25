// Mirror Lake World: the shape of the big lake in the middle of the park, the land around it, and the dry way down to the glass dome.
import { clamp, lerp, smooth, vnoise } from './lib.js';
import { SIZE, N, CELL, WATER } from './dims.js';

export const LAKE = { x: 60, z: 5 }, TAU = Math.PI * 2, LAND = WATER + 1.7;
const near = (a, b) => Math.atan2(Math.sin(a - b), Math.cos(a - b)), bell = (d, w) => Math.exp(-d * d / (w * w)), FT = Math.atan2(209, 232); // the direction of Silver Veil Falls
// How far the shore is from the middle, for every direction. t = atan2(z, x)
export function shore(t) { const c = Math.abs(Math.cos(t)) / 292, s = Math.abs(Math.sin(t)) / 222; let r = Math.pow(Math.pow(c, 2.4) + Math.pow(s, 2.4), -1 / 2.4); r *= 1 + .040 * Math.sin(3 * t + .6) + .026 * Math.sin(5 * t + 2) + .010 * Math.sin(11 * t + 1); r += 60 * bell(near(t, FT), .30) - 20 * bell(near(t, 2.55), .16) + 14 * bell(near(t, 2.95), .16); return r; }
// The fence: a promenade's width behind the shore, and right round the back of the waterfall's cliff
export const fence = t => shore(t) + 40 + 104 * bell(near(t, FT), .40);
export const polar = (x, z) => [Math.atan2(z - LAKE.z, x - LAKE.x), Math.hypot(x - LAKE.x, z - LAKE.z)];
/* meters to the shore, below zero on the water */ export const sd = (x, z) => { const [t, r] = polar(x, z); return r - shore(t); };
/* inside the fence? */ export const within = (x, z, m = 0) => { const [t, r] = polar(x, z); return r < 470 && r < fence(t) + m; };
export const at = (t, d) => { const r = shore(t) + d; return [LAKE.x + Math.cos(t) * r, LAKE.z + Math.sin(t) * r]; };

export const GATE = (() => { const t = -1.235, r = fence(t), x = LAKE.x + Math.cos(t) * r, z = LAKE.z + Math.sin(t) * r; return { t, x, z }; })();
// The glass tunnel runs due south from the aquarium hall on the north shore, down to the dome on the lake bed
export const TUN = (() => { const x = 60, zs = LAKE.z - shore(-Math.PI / 2), z0 = zs - 17, y0 = LAND + .02, dz = -92, R = 19, y1 = 8.7, z1 = dz - R + 1.2; return { x, zs, z0, z1, y0, y1, w: 2.6, h: 4.2, dz, R, H: 12.4 }; })();
export const slope = z => lerp(TUN.y0, TUN.y1, clamp((z - TUN.z0) / (TUN.z1 - TUN.z0)));
/* the floor of the dry part at this spot, or null when there is water (or land) */
export function dryFloor(x, z, y) { const T = TUN; if (z < T.z0 - 1 || z > T.dz + T.R) return null; const dx = x - T.x; if (z > T.z1 - .2) { const d = Math.hypot(dx, z - T.dz); if (d < T.R - .1) return y === undefined || y > T.y1 - 1.2 && y < T.y1 + T.H * Math.sqrt(Math.max(0, 1 - (d / T.R) ** 2)) + .3 ? T.y1 : null; } if (Math.abs(dx) < T.w + .25 && z <= T.z1 + .4) { const f = slope(z); return y === undefined || y > f - 1.2 && y < f + T.h ? f : null; } return null; }

// Islands and sights on the bed. h: height above the water (or above the bed when down is set)
export const ISLES = { light: { x: -78, z: 62, r: 17, h: 2.4 }, ape: { x: 178, z: -52, r: 23, h: 2.1 }, seal: { x: 232, z: 118, r: 8, h: .55 } };
export const SIGHTS = { wreck: { x: -62, z: -78 }, ruins: { x: 176, z: 62 }, kelp: { x: 20, z: 128 } };

// Where each attraction stands, as a direction from the middle of the lake
export const SPOT = { marina: -.74, ship: -.20, wheel: -2.36, beach: 3.16, south: 1.72, pen: .30, flam: 2.52, aqua: 2.18 };
export const SHOPS = [['ice', -1.02, '#ff9fb8'], ['cafe', -1.88, '#6a4630'], ['gift', -1.36, '#6b4ad0'], ['taco', -.46, '#ffc53d'], ['ice', 1.98, '#ff9fb8'], ['cafe', 1.36, '#6a4630'], ['taco', -2.85, '#ffc53d'], ['gift', .05, '#6b4ad0']];
/* paved, sandy or built on: no grass there */ export function bare(x, z) { const [t, r] = polar(x, z), d = r - shore(t), p = a => r * Math.sin(near(t, a)), f = Math.abs(near(t, FT)); if (Math.abs(near(t, GATE.t)) < .2 && Math.abs(p(GATE.t)) < 13 && d < 44) return true; if (f > .40 && Math.abs(d - 25) < 4.8) return true; if (Math.abs(x - TUN.x) < 17 && z > TUN.zs - 27 && z < TUN.zs + 5) return true; if (Math.abs(near(t, SPOT.beach)) < .37 && d < 20) return true; for (const [a, w, m] of [[SPOT.marina, 6, 25], [SPOT.ship, 5.5, 25], [SPOT.wheel, 9.5, 25], [SPOT.south, 8, 25], [SPOT.pen, 12, 25], [SPOT.aqua, 6, 25]]) if (Math.abs(near(t, a)) < .3 && Math.abs(p(a)) < w && d < m) return true; if (Math.abs(near(t, SPOT.south)) < .14 && d < 21) return true; for (const [, a] of SHOPS) if (Math.abs(near(t, a)) < .1 && Math.abs(p(a)) < 4.6 && d > 24 && d < 36.5) return true; return false; }

export function shapeLake(w) {
  const S = N + 1, K = w.K ??= new Uint8Array(S * S), T = TUN; w.zone = new Uint8Array(S * S);
  for (let b = 0; b <= N; b++) for (let a = 0; a <= N; a++) {
    const x = a * CELL - SIZE / 2, z = b * CELL - SIZE / 2, [t, r] = polar(x, z); if (r > 540) continue; const R = shore(t), d = r - R, W = fence(t) - R, k = b * S + a, h0 = w.H[k]; if (d > W + 50) continue; let h;
    if (d < 0) { const q = -d, n = vnoise(x * .03 + 4, z * .03 - 7) - .5, m = vnoise(x * .11, z * .11) - .5; h = WATER - (Math.min(q, 9) * .15 + smooth(9, 48, q) * 5.9 + smooth(40, 128, q) * 8.2) + (n * 4.2 + m * 1.3) * smooth(16, 60, q); h = Math.max(h, 6.6); }
    else { const y = LAND + (vnoise(x * .05, z * .05) - .5) * .7 * smooth(8, 18, d) * (1 - smooth(W - 10, W, d)); h = d < 9 ? WATER + d * .15 : lerp(WATER + 1.35, y, smooth(9, 14, d)); h = lerp(h, h0, smooth(W + 2, W + 48, d)); if (d > W && w.D[k] < 40) h = lerp(h0, h, smooth(9, 40, w.D[k])); }
    /* islands: a flat top, a beach, then a broken slope down into the deep */ for (const i of Object.values(ISLES)) { const e = Math.hypot(x - i.x, z - i.z); if (e > i.r + 46) continue; const a = Math.atan2(z - i.z, x - i.x), f = i.r * (1 + .10 * Math.sin(2 * a + i.x) + .07 * Math.sin(3 * a + i.z) + .04 * Math.sin(5 * a + i.x)), q = e - f, n = vnoise(x * .07 + 9, z * .07) - .5, m = vnoise(x * .19, z * .19 + 5) - .5; const top = lerp(WATER + i.h, WATER, smooth(f * .55, f, e)), low = WATER - Math.min(q, 6) * .16 - smooth(4, 26 + n * 22 + 6 * Math.sin(4 * a + i.z), q) * 12 + (n * 3.4 + m * 1.6) * smooth(5, 14, q); h = Math.max(h, q < 0 ? top : low); }
    /* a level place for the dome, and a trench under the tunnel */ { const e = Math.hypot(x - T.x, z - T.dz); h = lerp(8, h, smooth(T.R + 3, T.R + 15, e)); if (z > T.z0 - 1 && z < T.z1 + 6) { const c = Math.abs(x - T.x); if (c < 13) h = Math.min(h, lerp(slope(z) - .8, h, smooth(5.2, 13, c))); } }
    w.H[k] = h; if (d < W + 4) { K[k] = 1; w.F[k] = 0; w.zone[k] = bare(x, z) ? 2 : 1; }
  }
  /* the avenue from the loop road to the gate, level across */ { let b = 0, bd = 1e9; for (let i = 0; i < w.rn; i++) { const q = Math.hypot(w.rx[i] - GATE.x - 12, w.rz[i] - GATE.z) + (w.rz[i] > GATE.z ? 900 : 0); if (q < bd) { bd = q; b = i; } } const A = w.avenue = { x0: w.rx[b], z0: w.rz[b], y0: w.ry[b], x1: GATE.x, z1: GATE.z, y1: LAND, i: b }; A.L = Math.hypot(A.x1 - A.x0, A.z1 - A.z0); A.ux = (A.x1 - A.x0) / A.L; A.uz = (A.z1 - A.z0) / A.L; A.a = Math.atan2(A.ux, A.uz);
    for (let c = 0; c <= N; c++) for (let a = 0; a <= N; a++) { const x = a * CELL - SIZE / 2, z = c * CELL - SIZE / 2, dx = x - A.x0, dz = z - A.z0, u = dx * A.ux + dz * A.uz, v = Math.abs(dx * A.uz - dz * A.ux), H = u > 14 && u < 74 ? 26 : 13; if (u < 4 || u > A.L + 6 || v > H + 34) continue; const k = c * S + a, y = lerp(A.y0 - .1, A.y1, smooth(0, A.L - 14, u)); w.H[k] = lerp(y, w.H[k], Math.max(smooth(H, H + 34, v), 1 - smooth(8, 26, w.D[k]))); if (v < H + 3) { K[k] = 1; w.F[k] = 0; if (!w.zone[k]) w.zone[k] = v < (H > 13 ? 28 : 6.4) ? 2 : 1; } } }
  /* every other body of water in the park, with its middle and its size */ const seen = new Uint8Array(S * S), P = w.ponds = []; for (let k = 0; k < S * S; k++) { if (seen[k] || w.H[k] > WATER - .3 || w.zone[k]) continue; const q = [k]; seen[k] = 1; let n = 0, sx = 0, sz = 0, lo = 99, dx = 0, dz = 0; while (q.length) { const i = q.pop(), a = i % S, b = i / S | 0; n++; sx += a; sz += b; if (w.H[i] < lo) { lo = w.H[i]; dx = a; dz = b; } for (const [e, f] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const A = a + e, B = b + f, j = B * S + A; if (A < 0 || B < 0 || A > N || B > N || seen[j] || w.H[j] > WATER - .3 || w.zone[j]) continue; seen[j] = 1; q.push(j); } } if (n > 26) P.push({ x: dx * CELL - SIZE / 2, z: dz * CELL - SIZE / 2, mx: sx / n * CELL - SIZE / 2, mz: sz / n * CELL - SIZE / 2, area: n * CELL * CELL, r: Math.sqrt(n * CELL * CELL / Math.PI), deep: WATER - lo }); } P.sort((a, b) => b.area - a.area);
}
