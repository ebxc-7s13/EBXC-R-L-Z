// Money, and the ways to make it and spend it: rides, contracts, hit and run, the garage, the cinema and the park pass.
import * as THREE from 'three';
import { clamp, sent } from './lib.js';
import { ENV, CY } from './env.js';
import { AV, ST } from './citygen.js';
import { CAST } from './cast.js';
import { PASS } from './valley.js';
import { TICKET } from './cinema.js';

export const REPAIR = 75, RUSH = 120;
const R = (a, b) => a + Math.random() * (b - a), pick = a => a[Math.random() * a.length | 0], r5 = v => Math.round(v / 5) * 5;
export const cash = n => '$' + Math.round(n).toLocaleString('en-US');

const NAMES = { f: ['Mara', 'Ines', 'Joss', 'Priya', 'Lena', 'Noor', 'Tess', 'Wren'], m: ['Theo', 'Omar', 'Felix', 'Dov', 'Luca', 'Ravi', 'Hugo', 'Sam'] };
const CHAT = [['I am late for something I cannot explain.', 'Is that your best corner? No pressure.', 'Good. Great. That was a red light.'], ['My cat has an interview. Long story.', 'You drive like you know a shortcut.', 'I will tell people about this. Good things. Mostly.'], ['First day at the new job. I start in four minutes.', 'We just passed it. No, keep going. No, left.', 'If they ask, traffic was terrible.'], ['Do you take tips? I give advice. Slow down.', 'Fine. Speed up.', 'You know what, that was nearly pleasant.'], ['Somebody told me this city used to be quiet.', 'They lied.', 'Here is fine. Anywhere here is fine.']];
// People other criminals want gone. All of them are criminals, and all of them are made up.
const MARKS = [
  { name: 'Big Sal Corvo', base: 'Business_Male_04', how: 'walk', pay: 380, brief: ['Big Sal Corvo. Takes a cut from every stall in the market.', 'He walks the block after dinner. Make it his last walk.'] },
  { name: 'Lenny Two Phones', base: 'Male_Adult_01', how: 'drive', kind: 'nyx', pay: 460, brief: ['Lenny Two Phones. Sold my brother to the police. Twice.', 'He never leaves his car. So take the car first.'] },
  { name: 'Madame Vetiver', base: 'Business_Female_03', how: 'walk', pay: 420, brief: ['Madame Vetiver. Poisoner. Lovely manners.', 'She is out shopping. Do not accept a drink.'] },
  { name: 'The Accountant', base: 'Business_Male_01', how: 'drive', kind: 'sedan', pay: 520, brief: ['We call him the Accountant. He buries the numbers. Then the people.', 'Dark sedan. Drives like a man with receipts.'] },
  { name: 'Rook Delacroix', base: 'Male_Adult_11', how: 'walk', pay: 480, brief: ['Rook Delacroix. Burned down half of Northgate for the insurance.', 'He runs when he hears an engine. Run faster.'] },
];

export class Jobs {
  constructor(o) { // {world, city, side, scene, people, cits, traffic, cops, ex, save, keep, snd, fx, pop, say, hud, cars}
    Object.assign(this, o); const { city, save, scene } = this, D = city.D.dist, T = city.D; save.cash ??= 0; save.done ??= {}; this.hot = 0; this.job = null; this.t = 0; this.pt = 0; this.shown = save.cash; this.next = save.done.marks || 0; const mid = b => [(b.x0 + b.x1) / 2, (b.z0 + b.z1) / 2], g = this.gate;
    const [sx, sz] = [D.studio.cx, D.studio.cz], gd = D.garden, [px, pz] = mid(T.plaza), lot = T.lot;
    this.spots = { cinema: ['The Meridian', 1612, D.cinema.cz], studio: ['Silverlight Studios', sx, sz - 60], stunt: ['Skyline Stunt Yard', D.stunt.cx, 366], garden: ['Stillwater Garden', gd.cx, gd.b.z0 - 5], docks: ['South Shore Docks', 2008, D.docks.cz], pier: ['Halcyon Pier', 2146, 118], plaza: ['Koi Plaza', px, 118], market: ['Lantern Market', 1290, -240], neon: ['Neon Mile', 1485, -360], north: ['Northgate', 1360, 478], beach: ['Sunset Beach', 2146, -220], gate: ['the park gate', ...g.to(0, -16)] };
    /* where the cast wait, and what they want */ const S = this.stations = [], cast = (id, x, z, yaw, clip, to, extra = 0) => S.push({ id, x, z, yaw, clip, to, extra, kind: 'ride', y: null });
    cast('Cast_Vale', D.cinema.x1 + 7.6, D.cinema.cz + 20, Math.PI / 2, 'look', ['docks', 'neon', 'market'], 30); cast('Cast_Oriel', sx - 17, sz - 22, .6, 'look', ['pier', 'north', 'stunt'], 30); cast('Cast_Dusty', sx - 9, sz + 6, Math.PI / 2, 'idle', ['gate'], 120); cast('Cast_Juno', sx + 2.5, sz - 21, 2.8, 'idle', ['cinema', 'plaza', 'garden'], 30); cast('Cast_Brine', 2153, 101, -Math.PI / 2, 'wait', ['docks', 'market'], 30); cast('Cast_Quill', px + 47, pz + 38, 0, 'excited', ['gate', 'north', 'beach'], 50); cast('Cast_Moth', gd.cx + 5.4, gd.b.z0 + 2.6, Math.PI, 'look', ['cinema', 'neon', 'plaza'], 30);
    S.push({ id: 'Cast_Tallow', x: D.docks.fixer[0], z: D.docks.fixer[1], yaw: 0, clip: 'wait', kind: 'contract' });
    /* four ordinary customers at a time, at bus stops and corners */ const W = T.spots.wait.map(([x, z, yaw]) => [x, z, yaw]).filter(([x, z]) => x > 1130 && x < 2120); this.corners = W.length > 6 ? W : T.shops.slice(0, 40).map(([x, z, nx, nz]) => [x, z, Math.atan2(nx, nz)]); for (let k = 0; k < 4; k++) S.push({ kind: 'ride', free: 1, cool: 0 });
    this.garage = { x: D.garage.x - 3.4, z: D.garage.z + 5 }; this.buildGarage(lot);
    /* arrows over the heads of people with work, green to earn, amber to spend, red for a target */ const cg = new THREE.ConeGeometry(.26, .5, 4); cg.rotateX(Math.PI); this.pins = new THREE.InstancedMesh(cg, new THREE.MeshBasicMaterial(), 30); this.pins.setColorAt(0, new THREE.Color()); this.pins.count = 0; this.pins.frustumCulled = false; scene.add(this.pins); this.m = new THREE.Matrix4(); this.q = new THREE.Quaternion(); this.v = new THREE.Vector3(); this.one = new THREE.Vector3(1, 1, 1); this.up = new THREE.Vector3(0, 1, 0); this.col = { earn: new THREE.Color(.25, 2.6, .9), spend: new THREE.Color(3.2, 1.7, .25), kill: new THREE.Color(3.6, .18, .08) };
  }
  buildGarage(lot) { /* the building itself is one of the districts; keep its forecourt clear */ const P = this.traffic, x = lot.x0 + 14; P.parked = P.parked.filter(p => !(Math.abs(p.x - x) < 15 && p.z > lot.z0 - 12 && p.z < lot.z0 + 26)); const by = this.city.by; for (const t in by) if (t !== 'lamp' && t !== 'tlight') for (const [k, l] of by[t].h) by[t].h.set(k, l.filter(e => !(Math.abs(e.x - this.garage.x) < 8.5 && e.z > lot.z0 - 1 && e.z < lot.z0 + 20))); }

  /* ---------- money ---------- */
  earn(n, big, sub) { n = Math.round(n); if (n <= 0) return; this.save.cash += n; this.save.made = (this.save.made || 0) + n; this.late = 1; this.pulse = 1; if (big || sub) this.pop(big || '', sub ? `${sub}  +${cash(n)}` : `+${cash(n)}`); if (!this.save.pass && this.save.cash >= PASS && !this.save.rich) { this.save.rich = 1; setTimeout(() => this.pop('You can afford the park', 'Drive through the Narrows and stop at the gate'), 2200); } }
  spend(n) { if (this.save.cash < n) return false; this.save.cash -= n; this.pulse = -1; this.keep(); this.snd.till?.(); return true; }
  short(n) { return `You need ${cash(n)} and have ${cash(this.save.cash)}`; }

  /* ---------- hit and run ---------- */
  ran(v) { const n = r5(clamp(12 + v * 1.1, 15, 50)); this.hot += n; this.hotT = this.t; return n; }
  busted() { const fine = Math.min(200, r5(this.save.cash * .1)); const lost = this.hot; this.hot = 0; if (fine) this.save.cash -= fine; this.keep(); if (this.job) this.fail(this.job.kind === 'kill' ? 'The contract is off' : 'Your passenger left'); return fine || lost ? `Fined ${cash(fine)}${lost ? `, lost ${cash(lost)}` : ''}` : ''; }

  /* ---------- people with work ---------- */
  place(s) { // put a waiting person in the street once the player is near enough to see them
    if (s.w || s.busy) return; s.busy = true; const P = this.people; let id = s.id; if (s.free) { const l = this.cits.adults.filter(n => P.av[n]); if (l.length < 4) { s.busy = false; return; } id = pick(l); s.name = pick(NAMES[/Female/.test(id) ? 'f' : 'm']); s.chat = pick(CHAT); s.to = Object.keys(this.spots).filter(k => k !== 'gate' || Math.random() < .25); }
    P.need(id).then(A => { s.busy = false; if (!A || s.w || this.off) return; const y = this.world.height(s.x, s.z), p = P.add(id, s.x, y, s.z, s.yaw, { clip: s.clip || pick(['look', 'phone', 'wait']) }); s.w = { p, mode: 'stand', keep: 1, i: 0, j: 0, k: 0, o: 0, clip: 'walk', nerve: 1, sp: 1, rate: 1, x: s.x, z: s.z, busy: 0 }; this.cits.walk.push(s.w); });
  }
  drop(s) { if (!s.w) return; const i = this.cits.walk.indexOf(s.w); if (i >= 0) { this.cits.walk.splice(i, 1); this.people.unrag(s.w.p, this.cits.phys); this.people.remove(s.w.p); } s.w = null; }
  who(s) { return s.id ? CAST[s.id].name : s.name || 'Customer'; }
  move(s) { for (let k = 0; k < 40; k++) { const [x, z, yaw] = pick(this.corners); if (this.stations.some(o => o !== s && o.x !== undefined && Math.hypot(o.x - x, o.z - z) < 170)) continue; const d = Math.hypot(x - this.me.x, z - this.me.z); if (d < 60 || d > 420 && k < 25) continue; Object.assign(s, { x, z, yaw: yaw + (Math.random() - .5) * .5 }); return; } }

  // The nearest thing to do, as {text, do}, or null. on foot or in a vehicle.
  offer(S, car, hero) {
    const me = this.me, foot = S.foot, near = (x, z, r) => Math.hypot(x - me.x, z - me.z) < r, slow = foot || car.vel.length() < 3; if (!slow) return null;
    if (!this.save.pass && this.gate.dist < 19 && this.gate.side < 2) return this.save.cash >= PASS ? { text: `Buy the park pass, ${cash(PASS)}`, tag: 'Buy pass', do: () => this.buyPass() } : { text: this.short(PASS), tag: 'No pass', dead: 1 };
    const c = this.city.D.dist.cinema; if (foot && near(c.door[0], c.door[1], 3.2)) return { text: 'Enter the Meridian', tag: 'Enter', do: () => this.enter() }; if (!foot && near(c.door[0] + 14, c.door[1], 15)) this.nudge('Park, get out and walk in through the doors', 'cin');
    if (near(this.garage.x, this.garage.z, 5.5)) { if (foot) this.nudge('Bring a vehicle to have it repaired', 'gar'); else return this.save.cash >= REPAIR ? { text: `Repair and repaint, ${cash(REPAIR)}`, tag: 'Repair', do: () => this.repair() } : { text: this.short(REPAIR), tag: 'Garage', dead: 1 }; }
    if (this.rampAt && near(this.rampAt[0], this.rampAt[1], 9) && !S.rush && !foot && this.save.pass) return { text: 'Start a two-minute rampage', tag: 'Rampage', do: () => this.rampage() };
    const civic=this.civic?.offer(me); if(civic)return civic; if (this.job) return null; let b = null, bd = foot ? 3 : 11; for (const s of this.stations) if (s.w && !s.w.p.rag && s.w.mode === 'stand') { const d = Math.hypot(s.x - me.x, s.z - me.z); if (d < bd) { bd = d; b = s; } } if (!b) return null;
    if (b.kind === 'contract') return { text: `Talk to ${this.who(b)}`, tag: 'Talk', do: () => this.contract(b) }; if (foot) return b.id ? { text: `Talk to ${this.who(b)}`, tag: 'Talk', do: () => { this.say(this.who(b), pick(CAST[b.id].lines)); this.nudge('Come back with a car to give them a ride', 'ride' + b.id); } } : { text: 'They need a ride. Bring a car.', tag: 'Ride', dead: 1 };
    if (car.model.kind === 'bike' || car.model.kind === 'moto') return { text: 'They need a vehicle with a spare seat', tag: 'Ride', dead: 1 }; const f = b.fare ??= this.fare(b); return { text: `Give ${this.who(b)} a ride to ${f.name}, ${cash(f.pay)}`, tag: 'Pick up', do: () => this.ride(b) };
  }
  nudge(t, k) { const n = this.nudged ??= {}; if (this.t - (n[k] ?? -99) < 40) return; n[k] = this.t; this.hint(t, 3.5); }

  /* ---------- rides ---------- */
  fare(s) { let k, d = 0; for (let i = 0; i < 12; i++) { k = pick(s.to); const [, x, z] = this.spots[k]; d = this.ex.path(s.x, s.z, x, z).d; if (d > 260) break; } const [name, x, z] = this.spots[k]; return { name, x, z, d, pay: r5(40 + d * .2 + (s.extra || 0)) }; }
  ride(s) {
    const f = s.fare; s.fare = null; const p = s.w.p; this.cits.walk.splice(this.cits.walk.indexOf(s.w), 1); s.w = null; s.gone = true; this.job = { kind: 'ride', s, who: this.who(s), id: s.id, f, t: 0, par: f.d / 14 + 14, tip: Math.round(f.pay * .5 / 5) * 5, bump: 0, line: 0, next: 4, boarding: { p, t: 0, x: p.x, z: p.z } }; this.people.play(p, 'walk', 1.6); this.ex.setMark(f.x, f.z); this.ex.mark.name = f.name; this.snd.door();
  }
  bump(dv) { const j = this.job; if(j?.kind==='civic'&&j.r.type==='fragile'&&dv>3)j.cargo-=Math.min(60,(dv-3)*4); if (j?.kind === 'ride' && dv > 3) { j.tip = Math.max(0, r5(j.tip - dv * 2.5)); if (dv > 6 && this.t - (j.ouch || 0) > 6) { j.ouch = this.t; this.say(j.who, pick(['Ow. Eyes on the road.', 'That was a wall. That was clearly a wall.', 'I am taking that off the tip.'])); } } }
  /* ---------- contracts ---------- */
  contract(s) {
    const M = MARKS[this.next % MARKS.length], again = this.next >= MARKS.length ? 1.15 : 1; this.talk('Mister Tallow', M.brief, s.w?.p); let x, z; const near = this.me; for (let k = 0; k < 60; k++) { const i = 1 + Math.random() * 6 | 0, j = 1 + Math.random() * 8 | 0; x = AV[i].c; z = (ST[j].c + ST[j + 1].c) / 2; const d = Math.hypot(x - near.x, z - near.z); if (d > 330 && d < 760) break; }
    this.job = { kind: 'kill', M, who: M.name, pay: r5(M.pay * again), x, z, stage: 'find', t: 0 }; this.people.need(M.base); this.ex.setMark(x, z); this.ex.mark.name = M.name; this.snd.chime(1);
  }
  spawnMark(j) {
    const M = j.M, P = this.people; if (!P.av[M.base]) { P.need(M.base); return; } if (M.how === 'walk') { const a = AV.findIndex(a => a.c === j.x), b = ST.findIndex((s, k) => k < 10 && j.z > s.c && j.z < ST[k + 1].c), [x, z] = this.cits.corner(a, b, 0, 0), p = P.add(M.base, x, CY + .15, z + 20, 0, { clip: 'walk' }); j.w = { p, i: a, j: b, k: 2, o: 0, clip: 'walk', mode: 'walk', nerve: .95, sp: p.A.clips.walk.speed, rate: 1, x, z: z + 60, busy: 0, keep: 1, mark: 1 };[j.w.x, j.w.z] = this.cits.corner(a, b, 2, 0); this.cits.walk.push(j.w); }
    else { const rd = AV.findIndex(a => a.c === j.x), a = AV[rd], c = this.traffic.make(M.kind, 0, 0, 0, { ax: 0, rd, dir: 1, off: a.h > 10 ? 3.3 : 2.3, t: j.z - 30, col: '#1a1b20', keep: 1, mark: 1 }); [c.x, c.z] = this.traffic.lanePos(c, c.t); c.top = 15; j.c = c; } j.stage = 'hunt';
  }
  bail(c) { const j = this.job; if (!c.mark || j?.kind !== 'kill') return false; const p = this.people.add(j.M.base, c.x + Math.cos(c.yaw) * (c.wid / 2 + .5), this.world.height(c.x, c.z), c.z - Math.sin(c.yaw) * (c.wid / 2 + .5), c.yaw); const w = this.cits.loose(p, this.me.x, this.me.z, 14); w.keep = 1; w.mark = 1; w.nerve = .9; j.w = w; j.c = null; c.keep = 0; c.mark = 0; this.say(j.who, 'You are paid too little for this!'); return true; }
  // Somebody was hit by the player's car. Returns true if that was the target.
  struck(p, v) { if (this.snipe?.on) return this.snipe.struck(p); const j = this.job; for (const s of this.stations) if (s.w?.p === p) { s.w.keep = 0; s.w = null; s.cool = 60; s.gone = true; s.fare = null; } if (j?.kind !== 'kill' || j.w?.p !== p) return false; j.w.soft = false; j.w.keep = 0; j.stage = 'away'; j.w = null; this.ex.setMark(null); this.pop(j.who, 'Gone. Now lose the police'); this.cops.add(1.2); this.save.done.marks = ++this.next; return true; }

  // The target's car went up with the target in it
  gone(c) { if (this.snipe?.gone(c)) return; const j = this.job; if (j?.kind === 'kill' && j.c === c) { j.c = null; j.w = { p: c, soft: false, keep: 0 }; this.struck(c, 12); } }

  /* ---------- the person to look for, for the maps ---------- */
  get target() { const j = this.job; if(j?.kind==='civic')return j.r.steps[j.step][0]; if (j?.kind !== 'kill' || j.stage === 'away') return null; const o = j.w ? j.w.p : j.c || j; return { x: o.x, z: o.z, name: j.who }; }

  /* ---------- places that take money ---------- */
  buyPass() { if (!this.spend(PASS)) return; this.save.pass = 1; this.keep(); this.pop('Park pass', 'Welcome to Blackpine National Park'); this.snd.chime(3); this.sync?.(); }

  finish(n, big, sub) { this.earn(n, big, sub); this.keep(); this.job = null; this.snd.chime(3); }
  fail(why) { const j = this.job; if (!j) return; this.job = null; this.ex.setMark(null); if (j.boarding) this.people.remove(j.boarding.p); if (j.w) { j.w.keep = 0; } if (j.c) j.c.keep = j.c.mark = 0; if (j.s) j.s.cool = 30; if (why) this.pop('', why); }

  update(dt, S, car, hero, me, live) {
    this.me = me; this.t += dt; if(live){this.civic?.update(dt,me);if(this.job?.kind==='civic')this.civic.process(this.job,dt,me);} if (this.late && (this.late -= dt) <= 0) { this.late = 0; this.keep(); } if (!live) return; const far = (o, d) => Math.hypot(o.x - me.x, o.z - me.z) > d;
    /* waiting people come and go with distance */ if ((this.pt -= dt) < 0) { this.pt = .4; for (const s of this.stations) { if (s.cool > 0) { s.cool -= .4; continue; } if (s.gone) { if (this.job?.s === s) continue; s.gone = false; if (s.free) s.x = undefined; } if (s.free && (s.x === undefined || !s.w && far(s, 460))) { if (me.x > 900) this.move(s); if (s.x === undefined) continue; } if (s.w && !this.cits.walk.includes(s.w)) s.w = null; if (!far(s, 120)) this.place(s); else if (s.w && far(s, 150)) this.drop(s); } }
    const j = this.job; if (j?.kind === 'ride') {
      j.t += dt; const b = j.boarding; if (b) { b.t += dt; const p = b.p, tx = car.pos.x - Math.cos(Math.atan2(car.fwd.x, car.fwd.z)) * (car.hx + .5), tz = car.pos.z + Math.sin(Math.atan2(car.fwd.x, car.fwd.z)) * (car.hx + .5), d = Math.hypot(tx - p.x, tz - p.z); if (d > .5 && b.t < 4) { p.yaw = Math.atan2(tx - p.x, tz - p.z); const v = Math.min(d, 2.6 * dt); p.x += Math.sin(p.yaw) * v; p.z += Math.cos(p.yaw) * v; p.y = this.world.height(p.x, p.z); } else { this.people.remove(p); j.boarding = null; this.snd.door(); j.lines = j.id ? CAST[j.id].lines : j.s.chat; } }
      else { j.next -= dt; if (j.next < 0 && j.line < j.lines.length) { this.say(j.who, j.lines[j.line++]); j.next = 9; } }
      if (S.foot) { j.out = (j.out || 0) + dt; if (j.out > 12) return this.fail(`${j.who} found another ride`); } else j.out = 0; const d = Math.hypot(j.f.x - me.x, j.f.z - me.z); if (d < 19 && !S.foot && !b) { if (car.vel.length() < 2.6) { const k = clamp(1.6 - j.t / j.par), tip = r5(j.tip * k), p = this.people.add(j.id || pick(this.cits.adults.filter(n => this.people.av[n])), car.pos.x - car.left.x * (car.hx + .6), this.world.height(car.pos.x, car.pos.z), car.pos.z - car.left.z * (car.hx + .6), 0, {}); if (me.x > 1100) this.cits.loose(p, me.x, me.z, .1).clip = 'walk'; else setTimeout(() => this.people.remove(p), 6000); this.snd.door(); j.s.cool = j.id ? 90 : 20; this.ex.setMark(null); this.finish(j.f.pay + tip, `${j.who} made it`, tip ? `Fare ${cash(j.f.pay)}, tip ${cash(tip)}` : 'No tip'); } else this.nudge('Stop here to let them out', 'stop' + j.f.name); }
    } else if (j?.kind === 'kill') {
      j.t += dt; if (j.stage === 'find' && Math.hypot(j.x - me.x, j.z - me.z) < 150) this.spawnMark(j); if (j.stage === 'hunt') { const o = j.w ? j.w.p : j.c; if (!o || j.w && !this.cits.walk.includes(j.w) || j.c && !this.traffic.list.includes(j.c)) { j.w = j.c = null; j.stage = 'find'; j.x = AV[2 + Math.random() * 5 | 0].c; j.z = 60; return; } const d = Math.hypot(o.x - me.x, o.z - me.z); if ((j.mt = (j.mt || 0) - dt) < 0) { j.mt = .6; if (d > 45) { this.ex.setMark(o.x, o.z); this.ex.mark.name = j.who; } else if (this.ex.mark) this.ex.setMark(null); } if (d > 420) return this.fail(`${j.who} got away`); } if (j.stage === 'away') { if (this.cops.lvl === 0 && (j.wt = (j.wt || 0) + dt) > 2) this.finish(j.pay, 'Contract done', 'From Mister Tallow'); }
    }
    if (this.hot && this.cops.lvl === 0 && this.t - this.hotT > 2.5) { const n = this.hot; this.hot = 0; this.earn(n, 'Got away', 'Hit and run'); this.keep(); this.snd.chime(1); }
    this.arrows(me);
  }
  arrows(me) { let n = 0; const y = Math.sin(ENV.uClock.value * 3) * .1, put = (x, h, z, c, s = 1) => { if (n >= 30 || Math.hypot(x - me.x, z - me.z) > 170) return; this.pins.setMatrixAt(n, this.m.compose(this.v.set(x, h + y, z), this.q.setFromAxisAngle(this.up, ENV.uClock.value * 1.6), this.one.setScalar(s))); this.pins.setColorAt(n++, c); }; const j = this.job; if (!j) for (const s of this.stations) if (s.w && s.w.mode === 'stand') put(s.w.p.x, s.w.p.y + 2.35, s.w.p.z, this.col.earn); if (j?.kind === 'kill') { const o = j.w ? j.w.p : j.c; if (o) put(o.x, o.y + (j.w ? 2.4 : 2.7), o.z, this.col.kill, 1.5); } const c = this.city.D.dist.cinema; put(c.door[0] + 1, CY + 3.0, c.door[1], this.col.spend, 1.3); put(this.garage.x, CY + 3.2, this.garage.z, this.col.spend, 1.3); if (!this.save.pass) { const [x, z] = this.gate.to(-2.6, -9); put(x, this.gate.at.y + 3, z, this.col.spend, 1.3); } if (this.rampAt && this.save.pass) put(this.rampAt[0], this.rampAt[2] + 3, this.rampAt[1], this.col.earn, 1.3); this.more?.(put, this.col); this.pins.count = n; this.pins.visible = n > 0; sent(this.pins.instanceMatrix, n); if (n) this.pins.instanceColor.needsUpdate = true; }
  clear() { this.fail(); for (const s of this.stations) { s.w = null; s.busy = false; s.gone = false; s.cool = 0; if (s.free) s.x = undefined; } this.hot = 0; }

  // One line for the corner of the screen
  get status() { if(this.job?.kind==='civic')return this.civic.status(this.job); if (this.snipe?.on) return this.snipe.status; const j = this.job; if (this.cops.lvl && this.hot && (!j || j.stage !== 'away')) return [`Lose the police to keep ${cash(this.hot)}`, null]; if (!j) return null; if (j.kind === 'ride') return j.boarding ? [`${j.who} is getting in`, null] : [`Take ${j.who} to ${j.f.name}`, `${cash(j.f.pay)}${j.tip ? `, tip up to ${cash(r5(j.tip * clamp(1.6 - j.t / j.par)))}` : ''}`, clamp(1.6 - j.t / j.par)]; return j.stage === 'away' ? ['Lose the police to get paid', cash(j.pay)] : [`Find ${j.who}${j.M.how === 'drive' && !j.w ? ', in a dark ' + (j.M.kind === 'nyx' ? 'sports car' : 'sedan') : ''}`, `${cash(j.pay)}. Run ${/Female/.test(j.M.base) ? 'her' : 'him'} down or use a gun.`]; }

  /* ---------- for the big map ---------- */
  get list() {
    const D = this.city.D.dist, out = [], S = this.save; const add = (id, kind, icon, name, what, pay, x, z, go) => out.push({ id, kind, icon, name, what, pay, x, z, go: go || [x, z] });
    for (const s of this.stations) { if (s.x === undefined || s.cool > 0 || s.gone) continue; if (s.kind === 'contract') add('tallow', 'earn', 'mark', 'Contracts', 'Mister Tallow names somebody the city would not miss. Find them, run them down or shoot them, lose the police, get paid.', '$380 to $600', s.x, s.z); else if (s.id) add(s.id, 'earn', 'ride', CAST[s.id].name, `${CAST[s.id].role}. Needs a ride. Pull up beside them and stop.`, '$90 to $450', s.x, s.z); else add('ride' + this.stations.indexOf(s), 'earn', 'ride', 'Somebody needs a ride', 'Pull up beside them in a car and stop. The faster and smoother the trip, the bigger the tip.', '$60 to $300', s.x, s.z); }
    add('yard', 'earn', 'jump', 'Skyline Stunt Yard', 'Six ramps and a row of old buses. Longer jumps pay more, and jumps here pay half as much again.', '$40 to $300 a jump', D.stunt.cx, D.stunt.cz, [D.stunt.cx, 366]); if (this.rampAt) add('rampage', 'earn', 'horns', 'Rampage', S.pass ? 'Two minutes, as many animals as you can hit. Inside the park.' : 'Two minutes of mayhem inside the park. You need the park pass first.', 'Up to $800', this.rampAt[0], this.rampAt[1]);
    add('gate', 'spend', 'gate', S.pass ? 'Blackpine National Park' : 'Park pass', S.pass ? 'You have the pass. The barrier opens for you.' : 'The only way into the park. Drive through the Narrows, stop at the barrier and pay once. After that it opens for good.', S.pass ? 'Paid' : cash(PASS), this.gate.at.x, this.gate.at.z); add('cinema', 'spend', 'reel', 'The Meridian', 'Walk in, look round, take a seat. Buy a ticket to show a video of your own on the big screen.', `${cash(TICKET)} a film, free to look round`, D.cinema.x1 - 14, D.cinema.cz, [1612, D.cinema.cz]); add('garage', 'spend', 'spray', 'Cinder Garage', 'Fixes the damage, changes the paint and shakes off the police.', cash(REPAIR), this.garage.x, this.garage.z + 2, [this.garage.x, this.garage.z - 14]); return out;
  }
}
// Things that pay wherever they happen
export const ANYWHERE = [['run', 'Hit and run', 'Hit somebody, then shake off the police. Get caught and you lose it, plus a fine.', '$15 to $50 each'], ['jump', 'Jumps', 'Yellow triangles are ramps. Distance and air time both pay.', '$40 and up'], ['style', 'Driving with style', 'Near misses, long drifts, speed cameras, new places and hidden lanterns.', '$5 to $60']];
