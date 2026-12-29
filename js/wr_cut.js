// The cutting table. Every piece is cut from the wearer's own body, so one pattern fits a six-year-old and a grandfather.
import { PI, TAU, RAD, clamp, lerp, ss, wrap, noise, curve } from './wr_math.js';

const TILE = .25; // one texture tile = 25 cm of cloth
const LAYER = { under: .004, base: .008, mid: .014, outer: .024, over: .034 };

export class Tailor {
  constructor(body, head, slot, q) { this.B = body; this.H = head; this.slot = slot; this.q = q; this.s = body.s; this.Y = body.y; this.lift = 0; this.pitch = 0; this.cover = []; }
  n(v, m = 4) { return Math.max(m, Math.round(v * this.q)); }
  /** Named heights: 'waist', 'hip', 'crotch', 'knee'... or [a,b,t] between two of them */
  h(k) { if (typeof k === 'number') return k; if (Array.isArray(k)) return lerp(this.h(k[0]), this.h(k[1]), k[2]); const Y = this.Y; return { floor: .02 * this.s, navel: lerp(Y.waist, Y.hip, .3), mid: lerp(Y.hip, Y.knee, .5), calf: lerp(Y.knee, Y.ankle, .5), belt: lerp(Y.waist, Y.hip, .28), seat: lerp(Y.hip, Y.crotch, .8), tunic: lerp(Y.hip, Y.knee, .38) }[k] ?? Y[k]; }
  /** Point on the torso at angle th and height y, off metres above the skin */
  on(th, y, off = 0, hang = 0) {
    const B = this.B, cz = B.cz(y), r = B.torsoR(th, y, hang), x = Math.sin(th) * r, z = cz + Math.cos(th) * r;
    if (y < B.y.arm) return [Math.sin(th) * (r + off), y, cz + Math.cos(th) * (r + off)];
    const e = .012, up = (B.torsoR(th, y + e, hang) - B.torsoR(th, y - e, hang)) / (2 * e), l = Math.hypot(1, up), k = ss(B.y.arm, B.y.sh, y), ny = -up / l * k, nr = lerp(1, 1 / l, k);
    return [x + Math.sin(th) * nr * off, y + ny * off, z + Math.cos(th) * nr * off];
  }
  /** Outermost cloth so far at (th, y), so later layers sit on top of it */
  outline(th, y, hang = 0) { const B = this.B, Y = this.Y, C = this.ctx; let r = B.torsoR(th, y, hang); if (y < Y.crotch) r = Math.max(r, B.hullR(th, y)); if (this.sk && y < this.sk.yT) r = Math.max(r, this.sk.R(th, y)); if (C?.bottomR && y < C.bottomTop) r = Math.max(r, C.bottomR(th, y)); const L = this.last; if (L?.P && y > L.y0 && y < Y.arm) r = Math.max(r, (y < Y.crotch ? Math.max(B.hullR(th, y), B.torsoR(th, Y.crotch, L.hang)) : B.torsoR(th, y, L.hang)) + L.ease(y)); return r; }
  collarY(th, type, depth = 1) { // neckline height at each angle, shaped by sideways distance so V, scoop and square read true
    const Y = this.Y, g = Y.chin - Y.sh, a = Math.abs(wrap(th)), d = Y.sh - Y.chest, B = this.B;
    const [front, side, back, shape] = { crew: [g * .30, .62, .66, 2], scoop: [-d * .42 * depth, .40, .52, 3], v: [-d * .74 * depth, .52, .64, 1.05], boat: [g * .20, .36, .50, 3], square: [-d * .30 * depth, .40, .50, 12], high: [g * .62, .68, .70, 2], shirt: [g * .26, .62, .68, 1.4] }[type] || [g * .3, .6, .66, 2];
    const yf = Y.sh + front, ys = Y.sh + side * g, yb = Y.sh + back * g; if (a > PI / 2) return lerp(ys, yb, ss(PI / 2, PI, a));
    const xs = B.torsoR(PI / 2, ys); let y = lerp(yf, ys, a / (PI / 2)); for (let i = 0; i < 9; i++) y = lerp(y, lerp(yf, ys, Math.pow(clamp(Math.sin(a) * B.torsoR(a, y) / xs, 0, 1), shape)), .6); return y;
  }
  /** Tube round the trunk from hem to neckline. gap(y) opens the front. */
  trunk({ hem, neck = 'crew', depth, top, ease = LAYER.base, hang = .5, flare = 0, gap, slot = 'main', rows = 34, fold = 1, hemFn, over = 1 }) {
    const C = this.ctx; if (C && this.layer === 'outer') { hang = Math.max(hang, C.topHang || 0); ease = Math.max(ease, (C.topEase || 0) + .009); flare = Math.max(flare, (C.topFlare || 0) + .004 * this.s); } else if (C) { C.topHang = Math.max(C.topHang || 0, hang); C.topEase = Math.max(C.topEase || 0, ease); C.topFlare = Math.max(C.topFlare || 0, flare); }
    const Y = this.Y, y0 = this.h(hem), T = th => top !== undefined ? (typeof top === 'function' ? top(th) : this.h(top)) : this.collarY(th, neck, depth), B = this.B, s = this.s;
    const nu = this.n(56, 20), nv = this.n(rows, 10), N = Math.max(2, Math.round(TAU * B.torsoR(1.57, Y.waist) * .9 / TILE)), f = y => {
      const k = ss(Y.chest, Y.waist, y); return ease + flare * Math.pow(clamp((Y.chest - y) / (Y.chest - Y.crotch), 0, 2.2), 1.3) + k * 0;
    };
    const lifted = (p, th, y) => { if (!over || slot === 'under' || !C?.bottomR || y > C.bottomTop) return p; const cz = y < Y.crotch ? 0 : B.cz(y), r = Math.hypot(p[0], p[2] - cz), m = C.bottomR(th, y) + (this.layer === 'outer' ? .016 : .007); return r < m ? [Math.sin(th) * m, y, cz + Math.cos(th) * m] : p; };
    const P = (u, v) => {
      let th = u * TAU - PI; const yT = T(th), w = 1 - Math.pow(1 - v, 1.35), y = lerp(y0 + (hemFn ? hemFn(th) * s : 0), yT, w);
      if (gap) { const g = gap(y) / Math.max(.05, B.torsoR(0, y)); th = Math.sign(th) * lerp(g, PI, Math.abs(th) / PI); if (u === .5) th = g; }
      const wr = fold * .0035 * s * ss(Y.crotch - .1, Y.waist, y) * ss(Y.sh, Y.arm, y) * Math.sin(y / s * 62 + Math.sin(th * 3) * 1.8) * ss(.6, 1.6, Math.abs(wrap(th)));
      let p;
      if (y < Y.crotch - .01 * s) { const r = Math.max(B.hullR(th, y), B.torsoR(th, Y.crotch, hang)) + f(y) + wr; p = [Math.sin(th) * r, y, Math.cos(th) * r]; } else p = this.on(th, y, f(y) + wr, hang);
      p = lifted(p, th, y);
      return { p, uv: [u * N, (y - Y.crotch) / TILE], mode: y < Y.hip ? 'skirt' : 'torso' };
    };
    const g = this.slot(slot);
    if (gap) for (const S of [-1, 1]) g.grid(nu / 2 | 0, nv, (u, v) => { // two halves, so the opening stays open
      const th0 = S * lerp(0, PI, u), yT = T(th0), w = 1 - Math.pow(1 - v, 1.35), y = lerp(y0 + (hemFn ? hemFn(th0) * s : 0), yT, w), gg = gap(y) / Math.max(.05, B.torsoR(0, y, hang)), th = S * lerp(gg, PI, u);
      let p; if (y < Y.crotch - .01 * s) { const r = Math.max(B.hullR(th, y), B.torsoR(th, Y.crotch, hang)) + f(y); p = [Math.sin(th) * r, y, Math.cos(th) * r]; } else p = this.on(th, y, f(y), hang);
      p = lifted(p, th, y);
      return { p, uv: [S * u * N / 2, (y - Y.crotch) / TILE], mode: y < Y.hip ? 'skirt' : 'torso' };
    }, { flip: S < 0 }); else g.grid(nu, nv, P, { closed: true });
    this.cover.push(['torso', y0 + .02 * s, th => T(th) - .012 * s, gap]);
    this.last = { P, T, y0, ease: f, hang, gap, slot }; return this.last;
  }
  /** Rolled edge: gives cloth visible thickness */
  edge(pts, r = .0035, slot = 'main', mode = 'torso', closed = true) { this.slot(slot).tube(pts, r * this.s, { seg: 5, mode, closed, cap: !closed }); }
  neckBand({ slot = 'trim', r = .0055, out = 0 } = {}) { const L = this.last, n = this.n(40, 16), P = []; for (let i = 0; i < n; i++) { const th = i / n * TAU; P.push(this.on(th, L.T(th), L.ease(L.T(th)) - .001 + out, L.hang)); } this.edge(P, r, slot); }
  hemBand({ slot = 'main', r = .0035, rib = 0 } = {}) { const L = this.last, n = this.n(44, 18), P = []; for (let i = 0; i < n; i++) P.push(L.P(i / n, 0).p); this.edge(P, r, slot, L.y0 < this.Y.hip ? 'skirt' : 'torso'); }
  /** Rib waistband on jumpers and jackets */
  rib(slot = 'trim', h = .055, y = this.last.y0) { const L = this.last, s = this.s; this.slot(slot).grid(this.n(80, 24), 4, (u, v) => { const th = u * TAU - PI, yy = y - .012 * s + v * h * s, w = Math.sin(v * PI); if (L.gap && Math.abs(th) < L.gap(yy) / this.B.torsoR(0, yy)) return { p: this.on(Math.sign(th || 1) * L.gap(yy) / this.B.torsoR(0, yy), yy, L.ease(yy) + .002) }; return { p: this.on(th, yy, L.ease(yy) + .0045 + w * .005 * s + .0012 * Math.sin(u * TAU * 60), L.hang * .8), uv: [u * 5, v * .3] }; }, { closed: true, keep: L.gap ? (i) => { const n = this.n(80, 24), th = Math.abs((i + .5) / n * TAU - PI); return th > L.gap(y) / this.B.torsoR(0, y); } : undefined }); }
  /** Sleeves. len 1 = wrist. bell drops the underside; puff swells the head */
  sleeves({ len = .3, ease = LAYER.base, end, bell = 0, puff = 0, slot = 'main', cuff, cuffSlot = 'trim', start = -.052, only }) {
    if (this.layer === 'top' && this.ctx?.sleeved) { ease = Math.min(ease, .011); end = Math.min(end ?? ease, .009); bell = puff = 0; if (cuff) cuff = Math.min(cuff, .02); } // slim down under a jacket
    const B = this.B, s = this.s, L = B.wristX - B.shX, x0 = B.shX + start * s, x1 = B.shX + L * len, e1 = end ?? ease, N = 1;
    for (const S of only ? [only] : [-1, 1]) {
      const at = (x, a, extra = 0) => {
        const t = clamp((x - x0) / (x1 - x0), 0, 1), tt = (x - B.shX) / L, w = Math.sin(x / s * 70 + Math.cos(a) * 2) * .0028 * s * ss(0, .3, t) * (len > .6 ? ss(1, .5, Math.abs(tt - .52) * 1.4) : .3);
        const pf = puff * Math.pow(Math.sin(PI * clamp(t * .92 + .04, 0, 1)), .7), r = (B.armProf(tt) + lerp(ease, e1, Math.pow(t, 1.3)) + w + pf + extra) * (x < B.shX ? lerp(.66, 1, ss(-.052, -.004, (x - B.shX) / s)) : 1), c = Math.cos(a), dn = bell * Math.pow(t, 1.6) * Math.max(0, -c);
        return [S * x, B.y.sh + c * r * (1 + (x < B.shX ? .06 : 0)) - dn, B.armZ + Math.sin(a) * r];
      };
      this.slot(slot).grid(this.n(22, 9), this.n(8 + 20 * len, 5), (u, v) => { const x = lerp(x0, x1, v); return { p: at(x, u * TAU), uv: [u * Math.max(1, Math.round((.3 + bell * 2) / TILE)), (x - B.shX) / TILE] }; }, { closed: true, mode: 'arm', flip: S < 0 });
      const ring = []; for (let i = 0; i < this.n(18, 8); i++) ring.push(at(x1, i / this.n(18, 8) * TAU)); this.edge(ring, .0032, slot, 'arm');
      if (cuff) this.slot(cuffSlot).grid(this.n(20, 9), 3, (u, v) => { const x = x1 - .006 * s + (v - .5) * cuff * s * 1.0 - cuff * s * .3; return { p: at(clamp(x, x0, x1 + .02), u * TAU, .003 * s + Math.sin(v * PI) * .004 * s), uv: [u * 2, v * .3] }; }, { closed: true, mode: 'arm', flip: S < 0 });
    }
    this.cover.push(['arm', x1 - .015 * s, only]);
  }
  /** Trousers: seat plus two legs. cut(t) = ease down the leg, t 0..1 at the ankle */
  trousers({ top = 'belt', len = 1, cut = () => .012, slot = 'main', seat = LAYER.base * .8, crotch = 0, band = 1, only }) {
    const B = this.B, Y = this.Y, s = this.s, yT = this.h(top), y0 = Y.crotch - crotch * s, N = Math.max(2, Math.round(TAU * B.torsoR(1.57, Y.hip) * .9 / TILE));
    this.slot(slot).grid(this.n(48, 18), this.n(12, 6), (u, v) => { const th = u * TAU - PI, y = lerp(y0 - .012 * s, yT, v), pinch = ss(Y.hip, Y.crotch, y); return { p: this.on(th, y, seat * lerp(1, 1.2, pinch) + (crotch ? crotch * .35 * s * Math.sin(v * PI * .5 + PI * .5) : 0)), uv: [u * N, (y - Y.crotch) / TILE] }; }, { closed: true });
    if (this.ctx) { this.ctx.bottomTop = yT; this.ctx.bottomR = (th, y) => B.torsoR(th, Math.max(y, y0)) + seat * 1.2 + crotch * .35 * s + .003 + cut(.1) * .45 * Math.abs(Math.sin(th)) * ss(Y.hip + .06 * s, Y.crotch, y); }
    const yB = Y.hip + .035 * s, yE = lerp(Y.crotch, Y.ankle - .012 * s, len), kn = (y) => (y - Y.knee) / (.07 * s);
    for (const S of [-1, 1]) {
      const at = (y, a, ex = 0) => { const t = clamp((Y.hip - y) / (Y.hip - Y.ankle), 0, 1.02), [cx, cz] = B.legAxis(Math.max(y, Y.ankle * .7)), e = lerp(seat, cut(t), ss(.0, .16, t)), w = .0026 * s * Math.sin(y / s * 55 + a * 2) * Math.exp(-(kn(y) ** 2)) + .004 * s * Math.sin(y / s * 95 + a) * ss(.86, 1, t) * (e > .005 ? 1 : 0), r = B.legR(y) + e + w + ex, inn = Math.sin(a) < 0 ? 1 - .10 * ss(.0, .25, .25 - t) : 1; return [S * (cx + Math.sin(a) * r * inn), y, cz + Math.cos(a) * r]; };
      this.slot(slot).grid(this.n(26, 10), this.n(10 + 24 * len, 6), (u, v) => { const y = lerp(yB, yE, v); return { p: at(y, u * TAU), uv: [u * 2, (y - Y.crotch) / TILE] }; }, { closed: true, mode: 'leg', flip: S > 0 });
      const ring = [], n = this.n(20, 8); for (let i = 0; i < n; i++) ring.push(at(yE, i / n * TAU)); this.edge(ring, .0034, slot, 'leg'); this.legAt = this.legAt || {}; this.legAt[S] = at;
    }
    if (band) this.belt({ slot, y: yT - .014 * s, h: .032, off: seat + .003, flush: 1 });
    this.cover.push(['leg', yE + .012 * s], ['torso', y0 - .1 * s, () => yT - .015 * s]); this.legEnd = yE;
  }
  belt({ slot = 'trim', y = this.h('belt'), h = .035, off = LAYER.base + .006, buckle, flush }) {
    const s = this.s, B = this.B, at = (th, yy, e) => { const p = this.on(th, yy, off + e); if (flush) return p; const cz = B.cz(yy), r = Math.hypot(p[0], p[2] - cz), m = this.outline(th, yy) + .006 + e; return m > r ? [Math.sin(th) * m, yy, cz + Math.cos(th) * m] : p; };
    this.slot(slot).grid(this.n(52, 20), 3, (u, v) => ({ p: at(u * TAU - PI, y + (v - .5) * h * s, v > .1 && v < .9 ? .0035 * s : -.003), uv: [u * 5, v * .3] }), { closed: true });
    if (buckle) { const p = at(0, y, .008 * s); this.slot('metal').box(p, [h * 1.2 * s, h * 1.15 * s, .008 * s], { mode: 'torso' }); }
  }
  /** Skirt from top to hem. flare in metres at the hem; pleats = count; amp = pleat depth */
  skirt({ top = 'waist', hem = 'knee', ease = LAYER.base, flare = .06, pleats = 0, amp = .012, slot = 'main', band = 1, tiers = 0, pencil = 0, wave = 0, hemFn, rows = 26, gap }) {
    const B = this.B, Y = this.Y, s = this.s, yT = this.h(top), yB = this.h(hem), nu = Math.max(this.n(72, 28), pleats * (this.q > .7 ? 6 : 3)), N = Math.max(3, Math.round(TAU * (B.torsoR(1.57, Y.hip) + flare * .6) / TILE));
    const R = (th, y) => {
      const hug = y > Y.crotch ? B.torsoR(th, y) : B.hullR(th, y), hip = B.torsoR(th, Y.hip + .01 * s); const below = clamp((Y.hip - y) / (Y.hip - Y.knee), 0, 2.4), k = clamp((yT - y) / (yT - yB), 0, 1);
      let r = (y < Y.hip ? pencil ? lerp(hip, Math.max(hug, hip * (1 - .10 * below)), 1) : Math.max(hug, hip) : hug) + ease + flare * s * Math.pow(k, 1.25);
      if (tiers) r += .016 * s * ((k * tiers) % 1); if (pleats) r += amp * s * Math.pow(k, .7) * Math.sin(th * pleats) + amp * .3 * s * k * Math.sin(th * pleats * 2 + 1); if (wave) r += wave * s * k * Math.sin(th * 7 + Math.sin(th * 2) * 1.5); return r;
    };
    this.slot(slot).grid(nu, this.n(rows, 8), (u, v) => { const th = u * TAU - PI, y = lerp(yT, yB + (hemFn ? hemFn(th) * s : 0), v), r = R(th, y), cz = B.cz(Math.max(y, Y.crotch)); return { p: [Math.sin(th) * r, y, cz + Math.cos(th) * r], uv: [u * N, (y - Y.crotch) / TILE] }; }, { closed: true, mode: 'skirt', flip: true, keep: gap ? i => Math.abs((i + .5) / nu * TAU - PI - gap[0]) > gap[1] : undefined });
    const P = [], n = Math.max(this.n(48, 20), pleats * 3); for (let i = 0; i < n; i++) { const th = i / n * TAU - PI, y = yB + (hemFn ? hemFn(th) * s : 0), r = R(th, y); P.push([Math.sin(th) * r, y, B.cz(Y.crotch) + Math.cos(th) * r]); } if (!gap) this.edge(P, .003, slot, 'skirt');
    if (band) this.belt({ slot, y: yT - .012 * s, h: .03, off: ease + .002, flush: 1 });
    this.cover.push(['leg', Math.max(yB + .09 * s, Y.ankle * .8)], ['torso', Y.crotch - .2 * s, () => yT - .02 * s]); this.sk = { R, yT, yB }; if (this.ctx && this.layer !== 'outer') { this.ctx.bottomTop = yT; this.ctx.bottomR = R; }
  }
  /** Border strip at a skirt hem */
  hemStrip(h = .06, slot = 'trim', off = .003) { const { R, yB } = this.sk, B = this.B, s = this.s; this.slot(slot).grid(this.n(90, 30), 2, (u, v) => { const th = u * TAU - PI, y = yB + v * h * s - .002, r = R(th, y) + off * s; return { p: [Math.sin(th) * r, y, B.cz(B.y.crotch) + Math.cos(th) * r], uv: [u * 8, v * .5] }; }, { closed: true, mode: 'skirt' }); }
  /** Flat piece laid on the trunk: f(u,v) -> [angle, height, extra offset] */
  patch(f, { nu = 8, nv = 8, off = LAYER.base + .004, hang = 0, slot = 'trim', uv, mode = 'torso', flip } = {}) {
    this.slot(slot).grid(this.n(nu, 3), this.n(nv, 3), (u, v) => { const [th, y, e = 0, hg] = f(u, v), rim = Math.min(1, 6 * Math.min(u, 1 - u) + .001, 6 * Math.min(v, 1 - v) + .001); return { p: this.on(th, y, off + e - (1 - rim) * .004 * this.s, hg ?? hang), uv: uv ? uv(u, v) : [u, v] }; }, { mode, flip });
  }
  buttons(n, y0, y1, { slot = 'button', off, r = .0062, x = 0, hang } = {}) { const L = this.last; for (let i = 0; i < n; i++) { const y = lerp(this.h(y0), this.h(y1), n > 1 ? i / (n - 1) : 0), p = this.on(x, y, (off ?? L.ease(y)) + .003 * this.s, hang ?? L.hang); this.slot(slot).ball(p, [r * this.s, r * this.s, r * .45 * this.s], { nu: 8, nv: 5, mode: 'torso' }); } }
  placket(slot = 'trim', w = .016, y1) { const L = this.last, yT = y1 ?? L.T(0) - .004, y0 = L.y0; this.patch((u, v) => { const y = lerp(y0 + .004, yT, v); return [(u - .5) * 2 * w * this.s / this.B.torsoR(0, y), y]; }, { off: L.ease(this.Y.chest) + .0028, hang: L.hang, slot, nu: 4, nv: 26 }); }
  pocket(x, y, w, h, { slot = 'main', flap, off, hang } = {}) { const L = this.last, s = this.s, yy = this.h(y), r = this.B.torsoR(0, yy), a = x * s / r, W = w * s / r / 2; this.patch((u, v) => [a + (u - .5) * 2 * W, yy + (v - .5) * h * s], { off: (off ?? L.ease(yy)) + .004, hang: hang ?? L.hang, slot, nu: 6, nv: 6, uv: (u, v) => [u * w / TILE, v * h / TILE] }); if (flap) this.patch((u, v) => [a + (u - .5) * 2.1 * W, yy + h * s * .5 + (v - .75) * h * .4 * s], { off: (off ?? L.ease(yy)) + .009, hang: hang ?? L.hang, slot, nu: 6, nv: 4 }); }
  /** Print on the chest; the artwork comes from the 'print' slot texture */
  print(w = .20, y = this.Y.chest, h = w) { const L = this.last, s = this.s; this.patch((u, v) => { const yy = y + (v - .5) * h * s; return [(u - .5) * w * s / this.B.torsoR(0, yy, L.hang) * 1.05, yy]; }, { off: L.ease(y) + .0055, hang: L.hang, slot: 'print', nu: 12, nv: 12, uv: (u, v) => [u, 1 - v] }); }
  /* ---- collars ---- */
  shirtCollar({ slot = 'main', open = .10, h = .026, leaf = .036, point = .018, off } = {}) {
    const L = this.last, s = this.s, B = this.B, e = off ?? L.ease(this.Y.neck), prof = [[0, -.004], [.10, h * .55], [.0, h], [.007, h * 1.02], [.016, h * .7], [.024, h - leaf]];
    this.slot(slot).grid(this.n(40, 16), 10, (u, v) => {
      const a = lerp(open, TAU - open, u), th = a, fr = Math.pow(Math.abs(Math.cos(a / 2)), 4), k = v * 5, i = Math.min(4, Math.floor(k)), t = k - i, y0 = Math.min(L.T(th), this.Y.neck), b = this.on(th, y0, e), cz = B.cz(this.Y.neck), r0 = Math.max(Math.hypot(b[0], b[2] - cz) * .97, B.neckR * 1.06);
      const nr = B.neckR * 1.10 + .004, R0 = lerp(r0, nr, v < .4 ? v / .4 : 1), out = [0, 0, 0, .006, .012, .020][i] * (1 - t) + [0, 0, 0, .006, .012, .020][i + 1] * t, up = [0, h * .5, h, h * 1.03, h * .55, h - leaf - point * fr][i] * (1 - t) + [0, h * .5, h, h * 1.03, h * .55, h - leaf - point * fr][i + 1] * t;
      const slope = v > .6 ? (v - .6) / .4 : 0, y = lerp(b[1], this.Y.neck - .004 * s, .55) + up * s - .012 * s * fr, r = Math.max(R0 + out * s * (1 + slope * .55), v > .55 ? B.torsoR(th, Math.min(y, this.Y.neck), L.hang) + e + .0045 : 0); return { p: [Math.sin(th) * r, y, cz + Math.cos(th) * r + fr * .006 * s], uv: [u * 2, v * .4] };
    }, { mode: 'torso' });
  }
  stand({ slot = 'main', h = .035, open = .06, roll = 0, off } = {}) { const L = this.last, s = this.s, B = this.B; this.slot(slot).grid(this.n(40, 16), 6, (u, v) => { const th = lerp(open, TAU - open, u), y0 = Math.min(L.T(th), this.Y.neck), b = this.on(th, y0, off ?? L.ease(y0)), cz = B.cz(this.Y.neck), r0 = Math.hypot(b[0], b[2] - cz), w = roll ? Math.sin(v * PI) * roll * s : 0, r = lerp(r0, B.neckR * 1.08 + .005 + (roll || .002), ss(0, .5, v)) + w; return { p: [Math.sin(th) * r, b[1] + v * h * s, cz + Math.cos(th) * r], uv: [u * 2, v * .4] }; }, { mode: 'torso' }); }
  hood(slot = 'main') {
    const s = this.s, B = this.B, L = this.last, Y = this.Y;
    this.slot(slot).grid(this.n(44, 18), this.n(12, 7), (u, v) => { const th = lerp(.42, TAU - .42, u), bk = Math.pow(Math.max(0, -Math.cos(th)), .8), y0 = Math.min(L.T(th), Y.neck), b = this.on(th, y0 - .01 * s, L.ease(y0)), cz = B.cz(Y.neck), rb = Math.hypot(b[0], b[2] - cz), a = lerp(-.7, 3.5, v), rr = lerp(.020, .052, bk) * s, R = lerp(rb, B.neckR * 1.15, .30) + rr * .8, sag = bk * .018 * s; return { p: [Math.sin(th) * (R + Math.cos(a) * rr), b[1] + rr * .75 + Math.sin(a) * rr * (1 + bk * .5) - sag, cz + Math.cos(th) * (R + Math.cos(a) * rr)], uv: [u * 3, v * .8] }; }, { mode: 'torso' });
  }
  lapels({ slot = 'main', w = .055, y0, y1, shawl = 0, off = .006 } = {}) {
    const L = this.last, s = this.s, Y = this.Y, a = this.h(y0 ?? ['waist', 'chest', .35]), top = Y.sh + (Y.chin - Y.sh) * .42;
    for (const S of [-1, 1]) this.patch((u, v) => { const y = lerp(a, top, v), g = L.gap(y), W = w * s * (shawl ? Math.sin(PI * clamp(v * .85 + .12, 0, 1)) : v > .72 && v < .80 ? .62 : Math.pow(clamp(v / .72, 0, 1), .8) * (v >= .80 ? .85 : 1)), x = g - .002 * s + u * W; return [S * x / this.B.torsoR(0, y, L.hang), y, .004 * s * Math.sin(u * PI)]; }, { off: L.ease(Y.chest) + off, hang: L.hang, slot, nu: 6, nv: 26, flip: S < 0 });
    // back of the collar
    this.slot(slot).grid(this.n(26, 12), 4, (u, v) => { const th = lerp(.55, TAU - .55, u), y = L.T(th), b = this.on(th, Math.min(y, Y.neck), L.ease(y) + .002), cz = this.B.cz(Y.neck), r = Math.hypot(b[0], b[2] - cz), h = [.0, .018, .022, .008, -.018][Math.round(v * 4)], o = [-.004, -.006, .0, .010, .020][Math.round(v * 4)]; return [Math.sin(th) * (r + o * s), b[1] + h * s, cz + Math.cos(th) * (r + o * s)]; }, { mode: 'torso' });
  }
  /** Straps over the shoulder at sideways distance x */
  straps({ x = .078, w = .010, y0 = this.Y.chest, y1 = y0, slot = 'main', off = LAYER.base + .003, cross } = {}) {
    const B = this.B, s = this.s; for (const S of [-1, 1]) { const P = [], n = this.n(22, 12); for (let i = 0; i <= n; i++) { const t = i / n, a = lerp(-.12, PI + .12, t), xx = S * (cross && t > .5 ? lerp(x, -x, (t - .5) * 2) : x) * s, yb = t < .5 ? y0 : y1, ry = B.y.sh + .07 * s - yb; let k = .4, yc = yb, dy = Math.sin(a), dz = Math.cos(a); for (let j = 0; j < 26; j++) { const d = B.torso(xx, yc + dy * k, B.cz(yc) + dz * k); k -= d * .7; if (Math.abs(d) < 6e-4) break; } P.push([xx, yc + dy * (k + off), B.cz(yc) + dz * (k + off)]); }
      this.slot(slot).tube(P, () => w * s, { seg: 8, mode: 'torso', up: [1, 0, 0], flat: .28, cap: true }); }
  }
  /** Strip of cloth along a path of [angle, height, offset]; w = half-width in metres */
  sash(path, w, { slot = 'trim', off = LAYER.outer, n = 30, hang = .3, folds = 3, uvs = 4 } = {}) {
    const A = curve(path.map((p, i) => [i / (path.length - 1), p[0]])), Hh = curve(path.map((p, i) => [i / (path.length - 1), p[1]])), W = typeof w === 'function' ? w : () => w, s = this.s, B = this.B;
    const G = this.slot(slot), at = G.idx.length; (this.over ??= []).push([G, at, 0]); G.grid(this.n(10, 8), this.n(n, 14), (u, v) => { const e = .01, a = A(v), y = Hh(v), r = y < this.Y.arm ? this.outline(a, y, hang) + off : B.torsoR(a, y), da = (A(Math.min(1, v + e)) - A(Math.max(0, v - e))) * r, dy = Hh(Math.min(1, v + e)) - Hh(Math.max(0, v - e)), l = Math.hypot(da, dy) || 1, k = (u - .5) * 2 * W(v) * s, aa = a - dy / l * k / r, yy = y + da / l * k; const o = (y > this.Y.chest ? off : lerp(.012, off, .35)) * 1 + .005 * s * Math.sin(u * PI * folds * 2), y2 = Math.min(yy, this.Y.neck); if (y2 < this.Y.chest) { const R = Math.max(this.outline(aa, y2, hang), B.torsoR(aa, y2, hang)) + o, cz = B.cz(Math.max(y2, this.Y.crotch)); return { p: [Math.sin(aa) * R, y2, cz + Math.cos(aa) * R], uv: [u * W(v) * 2 / TILE, v * uvs], mode: y2 < this.Y.hip ? 'skirt' : 'torso' }; } return { p: this.on(aa, y2, o, hang), uv: [u * W(v) * 2 / TILE, v * uvs] }; }, { mode: 'torso' }); this.over.at(-1)[2] = G.idx.length;
  }
  /** Loose cloth hanging free from a point, for scarves and saree ends */
  fall(p0, p1, w, { slot = 'trim', mode = 'torso', wave = .012, n = 14 } = {}) { const s = this.s; this.slot(slot).grid(this.n(8, 4), this.n(n, 6), (u, v) => { const k = (u - .5) * 2 * w * s; return { p: [lerp(p0[0], p1[0], v) + k, lerp(p0[1], p1[1], v), lerp(p0[2], p1[2], v) + wave * s * Math.sin(u * PI * 5 + v * 2) * (.4 + v)], uv: [u * w * 2 / TILE, v * Math.abs(p1[1] - p0[1]) / TILE] }; }, { mode }); }

  /* ---- feet ---- */
  foot(S, x, y, z) { // heel lift bends the foot at the ball
    const B = this.B, w = ss(B.ankZ + .01, B.footL * .50, z); return [S * (B.ankX + x), y - this.pitch * w * ss(B.y.ankle * 1.5, B.y.ankle * .8, y), B.ankZ + z];
  }
  footShape(t) { // half-width and top height along the foot, t 0 heel .. 1 toe
    const B = this.B, W = B.footW; return [W * curveW(t), B.y.ankle * curveH(t)];
  }
  bare(slot = 'skin', off = 0, toes = true) {
    const B = this.B, L = B.footL;
    for (const S of [-1, 1]) {
      this.slot(slot).grid(this.n(20, 10), this.n(22, 12), (u, v) => { const t = clamp(v, .002, .998), [w, h] = this.footShape(t), a = u * TAU, c = Math.cos(a), sn = Math.sin(a), e = Math.sqrt(Math.max(0, 1 - Math.pow(Math.abs(t * 2 - 1), 7))), x = Math.sign(sn) * Math.pow(Math.abs(sn), .8) * (w * e + off), y = c > 0 ? h * .42 + Math.pow(c, .85) * (h * .60 * e + off) : h * .42 + c * h * .42 * Math.sqrt(e); return { p: this.foot(S, x + inward(t) * -B.footW, Math.max(y, .001), lerp(-.27, .73, t) * L), uv: [u, v * 2] }; }, { closed: true, mode: 'leg', flip: S > 0 });
      if (toes) for (let i = 0; i < 5; i++) { const r = B.footW * [.30, .215, .20, .185, .17][i], x = -.62 * B.footW + i * B.footW * .325, z = L * [.735, .745, .725, .695, .655][i]; this.slot(slot).ball(this.foot(S, x, r * .95, z), [r, r * .9, r * 1.5], { nu: 8, nv: 6, mode: 'leg' }); }
    }
  }
  /** Shoe. sole, heel in metres; toe: 'round' | 'point' | 'square'; shaft: boot height as a named level */
  shoe({ sole = .022, heel = 0, toe = 'round', slot = 'main', soleSlot = 'sole', ease = .007, shaft, shaftEase = .010, open = 0, collar = 1, laces, toeCap, stripe, strap, chunky = 0, sock, soleFlare = .004 }) {
    const B = this.B, L = B.footL, s = this.s; this.pitch = heel * s * .82; this.lift = sole * s + this.pitch; const sl = sole * s;
    const out = (t) => { const [w] = this.footShape(t), e = Math.sqrt(Math.max(0, 1 - Math.pow(Math.abs(t * 2 - 1), toe === 'square' ? 14 : 6))), k = toe === 'point' ? 1 - .45 * ss(.72, 1, t) : 1; return (w * k + ease * s + chunky * s) * e; };
    const Z = t => lerp(-.29, toe === 'point' ? .84 : .775, t) * L;
    for (const S of [-1, 1]) {
      if (!open) this.slot(slot).grid(this.n(24, 12), this.n(26, 12), (u, v) => { const t = clamp(v, .001, .999), [, h] = this.footShape(t), W = out(t), a = u * TAU, c = Math.cos(a), sn = Math.sin(a), e = W / (this.footShape(t)[0] + ease * s + chunky * s + 1e-5), top = Math.max((h + ease * s * 1.3 + chunky * s) * Math.sqrt(e), .006), x = Math.sign(sn) * Math.pow(Math.abs(sn), .72) * W, y = c > 0 ? top * .35 + Math.pow(c, .9) * top * .70 : top * .35 * (1 + c); return { p: this.foot(S, x - inward(t) * B.footW, y, Z(t)), uv: [u * 2, v] }; }, { closed: true, mode: 'leg', flip: S < 0 });
      // sole
      this.slot(soleSlot).grid(this.n(30, 14), 5, (u, v) => { // outline ring, walls and underside
        const a = u * TAU, t = clamp(.5 - Math.cos(a) * .5, .0005, .9995), sd = Math.sin(a) >= 0 ? 1 : -1, W = (out(t) + soleFlare * s), r = [.0, 1, 1.03, 1.0, .96, 0][Math.round(v * 5)], y = [.010 * s, .010 * s, .004 * s, -sl * .8, -sl, -sl][Math.round(v * 5)], tt = lerp(.5, t, r); return { p: this.foot(S, sd * W * r - inward(tt) * B.footW, y, Z(tt)), uv: [u, v] };
      }, { closed: true, mode: 'leg', flip: S < 0 });
      if (heel > .01) { const hh = this.pitch + sl, r = heel > .055 && !chunky ? .011 * s : .026 * s; this.slot(soleSlot).tube([[S * B.ankX, .006 * s, B.ankZ - L * .19], [S * B.ankX, -hh * .5, B.ankZ - L * .185], [S * B.ankX, -hh, B.ankZ - L * .18]], t => lerp(B.footW * .62, r, Math.pow(Math.min(1, t * 1.6), .6)), { seg: 12, mode: 'leg' }); }
      if (shaft || collar) {
        const yT = shaft ? this.h(shaft) : B.y.ankle * 1.22, yL = B.y.ankle * .55; const at = (y, a, ex = 0) => { const yy = Math.max(y, B.y.ankle * .9), [cx, cz] = B.legAxis(yy), r = B.legR(yy) + shaftEase * s * (shaft ? 1 : .7) + ex + (y < B.y.ankle * 1.6 ? .006 * s * ss(B.y.ankle * 1.6, B.y.ankle * .7, y) : 0); return [S * (cx + Math.sin(a) * r), y, cz + Math.cos(a) * r * 1.06]; };
        this.slot(slot).grid(this.n(20, 10), shaft ? this.n(16, 7) : 3, (u, v) => ({ p: at(lerp(yL, yT, v), u * TAU), uv: [u * 2, lerp(yL, yT, v) / TILE] }), { closed: true, mode: 'leg', flip: S < 0 });
        const R = []; for (let i = 0; i < 14; i++) R.push(at(yT, i / 14 * TAU, .001)); this.edge(R, shaft ? .004 : .0055, slot, 'leg');
      }
      const top = t => (this.footShape(t)[1] + ease * s * 1.3 + chunky * s) * 1.05, T = (x, t, up) => this.foot(S, x, top(t) + up, Z(t));
      if (laces) for (let i = 0; i < 4; i++) { const t = .44 + i * .065, w = B.footW * .42; this.slot('trim').tube([T(-w, t, -.006 * s), T(0, t, .002 * s), T(w, t, -.006 * s)], .0032 * s, { seg: 5, mode: 'leg' }); }
      if (toeCap) this.slot('trim').grid(this.n(18, 9), 6, (u, v) => { const t = lerp(.80, .9995, v), W = out(t) + .002 * s * Math.min(1, (1 - t) * 40), a = lerp(-1.5, 1.5, u), tp = top(t) * Math.sqrt(W / (this.footShape(t)[0] + ease * s + chunky * s)) + .002 * s; return this.foot(S, Math.sin(a) * W * 1.01 - inward(t) * B.footW, tp * .3 + Math.cos(a) * tp * .72, Z(t)); }, { mode: 'leg', flip: S < 0 });
      if (stripe) for (const k of [-1, 1]) this.slot('trim').grid(8, 5, (u, v) => { const t = lerp(.30, .56, u) + v * .10, W = out(t) + .003 * s, a = lerp(1.62, .72, v), h = top(t); return this.foot(S, k * Math.pow(Math.sin(a), .72) * W - inward(t) * B.footW, h * .33 + Math.pow(Math.max(0, Math.cos(a)), .9) * h * .68, Z(t)); }, { mode: 'leg', flip: k * S > 0 });
      if (strap) for (const t of strap) { const w = out(t) + .003 * s, h = top(t); const P = []; for (let i = 0; i <= 10; i++) { const a = lerp(-1.62, 1.62, i / 10); P.push(this.foot(S, Math.sin(a) * w - inward(t) * B.footW, Math.max(0, h * .30 + Math.cos(a) * h * .74), Z(t))); } this.slot(slot).tube(P, .0075 * s, { seg: 6, mode: 'leg', squash: 1 }); }
    }
    if (sock) this.socks(sock); if (!open) this.cover.push(['foot']); if (shaft) this.cover.push(['shin', this.h(shaft) - .02 * s]);
  }
  socks({ to = ['ankle', 'knee', .2], slot = 'sock' }) { const B = this.B, y1 = this.h(to), y0 = B.y.ankle * .6; for (const S of [-1, 1]) { const at = (y, a, e = .0025) => { const [cx, cz] = B.legAxis(Math.max(y, B.y.ankle)), r = B.legR(Math.max(y, B.y.ankle)) + e; return [S * (cx + Math.sin(a) * r), y, cz + Math.cos(a) * r]; }; this.slot(slot).grid(this.n(18, 9), this.n(12, 5), (u, v) => ({ p: at(lerp(y0, y1, v), u * TAU), uv: [u, v * 2] }), { closed: true, mode: 'leg', flip: S < 0 }); const R = []; for (let i = 0; i < 12; i++) R.push(at(y1, i / 12 * TAU)); this.edge(R, .003, slot, 'leg'); } }

  /* ---- head and hand pieces ---- */
  dome({ y = .16, top = .56, off = .05, slot = 'hat', slouch = 0, seg = 40, shape, back = 0, uvs = [5, 1.4] }) { // cap over the skull, from height y up
    const H = this.H; this.slot(slot).grid(this.n(seg, 18), this.n(14, 7), (u, v) => { const a = u * TAU - PI, yy = y - back * Math.max(0, -Math.cos(a)), k = Math.sin(v * PI / 2), r = Math.sqrt(Math.max(0, 1 - Math.pow(k, 2.3))), rx = (.335 + off) * r, rz = (.395 + off) * r, h = lerp(yy, top + off, k), e = shape ? shape(a, v) : 0; return { p: H.world(Math.sin(a) * (rx + e), h + e * .4, -.055 + Math.cos(a) * (rz + e) - slouch * k * k), uv: [u * uvs[0], v * uvs[1]] }; }, { closed: true, mode: 'head' });
  }
  hatRing({ y = .16, h = .06, off = .055, slot = 'trim', back = 0, bulge = .01, uvs = [6, .4] }) { const H = this.H; this.slot(slot).grid(this.n(40, 18), 4, (u, v) => { const a = u * TAU - PI, b = Math.sin(v * PI) * bulge; return { p: H.world(Math.sin(a) * (.335 + off + b), y - back * Math.max(0, -Math.cos(a)) + (v - .5) * h, -.055 + Math.cos(a) * (.395 + off + b)), uv: [u * uvs[0], v * uvs[1]] }; }, { closed: true, mode: 'head' }); }
  brim({ y = .16, r = .24, off = .045, slot = 'hat', droop = .03, curl = 0, front, back = 0, thick = .016 }) {
    const H = this.H, lim = front ? 1.15 : PI; for (const d of [0, 1]) this.slot(slot).grid(this.n(44, 20), 5, (u, v) => { const a = lerp(-lim, lim, u), ex = front ? r * Math.pow(Math.cos(a / lim * PI / 2), .55) : r, k = v * ex, up = curl * Math.pow(Math.abs(Math.sin(a)), 2) * v * v; return { p: H.world(Math.sin(a) * (.335 + off + k * (front ? .55 : 1)), y - back * Math.max(0, -Math.cos(a)) - droop * v * v + up - d * thick * (v < 1 ? 1 : .2), -.055 + Math.cos(a) * (.395 + off + k)), uv: [u * 6, v] }; }, { closed: !front, mode: 'head', flip: !d });
  }
  glasses({ shape = 'round', w = .118, h = .100, slot = 'frame', lens = 'lens', thick = .0085, one }) {
    const H = this.H, C = H.eyeC, z = C[2] + H.d.er * 1.24, k = H.hh, n = this.n(22, 12), P = { round: 2, square: 5, cat: 2.8, aviator: 2.4 }[shape] || 2;
    const ol = (s, a, q = 1) => { const c = Math.cos(a), sn = Math.sin(a), r = 1 / Math.pow(Math.pow(Math.abs(c), P) + Math.pow(Math.abs(sn), P), 1 / P); let x = c * r * w * q, y = sn * r * h * q; if (shape === 'cat') y += Math.max(0, x) * .30 * (sn > 0 ? 1 : .2); if (shape === 'aviator') { y -= .012; x *= sn < 0 ? 1 - .22 * -sn : 1; } return H.world(s * (C[0] * 1.02 + x), C[1] - .008 + y, z - Math.max(0, x) * .28); };
    for (const s of [-1, 1]) { const R = []; for (let i = 0; i < n; i++) R.push(ol(s, i / n * TAU)); this.slot(slot).tube(R, thick * k, { seg: 6, mode: 'head', closed: true }); this.slot(lens).grid(n, 2, (u, v) => ({ p: ol(s, u * TAU, v * .98), n: [0, 0, 1] }), { closed: true, mode: 'head', flip: s > 0 }); const e = [C[0] * 1.02 + w, C[1] + h * .30, z - w * .28]; this.slot(slot).tube([H.world(s * e[0], e[1], e[2]), H.world(s * .345, e[1], .20), H.world(s * .365, .02, -.03), H.world(s * .355, -.06, -.11)], thick * k * .9, { seg: 5, mode: 'head' }); }
    const g = C[0] * 1.02 - w, bz = H.faceZ(0, .03, true) + .014; this.slot(slot).tube([H.world(-g, C[1] + .018, z), H.world(-g * .4, C[1] + .032, bz), H.world(g * .4, C[1] + .032, bz), H.world(g, C[1] + .018, z)], thick * k, { seg: 5, mode: 'head' });
  }
  ear(s, dy = 0, dz = 0, dx = 0) { return this.H.world(s * (.362 + dx), -.135 + dy, -.03 + dz); }
  /** Closed loop that hangs from the neck and rests on the chest. drop: metres-free depth, 0 = collarbone, 1 = chest */
  loop({ drop = .5, n = 40, off, wide = 1.55, sharp = 1.5 }) {
    const B = this.B, Y = this.Y, s = this.s, e = off ?? (this.ctx.topEase || .004) + (this.ctx.has('outer') ? .010 : 0) + .007, xw = B.neckR * wide, P = [], yf = lerp(Y.sh + .005 * s, Y.chest, drop);
    const hTop = x => { let y = Y.chin; for (let i = 0; i < 40; i++) { const d = B.torso(x, y, B.cz(y)); y -= Math.max(d, .0006) * .7; if (d < 6e-4) break; } return y; }, yS = hTop(xw);
    const hit = (x, y, k) => { let z = B.cz(y) + k * .34; for (let i = 0; i < 46; i++) { const d = B.torso(x, y, z); z -= k * d * .8; if (d < 5e-4) break; } const g = B.grad(B.torso, x, y, z), hang = k > 0 && y < Y.chest ? .006 : 0; return [x + g[0] * e, y + g[1] * e, z + g[2] * e + hang]; };
    const nf = Math.round(n * .64), nb = n - nf;
    for (let i = 0; i <= nf; i++) { const t = -Math.cos(i / nf * PI), y = lerp(yf, yS - .012 * s, Math.pow(Math.abs(t), sharp)); P.push(hit(t * xw, Math.min(y, hTop(t * xw) - .010 * s), 1)); }
    for (let i = 1; i < nb; i++) { const t = Math.cos(i / nb * PI); P.push(hit(t * xw, Math.min(yS - .010 * s + .020 * s * (1 - Math.abs(t)), hTop(t * xw) - .010 * s), -1)); }
    // even spacing, so beads sit side by side
    const L = [0]; for (let i = 1; i <= P.length; i++) { const a = P[i - 1], b = P[i % P.length]; L.push(L[i - 1] + Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2])); } const T = L[P.length], O = []; let j = 0; for (let i = 0; i < n; i++) { const d = i / n * T; while (L[j + 1] < d) j++; const t = (d - L[j]) / (L[j + 1] - L[j] || 1), a = P[j], b = P[(j + 1) % P.length]; O.push([0, 1, 2].map(k => lerp(a[k], b[k], t))); }
    O.low = O.reduce((a, b) => b[1] < a[1] ? b : a); O.length3 = T; return O;
  }
  necklace({ drop = .5, bead, r = .003, slot = 'gold', slot2, pendant, wide, off, n = 44 }) {
    const s = this.s; let P = this.loop({ drop, n: this.n(n, 24), wide, off });
    if (bead) { P = this.loop({ drop, n: Math.round(P.length3 / (bead * 2.05 * s)), wide, off }); P.forEach((p, i) => this.slot(slot2 && i % 4 === 0 ? slot2 : slot).ball(p, bead * s, { nu: 8, nv: 6, mode: 'torso' })); } else this.slot(slot).tube(P, r * s, { seg: 6, mode: 'torso', closed: true });
    if (pendant) { const p = P.low; this.slot(slot).ball([0, p[1] - pendant * s, p[2] + .002], [pendant * s, pendant * 1.2 * s, pendant * .4 * s], { mode: 'torso' }); } return P;
  }
  ring(x, r, th, { slot = 'gold', side = 1, w = 1 } = {}) { const B = this.B, t = (x - B.shX) / (B.wristX - B.shX), R = B.armProf(t) + r, P = []; for (let i = 0; i < 16; i++) { const a = i / 16 * TAU; P.push([side * x, B.y.sh + Math.cos(a) * R, B.armZ + Math.sin(a) * R]); } this.slot(slot).tube(P, th * this.s, { seg: 6, mode: 'arm', closed: true }); }
  hand(side = 1) { const B = this.B; return { x: side * (B.wristX + B.handL * .52), y: B.y.sh, z: B.armZ, L: B.handL, mode: (side > 0 ? 'Left' : 'Right') + 'Hand' }; }
}
const curveW = curve([[0, .62], [.12, .72], [.35, .66], [.55, .78], [.74, 1], [.88, .96], [1, .74]]);
const curveH = curve([[0, .92], [.18, 1.12], [.36, 1.08], [.52, .82], [.70, .54], [.88, .37], [1, .30]]);
const inward = t => .16 * ss(.35, .95, t);
export { LAYER, TILE };
