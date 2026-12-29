// tailor(spec): every part of one grown-up person, cut and sewn, standing with the arms out. avatar.js turns the parts into one skinned mesh.
import * as THREE from 'three';
import { Body } from './wr_body.js';
import { Head, paintFace, paintEye, mix } from './wr_head.js';
import { buildHair, buildBeard, HAIR } from './wr_hair.js';
import { Geo } from './wr_mesh.js';
import { Tailor } from './wr_cut.js';
import { canvas, cloth, print, grain, hairMap, freshTexture, FABRIC } from './wr_cloth.js';
import { ITEM, SLOTS, suits } from './wr_items.js';
import { PI, TAU, clamp, lerp, ss, wrap } from './wr_math.js';

export const DEFAULT = { v: 1, name: 'Asha', sex: 'f', age: 27, height: 0, weight: 0, build: 0, skin: '#c98d62', eyes: '#4a2c17', hair: 'wavy', hairColor: '#241512', beard: 'none', lip: '#b5404a', makeup: false, freckles: false, bindi: 'none', face: {}, wear: { top: { id: 'tee' }, bottom: { id: 'jeans' }, shoes: { id: 'sneakers' } } };
const greyed = s => s.keepColor ? s.hairColor : mix(s.hairColor, '#d9d6d2', ss(46, 74, s.age) * .92);

/** Material for a slot, from the item's colours */
function material(key, it, w, sp) {
  const A = w.a || it.a, Bc = w.b || it.b || '#ffffff', M = (o, fab = 'cotton') => { const f = FABRIC[fab], m = new THREE.MeshStandardMaterial({ roughness: f[0], metalness: f[1], side: THREE.DoubleSide, ...o }); if (f[2]) { const n = grain(f[2]).clone(); n.repeat.set(f[3], f[3]); m.normalMap = n; m.normalScale.setScalar(f[4]); } m.name = key; return m; };
  const fab = it.fab || 'cotton', fabB = it.fabB || fab;
  switch (key) {
    case 'main': case 'hat': { const p = w.p ?? it.p, t = cloth(p, A, Bc); return M(t ? { map: t } : { color: A }, fab); }
    case 'trim': { const t = cloth(it.pB, Bc, A); return M(t ? { map: t } : { color: Bc }, fabB); }
    case 'under': return M({ color: it.c || '#f4f1ea' }); case 'print': return M({ map: print(w.g || it.g, Bc), alphaTest: .4 }, 'sport');
    case 'button': return M({ color: it.btn || mix(Bc, '#ffffff', .25) }, 'plastic'); case 'metal': return M({ color: '#c9ccd2' }, 'metal'); case 'gold': return M({ color: w.a && it.cat !== 'neck' ? A : it.gold || '#d9a441' }, 'metal');
    case 'sole': return M({ color: it.sole || '#f3f1ec' }, 'rubber'); case 'sock': return M({ color: it.sock || '#f7f6f2' }, 'knit');
    case 'sockd': return M({ color: '#22252e' }, 'knit'); case 'bareskin': return M({ color: sp.skin, roughness: .62 }, 'rubber'); case 'strap': return M({ color: '#1c1b20' }, 'sport');
    case 'frame': return M({ color: A }, it.fab || 'plastic'); case 'lens': return M({ color: Bc, transparent: true, opacity: it.lens ?? .16 }, 'patent');
    case 'glow': return M({ color: Bc, emissive: Bc, emissiveIntensity: 1.6 }, 'glow'); default: return M({ color: A }, fab);
  }
}

export function tailor(input, opt = {}) {
  const spec = { ...DEFAULT, ...input, face: { ...(input.face || {}) }, wear: { ...(input.wear || {}) } }, q = opt.quality ?? 1;
  spec.age = Math.max(18, spec.age);
  const B = new Body(spec), H = new Head(B, spec), hairC = greyed(spec); spec.hairShown = hairC;
  const parts = []; // [name, Geo, material]
  const slotter = (label, mat) => { const m = new Map(); return Object.assign(k => { if (!m.has(k)) { const g = new Geo(B); m.set(k, g); parts.push([label + '_' + k, g, () => mat(k)]); } return m.get(k); }, { map: m }); };

  /* wardrobe first: what it covers decides how much skin we need */
  const cover = [], over = []; let lift = 0, pitch = 0, hat = null, noBody = opt.only;
  const wear = Object.entries(spec.wear).filter(([, w]) => w && ITEM[w.id] && suits(ITEM[w.id], spec)).map(([s, w]) => [s, w, ITEM[w.id]]);
  const order = Object.keys(SLOTS); wear.sort((a, b) => order.indexOf(a[0]) - order.indexOf(b[0]));
  const shoe = wear.find(w => w[0] === 'shoes'), full = wear.some(w => w[2].cat === 'full');
  const outer = wear.find(w => w[0] === 'outer')?.[2].id, ctx = { spec, sleeved: outer && !/gilet|nehru|waistcoat|hivis|apron|cape/.test(outer), skirted: /skirt|pleated|pencil|midi|tiered|circle|tutu|lungi|ghagra|aline|dhoti|patiala|harem/.test(wear.find(w => w[0] === 'bottom')?.[2].id || ''), top: wear.find(w => w[0] === 'top')?.[2], has: s => wear.some(w => w[0] === s), full, hair: HAIR[spec.hair] };
  for (const [slot, w, it] of wear) {
    if (full && (slot === 'top' || slot === 'bottom') && it.cat !== 'full') continue;
    if (opt.only && opt.only !== slot) continue;
    const t = new Tailor(B, H, slotter(slot, k => material(k, it, w, spec)), q); t.ctx = ctx; t.w = w; t.layer = slot;
    if (slot !== 'shoes' && shoe) t.pitch = 0;
    it.make(t, w); if (t.over && slot !== 'outer') over.push([slot, t.over]); cover.push(...t.cover); if (it.hat) hat = it.hat; if (slot === 'shoes') { lift = t.lift; pitch = t.pitch; }
  }
  // modest base layer whenever something is missing
  if (!noBody) {
    const under = { id: '_', a: '#e9e4da', b: '#e9e4da', cat: 'under' }, need = (k, f) => { const t = new Tailor(B, H, slotter('base', x => material(x, under, {}, spec)), q); f(t); cover.push(...t.cover); };
    if (!full && !ctx.has('top')) need('t', t => { t.trunk({ hem: ['hip', 'crotch', .4], neck: 'scoop', depth: .5, ease: .004, hang: .1, fold: 0 }); t.neckBand({ slot: 'main', r: .003 }); });
    if (!full && !ctx.has('bottom')) need('b', t => t.trousers({ top: 'belt', len: .16, cut: () => .004, seat: .004, band: 0 }));
  }

  /* skin */
  if (!noBody) {
    const skinS = slotter('body', k => k === 'skin' ? new THREE.MeshStandardMaterial({ color: spec.skin, roughness: .62, name: 'skin' }) : k === 'head' ? headMat() : k === 'eye' ? eyeMat() : k === 'lid' ? new THREE.MeshStandardMaterial({ color: mix(spec.skin, spec.makeup ? spec.lip : '#6b2a1c', spec.makeup ? .30 : .07), roughness: .6, side: THREE.DoubleSide, name: 'lid' }) : k === 'lash' ? new THREE.MeshStandardMaterial({ color: '#1a0f0c', roughness: .8, name: 'lash' }) : new THREE.MeshStandardMaterial({ color: mix(hairC, '#1c100c', .22), roughness: .85, side: THREE.DoubleSide, name: 'brow' }));
    const headMat = () => { const S = q > .7 ? 1024 : 512, c = canvas(S); paintFace(c, H, spec); return new THREE.MeshStandardMaterial({ map: freshTexture(c), roughness: .58, name: 'face' }); };
    const eyeMat = () => { const c = canvas(q > .7 ? 256 : 128); paintEye(c, spec.eyes); return new THREE.MeshStandardMaterial({ map: freshTexture(c), roughness: .12, name: 'eye' }); };
    skin(B, skinS, cover, q); H.build(skinS, q);
    if (!cover.some(c => c[0] === 'foot')) { const t = new Tailor(B, H, skinS, q); t.pitch = pitch; t.bare(); }
  }
  /* hair */
  if (!noBody || opt.only === 'hair') {
    const hs = slotter('hair', k => k === 'band' ? new THREE.MeshStandardMaterial({ color: spec.band || '#c8323c', roughness: .7, name: 'band' }) : (() => { const m = new THREE.MeshStandardMaterial({ map: hairMap(k === 'beard' ? mix(hairC, '#1c100c', .08) : hairC), roughness: .52, side: THREE.DoubleSide, name: k }); const n = grain('hair').clone(); n.repeat.set(2, 1); m.normalMap = n; m.normalScale.setScalar(.4); return m; })());
    if (!hat?.hide) buildHair(hs, H, spec.hair, q, hat); buildBeard(hs, H, spec.beard, q);
  }

  if (!opt.only) { for (const [slot, L] of over) tuck(B, parts.filter(p => p[0].startsWith(slot + '_')).map(p => p[1]), L, .010);
    if (outer && !/cape|shawl|poncho|apron|dupatta|stole/.test(outer)) tuck(B, parts.filter(p => p[0].startsWith('top_')).map(p => p[1]), parts.filter(p => /^outer_(main|trim)$/.test(p[0])).map(p => [p[1], 0, p[1].idx.length]), ctx.sleeved ? .03 : .014, true); }
  return { spec, body: B, head: H, lift, parts: parts.filter(p => p[1].idx.length) };
}

/* What a jacket or a drape hides is not drawn: it saves triangles, and a shirt cannot come through the shoulder of a jacket when the arms go up.
   A point is hidden if a short line outwards meets the upper cloth, there and a little to every side, so the rim of an opening keeps its shirt.
   inner: the pieces below, upper: [piece, from, to] the triangles above them, rim: how far from an edge the lower cloth goes on */
function tuck(B, inner, upper, rim, coat) {
  const C = .05, H = new Map(), T = [], key = (x, y, z) => (Math.floor(x / C) + 60) * 40000 + (Math.floor(y / C) + 20) * 200 + Math.floor(z / C) + 60, s = B.s;
  for (const [g, from, to] of upper) { const P = g.pos, I = g.idx; for (let i = from; i < to; i += 3) { const t = [I[i], I[i + 1], I[i + 2]].map(k => [P[k * 3], P[k * 3 + 1], P[k * 3 + 2]]), lo = [0, 1, 2].map(k => Math.floor(Math.min(t[0][k], t[1][k], t[2][k]) / C)), hi = [0, 1, 2].map(k => Math.floor(Math.max(t[0][k], t[1][k], t[2][k]) / C)), id = T.push([...t[0], ...t[1].map((v, k) => v - t[0][k]), ...t[2].map((v, k) => v - t[0][k])]) - 1; for (let x = lo[0]; x <= hi[0]; x++) for (let y = lo[1]; y <= hi[1]; y++) for (let z = lo[2]; z <= hi[2]; z++) { const k = key((x + .5) * C, (y + .5) * C, (z + .5) * C); let L = H.get(k); if (!L) H.set(k, L = []); L.push(id); } } }
  if (!T.length) return;
  const meets = (x, y, z, n) => { let was = -1; for (let s = 0; s <= 4; s++) { const d = s * .022, k = key(x + n[0] * d, y + n[1] * d, z + n[2] * d); if (k === was) continue; was = k; for (const id of H.get(k) || []) { const [ax, ay, az, ux, uy, uz, vx, vy, vz] = T[id], px = n[1] * vz - n[2] * vy, py = n[2] * vx - n[0] * vz, pz = n[0] * vy - n[1] * vx, det = ux * px + uy * py + uz * pz; if (Math.abs(det) < 1e-12) continue; const sx = x - ax, sy = y - ay, sz = z - az, u = (sx * px + sy * py + sz * pz) / det; if (u < 0 || u > 1) continue; const qx = sy * uz - sz * uy, qy = sz * ux - sx * uz, qz = sx * uy - sy * ux, v = (n[0] * qx + n[1] * qy + n[2] * qz) / det; if (v < 0 || u + v > 1) continue; const t = (vx * qx + vy * qy + vz * qz) / det; if (t > 0 && t < .09) return 1; } } return 0; }, SIDES = [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]];
  for (const g of inner) {
    const P = g.pos, I = g.idx, hit = new Int8Array(g.count).fill(-1), own = upper.filter(u => u[0] === g), J = [], cut = new Set();
    const test = i => { if (hit[i] >= 0) return hit[i]; const x = P[i * 3], y = P[i * 3 + 1], z = P[i * 3 + 2], m = B.normal(x, y, z), l = Math.hypot(m[0], m[1], m[2]) || 1, N = [m[0] / l, m[1] / l, m[2] / l], a = Math.abs(N[1]) < .8 ? [0, 1, 0] : [1, 0, 0], u = [N[1] * a[2] - N[2] * a[1], N[2] * a[0] - N[0] * a[2], N[0] * a[1] - N[1] * a[0]], w = [N[1] * u[2] - N[2] * u[1], N[2] * u[0] - N[0] * u[2], N[0] * u[1] - N[1] * u[0]]; let n = 0; for (const [a, b] of SIDES) n += meets(x - N[0] * .012 + (u[0] * a + w[0] * b) * rim, y - N[1] * .012 + (u[1] * a + w[1] * b) * rim, z - N[2] * .012 + (u[2] * a + w[2] * b) * rim, N); return hit[i] = n; };
    const up = new Int32Array(g.count).map((_, i) => i), root = i => { while (up[i] !== i) i = up[i] = up[up[i]]; return i; }, keep = [];
    for (let i = 0; i < I.length; i += 3) { const a = I[i], b = I[i + 1], c = I[i + 2]; if (own.some(u => i >= u[1] && i < u[2])) { keep.push(i); continue; } if (test(a) + test(b) + test(c) === 15) { cut.add(a).add(b).add(c); continue; } keep.push(i); up[root(b)] = root(a); up[root(c)] = root(a); }
    /* a scrap left over in the middle of what is hidden goes too */ const n = new Map(); for (const i of keep) { const r = root(I[i]), q = n.get(r) || [0, 0, 0, 0]; q[0]++; q[1] += hit[I[i]] > 0 ? hit[I[i]] + hit[I[i + 1]] + hit[I[i + 2]] : 0; const x = Math.abs(P[I[i] * 3]); q[2] += x > B.shX - .16 * s && x < B.shX + .22 * s ? 1 : 0; if (cut.has(I[i]) || cut.has(I[i + 1]) || cut.has(I[i + 2])) q[3] = 1; n.set(r, q); }
    for (const i of keep) { if (!own.some(u => i >= u[1] && i < u[2])) { const q = n.get(root(I[i])); if (q[3] && q[0] < 44 && (coat ? q[2] > q[0] * .7 : q[1] > q[0] * 6)) continue; } J.push(I[i], I[i + 1], I[i + 2]); }
    if (own.length) { /* the drape keeps its place in the list */ let at = 0; for (const u of own) { const len = u[2] - u[1], a = I[u[1]], b = I[u[1] + 1]; while (at < J.length && !(J[at] === a && J[at + 1] === b)) at += 3; u[1] = at; u[2] = at + len; } }
    g.idx = J;
  }
}

/* Skin mesh: only the parts clothes leave showing */
function skin(B, S, cover, q) {
  const Y = B.y, s = B.s, g = S('skin'), n = (v, m) => Math.max(m, Math.round(v * q));
  const tors = cover.filter(c => c[0] === 'torso' && !c[3]), armTo = k => Math.max(0, ...cover.filter(c => c[0] === 'arm' && (!c[2] || c[2] === k)).map(c => c[1])), legTo = Math.min(9, ...cover.filter(c => c[0] === 'leg').map(c => c[1])), shin = Math.max(0, ...cover.filter(c => c[0] === 'shin').map(c => c[1]));
  const hid = (th, y) => tors.some(c => y > c[1] && y < c[2](th));
  { const nu = n(56, 22), nv = n(64, 26), y0 = Y.crotch - .02 * s, y1 = Y.chin + B.hh * .24, yy = v => { const k = Y.arm, f = .52; return v < f ? lerp(y0, k, v / f) : lerp(k, y1, (v - f) / (1 - f)); }, th = i => i / nu * TAU - PI;
    g.grid(nu, nv, (u, v) => { const a = u * TAU - PI, y = yy(v), cz = B.cz(y), r = B.torsoR(a, y), x = Math.sin(a) * (y > Y.chin ? B.neckR : r), z = cz + Math.cos(a) * (y > Y.chin ? B.neckR : r); return { p: [x, y, z], n: B.normal(x, y, z), uv: [u, v] }; }, { closed: true, keep: (i, j) => !(hid(th(i), yy(j / nv)) && hid(th(i + 1), yy(j / nv)) && hid(th(i), yy((j + 1) / nv)) && hid(th(i + 1), yy((j + 1) / nv))) }); }
  for (const k of [-1, 1]) {
    const from = Math.max(B.shX - .03 * s, armTo(k)), to = B.wristX + .012 * s;
    if (from < to) g.grid(n(22, 10), n(30, 12), (u, v) => { const x = lerp(from, to, v), a = u * TAU, dy = Math.cos(a), dz = Math.sin(a), own = B.armProf((x - B.shX) / (B.wristX - B.shX)); let r = own; if (x < B.shX + .09 * s) r = Math.min(B.ray(B.field, k * x, Y.sh, B.armZ, 0, dy, dz, .4), own + .02 * s); r *= 1 - .1 * Math.abs(dy) * ss(.7, 1, (x - B.shX) / (B.wristX - B.shX)); const p = [k * x, Y.sh + dy * r, B.armZ + dz * r]; return { p, n: B.normal(...p), uv: [u, v] }; }, { closed: true, mode: 'arm', flip: k < 0 });
    hand(B, g, k, q);
    const top = Math.min(Y.hip + .02 * s, legTo), bot = Math.max(Y.ankle * .45, shin);
    if (top > bot) g.grid(n(24, 10), n(34, 14), (u, v) => { const y = lerp(top, bot, v), a = u * TAU, dx = Math.sin(a), dz = Math.cos(a), [cx, cz] = B.legAxis(y), own = B.legR(y), calf = .010 * s * Math.exp(-(((y - lerp(Y.knee, Y.ankle, .30)) / (.09 * s)) ** 2)) * Math.max(0, -dz); let r = own; if (y > Y.crotch - .10 * s) r = Math.min(B.ray(B.field, k * cx, y, cz, k * dx, 0, dz, .4), own + .02 * s); r += calf; const p = [k * (cx + dx * r), y, cz + dz * r]; return { p, n: B.normal(...p), uv: [u, v] }; }, { closed: true, mode: 'leg', flip: k > 0 });
  }
}
function hand(B, g, k, q) {
  const L = B.handL, x0 = B.wristX, y = B.y.sh, z = B.armZ, m = 'hand', w = L * .215, t = L * .085, n = (v, a) => Math.max(a, Math.round(v * q));
  g.grid(n(16, 10), n(9, 6), (u, v) => { const a = u * TAU, W = lerp(L * .150, w, ss(0, .75, v)) * Math.sqrt(1 - Math.pow(Math.max(0, v - .8) / .2, 3) * .6), T = lerp(L * .125, t, ss(0, .8, v)) * Math.sqrt(1 - Math.pow(Math.max(0, v - .8) / .2, 3) * .9), c = Math.cos(a), s = Math.sin(a); return [k * (x0 - L * .05 + v * L * .60), y + c * T, z + Math.sign(s) * Math.pow(Math.abs(s), .8) * W + L * .01]; }, { closed: true, mode: m, flip: k < 0 });
  const F = [[.145, .455, .078], [.050, .50, .080], [-.048, .465, .076], [-.138, .375, .066]];
  for (const [dz, len, r] of F) { const P = []; for (let i = 0; i <= 5; i++) { const v = i / 5; P.push([k * (x0 + L * (.48 + v * len)), y - L * .10 * v * v, z + L * (dz * (1 + v * .18) + .01)]); } g.tube(P, v => r * L * .62 * (v > .92 ? .62 : 1 - v * .12), { seg: n(9, 6), mode: m }); }
  const P = []; for (let i = 0; i <= 5; i++) { const v = i / 5; P.push([k * (x0 + L * (.10 + v * .42)), y - L * (.02 + .06 * v), z + L * (.13 + .20 * Math.pow(v, .7))]); } g.tube(P, v => L * .056 * (v > .92 ? .62 : 1.12 - v * .22), { seg: n(9, 6), mode: m });
}
