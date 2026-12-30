// A skeleton posed on the processor, for the few bodies that must react to the moment:
// the player holding a gun, jumping or swinging, and police officers taking aim.
// Everybody else plays finished motion straight from the graphics card.
import * as THREE from 'three';
import { clamp, lerp, smooth } from './lib.js';
import { ID, NB } from './people.js';

const V = () => new THREE.Vector3(), Q = () => new THREE.Quaternion(), X = V().set(1, 0, 0), Y = V().set(0, 1, 0), Z = V().set(0, 0, 1);
const a = V(), b = V(), c = V(), d = V(), piv = V(), q = Q(), q2 = Q(), q3 = Q(), q4 = Q(), b4 = Q(), b5 = Q(), m = new THREE.Matrix4(), KIDS = [];

// Where a foot is during one stride: [ahead of the hip, below the hip, toes], in leg lengths, read off slow-motion film of sprinters
const PATH = [[0, .42, -.88, 0], [.1, .04, -.975, 0], [.21, -.58, -.78, .25], [.33, -.84, -.42, .35], [.47, -.42, -.2, .3], [.63, .24, -.26, .1], [.79, .68, -.46, -.05], [.91, .66, -.71, -.1]];
const stride = f => { const n = PATH.length; let i = n - 1; while (i > 0 && PATH[i][0] > f) i--; const A = PATH[(i + n - 1) % n], B = PATH[i], C = PATH[(i + 1) % n], D = PATH[(i + 2) % n], u = (f - B[0]) / ((C[0] - B[0] + 1) % 1), h = (p, q1, r, s) => .5 * (2 * q1 + (r - p) * u + (2 * p - 5 * q1 + 4 * r - s) * u * u + (3 * q1 - p - 3 * r + s) * u * u * u); return [h(A[1], B[1], C[1], D[1]), Math.max(-.985, h(A[2], B[2], C[2], D[2])), h(A[3], B[3], C[3], D[3])]; };

/* how much of extra speed goes into longer steps; the rest into quicker ones */ const reach = r => r > 1 ? Math.min(1.75, r ** .58) : Math.max(.45, r ** .5), WALKS = ['walk', 'stride', 'run'], WALK = new Set(['walk', 'stride', 'stroll', 'run', 'idle']);

// A diver's arms through one stroke: [when, out, towards the head, in front of the chest], in arm lengths from the shoulder
const ARMS = [[0, .05, .98, .12], [.14, .55, .80, .2], [.30, .80, .05, .28], [.44, .34, -.62, .16], [.56, .06, -.2, .5], [.68, -.06, .45, .4], [.80, .02, .94, .16]];
const along = (T, f) => { const n = T.length; let i = n - 1; while (i > 0 && T[i][0] > f) i--; const A = T[(i + n - 1) % n], B = T[i], C = T[(i + 1) % n], D = T[(i + 2) % n], u = (f - B[0]) / ((C[0] - B[0] + 1) % 1), h = k => .5 * (2 * B[k] + (C[k] - A[k]) * u + (2 * A[k] - 5 * B[k] + 4 * C[k] - D[k]) * u * u + (3 * B[k] - A[k] - 3 * C[k] + D[k]) * u * u * u); return [h(1), h(2), h(3)]; };

export class Body {
  constructor(people, p) {
    this.pp = people; this.p = p; this.row = 0; this.P = Array.from({ length: NB }, V); this.R = Array.from({ length: NB }, Q); this.l = Array.from({ length: NB }, Q); this.l2 = Array.from({ length: NB }, Q); this.o = V(); this.o2 = V(); this.clips = new Map();
    this.gunP = V(); this.gunQ = Q(); this.f = V(); this.gx = V(); this.gy = V(); this.t = V();
    if (!KIDS.length) for (let i = 0; i < NB; i++) { const l = [i]; for (let k = i + 1; k < NB; k++) if (l.includes(people.par[k])) l.push(k); KIDS.push(l); }
  }
  get on() { return !!this.row; }
  take() { if (this.row) return true; const F = this.pp.free; if (!F.length) return false; this.row = F.pop() + 1; this.p.dyn = this.row; this.p.own = 1; return true; }
  drop() { if (!this.row) return; this.pp.free.push(this.row - 1); this.row = 0; this.p.own = 0; if (!this.p.rag) this.p.dyn = 0; }

  // ---- reading the recorded motion
  clip(n) { const A = this.p.A, k = A.g + n; let r = this.clips.get(k); if (!r) { const s = this.pp.j.clips[A.g][n], B = this.pp.cb; r = { N: s.N, T: s.T, q: new Int16Array(B, s.q, s.N * NB * 4), p: new Float32Array(B, s.p, s.N * 3) }; this.clips.set(k, r); } return r; }
  sample(n, t, L, o) { const s = this.clip(n), f = ((t / s.T) % 1 + 1) % 1 * s.N, i = Math.floor(f) % s.N, j = (i + 1) % s.N, u = f - Math.floor(f); for (let k = 0; k < NB; k++) { L[k].fromArray(s.q, (i * NB + k) * 4).normalize(); q.fromArray(s.q, (j * NB + k) * 4).normalize(); L[k].slerp(q, u); } o.fromArray(s.p, i * 3).lerp(a.fromArray(s.p, j * 3), u).multiplyScalar(this.p.A.k); }
  // The pose the character would have anyway: current clip, still blending out of the last one
  base(clip, t) { const p = this.p; if (!clip && this.go && WALK.has(p.clip)) return this.gait(this.go); clip ??= p.clip; t ??= p.t; if (!(clip in this.pp.j.clips[p.A.g])) clip = 'idle'; /* a pose made by hand, like sitting on a horse */ this.sample(clip, t, this.l, this.o); if (clip === p.clip && p.fade > 0 && p.old && p.A.clips[p.old].N) { this.sample(p.old in this.pp.j.clips[p.A.g] ? p.old : 'idle', p.oldT, this.l2, this.o2); const w = clamp(p.fade); for (let i = 0; i < NB; i++) this.l[i].slerp(this.l2[i], w); this.o.lerp(this.o2, w); } this.pp.fk(p.A, this.l, this.o, null, this.P, this.R); }

  /* One continuous way of moving, from standing still to the superhuman sprint. go: {v: speed, ph: place in the stride, 0 is the left foot furthest ahead, idle, low}.
     Recorded steps are mixed by speed. Beyond the fastest recording the legs do what legs do: longer strides first, then quicker ones */
  gait(go) {
    const p = this.p, C = p.A.clips, S = WALKS.map(n => C[n].speed), v = Math.abs(go.v), i = v < S[1] ? 0 : 1, u = clamp((v - S[i]) / (S[i + 1] - S[i])), step = (n, L, o) => this.sample(n, (go.ph + C[n].o) * C[n].T, L, o); step(WALKS[i], this.l, this.o);
    if (u > 0) { step(WALKS[i + 1], this.l2, this.o2); for (let k = 0; k < NB; k++) this.l[k].slerp(this.l2[k], u); this.o.lerp(this.o2, u); }
    const st = smooth(1.1, .12, v); if (st > 0) { this.sample('idle', go.t ?? p.t, this.l2, this.o2); for (let k = 0; k < NB; k++) this.l[k].slerp(this.l2[k], st); this.o.lerp(this.o2, st); }
    p.A && this.pp.fk(p.A, this.l, this.o, null, this.P, this.R); const { P, R } = this, LL = this.len ??= P[ID.L_Thigh].distanceTo(P[ID.L_Calf]) + P[ID.L_Calf].distanceTo(P[ID.L_Foot]), s = reach(v / lerp(S[i], S[i + 1], u)), run = smooth(S[1], S[2] * 1.4, v), up = smooth(5.2, 8.4, v);
    if (s > 1.02 || s < .98) for (const L of ['L_', 'R_']) { const f = ID[L + 'Foot'], h = P[ID[L + 'Thigh']], t = this.t.copy(P[f]); t.z = h.z + (t.z - h.z) * s; t.y += Math.max(0, t.y - .1) * (s - 1) * .5; const qf = q2.copy(R[f]); this.limb(ID[L + 'Thigh'], ID[L + 'Calf'], f, t, (this._ks ??= V()).set(L === 'L_' ? .1 : -.1, .2, 1)); this.keepFoot(f, qf); }
    /* arms swing against the legs, wider the faster it goes, and the shoulders against the hips */ if (run > 0) { const w = Math.cos(go.ph * Math.PI * 2) * run * Math.min(1, v / 7); this.turn(1, Y, -w * .10); this.turn(3, Y, w * .10); this.turn(4, Y, w * .12); this.turn(6, Y, -w * .12); this.turn(ID.L_UpperArm, X, w * .34); this.turn(ID.R_UpperArm, X, -w * .34); }
    if (up > 0) { const LP = this.mP ??= Array.from({ length: NB }, V), LR = this.mR ??= Array.from({ length: NB }, Q); for (let k = 0; k < NB; k++) { LP[k].copy(P[k]); LR[k].copy(R[k]); } this.sprint((go.ph + .85) % 1, go.k || 0, 0, 0); if (up < 1) for (let k = 0; k < NB; k++) { P[k].lerpVectors(LP[k], P[k], up); R[k].slerpQuaternions(LR[k], R[k], up); } }
  }
  // Steps per second (both feet once) at this speed, so that no foot ever slides
  beat(v) { const C = this.p.A.clips, S = WALKS.map(n => C[n].speed), i = v < S[1] ? 0 : 1, u = clamp((v - S[i]) / (S[i + 1] - S[i])), nat = lerp(S[i], S[i + 1], u), T = lerp(C[WALKS[i]].T, C[WALKS[i + 1]].T, u); return lerp(v / (nat * T * reach(v / nat)), lerp(1.75, 2.9, smooth(7.5, 23, v)), smooth(5.2, 8.4, v)); }
  keepFoot(f, qf, r) { /* a foot keeps its own direction, whatever the shin does */ const T = f + 1; a.copy(this.P[T]).sub(this.P[f]).applyQuaternion(b4.copy(this.R[f]).invert()); const qt = b5.copy(b4).multiply(this.R[T]); this.R[f].copy(qf); if (r) this.R[f].premultiply(r); this.P[T].copy(a).applyQuaternion(this.R[f]).add(this.P[f]); this.R[T].copy(this.R[f]).multiply(qt); }
  /* Feet on the ground that is really there. at(x, z): its height in the world. n: which way it faces. The hips sink towards the lower foot, each leg finds its own bend and each sole lies flat */
  plant(at, n, dt) {
    const { P, R } = this, p = this.p, s = Math.sin(p.yaw), c0 = Math.cos(p.yaw), G = this.gh ??= [0, 0, 0], k = 1 - Math.exp(-16 * dt), H = [0, 0]; for (let j = 0; j < 2; j++) { const f = P[j ? ID.R_Foot : ID.L_Foot], z = f.z + .06, h = clamp(at(p.x + f.x * c0 + z * s, p.z - f.x * s + z * c0) - p.y, -.42, .42); G[j] += (h - G[j]) * k; }
    const low = Math.min(G[0], G[1]), hip = clamp(low, -.36, .1) - Math.max(0, Math.abs(G[0] - G[1]) - .1) * .12; G[2] += (hip - G[2]) * k; if (Math.abs(G[0]) + Math.abs(G[1]) + Math.abs(G[2]) < .008 && (!n || n.y > .9995)) return; const F = [this._f1 ??= V(), this._f2 ??= V()]; F[0].copy(P[ID.L_Foot]); F[1].copy(P[ID.R_Foot]); for (const q of P) q.y += G[2];
    const r = this._sl ??= Q(); r.identity(); if (n && n.y > .7) { a.set(n.x * c0 - n.z * s, n.y, n.x * s + n.z * c0); r.setFromUnitVectors(Y, a.normalize()); }
    for (let j = 0; j < 2; j++) { const f = j ? ID.R_Foot : ID.L_Foot, t = this.t.copy(F[j]); t.y += G[j]; const lift = clamp((F[j].y - .13) / .16), qf = q3.copy(R[f]), w = this._sw ??= Q(); w.identity().slerp(r, 1 - lift); this.leg(j ? -1 : 1, t, (this._ks ??= V()).set(j ? -.12 : .12, .2, 1)); this.keepFoot(f, qf, w); }
  }

  // ---- bending it
  rot(i, r, at) { piv.copy(at || this.P[i]); for (const k of KIDS[i]) { this.P[k].sub(piv).applyQuaternion(r).add(piv); this.R[k].premultiply(r); } }
  turn(i, ax, an) { this.rot(i, q.setFromAxisAngle(ax, an)); }
  whole(r, at) { piv.copy(at); for (let k = 0; k < NB; k++) { this.P[k].sub(piv).applyQuaternion(r).add(piv); this.R[k].premultiply(r); } }
  point(i, j, t) { a.copy(this.P[j]).sub(this.P[i]).normalize(); b.copy(t).sub(this.P[i]).normalize(); this.rot(i, q.setFromUnitVectors(a, b)); }
  // Two bones that must end at a point, with the joint pushed towards pole
  limb(i, j, e, t, pole) {
    const P = this.P, l1 = P[i].distanceTo(P[j]), l2 = P[j].distanceTo(P[e]), D = clamp(P[i].distanceTo(t), .08, l1 + l2 - .004), dir = c.copy(t).sub(P[i]).normalize(), x = (l1 * l1 - l2 * l2 + D * D) / (2 * D), h = Math.sqrt(Math.max(0, l1 * l1 - x * x)), pl = d.copy(pole).addScaledVector(dir, -pole.dot(dir)).normalize(), end = (this._e ??= V()).copy(P[i]).addScaledVector(dir, D), kn = (this._k ??= V()).copy(P[i]).addScaledVector(dir, x).addScaledVector(pl, h);
    this.point(i, j, kn); this.point(j, e, end);
  }
  arm(s, t, pole) { const L = s > 0 ? 'L' : 'R'; this.limb(ID[L + '_UpperArm'], ID[L + '_Forearm'], ID[L + '_Hand'], t, pole); }
  leg(s, t, pole) { const L = s > 0 ? 'L' : 'R', f = ID[L + '_Foot']; this.limb(ID[L + '_Thigh'], ID[L + '_Calf'], f, t, pole); }
  // Point a hand along `dir` with the palm facing `palm`. Measured on the model: at rest the fingers hang down and out, and the palms face the body.
  hand(s, dir, palm) {
    const i = ID[(s > 0 ? 'L' : 'R') + '_Hand'], A = this.p.A, k = s > 0 ? 'hL' : 'hR'; let r = A[k]; if (!r) { const y = V().set(s * .43, -.86, .29).normalize(), n = V().set(s * -.85, -.49, -.18); n.addScaledVector(y, -n.dot(y)).normalize(); r = A[k] = Q().setFromRotationMatrix(m.makeBasis(y, n, V().crossVectors(y, n))).invert().multiply(Q().setFromRotationMatrix(A.rest[i])); }
    const y = a.copy(dir).normalize(), n = b.copy(palm).addScaledVector(y, -palm.dot(y)).normalize(); this.R[i].setFromRotationMatrix(m.makeBasis(y, n, c.crossVectors(y, n))).multiply(r);
  }

  /* In the saddle: the hips are the origin, the knees go around the horse */ sit() { const { P, R } = this, k = this.p.A.hip / .93, h = (this._st ??= V()).copy(P[1]); for (const q of P) q.sub(h); for (const s of [1, -1]) { const f = ID[(s > 0 ? 'L' : 'R') + '_Foot'], qf = q3.copy(R[f]); this.leg(s, this.t.set(s * .255 * k, -.62 * k, .03 * k), (this._ks ??= V()).set(s * .55, .55, 1)); this.keepFoot(f, qf); } }

  /* Standing on something with wheels. o: {yaw: where the hips face, hip: [x, , z], drop: how deep the knees bend, deck: how high he stands, bend: chest forward,
     twist: shoulders back towards the road, feet: left and right as [x, y, z, turn, heel up]}, all in the vehicle's own directions, +z ahead */
  stand(o) {
    const { P, R } = this, t = this.t; this.base('idle', this.p.t); const FL = [ID.L_Foot, ID.R_Foot], q0 = this._st0 ??= [Q(), Q()], ay = this._sty ??= [0, 0]; for (let i = 0; i < 2; i++) { q0[i].copy(R[FL[i]]); ay[i] = P[FL[i]].y; } const H = P[1].y; this.whole(q2.setFromAxisAngle(Y, o.yaw), a.set(0, 0, 0)); t.set(o.hip[0], o.deck + H - o.drop, o.hip[2]).sub(P[1]); for (let i = 0; i < NB; i++) P[i].add(t);
    const X1 = (this._stx ??= V()).set(Math.cos(o.yaw), 0, -Math.sin(o.yaw)); this.turn(2, X1, o.bend * .45); this.turn(3, X1, o.bend * .35); this.turn(4, X1, o.bend * .20);
    for (let i = 0; i < 2; i++) { const f = o.feet[i], s = i ? -1 : 1, qf = q3.copy(q0[i]), w = this._stq ??= Q(); /* the heel lifts around the ball of the foot */ const up = Math.sin(Math.max(0, f[4])) * .13; t.set(f[0] - Math.sin(f[3]) * up * .3, f[1] + ay[i] + up, f[2] + Math.cos(f[3]) * up * .3); const ky = o.yaw * .55 + f[3] * .45; this.leg(s, t, (this._ks ??= V()).set(Math.sin(ky) + s * .16 * Math.cos(ky), .25, Math.cos(ky) - s * .16 * Math.sin(ky))); w.setFromAxisAngle(Y, f[3]).multiply(q4.setFromAxisAngle(X, f[4])); this.keepFoot(FL[i], qf, w); } return o.yaw;
  }
  /* The whole rider: shoulders and eyes turn back to the road, arms balance or hold the bar, and all of it leans */
  cruise(o) {
    const { P } = this, t = this.t; this.stand(o); this.turn(3, Y, o.twist * .4); this.turn(4, Y, o.twist * .6); const e = -(o.yaw + o.twist) + (o.steer || 0) * .5, n = clamp(e, -1.25, 1.25); this.turn(5, Y, n * .38); this.turn(6, Y, n * .62); this.turn(6, X, o.nod);
    for (const s of [1, -1]) { const L = s > 0 ? 'L_' : 'R_'; if (o.grip) { const g = o.grip[s > 0 ? 0 : 1], d = (this._hs ??= V()).set(0, -.42, .90); if (o.steer) d.applyAxisAngle(Y, o.steer); t.copy(g).addScaledVector(d, -.088); t.y += .030; this.arm(s, t, (this._as ??= V()).set(s * .80, -.62, -.45)); this.hand(s, d, (this._as2 ??= V()).set(0, -1, -.45)); } else { t.copy(o.arms[s > 0 ? 0 : 1]).add(P[ID[L + 'UpperArm']]); this.arm(s, t, (this._as ??= V()).set(s * .35 - .5, -.55, s * -.35)); c.copy(P[ID[L + 'Hand']]).sub(P[ID[L + 'Forearm']]).normalize(); this.hand(s, c, (this._hs ??= V()).set(0, -1, 0)); } }
    this.whole(q2.setFromAxisAngle(Z, o.lean).multiply(q3.setFromAxisAngle(X, -o.pitch)), a.set(0, 0, 0));
  }

  /* Holding a gun. g: the weapon, pitch: up is positive, legs: which way the feet go relative to the chest, ready: 1 aimed, 0 carried low, kick: recoil */
  hold(g, pitch, legs, ready, kick, run, dash) {
    const { P, R } = this, long = g.hold === 'rifle' || g.hold === 'tube', hip = g.hold === 'hip', twist = (long ? -.62 : hip ? -.5 : -.18) * (hip ? 1 : ready);
    /* dash: the superhuman sprint under a gun. The legs race, the chest stays with the sights */ if (dash) this.sprint(dash.ph, dash.k, lerp(.14 + dash.k * .24, .05 + dash.k * .06, ready), dash.tilt); else if (this.deck) this.stand(this.deck); else this.base(); if (this.seat) this.sit(); if (legs) this.whole(q2.setFromAxisAngle(Y, legs), a.set(0, 0, 0)); if (this.under) this.plant(...this.under); const back = twist - legs - (this.deck ? this.deck.yaw : 0); this.turn(3, Y, back * .5); this.turn(4, Y, back * .5);
    const p = pitch * ready; b.set(1, 0, 0); this.turn(3, X, -p * .3 + .06); this.turn(4, X, -p * .3 + (long ? .08 : .02) - kick * .05); this.turn(5, Y, -twist * .4); this.turn(6, Y, -twist * .6); this.turn(6, X, -p * .4);
    /* where the barrel points */ const low = 1 - ready, pt = p - low * (hip ? .12 : .72) + kick * g.kick * .5, yw = low * (hip ? .05 : long ? .62 : .1), f = this.f.set(Math.sin(yw) * Math.cos(pt), Math.sin(pt), Math.cos(yw) * Math.cos(pt)), gx = this.gx.crossVectors(Y, f).normalize(), gy = this.gy.crossVectors(f, gx), t = this.t;
    if (g.hold === 'tube') t.copy(P[ID.R_UpperArm]).addScaledVector(gx, .02).addScaledVector(gy, .02).addScaledVector(f, .27); else if (long) t.copy(P[ID.R_UpperArm]).addScaledVector(gx, .075).addScaledVector(gy, -.015 - low * .1).addScaledVector(f, g.reach ?? .3); else if (hip) t.copy(P[1]).addScaledVector(gx, -.2).addScaledVector(gy, .16).addScaledVector(f, .16); else t.copy(P[5]).addScaledVector(gx, -.05).addScaledVector(gy, lerp(-.32, -.015, ready)).addScaledVector(f, lerp(.27, .52, ready));
    t.addScaledVector(f, -kick * .055); if (run) t.y += Math.sin(this.p.t * 17) * .012;
    /* right hand on the grip, left hand under the barrel */ const w = (this._w ??= V()).copy(t).addScaledVector(f, -.072).addScaledVector(gy, -.006).addScaledVector(gx, -.026), pole = (this._o ??= V()); this.arm(-1, w, pole.set(-.75, -1, -.25)); this.hand(-1, c.copy(f).addScaledVector(gy, -.6), gx);
    const sh = P[ID.R_Hand], off = (this._f ??= V()).copy(t).sub(w); this.gunP.copy(sh).add(off); if (g.fore) {
      const l = (this._l ??= V()).copy(this.gunP).addScaledVector(gx, g.fore[0]).addScaledVector(gy, g.fore[1]).addScaledVector(f, g.fore[2]), hd = (this._h ??= V()), pm = (this._p ??= V());
      if (long || hip) { if (g.over) { hd.copy(gx).multiplyScalar(-1).addScaledVector(f, .25); pm.copy(gy).negate(); } else { hd.copy(gx).multiplyScalar(-.62).addScaledVector(f, .78); pm.copy(gy); } } else { hd.copy(f).addScaledVector(gx, -.45).addScaledVector(gy, -.45); pm.copy(gx).negate(); }
      hd.normalize(); l.addScaledVector(hd, -.085).addScaledVector(pm, -.034); this.arm(1, l, pole.set(.7, -1, -.1)); this.hand(1, hd, pm);
    }
    this.gunQ.setFromRotationMatrix(m.makeBasis(gx, gy, f));
  }
  /* Free flight. o: {q: tilt of the whole body, L/R: hands from the shoulders, l/r: feet from the hips, run: play this clip instead, shift: move the body, crouch} in the body's own directions */
  free(o) {
    const { P } = this, t = this.t; if (o.run) this.base(o.run, this.p.t); else {
      this.base('idle', 0); if (o.bend) { this.turn(3, X, o.bend * .5); this.turn(4, X, o.bend * .5); this.turn(6, X, -o.bend * .6); }
      this.arm(1, t.copy(P[ID.L_UpperArm]).add(o.L), this._pl ??= V().set(.7, -.3, -.9)); this.hand(1, c.copy(o.L).normalize(), this._hl ??= V().set(-.6, -.4, .6)); this.arm(-1, t.copy(P[ID.R_UpperArm]).add(o.R), this._pr ??= V().set(-.7, -.3, -.9)); this.hand(-1, c.copy(o.R).normalize(), this._hr ??= V().set(.6, -.4, .6));
      this.leg(1, t.copy(P[ID.L_Thigh]).add(o.l), this._kl ??= V().set(.16, .1, 1)); this.leg(-1, t.copy(P[ID.R_Thigh]).add(o.r), this._kr ??= V().set(-.16, .1, 1)); this.foot(1, o.toe ?? .5); this.foot(-1, o.toe ?? .5);
    }
    this.whole(o.q, a.copy(P[1])); if (o.shift) for (let i = 0; i < NB; i++) P[i].add(o.shift);
  }
  /* A sprinter seen from the side. ph: place in the stride, 0 to 1. k: 0 fast run, 1 superhuman. Feet follow a path measured in leg lengths from the hip */
  sprint(ph, k, pitch, roll) {
    const { P } = this, t = this.t, LL = this.len ??= P[ID.L_Thigh].distanceTo(P[ID.L_Calf]) + P[ID.L_Calf].distanceTo(P[ID.L_Foot]), q3 = (this._q3 ??= Q()).setFromAxisAngle(Z, roll).multiply(q2.setFromAxisAngle(X, pitch)), qi = (this._qi ??= Q()).copy(q3).invert(), w = ph * Math.PI * 2, aL = Math.cos(w - 2.64), aR = -aL, big = .72 + k * .28; this.base('idle', 0);
    this.turn(1, Y, aL * .13); this.turn(3, X, .1 + k * .06); this.turn(4, X, .06 + k * .06); this.turn(4, Y, -aL * (.2 + k * .12)); this.turn(5, Y, aL * .1); this.turn(6, X, -pitch * .85); this.turn(6, Y, aL * .1);
    for (const [s, f] of [[1, ph], [-1, (ph + .5) % 1]]) { const [z, y, toe] = stride(f), L = s > 0 ? 'L_' : 'R_'; t.set(s * .015, y * LL, z * LL * big).applyQuaternion(qi).add(P[ID[L + 'Thigh']]); this.leg(s, t, (this._ks ??= V()).set(s * .08, .25, 1)); this.foot(s, toe); }
    for (const [s, a0] of [[1, aL], [-1, aR]]) { const u = a0 * .5 + .5, L = s > 0 ? 'L_' : 'R_'; t.set(s * lerp(.2, -.04, u), lerp(-.36, -.02, u) + k * .04, lerp(-.38 - k * .08, .42, u)).add(P[ID[L + 'UpperArm']]); this.arm(s, t, (this._as ??= V()).set(s * .45, -.5, -1)); c.copy(P[ID[L + 'Hand']]).sub(P[ID[L + 'Forearm']]).normalize(); this.hand(s, c, (this._hs ??= V()).set(-s, -.1, .1)); }
    this.whole(q3, a.copy(P[1])); const up = -.035 + (.05 + k * .07) * (.5 - .5 * Math.cos(w * 2 - .9)); for (let i = 0; i < NB; i++) P[i].y += up;
  }
  /* In the water. u: 0 treads water upright, 1 swims flat. deep: 0 front crawl at the surface, 1 the wide stroke of a diver. ph: one stroke of both arms */
  swim(ph, u, deep, pitch) {
    const { P } = this, w = ph * Math.PI * 2, AL = this.al ??= P[ID.L_UpperArm].distanceTo(P[ID.L_Forearm]) + P[ID.L_Forearm].distanceTo(P[ID.L_Hand]), t = (this._sw1 ??= V()), k = (this._sw2 ??= V()); this.base('idle', 0); const LL = P[ID.L_Thigh].distanceTo(P[ID.L_Calf]) + P[ID.L_Calf].distanceTo(P[ID.L_Foot]), cr = u * (1 - deep), br = u * deep, st = Math.cos(w);
    this.turn(3, X, -.10 * u); this.turn(4, X, -.10 * u); this.turn(6, X, -.62 * u + .06); const breath = cr * Math.max(0, Math.sin(w - 1.2)) ** 2; this.turn(6, Y, -breath * .9);
    for (const s of [1, -1]) {
      const L = s > 0 ? 'L_' : 'R_', a1 = w + (s > 0 ? 0 : Math.PI), c1 = Math.cos(a1), n1 = Math.sin(a1), [bx, by, bz] = along(ARMS, ph); const tr = w * 2 + (s > 0 ? 0 : .5);
      const x = lerp(.5 + .22 * Math.cos(tr), lerp(.06 + .22 * Math.max(0, -n1), bx, deep), u), y = lerp(-.42 + .07 * Math.sin(tr * 2), lerp(.98 * c1 * (c1 < 0 ? .72 : 1), by, deep), u), z = lerp(.52 + .12 * Math.sin(tr), lerp(n1 > 0 ? .58 * n1 : .34 * n1, bz, deep), u);
      t.set(s * x * AL, y * AL, z * AL).add(P[ID[L + 'UpperArm']]); this.arm(s, t, k.set(s * .8, lerp(-.5, .15, u), lerp(-.5, -.9, cr) + br * .3)); c.copy(P[ID[L + 'Hand']]).sub(P[ID[L + 'Forearm']]).normalize(); this.hand(s, c, k.set(-s * .2, -.2, 1));
      const f = w * (br > .5 ? 2 : 3) + (s > 0 ? 0 : Math.PI), e = w * 2 + (s > 0 ? 0 : Math.PI); t.set(s * lerp(.26, .05, u) * LL, lerp(-.74 + .10 * Math.sin(e), -.965, u) * LL, lerp(.24 + .20 * Math.cos(e), .17 * Math.sin(f), u) * LL).add(P[ID[L + 'Thigh']]); this.leg(s, t, k.set(s * .25, .1, 1)); this.foot(s, lerp(.35, 1.15, u));
    }
    /* the body rolls towards the arm that reaches out */ if (cr > .02) this.whole(q2.setFromAxisAngle(Y, -st * .36 * cr), a.copy(P[1])); this.whole(q2.setFromAxisAngle(X, pitch), a.copy(P[1]));
  }
  /* On a wall. th: how steep, ph: place in the cycle, u and r: which way it goes, up and sideways, amp: how far the limbs reach, at(side, up): the rock there, in the body's own directions, sp: a leap from hold to hold */
  climb(th, ph, u, r, amp, at, sp) {
    const { P } = this, s = Math.sin(th), c0 = Math.cos(th), w = ph * Math.PI * 2, t = this.t, T = (this._c1 ??= V()).set(0, s, c0), O = (this._c2 ??= V()).set(0, c0, -s), h = (this._c3 ??= V()), k = (this._c4 ??= V()); this.base('idle', this.p.t); const pull = Math.sin(w * 2) * .035 * Math.min(1, amp * 4), sway = Math.sin(w) * .055 * Math.min(1, amp * 4);
    this.turn(3, X, .10); this.turn(4, X, .08); this.turn(4, Y, Math.sin(w) * .10 * Math.min(1, amp * 4)); this.turn(5, X, -.10 - .16 * u); this.turn(6, X, -.16 - .26 * u); this.turn(6, Y, -r * .5); h.copy(T).multiplyScalar(.95).addScaledVector(O, .22).normalize(); this.whole(q2.setFromUnitVectors(Y, h), a.copy(P[1])); h.copy(T).multiplyScalar(.80 + pull + sp * .10).addScaledVector(O, .34 - pull * .4); h.x = -sway; h.sub(P[1]); for (let i = 0; i < NB; i++) P[i].add(h);
    /* one limb travels while three hold on: right hand, left foot, left hand, right foot */ const reach = (f, A) => { f = ((f % 1) + 1) % 1; const H = .70; if (f < H) return [A * (1 - 2 * f / H), 0]; const q = (f - H) / (1 - H), e = q * q * (3 - 2 * q); return [A * (-1 + 2 * e), Math.sin(q * Math.PI)]; };
    for (const [m, f] of [[-1, ph], [1, ph + .5]]) { const [o, up] = reach(f, amp), al = 1.58 + o * u + sp * .22, si = m * (.27 + .05 * Math.sin(w + m)) + o * r * .8; at(si, al, t); t.addScaledVector(O, .035 + up * .10); const L = m > 0 ? 'L_' : 'R_'; this.arm(m, t, k.set(m * .75, -.55, -.35)); this.hand(m, h.copy(T).addScaledVector(O, -.06 + up * .4), k.copy(O).negate()); }
    for (const [m, f] of [[1, ph + .27], [-1, ph + .77]]) { const [o, up] = reach(f, amp * .92), al = (m > 0 ? .26 : .06) + .08 + o * u - sp * .14, si = m * .20 + o * r * .8; at(si, al, t); t.addScaledVector(O, .10 + up * .11); this.leg(m, t, k.set(m * .55, .25, 1).addScaledVector(O, .15)); this.foot(m, .15 + up * .3 + sp * .4); }
  }
  /* Down a water slide: on the back, feet first. up, go: which way the slide faces and runs, in the body's own directions. k: how fast, the arms go up when it gets fun */
  luge(up, go, t1, k) {
    const { P } = this, t = this.t, z = (this._l3 ??= V()), y = (this._l2 ??= V()), x = (this._l1 ??= V()), LL = this.len ??= P[ID.L_Thigh].distanceTo(P[ID.L_Calf]) + P[ID.L_Calf].distanceTo(P[ID.L_Foot]); this.base('idle', 0); this.turn(3, X, .20); this.turn(4, X, .22); this.turn(6, X, .30);
    for (const s of [1, -1]) { const L = s > 0 ? 'L_' : 'R_'; t.set(s * .05, -LL * .86 + Math.sin(t1 * 3 + s) * .015, LL * .44).add(P[ID[L + 'Thigh']]); this.leg(s, t, (this._ks ??= V()).set(s * .2, .3, 1)); this.foot(s, .35); const u = smooth(.35, .75, k); t.set(s * lerp(.02, .34, u), lerp(-.34, .36 + Math.sin(t1 * 7 + s) * .04, u), lerp(.24, .30, u)).add(P[ID[L + 'UpperArm']]); this.arm(s, t, (this._as ??= V()).set(s, -.4, -.3)); c.copy(P[ID[L + 'Hand']]).sub(P[ID[L + 'Forearm']]).normalize(); this.hand(s, c, (this._hs ??= V()).set(-s, .1, .3)); }
    y.copy(go).multiplyScalar(-.86).addScaledVector(up, .50).normalize(); x.crossVectors(y, up).normalize(); z.crossVectors(x, y); q3.setFromRotationMatrix(m.makeBasis(x, y, z)); this.whole(q3, a.copy(P[1])); t.set(0, .02, 0).sub(P[1]); for (let i = 0; i < NB; i++) P[i].add(t);
  }
  /* Bend the knees with the feet staying where they are. c: how far down in meters, lean: chest forward, hand: 1 puts the right hand on the ground */
  squat(c1, lean = 0, hand = 0) {
    const { P, R } = this, fl = ID.L_Foot, fr = ID.R_Foot, l = (this._s1 ??= V()).copy(P[fl]), r = (this._s2 ??= V()).copy(P[fr]), ql = (this._sq1 ??= Q()).copy(R[fl]), qr = (this._sq2 ??= Q()).copy(R[fr]), tl = (this._sq3 ??= Q()).copy(R[ID.L_Toe0]), tr = (this._sq4 ??= Q()).copy(R[ID.R_Toe0]); for (let i = 0; i < NB; i++) { P[i].y -= c1; P[i].z -= c1 * .2; } if (lean) { this.turn(2, X, lean * .5); this.turn(3, X, lean * .5); this.turn(6, X, -lean * .8); }
    this.leg(1, l, (this._ks ??= V()).set(.3, .2, 1)); this.leg(-1, r, this._ks.set(-.3, .2, 1)); R[fl].copy(ql); R[fr].copy(qr); R[ID.L_Toe0].copy(tl); R[ID.R_Toe0].copy(tr);
    if (hand > .3) { this.t.set(-.24, .1, .34); this.arm(-1, this.t, (this._as ??= V()).set(-.8, .2, -.5)); this.t.copy(P[ID.L_UpperArm]).add(c.set(.4, -.1, -.34)); this.arm(1, this.t, this._as.set(.6, .2, -1)); }
  }
  // Fading between poses: remember the last one, then mix it out
  keep() { this.LP ??= Array.from({ length: NB }, V); this.LR ??= Array.from({ length: NB }, Q); for (let i = 0; i < NB; i++) { this.LP[i].copy(this.P[i]); this.LR[i].copy(this.R[i]); } }
  snap(T) { this.keep(); this.ez = this.e0 = T; }
  fade(dt) { if (!(this.ez > 0)) return; this.ez -= dt; const u = clamp(1 - this.ez / this.e0), w = u * u * (3 - 2 * u); if (w >= 1) return; for (let i = 0; i < NB; i++) { this.P[i].lerpVectors(this.LP[i], this.P[i], w); this.R[i].slerpQuaternions(this.LR[i], this.R[i], w); } }
  // Point the toes by k
  foot(s, k) { b.set(1, 0, 0); this.turn(ID[(s > 0 ? 'L' : 'R') + '_Foot'], b, k); }
  // Send the pose to the crowd renderer
  write() { this.pp.write(this.pp.dyn, (this.row - 1) * NB * 12, this.p.A, this.P, this.R); this.pp.fresh.add(this.row - 1); }
  // A point given relative to the body, in the world
  world(v, o) { const p = this.p; return o.copy(v).multiplyScalar(p.s).applyAxisAngle(Y, p.yaw).add(c.set(p.x, p.y, p.z)); }
  turnWorld(o, r) { return o.setFromAxisAngle(Y, this.p.yaw).multiply(r); }
}
