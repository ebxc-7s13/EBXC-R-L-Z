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
/* The rest of the wild world. Same bones, other builds and coats */
const cheetah = { label: 'Cheetah', mesh: 'cheetah', mass: 52, pts: 420, leg: .76, walk: 1.5, cross: [3, 6], run: 21, knock: 1.8, H: 1.1, L: .74, W: .13, blood: .9, r: [.115, .15, .09, .075, .05, .03, .065, .032], hoof: [.355, -.53], nose: [0, .995, .79], see: 60, gz: .72, hunter: 1, bite: 16, dare: 24, rest: .5, skin: 11 };
Object.assign(FAUNA, {
  cheetah, leopard: { ...cheetah, label: 'Leopard', mass: 70, run: 15, skin: 12, scale: .96, bite: 22, dare: 32, tint: [1.06, .92, .74], rest: .65 }, panther: { ...cheetah, label: 'Black panther', mass: 70, run: 15, skin: 9.2, scale: .98, bite: 24, dare: 34, tint: [.075, .075, .085], rest: .55, pts: 520 },
  tiger: { ...lion, label: 'Tiger', mesh: 'lioness', mass: 160, scale: 1.13, skin: 10, bite: 32, dare: 42, run: 14, pts: 520, rest: .5 },
  hyena: { ...wolf, label: 'Hyena', scale: .96, tint: [1.25, 1.0, .68], skin: 13, bite: 15, dare: 24, run: 12.5 }, whitewolf: { ...wolf, label: 'White wolf', scale: 1.08, tint: [2.5, 2.45, 2.3], pts: 320 }, snowfox: { ...wolf, label: 'Arctic fox', scale: .52, tint: [2.7, 2.7, 2.65], pts: 180, hunter: 0, see: 46 },
  blackbear: { ...FAUNA.bear, label: 'Black bear', scale: .86, tint: [.30, .28, .29], pts: 420, bite: 28 }, polar: { ...FAUNA.bear, label: 'Polar bear', scale: 1.12, skin: 15, pts: 640, bite: 38, dare: 32 }, panda: { ...FAUNA.bear, label: 'Panda', mass: 150, scale: .82, skin: 14, hunter: 0, bite: 16, dare: 6, run: 7, sitty: .85, walk: .8, pts: 700 },
  monkey: { label: 'Monkey', mesh: 'monkey', mass: 9, pts: 90, leg: .41, walk: .95, cross: [2, 4], run: 8.5, knock: 1, H: .8, L: .32, W: .09, blood: .4, r: [.095, .105, .060, .068, .034, .022, .040, .024], hoof: [.178, -.155], nose: [0, .607, .37], see: 22, gz: .8, sitty: .75, bite: 5, dare: 3, scale: 1.18 },
  gorilla: { label: 'Gorilla', mesh: 'gorilla', mass: 160, pts: 520, leg: .74, walk: .95, cross: [2, 3.6], run: 8, knock: 2.8, H: 1.6, L: .62, W: .28, blood: 1.4, r: [.25, .31, .18, .155, .11, .085, .115, .08], hoof: [.40, -.18], nose: [0, 1.29, .67], see: 34, gz: .7, sitty: .6, bite: 30, dare: 10 },
  rhino: { label: 'Rhino', mesh: 'rhino', mass: 1900, pts: 900, leg: 1.12, walk: 1.0, cross: [1.4, 2.6], run: 11, knock: 5.6, H: 1.9, L: 1.45, W: .50, blood: 2.6, r: [.52, .55, .34, .23, .19, .14, .21, .14], hoof: [.80, -.87], nose: [0, .84, 2.1], see: 30, gz: .52, bite: 45, dare: 17 },
  hippo: { label: 'Hippo', mesh: 'hippo', mass: 1500, pts: 800, leg: .72, walk: .8, cross: [1.4, 2.6], run: 8, knock: 5, H: 1.4, L: 1.4, W: .54, blood: 2.4, r: [.55, .54, .38, .25, .20, .15, .21, .15], hoof: [.81, -.87], nose: [0, .84, 2.2], see: 28, gz: .30, bite: 44, dare: 14, wade: .80 },
  gazelle: { label: 'Gazelle', mesh: 'gazelle', mass: 38, pts: 160, leg: .80, walk: 1.4, cross: [3, 6], run: 17, knock: 1.6, H: 1.3, L: .62, W: .11, blood: .7, r: [.13, .15, .065, .055, .036, .018, .050, .019], tint: [.80, .86, .92], hoof: [.29, -.44], nose: [0, 1.137, .70], see: 60, gz: 1.45 },
  ibex: { label: 'Ibex', mesh: 'ibex', mass: 85, pts: 240, leg: .78, walk: 1.2, cross: [2.4, 5], run: 12, knock: 2, H: 1.35, L: .74, W: .16, blood: .9, r: [.175, .20, .10, .07, .055, .028, .070, .030], hoof: [.29, -.45], nose: [0, 1.043, .775], see: 50, gz: 1.2, bite: 10, dare: 8 },
  tortoise: { label: 'Giant tortoise', mesh: 'tortoise', mass: 60, pts: 150, leg: .22, walk: .16, cross: [.2, .3], run: .34, knock: 1.8, H: .5, L: .42, W: .27, blood: .5, r: [.21, .20, .055, .05, .06, .055, .06, .055], hoof: [.32, -.27], nose: [0, .315, .555], see: 10, gz: .25, scale: 1.7 },
});
for (const [k, f] of [['tiger', 1.7], ['polar', 1.1], ['panda', 1.0], ['blackbear', 1.05], ['snowfox', 1.8], ['fox', 1.8], ['whitewolf', 1.2], ['hyena', .9], ['chocolate', .35], ['blacklab', .35], ['dalmatian', .3], ['sheepdog', 1.9], ['golden', 1.5], ['shepherd', 1.2], ['panther', .8]]) if (FAUNA[k]) FAUNA[k].fur = f;
// Anatomically related animals share rigs, with their own coat, gait and senses.
Object.assign(FAUNA,{
  dhole:{...wolf,label:'Dhole',mass:19,scale:.76,run:13.4,see:58,bite:9,dare:12,tint:[1.67,.74,.35]},
  jackal:{...wolf,label:'Golden jackal',mass:11,scale:.62,run:12,see:48,bite:6,dare:6,tint:[1.46,1.08,.64]},
  cougar:{...FAUNA.lioness,label:'Cougar',mass:72,scale:.86,run:17.8,see:65,bite:23,dare:21,tint:[.94,.82,.71]},
  snowcat:{...cheetah,label:'Snow leopard',mass:47,scale:.94,run:14.2,see:70,bite:19,dare:16,skin:12,tint:[1.5,1.64,1.9]},
  chamois:{...FAUNA.ibex,label:'Chamois',mass:38,scale:.79,run:13.7,see:56,tint:[.68,.65,.61]},
  springbok:{...FAUNA.gazelle,label:'Springbok',mass:34,scale:.92,run:19.5,see:73,tint:[1.22,1.18,1.12]},
  arctichare:{...FAUNA.hare,label:'Arctic hare',mass:5,scale:1.11,run:14,see:46,tint:[2.8,3,3.2]}
});
export const TWIN = { dhole:'wolf',jackal:'wolf',cougar:'lioness',snowcat:'cheetah',chamois:'ibex',springbok:'gazelle',arctichare:'hare', leopard: 'cheetah', panther: 'cheetah', tiger: 'lioness', hyena: 'wolf', whitewolf: 'wolf', snowfox: 'wolf', blackbear: 'bear', polar: 'bear', panda: 'bear' };
export const HP = { dhole:48,jackal:36,cougar:108,snowcat:86,chamois:61,springbok:44,arctichare:12, cheetah: 90, monkey: 20, gorilla: 260, rhino: 620, hippo: 560, gazelle: 45, ibex: 90, tortoise: 160, tiger: 280, leopard: 130, panther: 140, hyena: 80, panda: 240, wolf: 70, fox: 28, bear: 340, boar: 110, hare: 10, croc: 260, horse: 200, dun: 200, black: 200, zebra: 180, lion: 260, lioness: 200, giraffe: 420, moose: 240, dog: 45, terrier: 18 };

// Where they live. Every part of the park has its own animals, in small groups, away from the road.
// [species, how many at least, at most, weight, company: [species, at least, at most]]
const LIFE = {
  taiga: [['cougar',1,1,1.1],['wolf', 3, 5, 2, ['whitewolf', 1, 1]], ['moose', 2, 3, 2], ['bear', 2, 3, 1.8], ['blackbear', 2, 3, 1.2], ['elk', 2, 4, 2], ['fox', 2, 3, 1.2], ['snowfox', 2, 3, 1.4], ['hare', 2, 4, 1], ['boar', 3, 5, 1.4], ['deer', 3, 6, 2]],
  alpine: [['arctichare',2,3,1.5],['chamois',3,4,2.4],['snowcat',1,1,1.2],['ibex', 3, 6, 5], ['whitewolf', 3, 4, 1.2], ['polar', 2, 3, 1.1], ['snowfox', 2, 3, 1], ['bear', 2, 2, .8], ['elk', 3, 4, .8]],
  meadow: [['horse', 3, 5, 2], ['bison', 3, 5, 2], ['elk', 3, 5, 1.8], ['deer', 4, 7, 2.4, ['hare', 1, 2]], ['wolf', 3, 5, 1], ['bull', 3, 5, 1], ['fox', 2, 3, 1.1], ['hare', 2, 4, 1.1], ['tortoise', 2, 2, .6], ['boar', 3, 5, 1.2]],
  heath: [['horse', 3, 5, 1.6], ['deer', 4, 6, 2.2], ['boar', 3, 5, 1.8], ['bison', 3, 5, 1.2], ['fox', 2, 3, 1.2], ['hare', 2, 4, 1], ['blackbear', 2, 2, 1], ['wolf', 3, 4, 1.3], ['tortoise', 2, 2, .7], ['ibex', 3, 5, .8]],
  jungle: [['dhole',3,4,1.4],['tiger', 1, 1, 2.2], ['monkey', 4, 7, 2.4], ['gorilla', 3, 4, 1.8], ['leopard', 1, 1, 1.6], ['panther', 1, 1, 1.4], ['panda', 2, 3, 1.2], ['elephant', 2, 4, 1.2], ['boar', 3, 5, 1.6], ['deer', 3, 5, 2, ['monkey', 1, 2]], ['tortoise', 2, 2, .7]],
  savanna: [['jackal',2,3,1.1],['springbok',3,5,2.3],['zebra', 3, 6, 2.4, ['gazelle', 2, 3]], ['giraffe', 2, 3, 2.2, ['gazelle', 1, 3]], ['elephant', 2, 4, 1.8], ['lion', 3, 5, 2], ['cheetah', 2, 3, 2], ['hyena', 3, 5, 1.8], ['gazelle', 5, 8, 2.6], ['rhino', 2, 3, 2], ['tortoise', 2, 2, .5], ['bull', 3, 4, .6]],
  water: [['hippo', 2, 4, 3], ['elephant', 2, 3, 1.4], ['zebra', 2, 4, .8, ['gazelle', 2, 2]], ['rhino', 2, 2, .8]], wet: [['moose', 2, 3, 2], ['elk', 3, 4, 1.2], ['deer', 3, 5, 1.2], ['boar', 2, 4, .8]],
};
const YOUNG = new Set(['deer', 'elk', 'moose', 'bison', 'elephant', 'zebra', 'giraffe', 'lion', 'lioness', 'bear', 'blackbear', 'panda', 'monkey', 'gorilla', 'rhino', 'hippo', 'tiger', 'boar', 'horse', 'gazelle', 'polar']);
/* which kind of country is it here? */ export function region(x, z, h, slope = 0) { if (h > WATER + 62 || h > WATER + 44 && slope > .30) return 'alpine'; if (x > 90 && z > 250 || x > 330 && z > 40) return 'savanna'; if (x > 150 && z < 40 && z > -600) return 'jungle'; if (z < -520 || x < -540) return 'taiga'; return z > 380 ? 'heath' : 'meadow'; }
export function habitats(w, amount, r = rng(4242)) {
  const out = [], P = (w.ponds || []).filter(p => p.r > 17), H = (x, z) => w.grid(w.H, x, z), slope = (x, z) => Math.hypot(H(x + 6, z) - H(x - 6, z), H(x, z + 6) - H(x, z - 6)) / 12, nearRoad = (x, z) => w.grid(w.D, x, z), calm = (x, z) => Math.hypot(x + 128, z - 280) < 170, zone = (x, z) => w.zone && w.zone[(Math.round((z + 1024) / 4)) * 513 + Math.round((x + 1024) / 4)];
  const list = (e, x, z) => { const [k, lo, hi, , co] = e, n = Math.max(1, Math.round((lo + r() * (hi - lo)) * (hi > 4 ? lerp(.6, 1, clamp(amount)) : 1))), L = Array.from({ length: n }, (_, i) => k === 'lion' && i ? 'lioness' : k === 'horse' ? ['horse', 'dun', 'black'][r() * 3 | 0] : k === 'deer' && !i && n > 2 ? 'stag' : k); if (co) for (let i = co[1] + (r() * (co[2] - co[1] + 1) | 0); i--;) L.push(co[0]); return L; };
  const put = (e, x, z, o) => { const L = list(e, x, z), s = { x, z, h: H(x, z), kind: e[0], list: L, n: L.length, n0: L.length, ...o }; /* mothers and young */ s.cub = L.map((k, i) => i > 0 && YOUNG.has(k) && r() < .30 ? .48 + r() * .16 : 0); out.push(s); return s; };
  for (const q of w.homes || []) put([q.k, ...q.n, 1, q.co], q.x, q.z, q.o);
  const choose = (hab, x, z) => { const L = LIFE[hab].map(e => { let near = 1e9; for (const s of out) if (s.kind === e[0]) near = Math.min(near, Math.hypot(s.x - x, s.z - z)); return [e, e[3] * (near < 220 ? 0 : near < 400 ? .08 : 1)]; }); let u = r() * L.reduce((s, l) => s + l[1], 0); return (L.find(l => (u -= l[1]) < 0) || L[Math.floor(r() * L.length)])[0]; };
  /* by the water first: hippos and crocodiles in the warm half, moose in the cold one */
  for (const p of P) { const warm = p.mz > 100 && p.mx > -60 || p.mx > 330; let left = Math.min(3, Math.round(p.r / 26)) + 1, croc = warm ? Math.min(3, Math.round(p.r / 30)) : 0; const o = { cx: p.mx, cz: p.mz, wx: p.x, wz: p.z }; for (let k = 0; k < 500 && (left || croc); k++) { const a = r() * 6.283, d = p.r * (.6 + r() * 1.5), x = p.mx + Math.cos(a) * d, z = p.mz + Math.sin(a) * d, h = H(x, z), e = h - WATER; if (e < -1.3 || e > 1 || slope(x, z) > .36 || nearRoad(x, z) < 20 || calm(x, z) || zone(x, z) || Math.abs(x) > 990 || out.some(s => Math.hypot(s.x - x, s.z - z) < 40)) continue; if (croc && Math.abs(e) < .6) { croc--; put(['croc', 1, 2], x, z, { ...o, hab: 'lake' }); } else if (left) { const c = choose(warm ? 'water' : 'wet', x, z); if (e < .3 && c[0] !== 'hippo') continue; left--; put(c, x, z, { ...o, hab: 'shore' }); } } }
  for (let gz = -930; gz <= 930; gz += 104) for (let gx = -930; gx <= 960; gx += 104) { let b = null; for (let k = 0; k < 8; k++) { const x = gx + (r() - .5) * 88, z = gz + (r() - .5) * 88, h = H(x, z), s = slope(x, z), d = nearRoad(x, z); if (h < WATER + 1.2 || h > 126 || s > .44 || d < 26 || calm(x, z) || zone(x, z) || w.K && w.grid(w.K, x, z) > .2 || out.some(q => Math.hypot(q.x - x, q.z - z) < 58)) continue; const q = s * 2 + (d < 40 ? .3 : 0) + (d > 170 ? .2 : 0) + r() * .3; if (!b || q < b.q) b = { x, z, h, s, q }; } if (!b || r() < .12) continue; const hab = region(b.x, b.z, b.h, b.s); put(choose(hab, b.x, b.z), b.x, b.z, { hab }); }
  return out;
}


// The look of a crocodile that walks, lies in the sun, or drifts with only its eyes and back above the water
export function crocPose(a, dt, w) {
  const id = a.id, s = a.spd, mv = smooth(.05, .5, s), wet = a.swim = damp(a.swim || 0, w.grid(w.H, a.pos.x, a.pos.z) < WATER - .30 ? 1 : 0, 4, dt); a.t += dt; a.ph = (a.ph + (s * .85 + .05 + wet * .22) * dt) % 1; const T = Math.PI * 2, ph = a.ph * T, A = lerp(lerp(.05, .20, mv), lerp(.14, .34, mv), wet), yaw = (n, d, k) => a.lq[id[n]].setFromAxisAngle(Y, Math.sin(ph - d) * A * k);
  yaw('pelvis', 0, .25); yaw('chest', .9, .5); a.lq[id.neck].setFromEuler(E.set(-.05 - (a.gape || 0) * .25, Math.sin(ph - 1.6) * A * -.5, 0)); a.lq[id.head].setFromEuler(E.set(-(a.gape || 0) * .30, Math.sin(ph - 2) * A * -.6 + (a.look || 0) * .4, 0)); yaw('tail', 2.4, 1.3); yaw('tail2', 3.4, 1.7); yaw('tail3', 4.4, 2.1);
  const g = a.state === 'charge' && a.far < 9 || a.dash > 0 ? .8 + Math.sin(a.t * 16) * .3 : a.bask ? .55 : 0; a.gape = damp(a.gape || 0, g, g > .6 ? 14 : 3, dt); a.lq[id.jaw].setFromAxisAngle(X, a.gape * .75);
  ['L_f', 'R_h', 'R_f', 'L_h'].forEach((l, i) => { const L = l[0] === 'L' ? 1 : -1, c = Math.cos(ph + (i > 1 ? Math.PI : 0)), up = Math.max(0, Math.sin(ph + (i > 1 ? Math.PI : 0))) * mv * (1 - wet); a.lq[id[l + 'u']].setFromEuler(E.set(0, lerp(c * .5 * mv, 1.15, wet) * L, up * .5 * L, 'YXZ')); a.lq[id[l + 'l']].setFromEuler(E.set(0, wet * .5 * L, wet * .5 * L)); a.lq[id[l + 'f']].setFromAxisAngle(X, wet * .6); });
}
export function crocThink(a, dt, w, me, wild) {
  let want = 0, tgt = a.face; const K = a.K; if (a.retreat > 0) { a.retreat -= dt; return [K.run*.7, Math.atan2(a.site.wx-a.pos.x, a.site.wz-a.pos.z)]; } if (me) { /* after the one who ran by, as far as a few steps up the bank */ a.bask = 0; const d = Math.hypot(me.x - a.pos.x, me.z - a.pos.z); return [d < 1.4 * a.size ? 0 : K.run * (a.swim > .5 ? .9 : 1.1), Math.atan2(me.x - a.pos.x, me.z - a.pos.z)]; }
  /* somebody came to drink */ if (a.dash > 0) { a.dash -= dt; const p = a.prey; a.bask = 0; if (!p || p.dead || !p.active || a.dash <= 0) { a.dash = 0; a.prey = null; } else { const x = p.center.x - a.pos.x, z = p.center.z - a.pos.z, d = Math.hypot(x, z); if (d < 1.5 * a.size + p.K.L * .4) { wild.fell(p, { x: x / d, y: 0, z: z / d }); if (a.far < 120) wild.hooks.cry(a); a.dash = 0; a.prey = null; a.cool = 90; } return [K.run * 1.15, Math.atan2(x, z)]; } }
  a.cool = (a.cool ?? 20) - dt; if (a.cool < 0) { a.cool = 6; for (const p of wild.live) if (!p.dead && !p.K.hunter && !p.K.croc && p.K.mass < 480 && p.state === 'graze' && Math.abs(p.pos.x - a.pos.x) < 11 && Math.abs(p.pos.z - a.pos.z) < 11 && w.grid(w.H, p.pos.x, p.pos.z) < WATER + 1.6) { a.prey = p; a.dash = 3.4; break; } }
  a.roam -= dt; if (a.roam <= 0) { a.roam = rnd(9, 24); a.goal = rnd() < .45 ? 'bank' : 'swim'; a.gt = rnd(5, 12); a.bask = 0; const g = rnd(6.283); a.face = a.goal === 'bank' ? Math.atan2(a.site.x - a.pos.x, a.site.z - a.pos.z) : g; }
  if (a.gt > 0) { a.gt -= dt; tgt = a.face; want = a.swim > .5 ? 1.1 : K.walk; if (a.goal === 'swim' && a.swim < .5) tgt = Math.atan2(a.site.wx - a.pos.x, a.site.wz - a.pos.z); if (a.goal === 'bank' && a.swim < .2 && w.grid(w.H, a.pos.x, a.pos.z) > WATER + .15) { a.gt = 0; a.bask = rnd() < .6 ? 1 : 0; } if (Math.hypot(a.pos.x - a.site.x, a.pos.z - a.site.z) > 48) a.face = tgt = Math.atan2(a.site.x - a.pos.x, a.site.z - a.pos.z); }
  return [want, tgt];
}
