// Five places with a character of their own: the Meridian cinema, Silverlight Studios, the stunt yard, Stillwater Garden and the docks.
// plan() runs while the city is laid out and reserves ground, solid boxes, lamp light and spots for people.
// build() turns each place into one or two meshes, so a whole film studio costs the graphics chip two calls.
import * as THREE from 'three';
import { rng } from './lib.js';
import { env, ENV, CY } from './env.js';
import { merge, box, cyl, sph, cone, tor, kitMaterial } from './kits.js';
import { sheet, boards, boardMaterial } from './panels.js';

const Y = CY + .15, PI = Math.PI;
export const mid = b => [(b.x0 + b.x1) / 2, (b.z0 + b.z1) / 2];

/* ---------- reserving the ground ---------- */
export const PLAN = {
  cinema(b, o) {
    const [cx, cz] = mid(b), h = { x0: 1552, x1: 1597, z0: cz - 28, z1: cz + 28 };
    o.slab(b.x0, b.z0, b.x1, b.z1, 1); o.slab(1597, cz - 24, b.x1, cz + 24, 3, .015);
    o.split(b.x0 + 4.6, b.z0 + 4.6, 1547, b.z1 - 4.6, 50, (a, c, e, f) => o.building(a, c, e, f, 'core', [1, 1, 1, 0]));
    o.building(1552, b.z0 + 4.6, b.x1 - 4.6, h.z0 - 3, 'mid', [1, 0, 0, 1]); o.building(1552, h.z1 + 3, b.x1 - 4.6, b.z1 - 4.6, 'mid', [0, 1, 0, 1]);
    o.solid(h.x0, h.z0, h.x1, h.z1, 17); o.occ(h.x0, h.z0, h.x1, h.z1, CY + 15);
    for (const s of [-1, 1]) o.solid(1598.2, cz + s * 13 - 1.2, 1600.6, cz + s * 13 + 1.2, 2.6);
    for (let k = -2; k <= 2; k++) o.light(1603, cz + k * 7, 13, [1, .78, .45], .6); o.light(1604, cz, 26, [1, .62, .30], .7);
    for (const [x, z] of [[1604.5, cz - 9], [1605, cz + 8], [1603.5, cz + 17]]) o.talk(x, z);
    return { ...h, cx, cz, door: [1598.6, cz], front: [1606, cz] };
  },
  studio(b, o) {
    const [cx, cz] = mid(b); o.slab(b.x0, b.z0, b.x1, b.z1, 1); o.slab(b.x0 + 4.6, b.z0 + 4.6, b.x1 - 4.6, b.z1 - 4.6, 7, .02);
    const st = [[b.x0 + 7, cz - 2, b.x0 + 39, b.z1 - 7], [b.x1 - 39, cz - 2, b.x1 - 7, b.z1 - 7]]; for (const [x0, z0, x1, z1] of st) { o.solid(x0, z0, x1, z1, 14); o.occ(x0, z0, x1, z1, CY + 12); }
    const X0 = b.x0 + 4.6, X1 = b.x1 - 4.6, Z0 = b.z0 + 4.6, Z1 = b.z1 - 4.6; o.solid(X0, Z0, cx - 9, Z0 + .5, 3.2); o.solid(cx + 9, Z0, X1, Z0 + .5, 3.2); o.solid(X0, Z0, X0 + .5, Z1, 3.2); o.solid(X1 - .5, Z0, X1, Z1, 3.2); o.solid(X0, Z1 - .5, X1, Z1, 3.2);
    for (let k = 0; k < 3; k++) { o.solid(st[0][2] + 1, cz + 2 + k * 13, st[0][2] + 3.4, cz + 12.5 + k * 13, 7); if (k < 2) o.solid(st[1][0] - 3.4, cz + 2 + k * 13, st[1][0] - 1, cz + 12.5 + k * 13, 7); }
    for (const [x, z] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) o.solid(cx - 26 + x * 4 - .4, cz - 26 + z * 4 - .4, cx - 26 + x * 4 + .4, cz - 26 + z * 4 + .4, 3); for (let k = 0; k < 3; k++) o.solid(b.x1 - 16, cz - 41 + k * 11, b.x1 - 8, cz - 38 + k * 11, 3);
    o.light(cx, cz + 22, 26, [1, .72, .42], .9); o.light(cx - 26, cz - 26, 18, [.45, .75, 1], .8); o.light(cx + 22, cz - 24, 22, [1, .86, .62], .8); o.light(cx, b.z0 + 6, 16, [1, .84, .6], .9);
    for (const [x, z] of [[cx + 14, cz - 26], [cx - 9, cz - 32], [cx + 4, cz + 30]]) o.talk(x, z); return { cx, cz, st, saucer: [cx - 26, cz - 26], b };
  },
  stunt(b, o) {
    const [cx, cz] = mid(b); o.slab(b.x0, b.z0, b.x1, b.z1, 7);
    const S = [[b.x0 + 1, cz - 20, b.x0 + 5, cz + 20, 3], [cx - 9, cz - 4.2, cx + 9, cz + 4.2, 2.6], [b.x1 - 7, b.z0 + 3, b.x1 - 4.5, b.z0 + 15, 5], [b.x1 - 7, b.z1 - 15, b.x1 - 4.5, b.z1 - 3, 5]]; for (const s of S) o.solid(...s);
    for (const [x, z] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { const X = cx + x * 46, Z = cz + z * 46; o.solid(X - .4, Z - .4, X + .4, Z + .4, 12); o.light(X - x * 16, Z - z * 16, 30, [.92, .96, 1], .9); }
    /* ramps: x, z, heading */ const R = [[cx, cz - 17.5, 0], [cx + 5, cz + 17.5, PI], [cx - 26, cz + 34, PI / 2], [cx + 26, cz - 34, -PI / 2], [cx - 32, cz - 24, 0], [cx + 34, cz + 24, PI]];
    /* what gathers around a place like this: food carts, stacked tyres, a fence of boards, trees, people with folding chairs */ { const r = rng(808); for (let k = 0; k < 9; k++) { o.item(k % 3 ? 'tyre' : 'cone', b.x0 + 16 + k * 3, b.z1 - 5, k, 1); o.item('tyre', b.x0 + 16 + k * 3, b.z1 - 5, k * 2, 1, { y: Y + .22 }); } for (let k = 0; k < 14; k++) { const x = b.x0 + 9 + k * 6.6; for (const z of [b.z0 + 4.4, b.z1 - 1.6]) if (Math.abs(x - cx) > 7) { o.item('barrier', x, z, 0, 1); if (k % 3 === 0) o.tree(x + 2, z, 9 + r() * 4, r() * 6, r() * 4 | 0); } } for (const [x, z, a] of [[b.x0 + 12, cz - 30, PI / 2], [b.x0 + 12, cz + 30, PI / 2], [b.x0 + 12, cz + 25, PI / 2]]) { o.item('icecart', x, z, a, 1.2); o.talk(x + 3, z); } for (let k = 0; k < 6; k++) { o.item('chair', b.x0 + 14 + r() * 3, cz - 16 + k * 5.6, -PI / 2 + r(), 1); o.item(k % 2 ? 'drum' : 'pallet', b.x1 - 12, cz - 20 + k * 7, r() * 6, 1); } o.item('umbr', b.x0 + 15, cz - 22, 0, 1); o.item('umbr', b.x0 + 15, cz + 20, 0, 1); }
    for (let k = 0; k < 8; k++) o.stand(b.x0 + 6.4, cz - 17 + k * 4.8, PI / 2, k % 3 ? 'cheer' : 'clap'); return { cx, cz, b, ramps: R };
  },
  garden(b, o) {
    const [cx, cz] = mid(b); o.slab(b.x0, b.z0, b.x1, b.z1, 1); o.slab(b.x0 + 4.6, b.z0 + 4.6, b.x1 - 4.6, b.z1 - 4.6, 2); o.slab(cx - 2.6, b.z0 + 4.6, cx + 2.6, cz + 16, 3, .04); o.slab(cx - 9, cz + 16, cx + 9, cz + 36, 3, .04);
    for (const s of [-1, 1]) for (let k = 0; k < 3; k++) { const w = [9, 13, 9][k]; o.solid(cx + s * 24 - w, cz - 14 + k * 9.4, cx + s * 24 + w, cz - 4.6 + k * 9.4, 1.4); }
    o.solid(cx - 5, cz + 22, cx + 5, cz + 32, 18); o.occ(cx - 4, cz + 23, cx + 4, cz + 31, CY + 6);
    const r = rng(77); for (let k = 0; k < 60; k++) { const x = b.x0 + 9 + r() * (b.x1 - b.x0 - 18), z = b.z0 + 9 + r() * (b.z1 - b.z0 - 18); if (Math.abs(x - cx) < 11 && z > cz - 50 || Math.abs(Math.abs(x - cx) - 24) < 16 && Math.abs(z - cz) < 18) continue; o.tree(x, z, 6 + r() * 6, r() * 6.3, r() < .6 ? 1 : 3); }
    for (const [x, z] of [[cx - 5, cz - 34], [cx + 5, cz - 18], [cx - 5, cz + 2], [cx + 5, cz + 14]]) o.light(x, z, 9, [1, .66, .34], .8); o.light(cx, cz + 26, 18, [1, .55, .28], .8); for (const s of [-1, 1]) { o.sit(cx + s * 4.2, cz - 8, s > 0 ? -PI / 2 : PI / 2); o.sit(cx + s * 4.2, cz + 6, s > 0 ? -PI / 2 : PI / 2); }
    o.talk(cx + 1, cz - 24); return { cx, cz, b };
  },
  docks(b, o) {
    const [cx, cz] = mid(b), r = rng(5), C = []; o.slab(b.x0, b.z0, b.x1, b.z1, 7);
    for (const [x, z, n, h] of [[cx - 44, cz - 34, 4, 3], [cx - 44, cz - 20, 4, 2], [cx - 44, cz + 20, 5, 3], [cx - 44, cz + 34, 4, 2], [cx + 20, cz + 34, 4, 3], [cx + 26, cz - 36, 4, 2]]) { o.solid(x - 3.1, z - 2.6, x - 3.1 + n * 6.4, z + 2.6, h * 2.6); for (let i = 0; i < n; i++) for (let j = 0; j < 2; j++) { const H = Math.max(1, h - (r() * 2 | 0)); for (let k = 0; k < H; k++) C.push([x + i * 6.4, k * 2.6 + 1.3, z - 1.28 + j * 2.56, r() * 7 | 0]); } }
    for (const s of [-1, 1]) for (const t of [-1, 1]) o.solid(cx + 6 + s * 12 - .7, cz + t * 7 - .7, cx + 6 + s * 12 + .7, cz + t * 7 + .7, 26);
    o.solid(cx + 41, cz - 4, cx + 47, cz, 3); o.light(cx, cz, 34, [1, .80, .48], .7); o.light(cx - 30, cz, 20, [1, .80, .48], .7); o.light(cx + 40, cz, 20, [.6, .85, 1], .6); o.talk(cx + 42, cz - 8); return { cx, cz, b, C, fixer: [cx - 14, cz - 27] };
  },
};

/* ---------- building it ---------- */
const TAU = PI * 2, STEEL = '#8f979c', DARK = '#1b1e21', WOOD = '#6d4a2c', WOOD2 = '#8f6a42';
const bulbs = (n, fn, c = '#ffd98a', r = .085, e = 9) => Array.from({ length: n }, (_, i) => { const [x, y, z] = fn(i / (n - 1), i); return [sph(r, 5, 4), c, x, y, z, 0, 0, 0, e]; });

function cinema(d) { // seen from the avenue: front faces +x
  const { cx, cz, x1: F } = d, L = d.z1 - d.z0, P = [], B = [], teal = '#2f6f74', cream = '#e9dcc0', gold = '#d9a441', red = '#a8201a';
  P.push([box(F - d.x0, 15, L), '#c8b796', (d.x0 + F) / 2, 7.5, cz, 0, 0, 0, 0, .9], [box(F - d.x0 + .8, .7, L + .8), teal, (d.x0 + F) / 2, 15.2, cz], [box(.8, 11, L - 6), cream, F + .3, 10.2, cz, 0, 0, 0, 0, .8]);
  /* stepped crown */ [[26, 3, 17], [18, 3, 20], [11, 3.4, 23], [5.4, 4.6, 26.6]].forEach(([w, h, y], i) => { P.push([box(3.4 - i * .3, h, w), i % 2 ? teal : cream, F - 1, y, cz], [box(3.5 - i * .3, .22, w + .3), gold, F - 1, y + h / 2, cz, 0, 0, 0, 1.4, .3, .8]); });
  for (let k = -5; k <= 5; k++) if (k) P.push([box(.5, 9.4, .55), k % 2 ? teal : gold, F + .8, 10.6, cz + k * 4.1, 0, 0, 0, k % 2 ? 0 : .5, .5, .3]);
  /* the blade */ P.push([box(5.2, 17.4, 1.1), '#0a2b36', F + 3.2, 18.6, cz + 17], [box(5.5, .35, 1.4), gold, F + 3.2, 27.4, cz + 17, 0, 0, 0, 3], [box(5.5, .35, 1.4), gold, F + 3.2, 9.9, cz + 17, 0, 0, 0, 3], [sph(.7, 10, 8), '#ffdf8a', F + 3.2, 28.3, cz + 17, 0, 0, 0, 10]); B.push(['blade', F + 3.2, 18.6, cz + 17.57, 0, 3.5, 17, 2.2], ['blade', F + 3.2, 18.6, cz + 16.43, PI, 3.5, 17, 2.2]);
  for (const s of [-1, 1]) for (const z of [cz + 16.4, cz + 17.6]) P.push(...bulbs(22, t => [F + 3.2 + s * 2.4, 10.4 + t * 16.6, z]));
  /* canopy and marquee */ const cw = 30; P.push([box(7.6, .35, cw), DARK, F + 3.8, 5.0, cz], [box(7.3, .06, cw - .6), '#ffe9b8', F + 3.8, 4.8, cz, 0, 0, 0, 1.5], [box(7.8, .2, cw + .2), gold, F + 3.8, 5.25, cz, 0, 0, 0, 1, .3, .8], [box(7.8, .2, cw + .2), gold, F + 3.8, 8.35, cz, 0, 0, 0, 1, .3, .8], [box(7.2, 3, cw - .4), '#3a1512', F + 3.7, 6.8, cz], [box(6.8, 1.1, 14), teal, F + 3.4, 8.9, cz], [box(6.4, .8, 8), gold, F + 3.2, 9.8, cz, 0, 0, 0, .8, .3, .8]);
  B.push(['marquee', F + 7.46, 6.8, cz, PI / 2, 13.4, 2.9, .8]); for (const s of [-1, 1]) { B.push(['rules', F + 7.46, 6.8, cz + s * 10.6, PI / 2, 3.5, 2.9, .8]); B.push(['marquee', F + 3.8, 6.8, cz + s * (cw / 2 - .1), s > 0 ? 0 : PI, 7, 2.9, .8]); }
  P.push(...bulbs(46, t => [F + 7.66, 5.25, cz - cw / 2 + t * cw]), ...bulbs(46, t => [F + 7.66, 8.36, cz - cw / 2 + t * cw])); for (let i = 0; i < 5; i++) for (let k = 0; k < 11; k++) P.push([sph(.1, 5, 4), '#ffdf9c', F + 1.2 + i * 1.4, 4.74, cz - 14 + k * 2.8, 0, 0, 0, 8]);
  /* doors, glass and poster cases */ for (let k = -2; k <= 2; k++) P.push([box(.12, 2.9, 2.1), '#ffdca0', F + .75, 1.6, cz + k * 2.5, 0, 0, 0, 2.4, .1], [box(.2, 3.1, .16), gold, F + .82, 1.6, cz + k * 2.5 + 1.17, 0, 0, 0, .3, .3, .9], [box(.24, .1, .5), gold, F + .9, 1.4, cz + k * 2.5 + .7, 0, 0, 0, .3, .2, .9]); P.push([box(.5, .5, 13.4), gold, F + .7, 3.35, cz, 0, 0, 0, .8, .3, .8], [box(.8, 4.7, L - 6), '#24454a', F + .2, 2.35, cz, 0, 0, 0, 0, .4]);
  let q = 0; for (const s of [-1, 1]) for (let k = 0; k < 4; k++) { const z = cz + s * (9 + k * 3.4); P.push([box(.24, 3.2, 2.3), gold, F + .7, 2.2, z, 0, 0, 0, .4, .3, .9]); B.push(['p' + q++ % 8, F + .84, 2.2, z, PI / 2, 1.96, 2.94, 1.1]); }
  /* red carpet, ropes, ticket booth */ P.push([box(12.4, .05, 5), red, F + 5.4, .03, cz, 0, 0, 0, 0, .95]); for (const s of [-1, 1]) { for (let k = 0; k < 6; k++) P.push([cyl(.05, .05, .95, 8), gold, F + 1.6 + k * 1.9, .5, cz + s * 2.9, 0, 0, 0, .2, .25, .95], [sph(.1, 8, 6), gold, F + 1.6 + k * 1.9, 1.02, cz + s * 2.9, 0, 0, 0, .2, .25, .95], [cyl(.19, .22, .05, 12), gold, F + 1.6 + k * 1.9, .04, cz + s * 2.9]); for (let k = 0; k < 5; k++) P.push([tor(1.05, .035, 8, 1.95), '#8c1a22', F + 2.55 + k * 1.9, 1.52, cz + s * 2.9, 0, 0, -2.546]); P.push([cyl(1.2, 1.2, 2.5, 8), '#24454a', F + 2.4, 1.25, cz + s * 13], [cyl(1.24, 1.24, 1, 8), '#ffe3ad', F + 2.4, 1.6, cz + s * 13, 0, 0, 0, 2.6], [cone(1.6, .8, 8), gold, F + 2.4, 2.9, cz + s * 13, 0, 0, 0, .4, .3, .8]); }
  /* searchlights on the roof */ for (const s of [-1, 1]) P.push([cyl(.9, .7, 1.3, 14), DARK, F - 5, 16.6, cz + s * 21, .5, 0, .3], [cyl(.8, .8, .1, 14), '#eaf4ff', F - 5.2, 17.2, cz + s * 21 + .3, .5, 0, .3, 14]);
  return { P, B, lit: true, R: 520 };
}
function studio(d) {
  const { cx, cz, b, st } = d, P = [], B = [], X0 = b.x0 + 4.85, X1 = b.x1 - 4.85, Z0 = b.z0 + 4.85, Z1 = b.z1 - 4.85, wall = '#e3d6bb', pine = '#24525a';
  for (const [w, l, x, z] of [[cx - 9 - X0, .5, (X0 + cx - 9) / 2, Z0], [X1 - cx - 9, .5, (X1 + cx + 9) / 2, Z0], [.5, Z1 - Z0, X0, cz], [.5, Z1 - Z0, X1, cz], [X1 - X0, .5, cx, Z1]]) P.push([box(w, 3, l), wall, x, 1.5, z], [box(w + .2, .2, l + .2), pine, x, 3.1, z]);
  /* the gate */ for (const s of [-1, 1]) P.push([box(2.2, 7, 2.2), wall, cx + s * 9.6, 3.5, Z0], [box(2.6, .5, 2.6), pine, cx + s * 9.6, 7.2, Z0], [sph(.55, 10, 8), '#ffe2a8', cx + s * 9.6, 7.9, Z0, 0, 0, 0, 7]); P.push([box(19, .5, .5), pine, cx, 6.6, Z0], [box(19, .3, .5), pine, cx, 9.3, Z0], [box(17.4, 2.6, .24), wall, cx, 8, Z0]); B.push(['studio', cx, 8, Z0 - .14, PI, 16.6, 2.5, 1.4], ['studio', cx, 8, Z0 + .14, 0, 16.6, 2.5, 1.4]);
  /* sound stages with barrel roofs */ st.forEach(([x0, z0, x1, z1], i) => { const x = (x0 + x1) / 2, z = (z0 + z1) / 2, w = x1 - x0, l = z1 - z0; P.push([box(w, 10, l), '#d9c9a4', x, 5, z, 0, 0, 0, 0, .9], [new THREE.CylinderGeometry(w * .56, w * .56, l - .1, 20, 1, false, PI / 2 + .47, PI - .94), '#8d9aa0', x, 10 - w * .56 * .454, z, PI / 2, 0, 0, 0, .5, .4], [box(9, 7.6, .3), pine, x, 3.8, z0 - .1], [box(.2, 7.6, .4), wall, x, 3.8, z0 - .16], [box(w + .3, .5, l + .3), pine, x, 10, z]); B.push([i ? 'two' : 'one', x + 10.4, 6, z0 - .12, PI, 5, 5, 1]); for (const s of [-1, 1]) P.push([box(.6, .25, .5), DARK, x + s * 5.4, 7.6, z0 - .3], [box(.5, .06, .4), '#ffe6b4', x + s * 5.4, 7.46, z0 - .34, 0, 0, 0, 9]); });
  /* a western street that is only as deep as its paint */ const names = ['saloon', 'hotel', 'bank', 'sheriff', 'store'], cols = ['#a8583a', '#c7a45a', '#7d8f86', '#9a7350', '#b8856a']; for (let k = 0; k < 5; k++) { const e = k > 2, i = e ? k - 3 : k, x = e ? st[1][0] - 2.4 : st[0][2] + 2.4, s = e ? -1 : 1, z = cz + 7 + i * 13, h = [7.4, 6.2, 7, 6, 6.8][k], yw = e ? -PI / 2 : PI / 2; P.push([box(.3, h, 10), cols[k], x, h / 2, z, 0, 0, 0, 0, .95], [box(.5, .4, 10.6), WOOD, x, h, z], [box(2.4, .18, 10), WOOD2, x + s * 1.4, 3.1, z, 0, 0, s * -.06], [box(2.4, .2, 10), WOOD2, x + s * 1.4, .1, z], [box(.1, 2.3, 1.3), DARK, x + s * .12, 1.25, z], ...[-3, 3].flatMap(o => [[box(.1, 1.3, 1.3), '#ffd48a', x + s * .14, 1.6, z + o, 0, 0, 0, 1.6], [box(.1, 1.2, 1.1), '#ffcf80', x + s * .14, 4.6, z + o, 0, 0, 0, k % 2 ? 1.4 : .1]]), ...[-4.6, 0, 4.6].map(o => [cyl(.09, .1, 3, 6), WOOD, x + s * 2.45, 1.6, z + o]), ...[-4, 4].map(o => [box(.16, h * 1.1, .16), WOOD2, x - s * 1.1, h * .45, z + o, 0, 0, s * .32])); B.push([names[k], x + s * .19, h - 1.2, z, yw, 5.4, 1.8, .5]); }
  /* a flying saucer waiting for its scene */ { const [x, z] = d.saucer; P.push([sph(6.4, 28, 10), '#aab4ba', x, 3.6, z, 0, 0, 0, 0, .25, .9]); P.at(-1)[0].scale(1, .2, 1); P.push([sph(2.5, 18, 10), '#7fe0ff', x, 4.4, z, 0, 0, 0, .9, .08, .2], [tor(6.1, .16, 40), '#5ad8ff', x, 3.55, z, PI / 2, 0, 0, 5], [cyl(2.2, 1.2, .7, 18), '#6b757c', x, 2.4, z], ...Array.from({ length: 12 }, (_, i) => [sph(.22, 6, 5), i % 2 ? '#ff6a4a' : '#ffd36a', x + Math.cos(i / 12 * TAU) * 4.4, 2.78, z + Math.sin(i / 12 * TAU) * 4.4, 0, 0, 0, 8])); for (const [a, c] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) P.push([cyl(.13, .13, 3.4, 8), '#6b757c', x + a * 3.4, 1.5, z + c * 3.4, c * -.32, 0, a * .32], [cyl(.5, .6, .16, 12), '#6b757c', x + a * 4, .08, z + c * 4]); }
  /* trailers, chairs, lights and a camera on rails */ for (let k = 0; k < 3; k++) { const x = b.x1 - 12, z = cz - 39.5 + k * 11; P.push([box(8, 2.3, 2.8), k % 2 ? '#e8e2d2' : '#d3dadd', x, 1.75, z], [box(8.1, .35, 2.86), ['#c9543a', '#2f7f8f', '#d9a441'][k], x, 1.6, z], [box(.9, 1.9, .08), pine, x - 2, 1.5, z - 1.42], [box(1.5, .8, .06), '#ffe0a2', x + 1.4, 2.05, z - 1.42, 0, 0, 0, 2], ...[-2.4, 2.4].map(o => [cyl(.42, .42, 2.9, 12), DARK, x + o, .42, z, PI / 2])); }
  for (let k = 0; k < 5; k++) { const x = cx + 9 + k * 1.5, z = cz - 21 + (k % 2) * .5; P.push([box(.62, .05, .5), DARK, x, .62, z], [box(.62, .42, .05), '#c33b25', x, 1.02, z + .26], ...[-.28, .28].map(o => [box(.05, 1.2, .5), WOOD2, x + o, .6, z])); } for (const [x, z] of [[cx - 13, cz - 36], [cx - 40, cz - 14], [cx + 6, cz - 29], [cx + 22, cz - 14]]) P.push([cyl(.05, .05, 4.4, 6), DARK, x, 2.2, z], ...[0, 2.1, 4.2].map(a => [cyl(.03, .03, 1.5, 5), DARK, x + Math.cos(a) * .5, .55, z + Math.sin(a) * .5, Math.sin(a) * .8, 0, -Math.cos(a) * .8]), [box(.9, .7, .6), DARK, x, 4.5, z, .4, 0, 0], [box(.8, .6, .06), '#fff2d0', x, 4.38, z + .3, .4, 0, 0, 12]);
  for (const s of [-.45, .45]) P.push([box(12, .06, .08), STEEL, cx - 2, .06, cz - 24 + s, 0, 0, 0, 0, .3, .9]); P.push([box(1.4, .2, 1.2), DARK, cx - 2, .25, cz - 24], [cyl(.08, .1, 1.3, 8), STEEL, cx - 2, .95, cz - 24], [box(.5, .5, .9), '#22282b', cx - 2, 1.75, cz - 24], [cyl(.3, .3, .18, 14), '#22282b', cx - 2, 2.2, cz - 24.2, 0, 0, PI / 2], [cyl(.3, .3, .18, 14), '#22282b', cx - 2, 2.2, cz - 23.7, 0, 0, PI / 2], [cyl(.13, .17, .5, 12), DARK, cx - 2, 1.75, cz - 24.65, PI / 2]);
  /* water tower */ { const x = cx, z = Z1 - 8, h = 19; for (const [a, c] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) P.push([cyl(.17, .22, h, 7), STEEL, x + a * 2.6, h / 2, z + c * 2.6, c * -.045, 0, a * .045]); for (const y of [5, 10, 15]) for (const s of [-1, 1]) P.push([box(5.4, .12, .12), STEEL, x, y, z + s * 2.6], [box(.12, .12, 5.4), STEEL, x + s * 2.6, y, z]); P.push([cyl(4.2, 4.2, 6, 24), '#efe7d3', x, h + 3.2, z], [cone(4.6, 2.2, 24), '#b3271c', x, h + 7.2, z], [cyl(4.4, 4.4, .3, 24), '#b3271c', x, h + .3, z], [sph(.3, 8, 6), '#ff3a24', x, h + 8.5, z, 0, 0, 0, 12]); for (const a of [PI, 0]) { B.push(['tower', x, h + 3.3, z + (a ? -4.3 : 4.3), a, 6.2, 1.95, 1]); } }
  return { P, B, R: 480 };
}
function stunt(d) {
  const { cx, cz, b } = d, P = [], B = []; const cols = ['#c9a227', '#2f7f8f', '#b8432c'];
  /* three old buses to jump */ for (let k = 0; k < 3; k++) { const z = cz - 2.85 + k * 2.85; P.push([box(17, 2, 2.5), cols[k], cx, 1.45, z, 0, 0, 0, 0, .8], [box(17.05, .6, 2.54), '#2a3438', cx, 1.85, z, 0, 0, 0, 0, .3], [box(17, .12, 2.4), '#ddd3bd', cx, 2.5, z], ...[-5.6, 5.4].map(o => [cyl(.5, .5, 2.56, 12), DARK, cx + o, .5, z, PI / 2])); }
  /* stand, floodlights, tyres, containers */ for (let k = 0; k < 4; k++) P.push([box(1, .5 + k * .6, 40), k % 2 ? '#8b9195' : '#737b80', b.x0 + 4.5 - k, (.5 + k * .6) / 2, cz]); P.push([box(5, .2, 41), '#c33b25', b.x0 + 2.6, 5, cz, 0, 0, -.12], ...[-19, 0, 19].map(z => [cyl(.12, .12, 5, 8), STEEL, b.x0 + .8, 2.5, cz + z])); B.push(['stunt', b.x0 + 5.1, 4.1, cz, PI / 2, 11, 3.4, 1.4]);
  for (const [x, z] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { const X = cx + x * 46, Z = cz + z * 46, a = Math.atan2(-x, -z); P.push([cyl(.16, .28, 12, 8), STEEL, X, 6, Z], [box(3.4, 1.7, .3), DARK, X - x * .2, 12.4, Z - z * .2, 0, a, 0]); for (let i = 0; i < 8; i++) { const u = (i % 4 - 1.5) * .78, v = (i >> 2) * .74 - .36; P.push([cyl(.28, .28, .06, 10), '#f4f8ff', X - x * .34 + Math.cos(a) * u, 12.4 + v, Z - z * .34 - Math.sin(a) * u, PI / 2, 0, -a, 16]); } }
  const r = rng(12); for (const [x0, z0, n, v] of [[b.x0 + 14, b.z0 + 2, 22, 0], [b.x0 + 30, b.z1 - 2, 22, 0]]) for (let k = 0; k < n; k++) for (let y = 0; y < 2; y++) P.push([tor(.36, .15, 10), y ? '#1b1c1e' : k % 3 ? '#24262a' : '#d8d2c4', x0 + k * 1.06, .16 + y * .3, z0, PI / 2, 0, r() * 3]);
  for (const [z0] of [[b.z0 + 9], [b.z1 - 9]]) for (let y = 0; y < 2; y++) P.push([box(2.44, 2.5, 12.1), ['#2f6f8f', '#a8452e'][y], b.x1 - 5.75, 1.25 + y * 2.55, z0, 0, y * .05, 0, 0, .7]);
  return { P, B, R: 380 };
}
function garden(d) {
  const { cx, cz, b } = d, P = [], B = [], red = '#b5321f', roof = '#2f3f45', stone = '#8d8b84', tiles = '#26343a';
  /* a path of red gates */ for (let k = 0; k < 15; k++) { const z = b.z0 + 7 + k * 2.9, s = k ? .82 : 1.25; for (const e of [-1, 1]) P.push([cyl(.17 * s, .2 * s, 4.6 * s, 10), red, cx + e * 2.3 * s, 2.3 * s, z], [cyl(.26 * s, .28 * s, .5, 10), '#17191a', cx + e * 2.3 * s, .25, z]); P.push([box(6.4 * s, .34 * s, .42 * s), red, cx, 4.5 * s, z], [box(6.9 * s, .2 * s, .56 * s), '#17191a', cx, 4.78 * s, z], [box(5 * s, .24 * s, .28 * s), red, cx, 3.8 * s, z]); if (!k) P.push([box(.7, 1.1, .1), '#e8cf9a', cx, 5.1, z - .22]); }
  B.push(['garden', cx - 4.6, 2.2, b.z0 + 5.2, PI, 1.5, 3, .9]); P.push([box(1.7, 3.3, .16), WOOD, cx - 4.6, 2.2, b.z0 + 5.3]);
  /* pagoda */ for (let k = 0; k < 4; k++) { const w = 7.4 - k * 1.25, y = .5 + k * 3.5; P.push([box(w, 2.6, w), k % 2 ? '#e7d9bb' : '#d9c7a2', cx, y + 1.3, cz + 27], ...[-1, 1].flatMap(s => [[box(w + .1, 1.1, .1), '#ffc877', cx, y + 1.5, cz + 27 + s * w / 2, 0, 0, 0, 1.8], [box(.1, 1.1, w + .1), '#ffc877', cx + s * w / 2, y + 1.5, cz + 27, 0, 0, 0, 1.8]]), ...[-1, 1].flatMap(s => [-1, 1].map(t => [cyl(.13, .13, 2.7, 7), red, cx + s * w / 2, y + 1.3, cz + 27 + t * w / 2])), [cone((w + 3.4) * .72, 1.5, 4), roof, cx, y + 3.2, cz + 27, 0, PI / 4, 0, 0, .7], [box(w + 3.5, .14, w + 3.5), tiles, cx, y + 2.56, cz + 27]); for (const s of [-1, 1]) for (const t of [-1, 1]) P.push([sph(.16, 8, 6), '#ff8a3a', cx + s * (w / 2 + 1.5), y + 2.2, cz + 27 + t * (w / 2 + 1.5), 0, 0, 0, 7]); } P.push([cyl(.08, .16, 3.4, 8), '#c79a3a', cx, 16.6, cz + 27, 0, 0, 0, .3, .3, .9], [box(9.4, .5, 9.4), stone, cx, .25, cz + 27]);
  /* two ponds with stone rims, joined under a red bridge */ for (const s of [-1, 1]) for (let i = 0; i < 40; i++) { const a = i / 40 * TAU, x = cx + s * 24 + Math.cos(a) * 14, z = cz + Math.sin(a) * 14.4; P.push([sph(.62 + (i * 7 % 5) * .1, 6, 5), i % 3 ? stone : '#77756e', x, .12, z, i, i * 2, 0, 0, .95]); }
  /* stone lanterns and raked rocks */ for (const [x, z] of [[-4.4, -34], [4.4, -18], [-4.4, 2], [4.4, 14], [-7.6, 20], [7.6, 20]]) P.push([cyl(.32, .4, .25, 8), stone, cx + x, .12, cz + z], [cyl(.13, .16, 1, 8), stone, cx + x, .7, cz + z], [box(.52, .46, .52), '#ffb866', cx + x, 1.42, cz + z, 0, 0, 0, 5], [cone(.62, .42, 4), stone, cx + x, 1.86, cz + z, 0, PI / 4]);
  return { P, B, R: 320, pond: true };
}
function docks(d) {
  const { cx, cz, C } = d, P = [], B = [], cols = ['#b5402b', '#2c6f8c', '#d09a2a', '#3d7a52', '#8a3f5e', '#5b6b78', '#c96a2e']; for (const [x, y, z, k] of C) { P.push([box(6.06, 2.5, 2.44), cols[k], x, y, z, 0, 0, 0, 0, .75]); for (let i = -4; i <= 4; i += 2) P.push([box(.12, 2.3, 2.5), new THREE.Color(cols[k]).multiplyScalar(.72).getStyle(), x + i * .68, y, z]); }
  /* gantry crane */ const X = cx + 6, H = 24; for (const s of [-1, 1]) for (const t of [-1, 1]) P.push([box(1.1, H, 1.1), '#e2a51f', X + s * 12, H / 2, cz + t * 7], [box(2, .9, 2.4), DARK, X + s * 12, .45, cz + t * 7]); for (const s of [-1, 1]) P.push([box(.8, .8, 14), '#e2a51f', X + s * 12, 9, cz], [box(1, 1.1, 14), '#e2a51f', X + s * 12, H, cz], [box(.35, 16, .35), '#c98f15', X + s * 12, 16.4, cz, .72, 0, 0]); for (const t of [-1, 1]) P.push([box(58, 1.3, .9), '#e2a51f', X + 8, H + 1.2, cz + t * 3.2]); for (let k = 0; k < 14; k++) P.push([box(.3, .3, 6.4), '#c98f15', X - 20 + k * 4.2, H + 1.2, cz]); P.push([box(4, 2.6, 4), '#d9d3c2', X + 16, H - 1, cz], [box(4.1, 1, 4.1), '#bfe8ff', X + 16, H - .8, cz, 0, 0, 0, 1.4], ...[-.8, .8].map(o => [cyl(.05, .05, 12, 5), DARK, X + o, H - 5, cz]), [box(6.06, 2.5, 2.44), '#b5402b', X, H - 12.2, cz], [sph(.4, 8, 6), '#ff3020', X + 36, H + 2.6, cz, 0, 0, 0, 12], [sph(.4, 8, 6), '#ff3020', X - 20, H + 2.6, cz, 0, 0, 0, 12], ...[-10, 0, 10].map(o => [box(1.4, .2, 1), '#fff0c8', X + o, H + .4, cz, 0, 0, 0, 14]));
  /* pallets, bollards, a hut */ for (let k = 0; k < 9; k++) P.push([box(1.2, .9 + k % 3 * .4, 1.2), k % 2 ? WOOD2 : WOOD, cx - 30 + k * 7 % 23, .5, cz - 6 + (k * 5 % 11), 0, k, 0]); P.push([box(6, 3, 4), '#d5cdb8', cx + 44, 1.5, cz - 2], [box(6.4, .25, 4.4), '#1b3a52', cx + 44, 3.1, cz - 2], [box(2, 1.1, .1), '#ffe0a2', cx + 45, 1.8, cz - 4.05, 0, 0, 0, 2.4]); B.push(['docks', cx + 44, 3.9, cz - 4.1, PI, 5.4, 1.4, 1.3]);
  return { P, B, R: 420 };
}
function garage(d) { // one wide open bay, an office, and a sign that hums
  const { x, z } = d, P = [], B = [], wall = '#3c4a4c', dark = '#20282a', flame = '#ff7a2c'; const p = (w, h, e, c, X, y, Z, ...r) => P.push([box(w, h, e), c, x + X, y, z + Z, ...r]);
  p(22, 6.6, .5, wall, 0, 3.3, 13.8); for (const s of [-1, 1]) p(.5, 6.600, 14, wall, s * 10.75, 3.3, 7); p(.5, 5, 13.5, '#4a5658', 3.9, 2.5, 7); p(22.6, .4, 14.8, dark, 0, 6.7, 7); p(22.4, 1.900, .5, '#2a3436', 0, 5.75, .05); p(7, 5, .4, wall, 7.2, 2.5, .2); for (let k = 0; k < 28; k++) p(.07, 6.4, .06, '#2c383a', -10.6 + k * .785, 3.3, 14.07);
  p(14, .55, .6, '#8b9599', -3.3, 4.65, .4, 0, 0, 0, 0, .4, .7); p(14.2, .12, .14, flame, -3.4, 4.3, -.12, 0, 0, 0, 5); for (const s of [-10.4, 3.7]) p(.14, 4.3, .14, flame, s, 2.15, -.12, 0, 0, 0, 5); p(13.6, .02, 13, '#5a5f5f', -3.3, .02, 7, 0, 0, 0, 0, .5); for (const Z of [4.3, 7.300, 10.3]) p(9, .07, .22, '#e8f4ff', -3.4, 6.35, Z, 0, 0, 0, 7);
  p(4.6, 1.500, .1, '#ffd9a0', 7.3, 2.2, -.03, 0, 0, 0, 1.7); p(1.1, 2.3, .1, dark, 9.9, 1.15, -.05); /* lift rails, bench, tool wall */ for (const s of [-1, 1]) { p(.5, .12, 7.4, '#d8a21c', -3.4 + s * 1.2, .08, 7); p(.35, 3.4, .35, '#c23a20', -3.4 + s * 2.9, 1.7, 10.4, 0, 0, 0, 0, .4, .4); } p(5, .95, .8, '#7a2a1c', -7, .48, 13.1); p(5.1, .08, .9, '#a9b0b3', -7, 1, 13.1, 0, 0, 0, 0, .3, .8); p(5, 1.6, .06, '#5b4a34', -7, 2.3, 13.5); for (let k = 0; k < 11; k++) p(.07, .3 + (k % 4) * .14, .05, '#c9d0d3', -9.2 + k * .42, 2.4 - (k % 3) * .1, 13.44, 0, 0, (k % 2) * .4, 0, .3, .9);
  for (let k = 0; k < 4; k++) for (let j = 0; j < 3 + k % 2; j++) P.push([tor(.27, .12, 14), '#15171a', x - 9.7, .14 + j * .25, z + 2.2 + k * .82, PI / 2, 0, 0]); for (let k = 0; k < 7; k++) P.push([cyl(.13, .13, .32, 10), ['#e5382a', '#ffc247', '#2f8fd8', '#7fe3a4', '#f4f1ea', '#8a4bd8', '#ff7a2c'][k], x + .4 + k * .4, 1.22, z + 13.1, 0, 0, 0, .15, .3, .5]); p(3.2, .95, .8, '#38464a', 1.6, .48, 13.1); for (const s of [-1, 1]) P.push([cyl(.3, .3, .9, 12), s > 0 ? '#c23a20' : '#2a5a78', x + 4.9 + s * .4, .45, z - .7]);
  B.push(['garage', x - 3.3, 8.15, z - .1, PI, 8.4, 4.2 * .62, 2.1]); p(8.8, 2.9, .3, dark, -3.3, 8.15, .1); for (const s of [-3, 3]) p(.16, 1.8, .16, dark, -3.3 + s, 7.2, .5); return { P, B, R: 260 };
}
const MAKE = { cinema, studio, stunt, garden, docks, garage };

export class Districts {
  constructor(city, scene, D) {
    this.list = []; const km = city.km, tex = this.tex = sheet(), bm = this.bm = boardMaterial(tex);
    for (const k in MAKE) {
      const d = D.dist[k], o = MAKE[k](d), at = new THREE.Vector3(d.cx, Y, d.cz), g = merge(o.P.map(p => { const q = [...p]; q[2] = (p[2] || 0) - d.cx; q[4] = (p[4] || 0) - d.cz; return q; })), m = new THREE.Mesh(g, km), G = new THREE.Group(); m.castShadow = m.receiveShadow = true; m.layers.enable(1); G.add(m); G.position.copy(at);
      const q = boards(o.B.map(([id, x, y, z, ...r]) => [id, x - d.cx, y, z - d.cz, ...r]), bm); q.layers.enable(1); G.add(q); if (o.pond) G.add(this.ponds(city.w)); city.near.add(G); g.computeBoundingSphere(); this.list.push({ G, x: d.cx, z: d.cz, R: o.R, r: k === 'garage' ? 14 : 62, top: CY + 30 });
    }
  }
  ponds(w) {
    const m = new THREE.MeshStandardMaterial({ color: '#0c2f33', roughness: .06, envMapIntensity: 1.4 }), nt = w.nt; m.onBeforeCompile = s => { env(s); s.uniforms.nt = { value: nt }; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vW;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvW=position;'); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vW;uniform sampler2D nt;').replace('#include <normal_fragment_maps>', 'vec3 a=texture2D(nt,vW.xz*.06+uClock*vec2(.006,.004)).xyz*2.-1.;normal=normalize((viewMatrix*vec4(normalize(vec3(a.x*.18,1.,a.y*.18)),0.)).xyz);'); };
    const g = merge([-1, 1].map(s => [new THREE.CircleGeometry(14, 40), '#fff', s * 24, .16, 0, -PI / 2])); const q = new THREE.Mesh(g, m); q.receiveShadow = true; return q;
  }
  update(p, occ) { for (const d of this.list) { const l = Math.hypot(p.x - d.x, p.z - d.z); d.G.visible = l < d.R && (l < 110 || occ.sees(d.x, d.z, d.r, d.top)); } }
}
