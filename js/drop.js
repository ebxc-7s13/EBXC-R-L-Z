// Type a number and that many people come down from the sky around the player. They land, and then they just stand there.
// How many the device can carry is worked out from its graphics setting and from how long frames really take.
import * as THREE from 'three';
import { clamp } from './lib.js';
import { WATER } from './world.js';
import { CY } from './env.js';

const R = (a, b) => a + Math.random() * (b - a), pick = a => a[Math.random() * a.length | 0], STAND = ['idle', 'look', 'wait', 'idle', 'text', 'phone', 'listen'], UP = new THREE.Vector3(0, 1, 0);

export class Drop {
  constructor(o) { Object.assign(this, o); /* {people, cits, world, city, flora, fx, snd, S, who, car, hero, phys, pace, hint, q, touch} */ this.air = []; this.on = []; this.blocks = []; this.top = this.q.name === 'low' ? (this.touch ? 150 : 200) : this.q.name === 'medium' ? 350 : 600; this.n = 0; }
  // The most this device can take right now
  get max() { const p = this.pace, slow = p?.half ? .7 : 1; return Math.round(this.top * slow / 10) * 10; }
  get count() { return this.on.length + this.air.length; }

  // ---------- where can somebody stand?
  fine(x, z, y) {
    const w = this.world; if (y !== null) return w.deck?.(x, z, y) !== null; if (x > 1040) return x < 2290 && Math.abs(z) < 640 && !this.cits.box(x, z); if (x < -960 || Math.abs(z) > 920) return false; const h = w.grid(w.H, x, z); if (h < WATER + .15) return false; if (Math.abs(w.grid(w.H, x + 2, z) - w.grid(w.H, x - 2, z)) + Math.abs(w.grid(w.H, x, z + 2) - w.grid(w.H, x, z - 2)) > 5) return false; let ok = true; this.flora?.near(x, z, 1.4, (t, d) => { if (d < (t.r + .5) ** 2) ok = false; }); return ok;
  }
  // Places round the player, the road first
  spots(n) {
    const { S, car, hero } = this, me = this.who(), foot = S.foot, v = foot ? hero.vel : car().vel, sp = Math.hypot(v.x, v.z), f = foot ? { x: Math.sin(S.cy), z: Math.cos(S.cy) } : car().fwd, l = Math.hypot(f.x, f.z) || 1, ahead = Math.min(3 + Math.sqrt(n) * .55 + (foot ? 0 : 3) + sp * 1.5, 95), cx = me.pos.x + f.x / l * ahead, cz = me.pos.z + f.z / l * ahead, w = this.world, py = me.pos.y, deck = this.level(me.pos), out = [], gap = 1.12;
    const cars = this.traffic.list.filter(c => Math.hypot(c.x - cx, c.z - cz) < 60); const taken = new Set(this.on.map(w => `${Math.round(w.p.x / .8)},${Math.round(w.p.z / .8)}`)); for (let k = 0; k < n * 14 + 60 && out.length < n * 2.6; k++) { const r = gap * .62 * Math.sqrt(k + .5), a = k * 2.39996, x = cx + Math.cos(a) * r + R(-.18, .18), z = cz + Math.sin(a) * r + R(-.18, .18), dx = x - me.pos.x, dz = z - me.pos.z, c = Math.hypot(dx, dz); if (c < (foot ? 1.7 : 3.4) || taken.has(`${Math.round(x / .8)},${Math.round(z / .8)}`) || !this.fine(x, z, deck)) continue; if (!foot || Math.hypot(car().pos.x - x, car().pos.z - z) < 30) { const q = car(), ex = x - q.pos.x, ez = z - q.pos.z; if (Math.abs(ex * q.left.x + ez * q.left.z) < q.hx + .5 && Math.abs(ex * q.fwd.x + ez * q.fwd.z) < q.zf + .6) continue; } if (cars.some(c => { const s = Math.sin(c.yaw), q = Math.cos(c.yaw), ex = x - c.x, ez = z - c.z; return Math.abs(ex * q - ez * s) < c.wid / 2 + .4 && Math.abs(ex * s + ez * q) < c.len / 2 + .5 + c.v * .6; })) continue; const road = x > 1040 ? this.city.edge(x, z) < -.4 : w.grid(w.D, x, z) < 5; out.push([x, z, r + (road || deck !== null ? 0 : 3.5)]); }
    return out.sort((a, b) => a[2] - b[2]).slice(0, n);
  }
  // Standing on a roof or a platform counts as well
  level(p) { const w = this.world, d = w.decks?.length ? w.deck(p.x, p.z, p.y + .6) : null; return d !== null && d !== undefined && p.y > w.height(p.x, p.z) + 1.5 && p.y < d + 3 ? p.y + .6 : null; }

  // ---------- here they come
  add(n) {
    const { people, cits } = this, max = this.max; if (n <= 0) return this.clear(true); const asked = n; n = Math.min(n, max); for (let over = this.count + n - max; over > 0 && this.on.length; over--) this.drop1(this.on.reduce((a, b) => this.far(b) > this.far(a) ? b : a)); const L = Object.keys(people.av).filter(k => cits.adults.includes(k)), old = cits.elders.filter(k => people.av[k]); if (L.length < 2) return this.hint('One moment, people are still arriving', 1.6);
    const at = this.spots(n), me = this.who().pos, deck = this.level(me), h0 = Math.max(me.y + 14, this.world.height(me.x, me.z) + 20); let i = 0; for (const [x, z] of at) { const y = deck === null ? this.world.height(x, z) : this.world.deck(x, z, deck), p = people.add(old.length && Math.random() < .06 ? pick(old) : L[(i * 7 + (Math.random() * 3 | 0)) % L.length], x, h0 + R(0, 10) + i * .035, z, R(0, 6.283), { clip: Math.random() < .5 ? 'excited' : 'cheer', s: R(.95, 1.05), rate: R(1.2, 1.9), hide: true }), w = { p, mode: 'stand', keep: 1, drop: 1, air: 1, clip: 'walk', nerve: 1, i: 0, j: 0, k: 0, o: 0, sp: p.A.clips.walk.speed, rate: 1, x, z, busy: 0, gy: y, vy: -R(0, 5), wait: i / at.length * Math.min(1.6, at.length * .02) }; cits.walk.push(w); this.air.push(w); i++; }
    this.count2(); this.block(); this.n += i; this.snd.whoosh?.(.5); this.hint(!i ? 'No room for people here' : asked > max ? `${asked.toLocaleString('en-US')} is more than this device can draw. Here come ${i}.` : i < n ? `There is room for ${i} here` : `${i.toLocaleString('en-US')} ${i === 1 ? 'person' : 'people'} coming down`, 2.8); return i;
  }
  far(w) { const m = this.who().pos; return Math.hypot(w.p.x - m.x, w.p.z - m.z); }
  drop1(w) { const c = this.cits, i = c.walk.indexOf(w); this.on = this.on.filter(q => q !== w); if (i >= 0) { c.walk.splice(i, 1); this.people.unrag(w.p, this.phys); this.people.remove(w.p); } }
  count2() { this.cits.extra = this.count; }
  clear(say) { const n = this.count, c = this.cits, all = new Set([...this.on, ...this.air]); for (const w of all) { if (!c.walk.includes(w)) continue; if (say && this.far(w) < 45 && !w.p.rag && Math.random() < .5) this.fx.puff({ x: w.p.x, y: w.p.y + .9, z: w.p.z }, { x: R(-.4, .4), y: R(.4, 1.4), z: R(-.4, .4) }, .3, 1.3, [.8, .8, .82], .35, R(.4, .8), .6); this.people.unrag(w.p, this.phys); this.people.remove(w.p); } c.walk = c.walk.filter(w => !all.has(w)); this.on = []; this.air = []; this.blocks = []; this.count2(); if (say) this.hint(n ? 'All gone' : 'Type a number to drop that many people', 1.8); }

  // What drivers see of the crowd: one obstacle for every four meters
  block() { const m = new Map(); for (const w of [...this.on, ...this.air]) if (!w.p.rag) { const k = Math.floor(w.x / 4) * 5000 + Math.floor(w.z / 4), b = m.get(k); if (b) { b.x += w.x; b.z += w.z; b.n++; } else m.set(k, { x: w.x, z: w.z, n: 1, r: 1.7, l: 1.9, v: 0 }); } this.blocks = [...m.values()]; for (const b of this.blocks) { b.x /= b.n; b.z /= b.n; if (b.n === 1) b.r = .5; if (b.x < 1030) { const r = this.world.road(b.x, b.z, {}); b.on = r.d < 6 ? r.link ? 2 : 1 : 0; b.s = r.s; b.off = r.off; } } }
  update(dt) {
    if (!this.on.length && !this.air.length) return; const { fx, snd, people } = this; let thud = 0;
    for (let i = this.air.length - 1; i >= 0; i--) {
      const w = this.air[i], p = w.p; if (p.rag) { w.air = 0; this.air.splice(i, 1); this.on.push(w); continue; } if ((w.wait -= dt) > 0) continue; p.hide = false; w.vy = Math.max(-34, w.vy - 19 * dt); p.y += w.vy * dt; if (p.y > w.gy) continue; p.y = w.gy; w.air = 0; this.air.splice(i, 1); this.on.push(w); people.play(p, pick(STAND), R(.85, 1.15)); p.fade = 1; const d = this.far(w); if (d < 40 && thud < 6) { thud++; const c = p.x < 1000 ? [.42, .36, .26] : [.6, .58, .55]; for (let k = 0; k < 4; k++) { const a = R(0, 6.283); fx.puff({ x: p.x + Math.sin(a) * .2, y: p.y + .06, z: p.z + Math.cos(a) * .2 }, { x: Math.sin(a) * 1.6, y: R(.1, .5), z: Math.cos(a) * 1.6 }, .12, .8, c, .22, R(.3, .6), .3); } if (thud < 3) { snd.thump(clamp(.5 - d / 60, .05, .4), .35); this.S.shake = Math.min(.5, this.S.shake + .05); } }
    }
    if ((this.tk = (this.tk || 0) - dt) > 0) return; this.tk = .5; const live = new Set(this.cits.walk); this.on = this.on.filter(w => live.has(w)); this.block(); for (const w of [...this.on]) if (this.far(w) > 190) this.drop1(w); this.count2();
  }
}
