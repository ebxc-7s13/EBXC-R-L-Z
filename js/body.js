// A skeleton posed on the processor, for the few bodies that must react to the moment:
// the player holding a gun, jumping or swinging, and police officers taking aim.
// Everybody else plays finished motion straight from the graphics card.
import * as THREE from 'three';
import { clamp, lerp } from './lib.js';
import { ID, NB } from './people.js';

const V = () => new THREE.Vector3(), Q = () => new THREE.Quaternion(), X = V().set(1, 0, 0), Y = V().set(0, 1, 0), Z = V().set(0, 0, 1);
const a = V(), b = V(), c = V(), d = V(), piv = V(), q = Q(), q2 = Q(), m = new THREE.Matrix4(), KIDS = [];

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
  base(clip = this.p.clip, t = this.p.t) { const p = this.p; this.sample(clip, t, this.l, this.o); if (clip === p.clip && p.fade > 0 && p.old && p.A.clips[p.old].N) { this.sample(p.old in this.pp.j.clips[p.A.g] ? p.old : 'idle', p.oldT, this.l2, this.o2); const w = clamp(p.fade); for (let i = 0; i < NB; i++) this.l[i].slerp(this.l2[i], w); this.o.lerp(this.o2, w); } this.pp.fk(p.A, this.l, this.o, null, this.P, this.R); }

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

  /* Holding a gun. g: the weapon, pitch: up is positive, legs: which way the feet go relative to the chest, ready: 1 aimed, 0 carried low, kick: recoil */
  hold(g, pitch, legs, ready, kick, run) {
    const { P, R } = this, long = g.hold === 'rifle' || g.hold === 'tube', hip = g.hold === 'hip', twist = (long ? -.62 : hip ? -.5 : -.18) * (hip ? 1 : ready);
    this.base(); if (legs) this.whole(q2.setFromAxisAngle(Y, legs), a.set(0, 0, 0)); const back = twist - legs; this.turn(3, Y, back * .5); this.turn(4, Y, back * .5);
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
  // Point the toes by k
  foot(s, k) { b.set(1, 0, 0); this.turn(ID[(s > 0 ? 'L' : 'R') + '_Foot'], b, k); }
  // Send the pose to the crowd renderer
  write() { this.pp.write(this.pp.dyn, (this.row - 1) * NB * 12, this.p.A, this.P, this.R); this.pp.dirty = true; }
  // A point given relative to the body, in the world
  world(v, o) { const p = this.p; return o.copy(v).multiplyScalar(p.s).applyAxisAngle(Y, p.yaw).add(c.set(p.x, p.y, p.z)); }
  turnWorld(o, r) { return o.setFromAxisAngle(Y, this.p.yaw).multiply(r); }
}
