// The life of a group. Every herd, pack and troop has a place it calls home and does things together: grazing,
// strolling to the next patch, lying down, sleeping while one stays awake, stalking, chasing and sharing a meal.
// Individual approach distance, fear and recovery are independent of herd hunts.
import { clamp, lerp, smooth } from './lib.js';
import { WATER } from './dims.js';
import { ENV } from './env.js';
const R = (a = 1, b) => b === undefined ? Math.random() * a : a + Math.random() * (b - a), TAU = Math.PI * 2, near = a => Math.atan2(Math.sin(a), Math.cos(a));
const STAND = new Set(['elephant', 'tortoise', 'hippo']); // sleeps the way it stands
const PAW = new Set(['wolf', 'bear', 'lion', 'lioness', 'cheetah', 'gorilla', 'monkey']);
export const RANGE = 32, RAGE = 0;

export class Groups {
  constructor(wild, KIND) { this.wild = wild; this.K = KIND; this.hunts = []; this.next = 8; this.rage = 0; this.t = 0; }
  reset() { this.hunts.length = 0; this.rage = 0; this.next = 8; }

  // ---------- where a group may go
  reach(s) { return s.isle ? s.r || 9 : s.hab === 'home' ? s.r || 9 : this.K[s.kind].wade || s.hab === 'lake' ? 20 : 44; }
  fits(s, x, z) { const w = this.wild.w, K = this.K[s.kind]; if (Math.abs(x) > 985 || Math.abs(z) > 985) return false; const h = w.grid(w.H, x, z); if (s.fl) return true; if (h < WATER + (K.wade ? -1.1 : .9) || h > 150 || !s.isle && w.grid(w.D, x, z) < 17) return false; if (Math.hypot(w.grid(w.H, x + 4, z) - w.grid(w.H, x - 4, z), w.grid(w.H, x, z + 4) - w.grid(w.H, x, z - 4)) / 8 > .55) return false; return s.isle || !w.fenced?.(x, z); }
  // Everybody gets a place of his own around the middle, so nobody stands in anybody else
  slots(s, how) {
    const L = s.on, n = L.length, K = this.K[s.kind]; let big = 0; for (const a of L) big = Math.max(big, a.K.L * a.size); const gap = (big * 1.55 + .8) * (how === 'sleep' ? .82 : how === 'graze' ? 1.25 : 1) * Math.min(1.3, s.wide || 1), t0 = R(TAU);
    L.forEach((a, i) => { a.gi = i; if (how === 'walk') { /* the old ones lead, two and two behind them */ const row = i + 1 >> 1; a.su = -row * gap * 1.25 + R(-.4, .4); a.sv = i ? (i % 2 ? 1 : -1) * gap * .55 + R(-.3, .3) : 0; } else { const q = gap * Math.sqrt(i + (n > 1 ? .35 : 0)), t = t0 + i * 2.4; a.su = Math.cos(t) * q + R(-.3, .3); a.sv = Math.sin(t) * q + R(-.3, .3); }
      a.wait = R(.2, how === 'sleep' ? 5 : 3); a.watch = (how === 'sleep' || how === 'rest') && n > 2 && i % 4 === 1; a.flop = how === 'sleep' && R() < (PAW.has(a.kind) ? .6 : a.kind === 'boar' || a.kind === 'horse' || a.kind === 'zebra' ? .4 : 0) ? R() < .5 ? -1 : 1 : 0; a.deep = 0; a.laze = false; a.sits = 0; a.roam = R(1, 7); a.walkT = 0; });
    /* the little ones keep close to a grown-up */ const m = L.find(a => a.size > .72 * (a.K.scale || 1)); if (m) for (const a of L) if (a !== m && a.size < .7 * (a.K.scale || 1)) { const t = R(TAU), d = (m.K.L * m.size + a.K.L * a.size) * .72 + .3; a.su = m.su + Math.cos(t) * d; a.sv = m.sv + Math.sin(t) * d; a.flop = 0; a.watch = false; }
  }
  start(s, act, first) {
    s.act = act; if (act === 'walk') { const r = this.reach(s), far = Math.hypot(s.gx - s.x, s.gz - s.z) > r; let ok = false; if (s.act2) { /* home from the water */ s.act2 = 0; s.tx = s.x; s.tz = s.z; ok = true; s.sip = 2; } for (let k = 0; k < 14 && !ok; k++) { const a = R(TAU), d = far ? R(r * .5) : r * Math.sqrt(R(.1, 1)); s.tx = s.x + Math.cos(a) * d; s.tz = s.z + Math.sin(a) * d; ok = this.fits(s, s.tx, s.tz) && Math.hypot(s.tx - s.gx, s.tz - s.gz) > Math.min(9, r * .5) && this.fits(s, (s.tx + s.gx) / 2, (s.tz + s.gz) / 2); } if (!ok) return this.start(s, 'graze'); s.hd = Math.atan2(s.tx - s.gx, s.tz - s.gz); s.at = s.sip === 2 ? Math.hypot(s.tx - s.gx, s.tz - s.gz) / (this.K[s.kind].walk * .8) + 9 : R(45, 70); } else s.at = act === 'sleep' ? R(50, 120) : act === 'rest' ? R(22, 48) : R(24, 58);
    this.slots(s, act); if (first && act !== 'walk') for (const a of s.on) { a.pos.x = s.gx + a.su; a.pos.z = s.gz + a.sv; if ((act === 'sleep' || act === 'rest') && !a.watch) { a.wait = 0; this.settle(a, act); a.lie = a.laze ? 1 : 0; a.sit = a.sits ? 1 : 0; a.fl = a.flop && a.laze ? 1 : 0; } }
  }
  dry(x, z) { const w = this.wild.w, H = (a, b) => w.grid(w.H, a, b), h = H(x, z); return Math.abs(x) < 985 && Math.abs(z) < 985 && h > WATER + .25 && h < 150 && Math.hypot(H(x + 4, z) - H(x - 4, z), H(x, z + 4) - H(x, z - 4)) / 8 < .8 && !w.fenced?.(x, z); }
  /* the nearest place to drink: a bit of level bank by the lake or a pond. Looked for once */ shore(s) {
    if (s.wat !== undefined) return s.wat; s.wat = null; const w = this.wild.w, H = (x, z) => w.grid(w.H, x, z); if (s.isle || s.fl || s.hab === 'home' || this.K[s.kind].wade) return null; for (let d = 12; d < 235 && !s.wat; d += 7) for (let k = 0, m = Math.ceil(d / 4); k < m; k++) { const a = k / m * TAU + d, x = s.x + Math.cos(a) * d, z = s.z + Math.sin(a) * d, h = H(x, z); if (h < WATER + .35 || h > WATER + 1.5 || w.grid(w.D, x, z) < 12 || !this.dry(x, z)) continue; let q = null; for (let j = 0; j < 8 && q === null; j++) if (H(x + Math.cos(j * .785) * 5, z + Math.sin(j * .785) * 5) < WATER - .1) q = j * .785; if (q === null) continue; let ok = true; for (let t = .1; t < .97 && ok; t += .09) ok = this.dry(s.x + (x - s.x) * t, s.z + (z - s.z) * t); if (ok) { s.wat = [x, z, Math.atan2(Math.cos(q), Math.sin(q))]; break; } } return s.wat;
  }
  /* early in the morning, and again before the evening, they go down to the water */ thirsty(s) { const S = this.wild.sky, h = S?.hour ?? 12, k = (h > 5.4 && h < 9 ? 1 : h > 16.6 && h < 20.4 ? 2 : 0) + (S?.date ?? 0) * 3; if (k % 3 === 0 || s.drank === k || this.K[s.kind].hunter && R() < .5) return false; if (!this.shore(s)) { s.drank = k; return false; } s.drank = k; s.act = 'walk'; s.tx = s.wat[0]; s.tz = s.wat[1]; const d = Math.hypot(s.tx - s.gx, s.tz - s.gz); s.hd = Math.atan2(s.tx - s.gx, s.tz - s.gz); s.at = d / (this.K[s.kind].walk * .8) + 14; s.sip = 1; this.slots(s, 'walk'); return true; }
  drink(s) { s.sip = 0; s.act = 'drink'; s.at = R(24, 42); this.slots(s, 'graze'); const f = s.wat[2], c = Math.cos(f), i = Math.sin(f), L = s.on, g = 1 + Math.max(...L.map(a => a.K.W * a.size)) * 2.6; L.forEach((a, k) => { const o = (k - (L.length - 1) / 2) * g; a.su = c * o + i * 2.2; a.sv = -i * o + c * 2.2; a.face = f; a.wait = R(0, 4); a.walkT = 0; }); }
  choose(s, first) { // what now? Grazers sleep at night, hunters by day
    if (!first && this.thirsty(s)) return; const n = ENV.uNight.value, H = this.K[s.kind].hunter, u = R(), p = H ? [lerp(.44, .18, n), lerp(.26, .24, n), 0] : [lerp(.15, .60, n), lerp(.17, .10, n), lerp(.44, .22, n)]; let a = u < p[0] ? 'sleep' : u < p[0] + p[1] ? 'rest' : u < p[0] + p[1] + p[2] ? 'graze' : 'walk'; if (a === s.act) a = a === 'walk' ? H ? 'rest' : 'graze' : 'walk'; if (!first && Math.hypot(s.gx - s.x, s.gz - s.z) > this.reach(s) * 1.15) { if (s.act === 'drink') s.act2 = 1; a = 'walk'; } if (s.kind === 'croc') a = 'rest'; this.start(s, a, first);
  }
  arrive(s) { s.gx = s.x; s.gz = s.z; s.act = ''; s.hunt = null; this.choose(s, true); }
  settle(a, act) { if (a.K.sitty && act === 'rest' && R() < a.K.sitty) { a.sits = 1; return; } if (STAND.has(a.kind) && !(a.kind === 'hippo' && a.pos.y > WATER)) { a.deep = act === 'sleep' ? 1 : 0; return; } a.laze = true; a.deep = act === 'sleep' ? 1 : R() < .3 ? 1 : 0; if (act !== 'sleep') a.flop = 0; }

  update(dt, me, near, cam, fwd) {
    const W = this.wild; this.t += dt; this.rage = 0;
    if ((this.next -= dt) < 0) { this.next = R(6, 13); this.plan(cam, fwd); }
    for (const s of W.sites) { if (!s.on || !s.act || !s.on.length || s.kind === 'croc') continue; if (s.hunt || s.prey) continue; if (s.act === 'walk') { let q = 0, n = 0; for (const a of s.on) if (!a.dead && a.state === 'graze') { const c = Math.cos(s.hd), i = Math.sin(s.hd); q += Math.hypot(s.gx + i * a.su + c * a.sv - a.pos.x, s.gz + c * a.su - i * a.sv - a.pos.z); n++; } const k = this.K[s.kind].walk * .88 * (n ? 1 - smooth(2.2, 6, q / n) : 1), d = Math.hypot(s.tx - s.gx, s.tz - s.gz); const x = s.gx + Math.sin(s.hd) * k * dt, z = s.gz + Math.cos(s.hd) * k * dt; if (d < 1 && s.sip === 1) { this.drink(s); continue; } if (d < 1 || !(s.sip ? this.dry(x, z) : this.fits(s, x, z))) s.at = s.sip = 0; else { s.gx = x; s.gz = z; } } if ((s.at -= dt) < 0) this.choose(s); }
    for (let i = this.hunts.length; i--;) if (!this.hunt(this.hunts[i], dt)) this.end(this.hunts.splice(i, 1)[0]);
  }
  flee(a, x, z, shot) {
    const heavy = a.K.mass > 550, agile = /hare|gazelle|monkey|ibex|springbok|chamois/.test(a.sort);
    Object.assign(a, { state: 'flee', until: R(3, 6) + (shot ? 5 : 0),
      fd: Math.atan2(a.pos.x - x, a.pos.z - z) + R(-.55,.55),
      fear: 1, laze:false, sits:0, deep:0, down:0, freeze:0, react:undefined,
      pace: a.temper * (heavy ? .64 : agile ? 1.07 : .92) });
  }
  alarm(victim, origin) {
    for (const a of this.wild.live) {
      if (a.dead || !a.active || a.ranch || a.K.dog) continue;
      const together = victim.site && a.site === victim.site;
      if (!together && Math.hypot(a.pos.x-victim.pos.x,a.pos.z-victim.pos.z) > (a.K.hunter ? 14 : 38)) continue;
      if (a.K.croc) { a.dash=0; a.prey=null; a.bask=0; a.cool=18; a.retreat=7; continue; }
      this.flee(a, origin.x, origin.z, true);
    }
  }
  roused(a, dt, me, d) {
    const K = a.K, radius = (K.dare || 18) * a.temper * (me.fast ? .7 : .42);
    a.restUntil ??= 0;
    if (a.state === 'charge' && (!me.foot || d > radius*1.8 || this.t > a.giveUp || a.retreat > 0)) {
      this.calm(a); a.restUntil = this.t + R(12,26);
    }
    if (!me.foot || a.ranch || K.dog || a.state === 'hunt' || a.state === 'flee' || a.eat > 0 || a.retreat > 0) return false;
    if (!K.hunter || a.size < .76*(K.scale || 1)) {
      const limit = Math.min(38, (K.see || 32) * (me.fast ? .72 : me.v > 3 ? .39 : .16)) * a.temper;
      if (d < limit && a.state === 'graze' && a.sort !== 'tortoise') this.flee(a,me.x,me.z,false);
      return false;
    }
    if (K.croc && this.wild.w.grid(this.wild.w.H, me.x, me.z) > WATER + 3.4) { if(a.state==='charge') this.calm(a); return false; }
    if (a.state === 'charge') return true;
    if (d > radius || this.t < a.restUntil || Math.abs(me.y-a.pos.y)>3 || a.site?.hunt) { a.react=undefined; return false; }
    a.giveUp = this.t + (K.croc ? 3 : a.sort==='cheetah' ? 5 : 8)*a.temper;
    a.react = (a.react ?? R(.1, .7)) - dt; if (a.react > 0) return false; a.react = undefined; a.state = 'charge'; a.prey = null; a.eat = 0; a.laze = false; a.sits = 0; a.deep = 0; a.bask = 0; a.freeze = 0; a.down = 0; a.bitT = R(.1, .5); this.wild.hooks.cry(a); return true;
  }
  calm(a) { a.state = 'graze'; a.react = undefined; a.fd = null; a.done = true; a.roam = R(1, 4); a.alert = 0; const s = a.site; if (s?.on && s.act && !s.hunt && s.act !== 'walk') { let x = 0, z = 0, n = 0; for (const b of s.on) if (!b.dead) { x += b.pos.x; z += b.pos.z; n++; } if (n && Math.hypot(x / n - s.gx, z / n - s.gz) > 8) { s.gx = x / n; s.gz = z / n; s.act = ''; this.start(s, 'walk'); } } }

  // ---------- hunting: a stalk, a chase, and a meal or an empty stomach
  plan(cam, fwd) {
    if (this.hunts.length > 1) return; const W = this.wild, L = W.sites, hun = L.filter(s => s.on?.length && !s.hunt && s.kind !== 'croc' && !s.isle && s.hab !== 'home' && !(s.hc > this.t) && Math.hypot(s.gx - s.x, s.gz - s.z) < 110 && (this.K[s.kind].hunter || s.kind === 'fox' || s.kind === 'snowfox') && !(s.act === 'sleep' && R() < .5) && s.on.some(a => !a.dead && a.state === 'graze' && a.size > .75 * (a.K.scale || 1))); if (!hun.length) return; let best = null, bq = 1e9;
    for (const h of hun) { const Kh = this.K[h.kind], small = !Kh.hunter || Kh.mass < 15; for (const p of L) { if (p === h || !p.on?.length || p.prey || p.hunt || p.isle || p.hab === 'home' || p.hc > this.t || Math.hypot(p.gx - p.x, p.gz - p.z) > 110) continue; const Kp = this.K[p.kind]; if (Kp.hunter || /^(fox|snowfox|boar|monkey)$/.test(p.kind) || Kp.croc || Kp.wade || Kp.mesh === 'tortoise' || Kp.mesh === 'gorilla' || Kp.mass > (small ? 12 : Kh.mass > 100 ? 760 : 330) || (Kp.scale || 1) ** 3 * Kp.mass > (Kh.mass > 100 ? 900 : 380)) continue; const d = Math.hypot(h.gx - p.gx, h.gz - p.gz); if (d > 210) continue; const ex = p.gx - cam.x, ez = p.gz - cam.z, ed = Math.hypot(ex, ez), q = d * .5 + ed * .6 + (ex * fwd.x + ez * fwd.z > ed * .5 ? 0 : 60) + R(90); if (q < bq && !W.w.fenced?.(p.gx, p.gz)) { bq = q; best = [h, p]; } } }
    if (!best) return; const [h, p] = best, prey = p.on.filter(a => !a.dead && a.state === 'graze' && !a.K.hunter && a.K.mass <= (this.K[h.kind].mass > 100 ? 760 : this.K[h.kind].hunter && this.K[h.kind].mass>=15 ? 330 : 12)); if (!prey.length) return; /* the small and the slow */ prey.sort((a, b) => a.size / (a.K.scale || 1) * R(.8, 1.2) - b.size / (b.K.scale || 1) * R(.8, 1.2)); const H = { h, p, a: prey[0], st: 'stalk', t: R(20, 28) + Math.hypot(h.gx - p.gx, h.gz - p.gz) / 2.4, win: R() < .58 }; h.hunt = p.prey = H; for (const a of h.on) if (!a.dead && a.state === 'graze' && a.size > .75 * (a.K.scale || 1)) { a.state = 'hunt'; a.laze = false; a.sits = 0; a.deep = 0; a.down = 0; } this.hunts.push(H);
  }
  hunt(H, dt) {
    const { h, p } = H, W = this.wild; if (!h.on || !p.on || !h.on.length || !H.a.active || H.a.site !== p) return false; const P = H.a, M = h.on.filter(a => !a.dead && a.state === 'hunt'); if (!M.length) return false; H.t -= dt; let mx = 0, mz = 0, bd = 1e9; for (const a of M) { mx += a.pos.x; mz += a.pos.z; bd = Math.min(bd, Math.hypot(a.pos.x - P.center.x, a.pos.z - P.center.z)); } mx /= M.length; mz /= M.length; h.gx = mx; h.gz = mz;
    if (H.st === 'stalk') { if (P.dead || !P.active || H.t < 0) return false; const a0 = Math.atan2(mx - P.pos.x, mz - P.pos.z); M.forEach((a, i) => { const t = a0 + (i - (M.length - 1) / 2) * Math.min(.5, 1.9 / M.length), d = Math.max(5, bd - 9); a.hx = P.pos.x + Math.sin(t) * d; a.hz = P.pos.z + Math.cos(t) * d; a.low = 1; a.pace = this.K[h.kind].walk * (bd > 60 ? 2.6 : bd > 38 ? 1.5 : .95); });
      if (bd < (this.K[h.kind].run > 18 ? 30 : 17)) { H.st = 'chase'; H.t = R(9, 13); const f = Math.atan2(p.gx - mx, p.gz - mz) + R(-.3, .3); p.fd = f; for (const a of p.on) if (!a.dead && a.state === 'graze') { a.state = 'flee'; a.until = R(8, 12); a.fd = f + R(-.12, .12); a.fear = 1; a.laze = false; a.sits = 0; a.deep = 0; a.pace = a === P ? H.win ? .74 : 1.05 : 1; } if (P.far < 130) W.hooks.cry(M[0]); } return true; }
    if (H.st === 'chase') { if (!P.active || H.t < 0 || P.dead && H.by !== 1) return false; for (const a of M) { const d = Math.hypot(P.center.x - a.pos.x, P.center.z - a.pos.z), t = clamp(d / 24, 0, .8); const pack = /^(wolf|whitewolf|dhole|hyena|lion|lioness)$/.test(a.sort);
      const side = pack && M.length>1 && d>6 ? (M.indexOf(a)-(M.length-1)*.5)*Math.min(.45,d*.02) : 0;
      const lead = a.sort==='cheetah' ? t*1.35 : t;
      a.hx = P.center.x + P.vel.x*lead - P.vel.z*side;
      a.hz = P.center.z + P.vel.z*lead + P.vel.x*side;
      a.low=0; a.pace=a.K.run*a.temper*(a.sort==='cheetah' && H.t<4 ? .58 : H.win ? 1.06 : .97); if (d < 1.15 * a.size + P.K.L * P.size * .55 && !P.dead) { const v = { x: (P.center.x - a.pos.x) / d, y: 0, z: (P.center.z - a.pos.z) / d }; H.by = 1; W.fell(P, v); if (a.far < 130) W.hooks.cry(a); H.st = 'feed'; H.t = R(45, 80); h.on.forEach((b, i) => { b.gi = i; b.ring = i / h.on.length * TAU + R(-.2, .2); }); } } let x = 0, z = 0, n = 0; for (const a of p.on) if (!a.dead) { x += a.pos.x; z += a.pos.z; n++; } if (n) { p.gx = x / n; p.gz = z / n; } return true; }
    /* the meal: everyone finds a place around it */ if (!P.dead || H.t < 0 || !P.active) return false; for (const a of h.on) if (!a.dead && a.state === 'graze') a.state = 'hunt'; for (const a of M) { const r = P.K.L * P.size * .5 + a.K.nose[2] * a.size * .92; a.hx = P.center.x + Math.sin(a.ring ??= R(TAU)) * r; a.hz = P.center.z + Math.cos(a.ring) * r; a.low = 0; a.pace = a.K.walk * 1.6; const d = Math.hypot(a.hx - a.pos.x, a.hz - a.pos.z); if (d < .5) { a.eat = 1; a.pace = 0; a.hx = P.center.x; a.hz = P.center.z; } } return true;
  }
  end(H) { const { h, p } = H; h.hc = this.t + R(70, 140); p.hc = this.t + R(60, 120); h.hunt = null; p.prey = null; for (const s of [h, p]) { if (!s.on) continue; let x = 0, z = 0, n = 0; for (const a of s.on) { a.low = 0; if(a.state!=='flee') a.pace = undefined; a.ring = undefined; if (a.dead) continue; if (a.state === 'hunt') a.state = 'graze'; x += a.pos.x; z += a.pos.z; n++; } if (!n) continue; s.gx = x / n; s.gz = z / n; s.act = ''; if (this.rage <= 0) this.start(s, s === h ? H.st === 'feed' ? 'sleep' : 'rest' : 'graze'); else s.act = 'graze'; } }

  // ---------- what one animal does while its group does something: [speed, direction]
  member(a, dt, me, d) {
    const s = a.site, K = a.K, w = s.act === 'walk'; let sx = s.gx + a.su, sz = s.gz + a.sv; if (w) { const c = Math.cos(s.hd), i = Math.sin(s.hd); sx = s.gx + i * a.su + c * a.sv; sz = s.gz + c * a.su - i * a.sv; } const ex = sx - a.pos.x, ez = sz - a.pos.z, e = Math.hypot(ex, ez), to = Math.atan2(ex, ez); a.alert = Math.max(0, a.alert - dt * .25);
    let want = 0, tgt = a.face; if (w) { a.down = 0; a.laze = false; a.sits = 0; a.deep = 0; if (a.lie > .12 || a.sit > .2) return [0, a.yaw]; want = K.walk * clamp(.5 + e * .28, 0, e > 7 ? 2.4 : 1.5); if (e < .35) want = 0; tgt = e > .8 ? to : s.hd; }
    else if (s.act === 'sleep' || s.act === 'rest') { if (e > 2.4 && !a.laze && !a.sits && !a.deep) { if (a.lie > .12) return [0, a.yaw]; a.down = 0; want = K.walk * .8; tgt = to; } else if ((a.wait -= dt) < 0 && !a.watch) { if (!a.laze && !a.sits && !a.deep) this.settle(a, s.act); a.down = 0; } else { /* the one that stays awake looks around */ a.down = 0; a.alert = .7; if ((a.gt = (a.gt || 0) - dt) < 0) { a.gt = R(2, 6); a.lookT = R(-1.1, 1.1); } a.look = lerp(a.look || 0, a.lookT || 0, 1 - Math.exp(-1.6 * dt)); } }
    else if (s.act === 'drink') { a.laze = false; a.sits = 0; a.deep = 0; if (a.lie > .12) return [0, a.yaw]; const f = s.wat?.[2] ?? a.yaw; if (e > .7) { a.down = 0; want = K.walk * .9; tgt = to; } else { tgt = f; if (Math.abs(near(f - a.yaw)) > .25) want = .12; else { a.wait -= dt; a.down = a.wait < 0 ? 1 : 0; if (a.wait < -9) { a.wait = R(1.5, 4); a.alert = .8; } } } }
    else { /* grazing, a few steps at a time */ a.laze = false; a.sits = 0; a.deep = 0; if (a.lie > .12) return [0, a.yaw]; a.roam -= dt; if (e > 8) { a.walkT = 1; a.face = to; } if (a.walkT > 0) { a.walkT -= dt; want = K.walk * (e > 14 ? 1.7 : .7); if (e > 8) a.down = 0; tgt = a.face; } else if (a.roam <= 0) { a.roam = R(5, 17); a.down = R() < .8 ? 1 : 0; if (K.sitty && R() < K.sitty * .6) { a.sits = 1; a.down = 0; a.roam = R(9, 20); } else if (e > 2.2 || R() < .6) { a.walkT = R(1, 2.8); a.face = Math.atan2(ex + R(-2.5, 2.5), ez + R(-2.5, 2.5)); } } }
    /* lost behind a fence or a pond, and nobody near enough to see: back to the others */ if (e > 9) { a.stk = (a.stk || 0) + dt; if (a.stk > 25 && a.far > 100) { a.pos.x = sx; a.pos.z = sz; a.stk = 0; } } else a.stk = 0;
    /* somebody is standing in the way: walk around him, as around a tree */ if (want > 0 && me.foot && d < 2.2 + K.L * a.size) { const t = Math.atan2(me.x - a.pos.x, me.z - a.pos.z), q = near(t - tgt); if (Math.abs(q) < 1.0) tgt = t - Math.sign(q || 1) * 1.15; } return [want, tgt];
  }
  // Bodies do not walk through each other, and nobody walks through them
  apart(dt, me) {
    const L = this.A ??= []; L.length = 0; for (const a of this.wild.live) if (!a.dead && !a.K.dog && !a.carry && a.far < 150 && !a.fl) { a.br = a.K.L * a.size * .55 + a.K.W * a.size * .5; L.push(a); } const k = Math.min(1, dt * 7); for (let i = 0; i < L.length; i++) { const a = L[i]; for (let j = i + 1; j < L.length; j++) { const b = L[j], x = b.pos.x - a.pos.x, z = b.pos.z - a.pos.z, r = a.br + b.br; if (x > r || x < -r || z > r || z < -r) continue; const d = Math.hypot(x, z); if (d >= r || a.spd < .05 && b.spd < .05) continue; const rush = a.state === 'charge' && b.state === 'charge'; if (rush) { /* whoever comes second waits, or goes around the others to find a gap */ const c = a.far > b.far ? a : b, o = c === a ? b : a, h = Math.min(1, (r - d) / r * 2.8); if (h > (c.block || 0)) { c.block = h; c.bs = (c.pos.x - me.x) * (o.pos.z - me.z) > (c.pos.z - me.z) * (o.pos.x - me.x) ? -1 : 1; } } const f = (r - d) * (rush ? Math.min(1, k * 2.2) : k) / Math.max(d, .05), m = a.K.mass * a.size ** 3, n = b.K.mass * b.size ** 3, u = n / (m + n); if (!(a.lie > .3)) { a.pos.x -= x * f * u; a.pos.z -= z * f * u; } if (!(b.lie > .3)) { b.pos.x += x * f * (1 - u); b.pos.z += z * f * (1 - u); } } }
    if (me.foot && me.nudge) for (const a of L) { if (a.far > 7) continue; const p = a.P[a.id.pelvis], c = a.P[a.id.neck] || a.P[a.id.chest]; if (!p || Math.abs(me.y + .9 - (p.y + c.y) / 2) > 1.4 + a.K.r[1] * a.size) continue; const ux = c.x - p.x, uz = c.z - p.z, t = clamp(((me.x - p.x) * ux + (me.z - p.z) * uz) / Math.max(.01, ux * ux + uz * uz), -.15, 1.1), x = me.x - p.x - ux * t, z = me.z - p.z - uz * t, D = Math.hypot(x, z), r = a.K.r[1] * a.size + .24; if (D < r && D > .001) me.nudge(x / D * (r - D), z / D * (r - D)); }
  }
}
