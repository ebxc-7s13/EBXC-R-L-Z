// The dogs of Halcyon Bay: on a leash beside their people, or on their own round the block.
// They use the same bodies as the animals in the park, so they can be hit and shot like those.
import * as THREE from 'three';
import { clamp, damp } from './lib.js';
import { ENV } from './env.js';
import { DOGS } from './fauna.js';
import { AV, ST } from './citygen.js';

const R = (a, b) => a + Math.random() * (b - a), pick = a => a[Math.random() * a.length | 0], turn = (a, b) => Math.atan2(Math.sin(a - b), Math.cos(a - b)), V = () => new THREE.Vector3(), t1 = V(), t2 = V(), LEASH = [.05, .012, .01];
const BIG = Object.keys(DOGS).filter(k => !DOGS[k].small), TINY = Object.keys(DOGS).filter(k => DOGS[k].small);

export class Dogs {
  constructor(o) { Object.assign(this, o); /* {wild, cits, people, world, city, lines, snd, combat, S, who, car, hero, q} */ const n = { low: 5, medium: 10, high: 15 }[this.q.name] || 5; this.max = n; this.list = []; this.t = 0; }
  arrive(data) { if (this.on) return; this.wild.addPack(this, data, [['dog', Math.ceil(this.max * .65)], ['terrier', Math.ceil(this.max * .4)]]); this.on = true; }
  free(kind) { const L = this.wild.by[kind]; return L.find(a => !a.active) || null; }
  bring(x, z, yaw, o) { const tiny = Math.random() < .35, a = this.free(tiny ? 'terrier' : 'dog') || this.free(tiny ? 'dog' : 'terrier'); if (!a) return null; a.spawn(x, z, yaw, { as: pick(a.kind === 'dog' ? BIG : TINY), mode: 'dog', nerve: Math.random(), mood: 'stray', wait: 0, bark: R(4, 20), chk: 0, side: Math.random() < .5 ? 1 : -1, ...o }); a.y = 0; a.far = 50; this.list.push(a); return a; }

  // Now and then somebody turns up with a dog, or one trots round a corner
  update(dt) {
    if (!this.on) return; const { cits, wild, S } = this, me = this.who().pos, city = me.x > 1030; for (let i = this.list.length - 1; i >= 0; i--) { const a = this.list[i]; if (!a.active || !a.K.dog) { if (a.owner) a.owner.dog = null; this.list.splice(i, 1); continue; } if (!a.dead && (a.far > 118 || S.game && a.far > 3)) { if (a.owner) a.owner.dog = null; a.owner = null; a.free(wild.phys); this.list.splice(i, 1); } }
    if (city && !S.game && (this.t -= dt) < 0) { this.t = this.warm ? 1.1 : .05; const alive = this.list.filter(a => !a.dead), led = alive.filter(a => a.owner).length; if (led < this.max * .62) { const L = cits.walk.filter(w => w.mode === 'walk' && !w.dog && !w.cop && !w.drop && w.clip !== 'run' && !w.p.rag && Math.hypot(w.p.x - me.x, w.p.z - me.z) > (this.warm ? 34 : 8)); if (L.length) { const w = pick(L), a = this.bring(w.p.x + Math.cos(w.p.yaw) * .7, w.p.z - Math.sin(w.p.yaw) * .7, w.p.yaw, { owner: w, mood: 'lead' }); if (a) w.dog = a; } } if (alive.length - led < this.max * .38) this.stray(me); if (alive.length >= this.max * .8) this.warm = true; } if (!city) this.warm = false;
    /* leashes */ for (const a of this.list) { const w = a.owner; if (!w || a.dead || a.far > 32 || a.mood !== 'lead' || w.p.rag || w.p.hide) continue; const p = w.p, s = Math.sin(p.yaw), c = Math.cos(p.yaw), k = a.side; t1.set(p.x + c * .27 * k + s * .12, p.y + .84 * p.s, p.z - s * .27 * k + c * .12); const n = a.P[a.id.neck]; t2.set(n.x, n.y + .08 * a.size, n.z); if (t1.distanceTo(t2) < 4) { /* it hangs a little */ const m = this._m ??= V(); m.copy(t1).lerp(t2, .5); m.y -= .12; this.lines.line(t1, m, .0045, LEASH, 1, 1); this.lines.line(m, t2, .0045, LEASH, 1, 1); } }
  }
  block(x, z) { let i = 0, j = 0; while (i < 7 && x > AV[i + 1].c) i++; while (j < 9 && z > ST[j + 1].c) j++; return [i, j]; }
  corner(x, z) { const [i, j] = this.block(x, z); return this.cits.corner(i, j, Math.random() * 4 | 0, R(-.6, 1.4)); }
  stray(me) { for (let k = 0; k < 6; k++) { const a = R(0, 6.283), d = this.warm ? R(38, 75) : R(12, 70), [x, z] = this.corner(clamp(me.x + Math.sin(a) * d, 1120, 2130), clamp(me.z + Math.cos(a) * d, -590, 590)), D = Math.hypot(x - me.x, z - me.z); if (D < (this.warm ? 32 : 9) || D > 95) continue; const g = this.bring(x, z, R(0, 6.283)); if (g) g.wait = 0; return; } }

  // ---------- what is on its mind
  think(a, dt) {
    const { cits, S, wild } = this, w = a.owner, me = this.who(), K = a.K, foot = S.foot && !S.ride, dx = me.pos.x - a.pos.x, dz = me.pos.z - a.pos.z, d = Math.hypot(dx, dz); let want = 0, tgt = a.yaw; a.fear = 0; a.alert = 0; a.down = 0; a.laze = false; a.sits = 0; let joy = .25, sad = 0;
    if (w && !cits.walk.includes(w)) { w.dog = null; a.owner = null; if (a.mood === 'lead') a.mood = 'stray'; } if (a.state !== 'graze') { /* pushed, honked at, blown over */ if (a.state === 'flee' || a.state === 'charge') this.bolt(a, a.pos.x + dx * .1, a.pos.z + dz * .1, 4); a.state = 'graze'; }
    if ((a.chk -= dt) < 0) { a.chk = R(.15, .3); const v = me.vel, sp = Math.hypot(v.x, v.z); if (a.mood !== 'flee') { if (!foot && sp > 6 && d < 6 + sp * .9 && (v.x * -dx + v.z * -dz) > 0 && Math.abs(v.x * dz - v.z * dx) / sp < 3.2 && a.nerve > .18) this.bolt(a, me.pos.x, me.pos.z, 1.6, Math.atan2(v.z, -v.x) + (v.x * dz - v.z * dx > 0 ? Math.PI : 0)); else if (S.t - this.combat.last < .5 && d < 48) this.bolt(a, me.pos.x, me.pos.z, R(4, 7)); } }
    if (a.mood === 'flee') { a.run -= dt; want = K.run * .9; tgt = a.fd; if (a.run <= 0) { a.mood = a.owner && !a.owner.p.rag ? 'lead' : 'stray'; a.goal = null; } }
    else if (a.mood === 'lead') {
      const p = w.p; if (p.rag) { a.mood = 'mourn'; a.wait = R(14, 26); } else { const s = Math.sin(p.yaw), c = Math.cos(p.yaw), f = K.small ? .35 : .7, hx = p.x + s * (f + Math.sin(a.t * .37) * .35) + c * .62 * a.side, hz = p.z + c * (f + Math.sin(a.t * .37) * .35) - s * .62 * a.side, ex = hx - a.pos.x, ez = hz - a.pos.z, e = Math.hypot(ex, ez), go = w.mode === 'walk' || w.mode === 'flee' || w.mode === 'dodge'; if (e > 12) { a.pos.x = hx; a.pos.z = hz; } if (go) { const sp = w.mode === 'walk' ? w.sp : 3.6; want = clamp(sp + (e - .15) * 1.6, 0, K.run); tgt = e > .5 ? Math.atan2(ex, ez) : p.yaw + clamp(turn(Math.atan2(ex, ez), p.yaw), -.5, .5) * Math.min(1, e * 2); a.still = 0; } else { a.still = (a.still || 0) + dt; if (e > .7) { want = 1; tgt = Math.atan2(ex, ez); } else a.sits = a.still > .8 ? 1 : 0; joy = .6; } }
    } else if (a.mood === 'mourn') { const p = w?.p; a.wait -= dt; sad = 1; joy = 0; if (!p || a.wait < 0) { if (w) w.dog = null; a.owner = null; a.mood = 'stray'; } else { const e = Math.hypot(p.x - a.pos.x, p.z - a.pos.z); tgt = Math.atan2(p.x - a.pos.x, p.z - a.pos.z); if (e > 1.15) want = Math.min(4, .8 + e); else { a.sits = 1; a.yaw += turn(tgt, a.yaw) * Math.min(1, dt * 3); } } }
    else { /* its own master */
      const near = foot && d < 7.5 && me.speed < 2.4 && !this.armed() && a.nerve > .35 && !(a.fed > 0); if (a.fed > 0) a.fed -= dt; if (near) { joy = 1; a.met = (a.met || 0) + dt; if (a.met > 16) { a.fed = 40; a.met = 0; } tgt = Math.atan2(dx, dz); if (d > 1.5) want = d > 3 ? 2.6 : 1.3; else { a.sits = 1; a.yaw += turn(tgt, a.yaw) * Math.min(1, dt * 4); } }
      else if (a.wait > 0) { a.wait -= dt; if (a.act === 'sniff') a.down = 1; else if (a.act === 'sit') a.sits = 1; else a.laze = true; }
      else { a.goal ??= this.corner(a.pos.x, a.pos.z); const gx = a.goal[0] - a.pos.x, gz = a.goal[1] - a.pos.z, e = Math.hypot(gx, gz); if (e < 1 || (a.tire = (a.tire ?? R(4, 14)) - dt) < 0) { if (e < 1) a.goal = null; a.tire = R(5, 16); a.act = pick(['sniff', 'sniff', 'sit', 'lie']); a.wait = a.act === 'sniff' ? R(1.5, 4) : a.act === 'sit' ? R(3, 8) : R(7, 16); } else { want = K.walk * (1.05 + a.nerve * .7); tgt = Math.atan2(gx, gz) + Math.sin(a.t * .6 + a.nerve * 9) * .2; } }
    }
    if ((a.bark -= dt) < 0) { a.bark = a.mood === 'mourn' ? R(3, 7) : R(9, 34); if (d < 60) this.snd.bark(clamp(1 - d / 62), K.small ? 1.6 : 1, a.mood === 'mourn'); }
    a.joy = damp(a.joy, joy, 3, dt); a.sad = damp(a.sad, sad, 2, dt); if (want > 0) { const e = turn(tgt, a.yaw), r = a.mood === 'flee' ? 7 : 5; a.yaw += clamp(e, -r * dt, r * dt); if (Math.abs(e) > 1.4) want *= .4; } a.spd = damp(a.spd, want, want > a.spd ? 5 : 7, dt); if (a.spd < .02) a.spd = 0;
    const nx = a.pos.x + Math.sin(a.yaw) * a.spd * dt, nz = a.pos.z + Math.cos(a.yaw) * a.spd * dt; if (nx < 1040 || !cits.box(nx, nz) || a.mood === 'lead') { a.pos.x = nx; a.pos.z = nz; } else { a.spd *= .6; if (a.mood === 'flee') a.fd += 1.2; else { a.goal = null; a.yaw += 1.4 * dt * 4; } } a.vel.set(Math.sin(a.yaw) * a.spd, 0, Math.cos(a.yaw) * a.spd);
  }
  bolt(a, x, z, t, dir) { if (a.mood !== 'flee' && a.far < 60) this.snd.bark(clamp(1 - a.far / 60), a.K.small ? 1.7 : 1.15); a.mood = 'flee'; a.run = t; a.goal = null; a.wait = 0; a.fd = (dir ?? Math.atan2(a.pos.x - x, a.pos.z - z)) + R(-.35, .35); }
}
