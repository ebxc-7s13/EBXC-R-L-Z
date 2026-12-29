// Head: skull, features, eyes, lids, brows, ears and the painted face. Local units: 1 = head height, origin at eye level.
import { PI, TAU, RAD, clamp, lerp, ss, smin, smax, ellipsoid, capsule, noise, rng } from './wr_math.js';

export const FACE0 = { jaw: 0, cheek: 0, chin: 0, nose: 0, noseW: 0, eye: 0, gap: 0, lips: 0, brow: 0, mood: 'smile' };

export class Head {
  constructor(body, spec) {
    const F = this.F = { ...FACE0, ...(spec.face || {}) }, { hh, c, f, old, y } = body;
    this.body = body; this.hh = hh; this.o = [0, y.head, .010 * body.s]; this.spec = spec;
    const w = body.w, m = 1 - f;
    this.d = {
      jw: (.268 - f * (1 - c) * .016 + F.jaw * .028 + m * (1 - c) * .010 + w * .016 + c * .012) , jh: .335 + F.chin * .012 - c * .010, ch: .080 + m * (1 - c) * .016 + F.chin * .014,
      ck: .100 + F.cheek * .018 + c * .020 + Math.max(0, w) * .018 - old * .012, ns: 1 + F.nose * .24 - c * .26 + old * .12 - f * .08, nw: 1 + F.noseW * .28 + m * .08 - c * .05,
      er: (.079 + c * .013 + f * .004) * (1 + F.eye * .13), ex: .145 + F.gap * .014, br: (1 - c) * (m * .8 + .15) * .030, lp: (1 + F.lips * .35) * (1 + f * .1) * (1 - old * .25), jl: old * .026 + Math.max(0, w) * .02
    };
    const zf = this.faceZ(this.d.ex, 0, true); this.eyeC = [this.d.ex, 0, zf - this.d.er * .80 - .016];
    this.cache = new Map();
  }
  field(x, y, z, noSocket) {
    const D = this.d, ax = Math.abs(x);
    let r = ellipsoid(x, y - .10, z + .055, .335, .40, .405);
    r = smin(r, ellipsoid(x, y + .16, z - .055, D.jw, D.jh, .285), .10);
    r = smin(r, ellipsoid(x, y + .405, z - .215, D.ch * 1.25, D.ch, D.ch), .10);
    r = smin(r, ellipsoid(ax - .150, y + .125, z - .215, D.ck, D.ck * .92, D.ck * .9), .08);
    if (D.jl > .002) r = smin(r, ellipsoid(ax - .165, y + .30, z - .12, .075 + D.jl, .08, .10), .09);
    if (D.br > .002) r = smin(r, capsule(ax, y, z, .05, .085, .315, .21, .085, .262, .012 + D.br, .006 + D.br), .06);
    if (!noSocket && this.eyeC) { const e = this.eyeC; r = smax(r, -(Math.hypot(ax - e[0], (y - e[1] - .014) * 1.16, z - e[2] - .045) - D.er * 1.02), .045); }
    const n = D.ns, nw = D.nw;
    r = smin(r, capsule(x, y, z, 0, .055, .302, 0, -.118 * lerp(1, n, .5), .318 + .062 * n, .020 * nw, .034 * nw), .035);
    r = smin(r, ellipsoid(ax - .036 * nw, y + .132 * lerp(1, n, .5), z - .322 - .012 * n, .026 * nw, .024, .032), .022);
    const lz = .312, l = D.lp;
    r = smin(r, capsule(ax, y, z, 0, -.236, lz + .012, .068, -.250, lz - .014, .017 * l, .007 * l), .022);
    r = smin(r, capsule(ax, y, z, 0, -.272, lz + .006, .058, -.262, lz - .014, .020 * l, .008 * l), .022);
    r = smax(r, -(capsule(ax, y, z, 0, -.2545, lz + .040, .082, -.2535, lz + .012, .004, .004) - .004), .014);
    return r;
  }
  faceZ(x, y, noSocket) { let z = .62; for (let i = 0; i < 40; i++) { const d = this.field(x, y, z, noSocket); z -= d * .85; if (d < 4e-4 || z < -.2) break; } return z; }
  /** Skull radius from the head centre in direction (az from front, el up), local units, features ignored */
  R(az, el) {
    const k = Math.round(az * 60) * 4096 + Math.round(el * 60), h = this.cache.get(k); if (h !== undefined) return h;
    const dx = Math.sin(az) * Math.cos(el), dy = Math.sin(el), dz = Math.cos(az) * Math.cos(el); let r = .8;
    for (let i = 0; i < 40; i++) { const d = this.skull(dx * r, dy * r, dz * r); r -= d * .85; if (d < 5e-4) break; }
    this.cache.set(k, r); return r;
  }
  skull(x, y, z) { const D = this.d; let r = ellipsoid(x, y - .10, z + .055, .335, .40, .405); r = smin(r, ellipsoid(x, y + .16, z - .055, D.jw, D.jh, .285), .10); return smin(r, ellipsoid(x, y + .405, z - .215, D.ch * 1.25, D.ch, D.ch), .10); }
  world(x, y, z) { const h = this.hh, o = this.o; return [o[0] + x * h, o[1] + y * h, o[2] + z * h]; }
  grad(x, y, z) { const e = .006, t = [[1, -1, -1], [-1, -1, 1], [-1, 1, -1], [1, 1, 1]], g = [0, 0, 0]; for (const q of t) { const d = this.field(x + q[0] * e, y + q[1] * e, z + q[2] * e); for (let k = 0; k < 3; k++) g[k] += q[k] * d; } const l = Math.hypot(...g) || 1; return g.map(v => v / l); }

  build(slot, q) {
    const nu = Math.round(76 * q / 2) * 2, nv = Math.round(60 * q), H = this, D = this.d, g = slot('head');
    // columns crowd together at the front, rows around the features
    const azOf = u => { const t = u * 2 - 1, k = Math.abs(t); return Math.sign(t) * PI * (k * .52 + .48 * Math.pow(k, 2.6)); };
    g.grid(nu, nv, (u, v) => {
      const az = azOf(u), t = v * 2 - 1, el = (Math.sign(t) * (Math.abs(t) * .72 + .28 * Math.pow(Math.abs(t), 2.6))) * PI / 2 - .30 * (1 - t * t), dx = Math.sin(az) * Math.cos(el), dy = Math.sin(el), dz = Math.cos(az) * Math.cos(el);
      let r = .75; for (let i = 0; i < 44; i++) { const d = H.field(dx * r, dy * r, dz * r); r -= d * .8; if (Math.abs(d) < 4e-4) break; }
      const x = dx * r, y = dy * r, z = dz * r, a = Math.abs(az);
      const U = .5 + (a < PI / 2 ? x / .92 : Math.sign(az) * (.39 + (a - PI / 2) / (PI / 2) * .10));
      return { p: H.world(x, y, z), n: H.grad(x, y, z), uv: [U, .5 - y / 1.12] };
    }, { mode: 'head' });
    // ears
    for (const s of [-1, 1]) {
      const g2 = slot('skin'), k = this.hh, er = 1 + this.body.old * .14 - this.body.c * .02;
      g2.ball(this.world(s * .338, -.045, -.05), [.034 * k, .098 * k * er, .062 * k * er], { nu: 14, nv: 12, mode: 'head', rot: [-.16, s * .42, s * -.10], shape: d => { const out = d[0] * s, rr = Math.hypot(d[1], d[2]); return out > 0 ? 1 - .62 * Math.pow(Math.max(0, 1 - rr * 1.25), .6) : 1; } });
    }
    this.eyes(slot, q); this.brows(slot, q);
  }
  eyes(slot, q) {
    const D = this.d, B = this.body, C = this.eyeC, sq = this.F.mood === 'grin' ? .82 : 1;
    const up = (25 + B.f * 4 + B.c * 7 - B.old * 6 + this.F.eye * 2) * RAD * sq, lo = (21 + B.c * 3 - B.old * 1) * RAD * (this.F.mood === 'grin' ? .72 : 1), tilt = B.f * .05 - B.old * .05;
    this.lid = { up, lo };
    const at = (s, r, al, be) => { // al up from forward, be sideways (outer +)
      const x = Math.sin(be) * r, k = Math.cos(be) * r, a = al + tilt * Math.sin(be) * 1.4; return this.world(s * (C[0] + x), C[1] + Math.sin(a) * k, C[2] + Math.cos(a) * k);
    };
    for (const s of [-1, 1]) {
      const c = this.world(s * C[0], C[1], C[2]), r = D.er * this.hh, n = Math.round(22 * q), S = s < 0 ? 'R' : 'L';
      slot('eye').grid(n, Math.round(12 * q), (u, v) => { const a = u * TAU, b = v * 1.75, x = Math.sin(b) * Math.cos(a), y = Math.sin(b) * Math.sin(a), z = Math.cos(b), k = b / 1.75 * .5; return { p: [c[0] + x * r, c[1] + y * r, c[2] + z * r], uv: [.5 + Math.cos(a) * k, .5 - Math.sin(a) * k], n: [x, y, z] }; }, { closed: true, mode: 'head', flip: true });
      // lids: a patch from the rim, over the eyeball, down onto the skin around it, so there is no visible join
      const nb = Math.round(20 * q), na = Math.round(9 * q), edge = b => Math.pow(Math.max(0, Math.cos(b * .98)), .62), R = D.er * 1.05;
      const lid = (sign, open) => slot('lid').grid(nb, na, (u, v) => {
        const ph = u * PI, be = Math.asin(Math.cos(ph) * .985), rim = sign * open * edge(be), al = lerp(rim, sign * 1.25, v * .8), th = lerp(D.er * 1.005, R, ss(0, .12, v)), S0 = at(s, th, al, be);
        const ox = C[0] + Math.cos(ph) * D.er * 1.42, oy = C[1] + sign * Math.pow(Math.sin(ph), .8) * D.er * (sign > 0 ? 1.30 : 1.12), k = ss(.22, .92, v), z = this.faceZ(ox, oy), O = this.world(s * ox, oy, z + (v < 1 ? .0025 : -.004)), p = [0, 1, 2].map(i => lerp(S0[i], O[i], k));
        return v > .8 ? { p, n: this.grad(s * ox, oy, z) } : p;
      }, { mode: 'head', flip: (sign > 0) === (s > 0) });
      lid(1, up); lid(-1, lo);
      // lash line
      const lash = [], w = (B.f ? .0085 : .0045) * (1 + (this.spec.makeup ? .5 : 0)) * (1 - B.old * .3) * this.hh;
      for (let i = 0; i <= 12; i++) { const b = lerp(-1.22, 1.30, i / 12); lash.push(at(s, R * 1.012 + (B.f ? .012 : .003) * ss(.6, 1, i / 12), up * edge(b) + (B.f ? .10 * ss(.75, 1, i / 12) : 0) + .015, b)); }
      slot('lash').tube(lash, t => w * Math.sin(PI * clamp(t * .8 + .12, 0, 1)), { seg: 5, mode: 'head' });
    }
  }
  brows(slot, q) {
    const F = this.F, B = this.body, thick = (.017 + (1 - B.f) * .007 * (1 - B.c) + F.brow * .007) * (1 - B.c * .3), mood = F.mood, y0 = .118 + B.c * .012 + B.f * .010, inr = { serious: -.022, sad: .024, grin: .004 }[mood] || 0;
    for (const s of [-1, 1]) slot('brow').grid(Math.round(12 * q), 4, (u, v) => {
      const x = lerp(.052, .238, u), arch = Math.sin(clamp(u * 1.15, 0, 1) * PI * .78) * .030, y = y0 + arch + inr * (1 - u) - u * u * .020, h = thick * Math.pow(Math.sin(PI * clamp(u * .86 + .12, 0, 1)), .55), t = v * 2 - 1, yy = y + t * h * .75;
      return this.world(s * x, yy, this.faceZ(x, yy, true) - .006 + .017 * (1 - t * t));
    }, { mode: 'head', flip: s < 0 });
  }
}

/* ---------- painted face ---------- */
const hex = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
export const mix = (a, b, t) => { const p = hex(a), q = hex(b); return '#' + p.map((v, i) => Math.round(lerp(v, q[i], t)).toString(16).padStart(2, '0')).join(''); };
export const rgba = (h, a) => `rgba(${hex(h).join(',')},${a})`;

export function paintFace(cv, head, spec) {
  const S = cv.width, x = cv.getContext('2d'), B = head.body, D = head.d, F = head.F, skin = spec.skin, X = v => (.5 + v / .92) * S, Y = v => (.5 - v / 1.12) * S, k = S / .92;
  const lum = hex(skin).reduce((a, b) => a + b) / 765, warm = lum > .5 ? '#d9534f' : '#8a2f22', dark = mix(skin, '#2a0d08', .55);
  x.fillStyle = skin; x.fillRect(0, 0, S, S);
  const glow = (cx, cy, r, col, a, sy = 1) => { x.save(); x.translate(X(cx), Y(cy)); x.scale(1, sy); const g = x.createRadialGradient(0, 0, 0, 0, 0, r * k); g.addColorStop(0, rgba(col, a)); g.addColorStop(1, rgba(col, 0)); x.fillStyle = g; x.fillRect(-r * k, -r * k, 2 * r * k, 2 * r * k); x.restore(); };
  const line = (pts, w, col, a) => { x.strokeStyle = rgba(col, a); x.lineWidth = w * k; x.lineCap = 'round'; x.lineJoin = 'round'; x.beginPath(); x.moveTo(X(pts[0][0]), Y(pts[0][1])); if (pts.length === 3) x.quadraticCurveTo(X(pts[1][0]), Y(pts[1][1]), X(pts[2][0]), Y(pts[2][1])); else pts.slice(1).forEach(p => x.lineTo(X(p[0]), Y(p[1]))); x.stroke(); };
  const mk = spec.makeup ? 1 : 0, blush = .16 + B.c * .16 + B.f * .05 + mk * .14;
  for (const s of [-1, 1]) {
    glow(s * .195, -.13, .125, warm, blush, .8); glow(s * D.ex, .0, .125, dark, .02 + B.old * .16, .85);
    if (mk) glow(s * D.ex, .055, .10, spec.lip || '#a03a4a', .42, .55);
    glow(s * .036, -.158, .022, dark, .75, .7);
  }
  glow(0, -.115, .06, warm, .16 + B.old * .08); glow(0, -.42, .10, warm, .08);
  // lips
  const lp = D.lp, smile = { smile: .020, grin: .030, serious: -.004, sad: -.022, neutral: .006 }[F.mood] ?? .02, w = (.090 + B.f * .003 + (F.mood === 'grin' ? .020 : F.mood === 'smile' ? .010 : 0)) * (1 - B.c * .12), my = -.2545, cy = my + smile;
  const lipC = spec.lip && mk ? spec.lip : mix(mix(skin, '#b0413e', lum > .5 ? .40 : .30), '#5a1d1d', lum > .5 ? .06 : .20), th = .027 * lp * (B.f ? 1.15 : .92), op = F.mood === 'grin' ? .026 : 0;
  x.fillStyle = lipC; x.beginPath(); x.moveTo(X(-w), Y(cy)); x.bezierCurveTo(X(-w * .55), Y(my + th * .75), X(-w * .22), Y(my + th * 1.5), X(0), Y(my + th * .95)); x.bezierCurveTo(X(w * .22), Y(my + th * 1.5), X(w * .55), Y(my + th * .75), X(w), Y(cy));
  x.bezierCurveTo(X(w * .5), Y(my - op - th * 1.55), X(-w * .5), Y(my - op - th * 1.55), X(-w), Y(cy)); x.fill();
  if (op) {
    const m = () => { x.beginPath(); x.moveTo(X(-w * .86), Y(cy - .004)); x.quadraticCurveTo(X(0), Y(my + .004), X(w * .86), Y(cy - .004)); x.quadraticCurveTo(X(0), Y(my - op * 2.05), X(-w * .86), Y(cy - .004)); x.closePath(); };
    m(); x.fillStyle = '#4a1414'; x.fill(); x.save(); m(); x.clip(); x.fillStyle = '#fbf6ee'; x.beginPath(); x.moveTo(X(-w), Y(cy + .02)); x.lineTo(X(w), Y(cy + .02)); x.quadraticCurveTo(X(0), Y(my - op * 1.25), X(-w), Y(cy + .02)); x.fill();
    x.strokeStyle = 'rgba(120,90,80,.25)'; x.lineWidth = .002 * k; for (let i = -3; i <= 3; i++) { x.beginPath(); x.moveTo(X(i * .018), Y(my + .02)); x.lineTo(X(i * .018), Y(my - .03)); x.stroke(); } x.restore();
  } else { line([[-w * .98, cy], [0, my - smile * .75], [w * .98, cy]], .0075, mix(lipC, '#2a0808', .62), .85); glow(0, my - th * .7, .03, '#ffffff', .16, .5); }
  for (const s of [-1, 1]) line([[s * w * .98, cy], [s * (w + .008), cy + smile * .15], [s * (w + .013), cy + smile * .3 + .004]], .006, dark, .35);
  // age
  const o = B.old, md = ss(38, 60, B.age), W = (p, a, ww = .006) => { line(p, ww, dark, a); line(p.map(q => [q[0], q[1] - .009]), ww, '#ffffff', a * .28); };
  if (md > .02) for (const s of [-1, 1]) {
    W([[s * .075, -.135], [s * .135, -.185], [s * .130, -.262]], .34 * md, .008); W([[s * .060, -.075], [s * .13, -.115], [s * .215, -.070]], .26 * md, .006);
    for (let i = -1; i <= 1; i++) W([[s * .245, .012 + i * .022], [s * .27, .012 + i * .034], [s * .295, .014 + i * .05]], .26 * md, .005);
  }
  if (md > .1) for (let i = 0; i < 3; i++) W([[-.17, .185 + i * .042], [0, .203 + i * .042], [.17, .185 + i * .042]], (.10 + .20 * o) * md, .006);
  if (o > .2) for (const s of [-1, 1]) { W([[s * .022, .075], [s * .030, .105], [s * .020, .135]], .28 * o); W([[s * .125, -.29], [s * .150, -.34], [s * .120, -.385]], .24 * o, .008); }
  const R = rng(7);
  if (spec.freckles) for (let i = 0; i < 90; i++) { const a = (R() - .5) * .50, b = -.09 - R() * .09 + (Math.abs(a) < .05 ? .03 : 0); x.fillStyle = rgba(mix(skin, '#7a3b16', .62), .3 + R() * .4); x.beginPath(); x.arc(X(a), Y(b), (.0035 + R() * .004) * k, 0, 7); x.fill(); }
  if (o > .4) for (let i = 0; i < 16; i++) { x.fillStyle = rgba(mix(skin, '#6b3a1c', .5), .16); x.beginPath(); x.ellipse(X((R() - .5) * .6), Y(-.35 + R() * .7), (.006 + R() * .012) * k, (.005 + R() * .009) * k, R() * 3, 0, 7); x.fill(); }
  if (spec.beard && spec.beard !== 'none') { const c = mix(spec.beardColor || spec.hairColor, skin, .25), str = spec.beard === 'stubble' ? .42 : .30; for (const s of [-1, 1]) { glow(s * .17, -.33, .15, c, str); glow(s * .24, -.20, .10, c, str * .7); } glow(0, -.38, .15, c, str); glow(0, -.195, .07, c, str * .8, .5); }
  if (spec.bindi && spec.bindi !== 'none') { x.fillStyle = spec.bindi; x.beginPath(); x.arc(X(0), Y(.105), .0165 * k, 0, 7); x.fill(); x.fillStyle = 'rgba(255,255,255,.35)'; x.beginPath(); x.arc(X(-.005), Y(.110), .004 * k, 0, 7); x.fill(); }
}

export function paintEye(cv, col) {
  const S = cv.width, x = cv.getContext('2d'), c = S / 2, ring = a => a / 1.75 * c; // polar angle to pixels
  x.fillStyle = '#f6f1ea'; x.fillRect(0, 0, S, S); let g = x.createRadialGradient(c, c, ring(.3), c, c, ring(1.2)); g.addColorStop(0, 'rgba(180,90,80,0)'); g.addColorStop(1, 'rgba(170,80,70,.42)'); x.fillStyle = g; x.fillRect(0, 0, S, S);
  const r = ring(.61); g = x.createRadialGradient(c, c + r * .3, r * .1, c, c, r); g.addColorStop(0, mix(col, '#ffffff', .34)); g.addColorStop(.62, col); g.addColorStop(1, mix(col, '#050308', .72)); x.fillStyle = g; x.beginPath(); x.arc(c, c, r, 0, 7); x.fill();
  x.strokeStyle = rgba(mix(col, '#ffffff', .5), .30); x.lineWidth = S * .003; for (let i = 0; i < 40; i++) { const a = i / 40 * TAU; x.beginPath(); x.moveTo(c + Math.cos(a) * r * .5, c + Math.sin(a) * r * .5); x.lineTo(c + Math.cos(a) * r * .88, c + Math.sin(a) * r * .88); x.stroke(); }
  x.fillStyle = '#0b0709'; x.beginPath(); x.arc(c, c, r * .47, 0, 7); x.fill();
  x.fillStyle = 'rgba(255,255,255,.95)'; x.beginPath(); x.arc(c - r * .34, c - r * .40, r * .20, 0, 7); x.fill(); x.fillStyle = 'rgba(255,255,255,.45)'; x.beginPath(); x.arc(c + r * .36, c + r * .38, r * .11, 0, 7); x.fill();
}
