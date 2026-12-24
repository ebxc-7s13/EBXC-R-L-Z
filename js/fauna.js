// Who lives in the park, where, and how they behave: habitats, senses, hunters, and the crocodiles of Mirror Lake.
import * as THREE from 'three';
import { clamp, lerp, damp, smooth, rng } from './lib.js';
import { WATER } from './world.js';
const rnd = (a = 1, b) => b === undefined ? Math.random() * a : a + Math.random() * (b - a), X = new THREE.Vector3(1, 0, 0), Y = new THREE.Vector3(0, 1, 0), E = new THREE.Euler(), q1 = new THREE.Quaternion();

// see: how far it notices a person who walks upright. gz: how far the neck goes down to eat. bite and dare: hunters only
const wolf = { label: 'Wolf', mesh: 'wolf', mass: 46, pts: 220, leg: .72, walk: 1.4, cross: [3, 6], run: 12, knock: 1.6, H: 1.1, L: .72, W: .16, blood: .8, r: [.13, .16, .11, .085, .055, .03, .075, .032], hoof: [.30, -.40], nose: [0, .945, .82], see: 60, gz: .75, hunter: 1, bite: 13, dare: 34 };
const deer = { see: 58, gz: 1.55 }, horse = { label: 'Wild horse', mesh: 'horse', mass: 430, pts: 260, leg: 1.28, walk: 1.5, cross: [3, 6], run: 15, knock: 3, H: 2.0, L: 1.15, W: .28, blood: 1.6, r: [.28, .30, .17, .11, .10, .055, .13, .055], hoof: [.50, -.69], nose: [0, 1.60, 1.40], see: 52, gz: 1.32 };
const lion = { label: 'Lion', mesh: 'lion', mass: 190, pts: 420, leg: .86, walk: 1.2, cross: [2.4, 5], run: 13, knock: 2.6, H: 1.35, L: 1.0, W: .22, blood: 1.3, r: [.17, .21, .19, .13, .08, .05, .11, .05], hoof: [.36, -.52], nose: [0, 1.05, .88], see: 52, gz: .5, hunter: 1, bite: 30, dare: 40, rest: .6 };
export const FAUNA = {
  wolf, fox: { ...wolf, label: 'Fox', scale: .54, tint: [1.9, .86, .36], pts: 120, hunter: 0, see: 46 },
  bear: { label: 'Bear', mesh: 'bear', mass: 300, pts: 480, leg: .82, walk: 1.05, cross: [1.8, 3.6], run: 11, knock: 3.4, H: 1.35, L: 1.05, W: .36, blood: 1.7, r: [.36, .37, .25, .18, .15, .11, .17, .11], hoof: [.52, -.42], nose: [0, .97, 1.27], see: 44, gz: .62, hunter: 1, bite: 34, dare: 26 },
  boar: { label: 'Wild boar', mesh: 'boar', mass: 105, pts: 190, leg: .48, walk: 1.2, cross: [2.4, 5], run: 10, knock: 2, H: .9, L: .74, W: .18, blood: 1, r: [.20, .23, .17, .10, .07, .035, .08, .035], hoof: [.256, -.395], nose: [0, .43, .88], see: 36, gz: .5, bite: 12, dare: 13 },
  hare: { label: 'Hare', mesh: 'hare', mass: 4, pts: 60, leg: .17, walk: .7, cross: [2, 4], run: 11, knock: 1, H: .4, L: .22, W: .07, blood: .35, r: [.085, .075, .045, .05, .022, .013, .035, .014], hoof: [.115, -.02], nose: [0, .27, .245], see: 24, gz: .5, hop: 1 },
  croc: { label: 'Crocodile', mesh: 'croc', mass: 380, pts: 600, leg: .30, walk: .7, cross: [1, 2], run: 6.5, knock: 3, H: .55, L: 1.6, W: .33, blood: 1.6, r: [.26, .27, .20, .15, .07, .05, .09, .05], hoof: [.50, -.58], nose: [0, .32, 1.6], see: 24, gz: 0, hunter: 1, bite: 38, dare: 13, croc: 1 },
  horse, dun: { ...horse, label: 'Wild horse', tint: [1.75, 1.7, 1.45] }, black: { ...horse, label: 'Wild horse', tint: [.34, .34, .38] },
  zebra: { ...horse, label: 'Zebra', mesh: 'zebra', mass: 310, scale: .92, pts: 280, skin: 2 },
  lion, lioness: { ...lion, label: 'Lioness', mesh: 'lioness', mass: 135, pts: 340, bite: 26, blood: 1.1 },
  giraffe: { label: 'Giraffe', mesh: 'giraffe', mass: 1050, pts: 700, leg: 2.1, walk: 1.6, cross: [2, 3.6], run: 11, knock: 5, H: 4.9, L: 1.5, W: .40, blood: 2.4, r: [.40, .45, .27, .16, .15, .09, .17, .09], hoof: [.49, -.72], nose: [0, 4.33, 1.82], see: 70, gz: -.16, skin: 3 },
};
FAUNA.croc.skin = 4;
/* Dogs. One long-legged shape and one small one, in eight coats */
const dog = { label: 'Dog', mesh: 'dog', dog: 1, wag: 1, mass: 48, pts: 40, leg: .62, walk: 1.5, cross: [2, 4], run: 10.5, knock: 1.6, H: 1.0, L: .62, W: .14, blood: .6, r: [.115, .15, .10, .08, .05, .03, .062, .032], hoof: [.278, -.365], nose: [0, .945, .79], see: 0, gz: .85, scale: .8, skin: 9 }, small = { ...dog, mesh: 'terrier', small: 1, mass: 9, leg: .29, walk: 1.1, run: 7.5, H: .55, L: .33, W: .09, blood: .45, r: [.082, .10, .07, .058, .034, .024, .044, .026], hoof: [.168, -.215], nose: [0, .50, .49], gz: .95, scale: 1 };
export const DOGS = { golden: { ...dog, tint: [1.28, .78, .36] }, chocolate: { ...dog, tint: [.34, .16, .085] }, blacklab: { ...dog, tint: [.05, .048, .05] }, dalmatian: { ...dog, skin: 5 }, shepherd: { ...dog, skin: 6, scale: .86 }, sheepdog: { ...dog, skin: 7, scale: .76 }, westie: { ...small, tint: [1.2, 1.17, 1.1] }, corgi: { ...small, skin: 8 } }; Object.assign(FAUNA, DOGS, { dog, terrier: small });
export const OLD = { deer, stag: deer, elk: { see: 62, gz: 1.55 }, bull: { see: 34, gz: .75 }, bison: { see: 38, gz: .8 }, elephant: { see: 40, gz: 0 } };
export const HP = { wolf: 70, fox: 28, bear: 340, boar: 110, hare: 10, croc: 260, horse: 200, dun: 200, black: 200, zebra: 180, lion: 260, lioness: 200, giraffe: 420, moose: 240, dog: 45, terrier: 18 };

// Where they live. Every part of the park has its own animals, away from the road.
const HAB = { // [species, how many at least, at most, weight]
  forest: [['deer', 4, 8, 5], ['boar', 3, 7, 3], ['wolf', 3, 5, 1.6], ['bear', 1, 2, 1.5], ['fox', 1, 2, 1.6], ['hare', 2, 4, 1.6], ['moose', 1, 3, 1.4]],
  meadow: [['bison', 5, 9, 2.4], ['horse', 4, 8, 2.6], ['elk', 4, 8, 2.4], ['deer', 5, 9, 2], ['bull', 4, 7, 1.2], ['hare', 2, 5, 1.6], ['fox', 1, 1, .7]],
  savanna: [['zebra', 5, 9, 3], ['giraffe', 2, 5, 2.4], ['elephant', 3, 6, 2], ['lion', 3, 5, 1.5], ['bull', 3, 6, .8], ['hare', 1, 3, .4]],
  shore: [['elephant', 3, 5, 2.2], ['moose', 1, 2, 1.4], ['deer', 3, 6, 1.4], ['zebra', 4, 6, 1], ['boar', 2, 5, 1]],
};
export function habitats(w, amount, r = rng(4242)) {
  const out = [], H = (x, z) => w.grid(w.H, x, z), slope = (x, z) => Math.hypot(H(x + 6, z) - H(x - 6, z), H(x, z + 6) - H(x, z - 6)) / 12, pick = L => { let u = r() * L.reduce((s, l) => s + l[3], 0); return L.find(l => (u -= l[3]) < 0) || L[0]; }, nearRoad = (x, z) => w.grid(w.D, x, z), calm = (x, z) => Math.hypot(x + 128, z - 280) < 170; /* nobody wild near the family meadow */
  for (let gz = -900; gz <= 900; gz += 92) for (let gx = -900; gx <= 960; gx += 92) { let b = null; for (let k = 0; k < 7; k++) { const x = gx + (r() - .5) * 74, z = gz + (r() - .5) * 74, h = H(x, z), s = slope(x, z), d = nearRoad(x, z); if (h < WATER + 1.2 || h > 118 || s > .42 || d < 24 || calm(x, z) || w.K && w.grid(w.K, x, z) > .2) continue; const q = s * 2 + (d < 40 ? .3 : 0) + (d > 150 ? .25 : 0); if (!b || q < b.q) b = { x, z, h, q }; } if (!b || r() < .16) continue; const f = w.grid(w.F, b.x, b.z), lake = Math.hypot(b.x - 170, b.z - 95) < 260, hab = lake && b.h < WATER + 9 ? 'shore' : f > .5 ? 'forest' : b.z > 120 && b.x > 60 ? 'savanna' : 'meadow', [kind, lo, hi] = pick(HAB[hab]); b.hab = hab; b.kind = kind; b.n0 = b.n = Math.max(1, Math.round((lo + r() * (hi - lo)) * (hi > 3 ? lerp(.55, 1, clamp(amount)) : 1))); if (kind === 'horse') b.coat = ['horse', 'horse', 'dun', 'black']; out.push(b); }
  /* crocodiles: spots where the lake bed comes up to the shore */ let left = 9; for (let k = 0; k < 900 && left; k++) { const a = r() * 6.283, d = 90 + r() * 170, x = 170 + Math.cos(a) * d, z = 95 + Math.sin(a) * d / 1.15, h = H(x, z); if (h < WATER - .5 || h > WATER + .6 || slope(x, z) > .3 || nearRoad(x, z) < 18 || calm(x, z) || Math.hypot(x - 292, z - 214) < 45 || out.some(s => s.kind === 'croc' && Math.hypot(s.x - x, s.z - z) < 55)) continue; left--; out.push({ x, z, h, kind: 'croc', hab: 'lake', n: 1 + (r() * 2 | 0), n0: 2 }); }
  return out;
}

// How much of a person can be made out: 1 in plain sight, near 0 when crouched in cover
export function cover(w, x, z, low) { if (!low) return 1; const d = w.grid(w.D, x, z), f = w.grid(w.F, x, z), h = w.grid(w.H, x, z) - WATER; if (d < 9) return .62; const grass = smooth(10, 16, d) * smooth(.4, 2, h) * (1 - smooth(90, 150, h)); return clamp(.55 - grass * .30 - f * .22, .1, 1); }

// The look of a crocodile that walks, lies in the sun, or drifts with only its eyes and back above the water
export function crocPose(a, dt, w) {
  const id = a.id, s = a.spd, mv = smooth(.05, .5, s), wet = a.swim = damp(a.swim || 0, w.grid(w.H, a.pos.x, a.pos.z) < WATER - .30 ? 1 : 0, 4, dt); a.t += dt; a.ph = (a.ph + (s * .85 + .05 + wet * .22) * dt) % 1; const T = Math.PI * 2, ph = a.ph * T, A = lerp(lerp(.05, .20, mv), lerp(.14, .34, mv), wet), yaw = (n, d, k) => a.lq[id[n]].setFromAxisAngle(Y, Math.sin(ph - d) * A * k);
  yaw('pelvis', 0, .25); yaw('chest', .9, .5); a.lq[id.neck].setFromEuler(E.set(-.05 - (a.gape || 0) * .25, Math.sin(ph - 1.6) * A * -.5, 0)); a.lq[id.head].setFromEuler(E.set(-(a.gape || 0) * .30, Math.sin(ph - 2) * A * -.6 + (a.look || 0) * .4, 0)); yaw('tail', 2.4, 1.3); yaw('tail2', 3.4, 1.7); yaw('tail3', 4.4, 2.1);
  const g = a.state === 'charge' && a.far < 9 ? .8 + Math.sin(a.t * 16) * .3 : a.bask ? .55 : 0; a.gape = damp(a.gape || 0, g, g > .6 ? 14 : 3, dt); a.lq[id.jaw].setFromAxisAngle(X, a.gape * .75);
  ['L_f', 'R_h', 'R_f', 'L_h'].forEach((l, i) => { const L = l[0] === 'L' ? 1 : -1, c = Math.cos(ph + (i > 1 ? Math.PI : 0)), up = Math.max(0, Math.sin(ph + (i > 1 ? Math.PI : 0))) * mv * (1 - wet); a.lq[id[l + 'u']].setFromEuler(E.set(0, lerp(c * .5 * mv, 1.15, wet) * L, up * .5 * L, 'YXZ')); a.lq[id[l + 'l']].setFromEuler(E.set(0, wet * .5 * L, wet * .5 * L)); a.lq[id[l + 'f']].setFromAxisAngle(X, wet * .6); });
}
export function crocThink(a, dt, w, me, d, v) {
  const tx = me.pos.x - a.pos.x, tz = me.pos.z - a.pos.z, K = a.K; let want = 0, tgt = a.face; const land = w.grid(w.H, me.pos.x, me.pos.z) - WATER; a.cool = (a.cool || 0) - dt;
  if (a.state === 'charge') { a.until -= dt; want = K.run * (a.swim > .5 ? .9 : 1.1); tgt = Math.atan2(tx, tz); a.bask = 0; if (a.until <= 0 || land > 3.4 || !me.foot) { a.state = 'flee'; a.until = 7; a.cool = 9; } }
  else if (a.state === 'flee') { a.until -= dt; a.bask = 0; want = K.run * .7; tgt = Math.atan2(170 - a.pos.x, 95 - a.pos.z); if (a.until <= 0) a.state = 'graze'; }
  else { a.roam -= dt; if (me.foot && d < K.dare * (me.seen ?? 1) + 2 && land < 2.2 && a.cool < 0) { a.state = 'charge'; a.until = 3.2; return [0, Math.atan2(tx, tz)]; }
    if (a.roam <= 0) { a.roam = rnd(9, 24); a.goal = rnd() < .45 ? 'bank' : 'swim'; a.gt = rnd(5, 12); a.bask = 0; const g = rnd(6.283); a.face = a.goal === 'bank' ? Math.atan2(a.site.x - a.pos.x, a.site.z - a.pos.z) : g; }
    if (a.gt > 0) { a.gt -= dt; tgt = a.face; want = a.swim > .5 ? 1.1 : K.walk; if (a.goal === 'swim' && a.swim < .5) tgt = Math.atan2(170 - a.pos.x, 95 - a.pos.z); if (a.goal === 'bank' && a.swim < .2 && w.grid(w.H, a.pos.x, a.pos.z) > WATER + .15) { a.gt = 0; a.bask = rnd() < .6 ? 1 : 0; } if (Math.hypot(a.pos.x - a.site.x, a.pos.z - a.site.z) > 48) a.face = tgt = Math.atan2(a.site.x - a.pos.x, a.site.z - a.pos.z); } }
  return [want, tgt];
}
