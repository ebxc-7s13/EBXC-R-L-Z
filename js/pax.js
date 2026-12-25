// The people on the trains and on the platforms: they sit, stand, get on and off, and run for it when somebody starts to shoot.
// Everyone lives in the measurements of a car (or of a platform), so a train at full speed carries them along.
import * as THREE from 'three';
import { clamp, damp } from './lib.js';
import { FLOOR } from './trains.js';
const V = () => new THREE.Vector3(), t1 = V(), t2 = V(), R = (a, b) => a + Math.random() * (b - a), pick = l => l[Math.random() * l.length | 0], near = a => Math.atan2(Math.sin(a), Math.cos(a));

export class Pax {
  constructor(rail) { this.r = rail; this.all = []; }
  names() { return Object.keys(this.r.people.av).filter(n => !/Child|Police|Chef|Cast|Male_Adult_20/.test(n)); }
  get most() { return { low: 5, medium: 9, high: 13 }[this.r.q?.name] || 7; }
  make(n, x, y, z, yaw, clip) { const { people, cits } = this.r, p = people.add(n, x, y, z, yaw, { clip }), w = { p, rail: 1, keep: 1, mode: 'stand', nerve: 1, busy: 0, i: 0, j: 0, k: 0, o: 0, x, z, clip: 'walk', rate: 1, sp: p.A.clips.walk?.speed || 1.3, v: 0, pace: R(.86, 1.16), wait: R(.05, .7) }; p.deck = 1; cits.walk.push(w); this.all.push(w); return w; }
  gone(w) { const { people, cits } = this.r, i = cits.walk.indexOf(w), j = this.all.indexOf(w); if (i >= 0) cits.walk.splice(i, 1); if (j >= 0) this.all.splice(j, 1); if (w.p.rag) people.unrag(w.p, this.r.phys); people.remove(w.p); if (w.car?.pax) { const k = w.car.pax.indexOf(w); if (k >= 0) w.car.pax.splice(k, 1); } }

  /* on the platform */ stand(s, n, x, z, yaw, clip) { const o = s.o, w = this.make(n, o.x + o.tz * x + o.tx * z, s.h + .02, o.z - o.tx * x + o.tz * z, yaw, clip); w.plat = s; w.lx = x; w.lz = z; return w; }
  /* a car gets its passengers when the player comes near enough to see their faces */
  fill(t, i) {
    const c = t.cars[i]; if (!c || c.pax) return; const have = this.names(); if (have.length < 3) return; c.pax = []; const free = [...c.T.seats], n = Math.round(this.most * R(.75, 1.1)), metro = t.L.d.kind === 'metro';
    for (let k = 0; k < n; k++) { const up = metro ? Math.random() < .42 : Math.random() < .10; let w; if (up) { const x = metro ? R(-.7, .7) : pick([-1, 1]) * R(.1, .16), z = R(c.T.in0 + .8, c.T.in1 - .8); if (c.pax.some(q => Math.hypot(q.lx - x, q.lz - z) < .6)) continue; w = this.make(pick(have), 0, -50, 0, 0, pick(['idle', 'phone', 'text', 'wait', 'look'])); w.lx = x; w.lz = z; w.la = metro ? pick([-1, 1]) * Math.PI / 2 + R(-.5, .5) : pick([0, Math.PI]); w.mode = 'idle'; } else { if (!free.length) break; const s = free.splice(Math.random() * free.length | 0, 1)[0]; w = this.make(pick(have), 0, -50, 0, 0, 'sit'); w.seat = s; w.lx = s[0]; w.lz = s[1]; w.la = s[2]; w.mode = 'sit'; } w.car = c; c.pax.push(w); this.put(w); }
  }
  put(w) { const c = w.car; t1.set(w.lx, FLOOR + (w.mode === 'sit' ? .05 : .035), w.lz).applyMatrix4(c.M); w.p.x = t1.x; w.p.y = t1.y; w.p.z = t1.z; w.p.yaw = c.yaw + (c.f < 0 ? Math.PI : 0) + w.la; }

  update(dt, live) {
    const r = this.r, S = r.S, h = r.hero.pos, ride = S.deck || (S.ride && !S.ride.tour ? S.ride : null), last = r.combat.last ?? -99, hot = S.t - last < 9 && last > 0;
    /* who is needed where */ if ((this.nt = (this.nt || 0) - dt) < 0) { this.nt = .35; for (const k in r.lines) for (const t of r.lines[k].trains) for (const c of t.cars) { const D = c.p.distanceTo(h), own = ride?.t === t && Math.abs(ride.i - c.i) < 2; if (!c.pax && (own || D < 46 && Math.abs(c.p.y + 1 - h.y) < 7 && t.v < 14)) this.fill(t, c.i); else if (c.pax && !own && D > (ride?.t === t ? 62 : 130)) { for (const w of [...c.pax]) this.gone(w); c.pax = null; } } for (const w of [...this.all]) if (!r.cits.walk.includes(w)) this.gone(w); }
    /* the doors open: some get off, some get on */ if (ride?.t.at && ride.t.open > .9 && ride.t.did !== ride.t.at && !hot) { ride.t.did = ride.t.at; this.change(ride.t); } if (ride && !ride.t.at) ride.t.did = null;
    for (const w of [...this.all]) { const p = w.p; if (p.rag) continue; if (w.plat) this.platform(w, dt, h, hot); else this.inside(w, dt, h, hot); }
  }
  /* 3 or 4 of the people in and next to the player's cars change places with some from the platform */
  change(t) {
    const r = this.r, s = t.at; for (const c of t.cars) { if (!c.pax) continue; const way = (w, z, q, out) => { const x0 = Math.abs(w.lx) < .3 ? w.lx : Math.sign(w.lx) * .12, Z = c.T.doors.reduce((a, b) => Math.abs(b - z) < Math.abs(a - z) ? b : a), off = R(-.25, .25); return [[x0, z], [x0, Z + off], [q * (c.T.w - .3), Z + off], [q * (c.T.w + .7), Z + off], [q * (c.T.w + 2.2 + R(0, 1.5)), Z + R(-3, 3)]]; };
      let n = 0; for (const w of c.pax) { if (n > 2 || w.mode !== 'sit' && w.mode !== 'idle' || Math.random() > .3) continue; n++; w.path = way(w, w.lz, Math.random() < .5 ? 1 : -1); w.mode = 'off'; w.wait = R(0, 1.2); w.seat = null; }
      let m = 0; for (const w of r.wait) { if (m > 1 || !w.plat || w.p.rag || w.mode !== 'stand') continue; const l = t1.set(w.p.x, w.p.y, w.p.z).applyMatrix4(c.I); if (Math.abs(l.z) > t.L.d.L / 2) continue; const seat = c.T.seats.find(q => !c.pax.some(o => o.seat === q) && Math.random() < .4); if (!seat) continue; m++; w.plat = null; w.car = c; c.pax.push(w); w.lx = l.x; w.lz = l.z; w.la = near(w.p.yaw - c.yaw - (c.f < 0 ? Math.PI : 0)); const q = way({ lx: seat[0] }, seat[1], Math.sign(l.x) || 1).reverse(); q.shift(); w.path = [...q, [seat[0], seat[1]]]; w.to = seat; w.seat = seat; w.mode = 'on'; w.wait = R(1.2, 2.6); }
    } r.wait = r.wait.filter(w => w.plat);
  }
  /* one step along a path */ step(w, dt, v) { const q = w.path[0]; if (!q) return true; const dx = q[0] - w.lx, dz = q[1] - w.lz, d = Math.hypot(dx, dz), s = v * dt; if (d <= s + .03) { w.lx = q[0]; w.lz = q[1]; w.path.shift(); return !w.path.length; } w.lx += dx / d * s; w.lz += dz / d * s; w.la += near(Math.atan2(dx, dz) - w.la) * Math.min(1, dt * 9); return false; }
  inside(w, dt, h, hot) {
    const r = this.r, p = w.p, c = w.car, t = c.t, d = t.L.d, P = r.people; if (w.mode === 'flee' || w.mode === 'dodge' || w.mode === 'huff' || w.mode === 'walk' || w.mode === 'down') { w.mode = 'run'; w.wait = 0; w.path = null; w.seat = null; } const calm = w.mode === 'sit' || w.mode === 'idle' || w.mode === 'on' || w.mode === 'off';
    if (hot && calm) { if ((w.wait -= dt) < 0) { w.mode = 'run'; w.seat = null; w.path = null; w.tired = 0; } }
    if (w.mode === 'on' || w.mode === 'off') { if ((w.wait -= dt) > 0) { this.put(w); return; } if (w.mode === 'on' && t.open < .3 && Math.abs(w.lx) > c.T.w) { /* too late */ w.mode = 'off'; w.path = [[w.lx + Math.sign(w.lx) * 1.5, w.lz]]; } if (p.clip !== 'walk') P.play(p, 'walk', 1); const v = 1.25 * w.pace; p.rate = v / p.A.clips.walk.speed; if (this.step(w, dt, v)) { if (w.mode === 'on') { w.mode = 'sit'; w.la = w.to[2]; P.play(p, 'sit', 1); } else { this.land(w); return; } } this.put(w); if (w.mode === 'off' && Math.abs(w.lx) > c.T.w + .4 && t.v > .2) this.land(w); return; }
    if (w.mode === 'run') {
      const l = t2.copy(h).applyMatrix4(c.I), T = c.T; /* away from the shooter, through the next car if there is one; out of the door if it is open */ let dir = Math.sign(w.lz - l.z) || 1; if (t.open > .7 && t.at) { const z = T.doors.reduce((a, b) => Math.abs(b - w.lz) < Math.abs(a - w.lz) ? b : a); if (Math.abs(z - l.z) > 2.5 || Math.abs(z - w.lz) < 2) { if (!w.path) { const q = Math.random() < .5 ? 1 : -1, x = Math.abs(w.lx) < .35 ? w.lx : Math.sign(w.lx) * .15; w.path = [[x, w.lz], [x, z], [q * (T.w - .3), z], [q * (T.w + 2), z + R(-1, 1)]]; } if (p.clip !== 'run') P.play(p, 'run', 1); if (this.step(w, dt, 3.6 * w.pace)) { this.land(w, true); return; } this.put(w); return; } } else if (w.path) w.path = null;
      const lane = (w.lane ??= d.kind === 'metro' ? R(-.55, .55) : R(-.12, .12)), sp = 3.7 * w.pace * (w.hurt ? .65 : 1); let v = sp; const row = d.kind === 'metro' ? .85 : .34; if (Math.abs(w.lx) > row) v = 0; w.lx += clamp(lane - w.lx, -2.4 * dt, 2.4 * dt);
      for (const q of c.pax) if (q !== w && !q.p.rag && q.mode !== 'sit') { const a = (q.lz - w.lz) * dir; if (a > 0 && a < .62 && Math.abs(q.lx - w.lx) < .42) v = Math.min(v, q.mode === 'run' ? (q.vz || 0) : 0); } w.vz = damp(w.vz || 0, v, 7, dt); w.lz += dir * w.vz * dt; const far = Math.abs(w.lz - l.z) > 26; let stop = far && !w.hurt;
      if (dir > 0 ? w.lz > T.in1 - .3 : w.lz < T.in0 + .3) { const front = dir * c.f > 0, n = t.cars[c.i + (front ? -1 : 1)], cab = c.end && dir > 0; if (!n || cab || !n.pax && !(this.fill(t, n.i), n.pax)) { w.lz = clamp(w.lz, T.in0 + .3, T.in1 - .3); stop = true; } else { w.lx = damp(w.lx, clamp(w.lx, -T.gang + .22, T.gang - .22), 12, dt); if (Math.abs(w.lz) > d.L / 2 + d.gap / 2) { t1.set(w.lx, FLOOR, w.lz).applyMatrix4(c.M).applyMatrix4(n.I); c.pax.splice(c.pax.indexOf(w), 1); n.pax.push(w); w.car = n; w.la = near(p.yaw - n.yaw - (n.f < 0 ? Math.PI : 0)); w.lx = t1.x; w.lz = t1.z; } } }
      if (w.vz < .4 && Math.abs(w.lx - lane) < .1) { if ((w.tired = (w.tired || 0) + dt) > .9) stop = true; } else w.tired = 0; const face = w.vz > .3 ? (dir > 0 ? 0 : Math.PI) : Math.atan2(lane - w.lx, dir * .5); w.la += near(face - w.la) * Math.min(1, dt * 11); if (p.clip !== 'run') P.play(p, 'run', 1); p.rate = clamp(Math.max(w.vz, 1.6) / p.A.clips.run.speed, .4, 1.5);
      if (stop) { w.mode = 'cower'; w.calm = R(16, 26); w.la0 = Math.abs(near(w.la)) < 1.57 ? 0 : Math.PI; P.play(p, Math.random() < .5 ? 'cheer' : 'listen', .25); } this.put(w); return;
    }
    if (w.mode === 'cower') { /* hands up, or small in a corner, always with an eye on the gun */ const l = t2.copy(h).applyMatrix4(c.I), a = Math.atan2(l.x - w.lx, l.z - w.lz); w.la += near(a - w.la) * Math.min(1, dt * 4); if (hot) { w.calm = Math.max(w.calm, 10); if (Math.hypot(l.x - w.lx, l.z - w.lz) < 5 && (w.wait -= dt) < 0) { w.wait = R(1, 3); const f = (w.lz - l.z) > 0 ? w.lz < c.T.in1 - 1 : w.lz > c.T.in0 + 1; if (f) { w.mode = 'run'; w.tired = 0; } } } else if ((w.calm -= dt) < 0) { w.mode = 'idle'; w.wait = R(.05, .7); P.play(p, pick(['idle', 'look', 'phone']), 1); } }
    this.put(w);
  }
  /* from the train onto the platform */
  land(w, run) { const r = this.r, c = w.car, s = c.t.at || r.now; this.put(w); const i = c.pax.indexOf(w); if (i >= 0) c.pax.splice(i, 1); w.car = null; w.seat = null; w.path = null; if (!s) { this.gone(w); return; } const o = s.o, dx = w.p.x - o.x, dz = w.p.z - o.z; w.plat = s; w.lx = dx * o.tz - dz * o.tx; w.lz = dx * o.tx + dz * o.tz; w.mode = run ? 'run' : 'stand'; w.p.y = s.h + .02; r.wait.push(w); if (!run) r.people.play(w.p, pick(['idle', 'phone', 'look', 'text']), 1); }
  platform(w, dt, h, hot) {
    const r = this.r, p = w.p, s = w.plat, o = s.o, P = r.people; if (w.mode === 'flee' || w.mode === 'dodge' || w.mode === 'huff' || w.mode === 'walk') { w.mode = 'run'; w.wait = 0; } if (hot && w.mode === 'stand' && Math.hypot(p.x - h.x, p.z - h.z) < 60 && (w.wait -= dt) < 0) w.mode = 'run'; if (w.mode !== 'run') return;
    const dx = h.x - o.x, dz = h.z - o.z, hz = dx * o.tx + dz * o.tz, dir = Math.sign(w.lz - hz) || 1, q = Math.sign(w.lx) || 1; const lim = s.half - 1.5, v = 4.1 * w.pace * (w.hurt ? .65 : 1); w.lx = damp(w.lx, q * (s.w0 + (w.lane2 ??= R(1.4, 4))), 3, dt); if (Math.abs(w.lz) < lim || Math.sign(w.lz) !== dir) { w.lz += dir * v * dt; if (p.clip !== 'run') P.play(p, 'run', 1); p.rate = clamp(v / p.A.clips.run.speed, .4, 1.6); p.yaw += near(s.y + (dir > 0 ? 0 : Math.PI) - p.yaw) * Math.min(1, dt * 9); } else { w.mode = 'stand'; w.wait = 4; P.play(p, 'cheer', .25); p.yaw = s.y + (dir > 0 ? Math.PI : 0); }
    p.x = o.x + o.tz * w.lx + o.tx * w.lz; p.z = o.z - o.tx * w.lx + o.tz * w.lz; p.y = s.h + .02;
  }
}
