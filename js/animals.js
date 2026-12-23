// Wildlife: road-crossing behaviour, walking animation, and ragdolls when hit.
import * as THREE from 'three';
import { clamp, lerp, damp, smooth, rng } from './lib.js';
import { Herds } from './herd.js';
import { G } from './vehicle.js';
import { HW, WATER } from './world.js';
const V = () => new THREE.Vector3(), Q = () => new THREE.Quaternion(), X = new THREE.Vector3(1, 0, 0), Y = new THREE.Vector3(0, 1, 0), rnd = (a = 1, b) => b === undefined ? Math.random() * a : a + Math.random() * (b - a);
export const KIND = {
  deer: { label: 'Deer', mesh: 'deer', mass: 85, pts: 100, leg: .95, walk: 1.5, cross: [3.2, 6.5], run: 12.5, knock: 2, H: 1.5, L: .9, W: .22, blood: 1, r: [.17, .19, .085, .07, .052, .028, .068, .030], hoof: [.35, -.50], nose: [0, 1.46, .92] },
  stag: { label: 'Stag', mesh: 'stag', mass: 130, pts: 175, leg: .95, walk: 1.5, cross: [2.8, 5.5], run: 11.5, knock: 2.2, H: 1.7, L: .9, W: .24, blood: 1.15, r: [.17, .19, .09, .07, .055, .028, .07, .030], hoof: [.35, -.50], nose: [0, 1.46, .92], scale: 1.12 },
  bull: { label: 'Bull', mesh: 'bull', mass: 720, pts: 300, leg: 1.05, walk: 1.2, cross: [1.8, 3.6], run: 8.5, knock: 4, H: 1.6, L: 1.3, W: .38, blood: 1.9, r: [.33, .37, .22, .14, .11, .065, .13, .065], hoof: [.48, -.77], nose: [0, 1.04, 1.45] },
  elephant: { label: 'Elephant', mesh: 'elephant', mass: 3900, pts: 1200, leg: 1.85, walk: 1.25, cross: [1.3, 2.4], run: 5.5, knock: 7, H: 3.1, L: 1.9, W: .78, blood: 3.2, r: [.74, .72, .46, .42, .30, .21, .32, .21], hoof: [.74, -1.13], nose: [0, 2.3, 1.75] },
};
/* Same skeletons, different animals */
KIND.elk = { ...KIND.stag, label: 'Elk', mass: 125, pts: 240, scale: 1.36, tint: [1.02, .74, .56], H: 1.95 };
KIND.bison = { ...KIND.bull, label: 'Bison', mass: 640, pts: 360, scale: 1.16, tint: [.50, .40, .33], H: 1.85, run: 9.5 };
class Animal {
  constructor(kind, data, herds, row) {
    const K = this.K = KIND[kind]; this.kind = kind; this.herds = herds; this.row = row; const d = data[K.mesh]; this.bones = d.bones; this.id = Object.fromEntries(d.bones.map((b, i) => [b.name, i])); const bs = d.bones;
    this.P = bs.map(V); this.Q = bs.map(Q); this.lq = bs.map(Q); this.pos = V(); this.vel = V(); this.active = false; this.rest = d.bones.map(b => b.pos); this.off = d.bones.map(b => b.parent < 0 ? b.pos.clone() : b.pos.clone().sub(d.bones[b.parent].pos)); this.n = V().set(0, 1, 0); this.center = V(); this.far = 1e9;
  }
  spawn(x, z, a, o) { const K = this.K = KIND[o.as || this.kind]; Object.assign(this, { active: true, dead: false, state: 'graze', yaw: a, face: a, spd: 0, want: 0, ph: rnd(), t: rnd(10), age: 0, freeze: 0, rag: null, settle: 0, hitAt: 0, fear: 0, down: rnd() < .7 ? 1 : 0, size: (K.scale || 1) * rnd(.92, 1.08), side: 1, delay: 0, done: false, froze: false, fd: null, hp: undefined, site: null, roam: rnd(2, 14), tick: rnd(4) | 0, posed: false }, o); this.pos.set(x, 0, z); this.center.set(x, 0, z); this.vel.set(0, 0, 0); this.n.set(0, 1, 0); this.graze = 0; for (let i = 0; i < 4; i++)this.herds.extra(this.row, i, 0, -99, 0, 0); this.nw = 0; const t = rnd(.85, 1.15), T = K.tint || [1, 1, 1]; this.herds.extra(this.row, 4, t * rnd(.95, 1.05) * T[0], t * T[1], t * rnd(.92, 1.02) * T[2], 1); }
  set(n, ax, a) { this.lq[this.id[n]].setFromAxisAngle(ax, a); }
  pose(dt, w) {
    const K = this.K, id = this.id, el = this.kind === 'elephant', s = this.spd; this.t += dt; const run = smooth(K.walk * 1.6, K.run * .75, s), A = lerp(el ? .26 : .34, el ? .42 : .62, run), f = s / (4 * A * K.leg * this.size); this.ph = (this.ph + f * dt) % 1; const mv = smooth(.05, .5, s), T = Math.PI * 2;
    const off = run > .55 ? [.52, .62, .0, .10] : run > .12 && !el ? [0, .5, .5, 0] : [.25, .75, 0, .5];
    ['L_f', 'R_f', 'L_h', 'R_h'].forEach((l, i) => { const p = (this.ph + off[i]) * T, a = -A * Math.cos(p) * mv, k = Math.max(0, Math.sin(p)) * mv * lerp(.75, 1.25, run) * (el ? .6 : 1); if (i < 2) { this.set(l + 'u', X, a); this.set(l + 'l', X, k * .95); this.set(l + 'f', X, k * .5); } else { this.set(l + 'u', X, a * .95 - k * .25); this.set(l + 'l', X, k * .85); this.set(l + 'f', X, -k * .5); } });
    const gal = Math.sin(this.ph * T) * run * mv, idle = 1 - mv, gz = this.graze = damp(this.graze ?? 0, this.state === 'graze' && this.down && !this.fear ? 1 : 0, 2.2, dt); this.set('chest', X, gal * .13); this.set('pelvis', X, -gal * .08);
    const look = Math.sin(this.t * .7) * .25 * idle * (1 - gz);
    if (el) { this.lq[id.neck].setFromAxisAngle(X, Math.sin(this.ph * T * 2) * .04 * mv); this.set('head', Y, look * .5); const sw = Math.sin(this.t * 1.1), fl = this.fear ? .5 : 0; this.lq[id.trunk1].setFromEuler(E.set(sw * .08 - fl * .7, Math.sin(this.t * .8) * .12, 0)); this.lq[id.trunk2].setFromEuler(E.set(Math.sin(this.t * 1.1 - .7) * .14 - fl * .9, Math.sin(this.t * .8 - .6) * .15, 0)); this.lq[id.trunk3].setFromEuler(E.set(Math.sin(this.t * 1.1 - 1.4) * .22 - fl * .7, 0, 0)); const ear = (Math.sin(this.t * 2.1) * .16 + .1) * (1 + run) + fl * .8; this.set('L_ear', Y, -ear); this.set('R_ear', Y, ear); this.set('tail', X, Math.sin(this.t * 1.7) * .15); }
    else { const bull = this.kind === 'bull', ch = this.state === 'charge' ? .45 : 0; this.set('neck', X, lerp(run * .28 + Math.sin(this.ph * T * 2) * .05 * mv + ch, bull ? .75 : 1.55, gz)); this.lq[id.head].setFromEuler(E.set(lerp(-run * .12 + ch * .8, bull ? .1 : -.35, gz) + Math.sin(this.t * 6) * .03 * gz, look, 0)); this.lq[id.tail].setFromEuler(E.set(-run * 1.1, Math.sin(this.t * 3) * .3 * idle, 0)); }
    w.normal(this.pos.x, this.pos.z, N_, 1.4); this.n.lerp(N_, 1 - Math.exp(-6 * dt)); q1.setFromUnitVectors(Y, N_.copy(this.n).lerp(Y, .35).normalize()); q2.setFromAxisAngle(Y, this.yaw); this.root = (this.root ??= Q()).copy(q1).multiply(q2); this.pos.y = w.height(this.pos.x, this.pos.z); this.bob = Math.abs(gal) * .07 * this.size + Math.sin(this.ph * T * 2) * .015 * mv; this.fk();
  }
  fk() { const z = this.size; for (let i = 0; i < this.bones.length; i++) { const b = this.bones[i]; if (b.parent < 0) { this.Q[i].copy(this.root).multiply(this.lq[i]); this.P[i].copy(this.off[i]).multiplyScalar(z).applyQuaternion(this.root).add(this.pos); this.P[i].y += this.bob; } else { this.Q[i].copy(this.Q[b.parent]).multiply(this.lq[i]); this.P[i].copy(this.off[i]).multiplyScalar(z).applyQuaternion(this.Q[b.parent]).add(this.P[b.parent]); } } this.flush(); }
  flush() { this.herds.write(this.row, this.P, this.Q, this.rest, this.size); this.center.copy(this.P[0]).lerp(this.P[1], .5); }
  // Turn the living pose into jointed rigid bodies.
  ragdoll(R, phys, vfn) {
    const { id, rest, size: z, K } = this, r = K.r, B = this.rag = [], byBone = {}, hx = n => rest[id[n]].x;
    const add = (n, a, b, rad, mf, parent, type, lim, ccd) => { // capsule from a to b, in rest coordinates
      const i = id[n], o = rest[i], d = phys.createRigidBody(R.RigidBodyDesc.dynamic().setTranslation(this.P[i].x, this.P[i].y, this.P[i].z).setRotation(this.Q[i]).setLinearDamping(.05).setAngularDamping(1.1).setCcdEnabled(!!ccd)), A = v1.copy(a).sub(o).multiplyScalar(z), C = v2.copy(b).sub(o).multiplyScalar(z), m = v3.copy(A).add(C).multiplyScalar(.5), l = A.distanceTo(C); q1.setFromUnitVectors(Y, v4.copy(C).sub(A).normalize());
      phys.createCollider(R.ColliderDesc.capsule(Math.max(.01, l / 2 - rad * z * .5), rad * z).setTranslation(m.x, m.y, m.z).setRotation(q1).setMass(K.mass * mf).setFriction(.75).setRestitution(.08).setCollisionGroups(G.rag), d);
      const rec = { i, d, parent: -1, lim }; if (parent) { const p = byBone[parent]; rec.parent = p.k; const an = v3.copy(o).sub(rest[id[parent]]).multiplyScalar(z), zero = { x: 0, y: 0, z: 0 }; let J; if (type === 'hinge') { J = phys.createImpulseJoint(R.JointData.revolute({ x: an.x, y: an.y, z: an.z }, zero, { x: 1, y: 0, z: 0 }), p.d, d, true); J.setLimits(lim[0], lim[1]); rec.lim = null; } else J = phys.createImpulseJoint(R.JointData.spherical({ x: an.x, y: an.y, z: an.z }, zero), p.d, d, true); }
      rec.k = B.length; byBone[n] = rec; B.push(rec); const v = vfn(this.P[i], n); d.setLinvel(v, true); return rec;
    };
    const p = (x, y, q) => new THREE.Vector3(x, y, q), pl = rest[id.pelvis], ct = rest[id.chest], nk = rest[id.neck], hd = rest[id.head], L = K.L;
    add('pelvis', p(0, pl.y - .02, pl.z - L * .10), p(0, pl.y - .02, pl.z + L * .32), r[0], .30, null, null, null, true); add('chest', p(0, ct.y - .05, ct.z), p(0, ct.y - .05, ct.z + L * .34), r[1], .30, 'pelvis', 'ball', .35, true);
    add('neck', nk, hd, r[2], .08, 'chest', 'ball', .8); add('head', hd, p(...K.nose), r[3], .06, 'neck', 'ball', .7);
    for (const s of ['L', 'R']) { const fz = K.hoof[0], hz = K.hoof[1], y = r[5] * .8; add(s + '_fu', rest[id[s + '_fu']], rest[id[s + '_fl']], r[4], .035, 'chest', 'ball', 1.15); add(s + '_fl', rest[id[s + '_fl']], p(hx(s + '_fl'), y, fz), r[5], .025, s + '_fu', 'hinge', [-.15, 1.9]); add(s + '_hu', rest[id[s + '_hu']], rest[id[s + '_hl']], r[6], .045, 'pelvis', 'ball', 1.15); add(s + '_hl', rest[id[s + '_hl']], p(hx(s + '_hl'), y, hz), r[7], .025, s + '_hu', 'hinge', [-.5, 1.4]); }
    this.simmed = new Set(B.map(b => b.i));
  }
  ragStep(dt) { // soft limits, so limbs flop but don't windmill
    if (this.asleep) return; for (const b of this.rag) { if (!b.lim || b.parent < 0) continue; const a = this.rag[b.parent].d.rotation(), c = b.d.rotation(); q1.set(a.x, a.y, a.z, a.w); q2.set(c.x, c.y, c.z, c.w); q3.copy(q1).invert().multiply(q2); if (q3.w < 0) q3.set(-q3.x, -q3.y, -q3.z, -q3.w); const ang = 2 * Math.acos(clamp(q3.w, -1, 1)); if (ang > b.lim) { const s = Math.max(Math.sin(ang / 2), 1e-4), m = b.d.mass(), l = this.K.leg * this.size, k = -Math.min(ang - b.lim, .8) * m * l * l * 60 * dt; v1.set(q3.x / s, q3.y / s, q3.z / s).applyQuaternion(q1).multiplyScalar(k); b.d.applyTorqueImpulse(v1, true); const pm = this.rag[b.parent].d; pm.applyTorqueImpulse(v1.negate(), true); } }
  }
  ragPose() { for (const b of this.rag) { const t = b.d.translation(), r = b.d.rotation(); this.P[b.i].set(t.x, t.y, t.z); this.Q[b.i].set(r.x, r.y, r.z, r.w); } for (let i = 0; i < this.bones.length; i++) { if (this.simmed.has(i)) continue; const p = this.bones[i].parent; this.Q[i].copy(this.Q[p]).multiply(this.lq[i]); this.P[i].copy(this.off[i]).multiplyScalar(this.size).applyQuaternion(this.Q[p]).add(this.P[p]); } this.flush(); }
  wound(p, r) { let b = 0, bd = 1e9; for (let i = 0; i < 4 && i < this.P.length; i++) { const d = this.P[i].distanceToSquared(p); if (d < bd) { bd = d; b = i; } } v1.copy(p).sub(this.P[b]).applyQuaternion(q1.copy(this.Q[b]).invert()).divideScalar(this.size).clampLength(0, this.K.L * .5).add(this.rest[b]); this.herds.extra(this.row, this.nw++ % 4, v1.x, v1.y, v1.z, r); }
  free(phys) { if (this.rag) for (const b of this.rag) phys.removeRigidBody(b.d); this.rag = null; this.dead = false; this.far = 1e9; this.active = false; this.asleep = false; }
}
const v1 = V(), v2 = V(), v3 = V(), v4 = V(), N_ = V(), q1 = Q(), q2 = Q(), q3 = Q(), E = new THREE.Euler();

const BASE = { elk: 'stag', bison: 'bull' };
export class Wildlife {
  constructor(R, phys, world, data, scene, hooks, amount = 1) {
    this.R = R; this.phys = phys; this.w = world; this.hooks = hooks; this.pool = []; const L = [['deer', 36], ['stag', 16], ['bull', 28], ['elephant', 13]].map(([k, n]) => [k, Math.ceil(n * amount)]), rows = L.reduce((s, l) => s + l[1], 0); this.herds = new Herds(scene, Object.fromEntries(L.map(([k]) => [k, data[k]])), rows); let r = 0; for (const [k, n] of L) for (let i = 0; i < n; i++)this.pool.push(new Animal(k, data, this.herds, r++)); this.by = Object.fromEntries(L.map(([k]) => [k, this.pool.filter(a => a.kind === k)])); this.next = 0; this.kills = { deer: 0, stag: 0, bull: 0, elephant: 0 }; this.heat = 0; this.live = []; this.f = 0; this.sites = this.meadows(amount);
  }
  // Places beside the road where herds live: open ground, not too steep, above the water line
  meadows(amount) {
    const w = this.w, out = [], r = rng(4242); for (let s = 40; s < w.len - 40; s += 46 + r() * 34) { let best = null; for (let k = 0; k < 10; k++) { const side = r() < .5 ? -1 : 1, off = side * (15 + r() * 42), p = w.at(s + (r() - .5) * 30, off, V()), h = w.grid(w.H, p.x, p.z), f = w.grid(w.F, p.x, p.z), sl = Math.hypot(w.grid(w.H, p.x + 5, p.z) - w.grid(w.H, p.x - 5, p.z), w.grid(w.H, p.x, p.z + 5) - w.grid(w.H, p.x, p.z - 5)) / 10; if (h < WATER + 1.4 || w.grid(w.D, p.x, p.z) < 11) continue; const q = f * 1.6 + sl * 2 + Math.abs(off) * .004 + (h < WATER + 7 ? -.25 : 0); if (!best || q < best.q) best = { x: p.x, z: p.z, q, h, s }; } if (!best || best.q > 1.05) continue; const u = r(), low = best.h < WATER + 8; best.herd = u < (low ? .24 : .12) ? ['elephant', 3 + (r() * 3 | 0)] : u < .36 ? ['bison', 5 + (r() * 5 | 0)] : u < .50 ? ['bull', 4 + (r() * 4 | 0)] : u < .64 ? ['elk', 4 + (r() * 4 | 0)] : ['deer', 6 + (r() * 6 | 0)]; best.n0 = best.n = Math.max(2, Math.round(best.herd[1] * lerp(.55, 1, amount))); out.push(best); } return out;
  }
  reset() { for (const a of this.pool) if (a.active) a.free(this.phys); this.kills = { deer: 0, stag: 0, bull: 0, elephant: 0 }; this.lastS = null; this.heat = 0; for (const s of this.sites) { s.n = s.n0; s.on = null; } }
  take(kind) { const L = this.by[kind]; let a = L.find(p => !p.active); if (!a) { a = L.filter(p => p.dead && p.asleep && p.far > 60).sort((x, y) => y.far - x.far)[0]; if (a) a.free(this.phys); else { a = L.filter(p => !p.dead && p.site && p.far > 170).sort((x, y) => y.far - x.far)[0]; if (a) a.free(this.phys); else a = null; } } return a; }
  group(s, dir, car) { // a herd on the move, at (or on) the road at arc position s
    const r = Math.random(), n = (a, b) => a + Math.random() * (b - a + 1) | 0, rep = (k, c) => Array(c).fill(k), kind = r < .40 ? 'deer' : r < .52 ? 'elk' : r < .66 ? 'bull' : r < .78 ? 'bison' : r < .91 ? 'elephant' : 'mix', list = kind === 'deer' ? [...rep('deer', n(3, 7)), ...rep('stag', n(0, 1))] : kind === 'elk' ? rep('elk', n(2, 5)) : kind === 'bull' ? rep('bull', n(2, 5)) : kind === 'bison' ? rep('bison', n(3, 6)) : kind === 'elephant' ? rep('elephant', n(2, 4)) : ['deer', 'deer', 'bull', 'stag', 'elk'];
    const side = rnd() < .5 ? -1 : 1, mode = rnd() < .22 ? 'block' : 'cross', big = kind === 'elephant', two = list.length > 3; let k = 0;
    for (const v of list) { const a = this.take(BASE[v] || v); if (!a) continue; const row = two ? k % 2 : 0, ds = ((two ? k >> 1 : k) - list.length / (two ? 4 : 2)) * (big ? 6.5 : 3.5) + rnd(-1.1, 1.1), off = mode === 'block' ? rnd(-HW + .8, HW - .8) : side * (HW + rnd(3, 6) + row * (big ? 6 : 3.4) + (big ? 3 : 0)), p = this.w.at(s + ds, off, v1); if (p.y < WATER + .3) continue; const face = Math.atan2(-side * p.tz, side * p.tx) + rnd(-.5, .5); a.spawn(p.x, p.z, mode === 'block' ? rnd(6.28) : face, { as: v, s: s + ds, side, mode, delay: k * rnd(.1, .35) + rnd(.4), trig: rnd(2.0, 3.6), nerve: rnd(), wander: rnd(-.3, .3) }); k++; }
  }
  settleSites(cp, first) { // meadow herds appear far off and stay until left behind
    let made = 0; for (const s of this.sites) { const d = Math.hypot(s.x - cp.x, s.z - cp.z); if (s.on) { if (d > 330) { for (const a of s.on) if (a.active && a.site === s && !a.dead) a.free(this.phys); s.on = null; } continue; } if (d > 285 || s.n <= 0 || made > (first ? 99 : 1) || !first && d < 90) continue; made++; s.on = []; const big = s.herd[0] === 'elephant', R = Math.sqrt(s.n) * (big ? 4.6 : 2.9), dir = rnd(6.28);
      for (let i = 0; i < s.n; i++) { const a = this.take(BASE[s.herd[0]] || s.herd[0]); if (!a) break; const t = i * 2.4 + rnd(.6), q = R * Math.sqrt((i + .5) / s.n); a.spawn(s.x + Math.cos(t) * q * 1.3, s.z + Math.sin(t) * q, dir + rnd(-1, 1), { as: s.herd[0], mode: 'herd', site: s, nerve: rnd() }); s.on.push(a); } }
  }
  update(dt, car, horn, playing, cam, fwd) {
    const w = this.w, cp = car.pos, r = w.road(cp.x, cp.z, this._r ??= {}), cs = r.d < 60 ? r.s : this.cs ?? 0; this.cs = cs; const along = car.vel.x * (r.tx || 0) + car.vel.z * (r.tz || 0), dir = along < -1 ? -1 : along > 1 ? 1 : this.dir || 1; this.dir = dir; const v = car.vel.length(), near = cp.x < 1040; this.f++;
    if (this.lastS == null) { this.lastS = cs; this.next = 60; if (near) this.settleSites(cp, true); } let ds = (cs - this.lastS) * dir; const L = w.len; if (ds > L / 2) ds -= L; if (ds < -L / 2) ds += L; if (ds > 0 && ds < 100) this.next -= ds; this.lastS = cs;
    if (near && playing && this.next <= 0 && !r.link) { this.next = rnd(38, 82) * lerp(1, .7, clamp(this.heat)); this.group(cs + dir * clamp(110 + v * 2.6, 120, 270), dir, car); } if (near && this.f % 20 === 0) this.settleSites(cp);
    this.live.length = 0; this.herds.begin();
    for (const a of this.pool) {
      if (!a.active) continue; const dx = a.center.x - cp.x, dz = a.center.z - cp.z, d = a.far = Math.hypot(dx, dz), behind = dx * car.fwd.x + dz * car.fwd.z < 0;
      if (a.site && !a.dead ? d > 345 : d > (a.dead ? 230 : 380) || (behind && d > (a.dead ? 130 : 95) && v > 3)) { a.free(this.phys); continue; } this.live.push(a); const ex = a.center.x - cam.x, ez = a.center.z - cam.z, ed = Math.hypot(ex, ez), see = ed < 14 || ex * fwd.x + ez * fwd.z > ed * .35; if (see) this.herds.add(a.K.mesh, a.row, ed);
      if (a.dead) { a.age += dt; if (!a.asleep) { a.ragPose(); let e = 0; for (const b of a.rag.slice(0, 3)) { const l = b.d.linvel(); e = Math.max(e, Math.hypot(l.x, l.y, l.z)); } this.hooks.drag(a, e, dt); a.settle = e < .35 ? a.settle + dt : 0; if (a.settle > 1.2 || a.age > 14) { a.asleep = true; this.hooks.settle(a); } } else if (d < 9 && a.age > 1) { let mv = false; for (const b of a.rag) if (!b.d.isSleeping()) mv = true; if (mv) { a.asleep = false; a.settle = 0; } } continue; }
      this.think(a, dt, car, d, v, horn, behind); /* distant or unseen animals are re-posed less often */ const every = !see ? 8 : ed < 45 ? 1 : ed < 110 ? 2 : 4; a.lag = (a.lag || 0) + dt; if (!a.posed || (this.f + a.tick) % every === 0) { a.pose(a.lag, w); a.lag = 0; a.posed = true; } else { a.center.x = a.pos.x; a.center.z = a.pos.z; }
    } this.herds.end();
  }
  think(a, dt, car, d, v, horn, behind) {
    const K = a.K, w = this.w, cp = car.pos; let want = 0, tgt = a.face; const tx = cp.x - a.pos.x, tz = cp.z - a.pos.z;
    if (horn && d < 75 && a.state !== 'flee' && a.state !== 'charge') { a.fear = 1; a.state = a.kind === 'elephant' && a.nerve > .6 || a.kind === 'bull' && a.nerve > .75 ? 'charge' : 'flee'; a.until = 5; this.hooks.cry(a); }
    if (a.state === 'graze' && !a.done && a.mode === 'cross') { const tt = d / Math.max(v, 9); if (tt < a.trig || d < 34) { a.delay -= dt; if (a.delay <= 0) { a.state = 'cross'; a.want = rnd(...K.cross); a.start = 0; } } }
    if (a.state === 'cross') {
      const r = w.road(a.pos.x, a.pos.z, a._r ??= {}); tgt = Math.atan2(-a.side * r.tz, a.side * r.tx) + a.wander; want = a.want; if (a.freeze > 0) { a.freeze -= dt; want = 0; a.down = 0; tgt = Math.atan2(tx, tz); if (a.freeze <= 0) { a.want = K.run * .8; } } else if (!a.froze && r.d < 2.6 && d < 48 && v > 8 && a.nerve < (K.mass < 200 ? .42 : .2)) { a.froze = true; a.freeze = rnd(.7, 1.8); }
      if (r.off * a.side < -(HW + 6)) { a.state = 'graze'; a.done = true; a.down = 1; }
    } else if (a.state === 'graze' && a.site && !(d < 20 && v > 4)) { a.roam -= dt; if (a.walkT > 0) { a.walkT -= dt; want = K.walk * .75; tgt = a.face; } else if (a.roam <= 0) { a.roam = rnd(7, 26); a.walkT = rnd(2, 6); a.down = rnd() < .75 ? 1 : 0; const hx = a.site.x - a.pos.x, hz = a.site.z - a.pos.z; a.face = Math.hypot(hx, hz) > 16 ? Math.atan2(hx, hz) + rnd(-.4, .4) : rnd(6.28); }
      if (d < 34 && v > 9 && !a.fear && a.nerve > .35 && Math.random() < dt * 2.2) { for (const o of a.site.on || []) if (!o.dead && o.state === 'graze' && rnd() < .8) { o.state = 'flee'; o.until = rnd(3, 6); o.fd = null; o.fear = .6; } }
    } else if (a.state === 'flee') { a.until -= dt; want = K.run * (a.until > 1 ? 1 : .5); const r = w.road(a.pos.x, a.pos.z, a._r ??= {}); const aw = Math.atan2(-tx, -tz); a.fd ??= aw + rnd(-.5, .5) + (r.d < 12 ? Math.sign(Math.sin(Math.atan2((r.off || 1) * r.tz, -(r.off || 1) * r.tx) - aw)) * .9 : 0); tgt = a.fd; if (a.until <= 0) { a.state = 'graze'; a.done = true; a.fear = 0; a.fd = null; } }
    else if (a.state === 'charge') { a.until -= dt; want = K.run * 1.1; tgt = Math.atan2(tx, tz); if (a.until <= 0) { a.state = 'flee'; a.until = 3; a.fd = null; } }
    else if (d < 20 && v > 4 && !behind && a.state === 'graze') { if (a.mode === 'block' ? a.nerve > .55 : a.nerve > .3) { a.state = a.kind === 'elephant' && a.nerve > .85 ? 'charge' : 'flee'; a.until = rnd(2, 4); a.fd = null; if (rnd() < .5) this.hooks.cry(a); } }
    const dy = Math.atan2(Math.sin(tgt - a.yaw), Math.cos(tgt - a.yaw)), tr = K.mass > 2000 ? 1.4 : K.mass > 300 ? 2.6 : 4.5; if (want > 0 || a.freeze > 0) a.yaw += clamp(dy, -tr * dt, tr * dt); a.spd = damp(a.spd, want * (Math.abs(dy) > 1.6 ? .35 : 1), K.mass > 2000 ? 1.6 : 3.4, dt); const nx = a.pos.x + Math.sin(a.yaw) * a.spd * dt, nz = a.pos.z + Math.cos(a.yaw) * a.spd * dt; if (w.grid(w.H, nx, nz) > WATER - .2) { a.pos.x = nx; a.pos.z = nz; } else { a.fd = (a.fd ?? a.yaw) + 1.2; a.face += 1.2; } a.vel.set(Math.sin(a.yaw) * a.spd, 0, Math.cos(a.yaw) * a.spd);
  }
  // Test the car against living animals, using a few spheres along each body.
  collide(car, dt) {
    const hw = car.hx, zf = car.zf + .02, zb = car.zb - .01; let any = false;
    for (const a of this.live) {
      if (!a.active || a.dead || a.far > 14) continue; if (performance.now() - a.hitAt < 350) continue; const K = a.K, z = a.size, n = a.id; let best = null, bd = 0;
      for (const [b, r] of [['chest', K.r[1]], ['pelvis', K.r[0]], ['L_fu', K.r[4] * 1.5], ['R_fu', K.r[4] * 1.5], ['L_fl', K.r[5] * 1.6], ['R_fl', K.r[5] * 1.6], ['L_hu', K.r[6] * 1.5], ['R_hu', K.r[6] * 1.5], ['L_hl', K.r[7] * 1.6], ['R_hl', K.r[7] * 1.6], ['head', K.r[3]]]) { car.toLocal(a.P[n[b]], v1); const R = r * z, px = clamp(v1.x, -hw, hw), py = clamp(v1.y, .15, 1.05), pz = clamp(v1.z, zb, zf + Math.max(0, car.speed) * dt * 1.5), dd = Math.hypot(v1.x - px, v1.y - py, v1.z - pz); if (dd < R && R - dd > bd) { bd = R - dd; best = { x: px, y: clamp(v1.y, .3, 1), z: pz, b }; } }
      if (best) { any = true; this.hit(a, car, best); }
    } return any;
  }
  hit(a, car, c) {
    const K = a.K, lp = v1.set(c.x, c.y, c.z).clone(), wp = lp.clone().applyQuaternion(car.q).add(car.pos), rel = car.vel.clone().sub(a.vel); a.hitAt = performance.now();
    const front = lp.z > car.zf - .5, back = lp.z < car.zb + .35, n = front || back ? car.fwd.clone().multiplyScalar(front ? 1 : -1) : car.left.clone().multiplyScalar(Math.sign(lp.x) || 1); if (!(front || back)) n.addScaledVector(car.fwd, .35 * Math.sign(car.speed)); n.y = 0; n.normalize(); let vn = rel.dot(n); if (vn < .8) { const m = v2.copy(a.center).sub(car.pos).setY(0).normalize(); a.pos.addScaledVector(m, .06); if (rel.length() < 1.5) return; vn = Math.max(vn, rel.length() * .3); }
    const mc = car.spec.mass, ma = K.mass * a.size ** 3, mr = mc * ma / (mc + ma), J = mr * vn * 1.12, dvc = J / mc * .60 * (car.boost ? .7 : 1), dva = J / ma;
    car.body.applyImpulseAtPoint({ x: -n.x * dvc * mc, y: 0, z: -n.z * dvc * mc }, { x: lerp(car.pos.x, wp.x, .55), y: car.pos.y + car.spec.com + .02, z: lerp(car.pos.z, wp.z, .55) }, true);
    const kill = vn > K.knock; if (!kill) { a.vel.copy(n).multiplyScalar(dva); a.pos.addScaledVector(n, .25); a.state = K.mass > 500 && a.nerve > .3 ? 'charge' : 'flee'; a.until = 4; a.fear = 1; a.fd = null; a.spd = Math.max(a.spd, dva); this.hooks.bump(a, wp, vn, dvc, lp); return; }
    a.dead = true; a.age = 0; a.asleep = false; a.settle = 0; a.fear = 0; const lift = clamp(vn * .15, 0, 7) * clamp(420 / ma, .10, 1), tw = rnd(-1, 1), base = a.vel.clone().addScaledVector(n, dva), side = v3.crossVectors(Y, n).clone();
    a.ragdoll(this.R, this.phys, (p, b) => { const h = clamp((p.y - car.pos.y) / (K.H * a.size)), low = 1.18 - .42 * h * (ma < 300 ? 1 : .5), along = (p.x - wp.x) * side.x + (p.z - wp.z) * side.z; return { x: base.x * low + side.x * tw * vn * .05 + rnd(-.6, .6), y: lift * (1.15 - .5 * h) + rnd(.5), z: base.z * low + side.z * tw * vn * .05 + rnd(-.6, .6) }; });
    if (ma < 400) for (const b of a.rag) b.d.setAngvel({ x: rnd(-3, 3), y: rnd(-4, 4), z: rnd(-3, 3) }, true);
    a.wound(wp, K.L * rnd(.5, .75)); a.wound(v2.copy(a.center).addScaledVector(Y, -.1), K.L * rnd(.3, .5)); this.kills[a.kind]++; if (a.site) a.site.n--; this.hooks.kill(a, wp, n, vn, dvc, lp);
  }
}
