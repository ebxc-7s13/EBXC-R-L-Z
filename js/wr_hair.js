// Hair and beards. Each style is a small table of numbers, so adding one is a single line.
import { PI, TAU, RAD, clamp, lerp, ss, wrap, table, noise } from './wr_math.js';

/* A shell of strands runs from the crown over the skull and then hangs.
   end:  [[azimuth, height], ...] where each strand stops (0 deg = forehead, 180 = nape; height in head units, 0 = eyes)
   vol:  [[azimuth, thickness], ...] top: lift at the crown  clump/ amp: lock count and depth  wave, curl: movement */
const LINE = [[0, .350], [18, .358], [34, .345], [48, .285], [59, .16], [72, -.08], [80, -.10], [88, .08], [100, .12], [118, .04], [135, -.20], [160, -.30], [180, -.32]];
const S = (o) => ({ end: LINE, vol: [[0, .03], [90, .025], [180, .03]], top: .05, clump: 22, amp: .010, wave: 0, curl: 0, ...o });
const long = (d, extra = {}) => S({ end: [[0, .345], [22, .335], [38, .24], [48, .02], [58, -.30], [70, d * .80], [92, d * .96], [135, d], [180, d]], vol: [[0, .035], [50, .045], [90, .065], [180, .075]], top: .07, clump: 26, amp: .013, hang: 1, ...extra });
const bang = (y = .10) => [[0, y], [26, y], [40, y - .02], [52, -.02]];

export const HAIR = {
  // short
  buzz: S({ vol: [[0, .010], [180, .010]], top: .010, amp: 0, tex: .5 }),
  crop: S({ vol: [[0, .045], [60, .02], [90, .014], [180, .018]], top: .06, clump: 18, amp: .012 }),
  classic: S({ vol: [[-60, .075], [0, .085], [30, .055], [70, .022], [100, .016], [180, .022]], top: .085, part: .35, clump: 16, amp: .014 }),
  quiff: S({ vol: [[0, .155], [30, .125], [55, .035], [90, .014], [180, .018]], top: .11, clump: 14, amp: .018 }),
  spikes: S({ vol: [[0, .07], [60, .05], [90, .02], [180, .03]], top: .09, clump: 11, amp: .05, spike: .10 }),
  fade: S({ vol: [[0, .075], [38, .070], [55, .012], [90, .006], [180, .006]], top: .085, clump: 20, amp: .012 }),
  bowl: S({ end: [[0, .13], [40, .12], [70, .08], [90, .06], [130, .0], [180, -.06]], vol: [[0, .055], [90, .06], [180, .06]], top: .07, clump: 28, amp: .008 }),
  mop: S({ end: [[0, .14], [30, .12], [55, .06], [75, -.10], [100, -.12], [140, -.26], [180, -.34]], vol: [[0, .10], [90, .085], [180, .085]], top: .13, clump: 15, amp: .036, curl: .02 }),
  curlytop: S({ vol: [[0, .13], [40, .10], [70, .03], [100, .015], [180, .03]], top: .13, amp: .01, curl: .055 }),
  waves: S({ vol: [[0, .07], [60, .045], [90, .03], [180, .04]], top: .07, clump: 12, amp: .022, wave: 2.2 }),
  slick: S({ vol: [[0, .040], [90, .02], [180, .035]], top: .035, clump: 34, amp: .006 }),
  thinning: S({ end: [[0, .43], [25, .42], [42, .36], [58, .16], [72, -.06], [80, -.08], [88, .08], [100, .12], [118, .04], [135, -.20], [180, -.32]], vol: [[0, .010], [60, .022], [180, .03]], top: .012, clump: 24, amp: .008 }),
  bald: S({ from: .26, end: [[0, .60], [62, .60], [70, .02], [76, -.06], [84, .08], [100, .12], [118, .04], [135, -.20], [180, -.32]], vol: [[0, 0], [66, .012], [90, .030], [180, .036]], top: .02, clump: 26, amp: .010 }),
  mohawk: S({ vol: [[0, .006], [180, .006]], top: .006, amp: 0, parts: ['crest'] }),
  afroshort: S({ vol: [[0, .10], [90, .085], [180, .10]], top: .12, amp: 0, curl: .026, fine: 1 }),
  // medium
  pixie: S({ end: [[-50, .10], [-20, .14], [10, .20], [35, .20], [58, .02], [74, -.14], [92, -.08], [130, -.24], [180, -.34]], vol: [[0, .06], [90, .04], [180, .055]], top: .08, clump: 14, amp: .016, asym: 1 }),
  bob: long(-.40, { end: [[0, .345], [24, .32], [40, .16], [52, -.24], [66, -.42], [180, -.40]], vol: [[0, .04], [60, .07], [90, .085], [180, .085]], tuck: .05 }),
  bobfringe: long(-.40, { end: [...bang(.105), [60, -.36], [72, -.42], [180, -.38]], vol: [[0, .05], [60, .07], [90, .085], [180, .085]], tuck: .05 }),
  lob: long(-.62, { wave: 1.3, amp: .016 }),
  shag: long(-.55, { end: [...bang(.09), [60, -.34], [80, -.52], [180, -.58]], clump: 13, amp: .030, curl: .012 }),
  curlybob: long(-.36, { vol: [[0, .06], [60, .11], [90, .13], [180, .12]], top: .10, amp: .01, curl: .055 }),
  mullet: S({ end: [[0, .16], [35, .16], [58, .08], [74, -.08], [95, -.05], [120, -.45], [180, -.72]], vol: [[0, .08], [90, .035], [180, .06]], top: .10, clump: 13, amp: .024, hang: 1 }),
  shoulder: long(-.60, { part: .3 }),
  // long
  straight: long(-1.12), fringe: long(-1.12, { end: [...bang(.105), [58, -.40], [66, -.96], [180, -1.12]] }),
  wavy: long(-1.08, { wave: 3.2, amp: .024, clump: 13, vol: [[0, .04], [60, .075], [90, .095], [180, .09]] }),
  curlylong: long(-.92, { vol: [[0, .07], [60, .13], [90, .16], [180, .14]], top: .11, amp: .01, curl: .06 }),
  sideswept: long(-1.0, { part: .55, wave: 1.6, amp: .018, end: [[-60, .02], [-34, .16], [0, .29], [30, .30], [48, .08], [60, -.40], [70, -.9], [180, -1.0]], asym: 1 }),
  verylong: long(-1.75, { clump: 30 }),
  afro: S({ vol: [[0, .20], [50, .25], [90, .27], [180, .27]], end: [[0, .25], [40, .20], [60, .0], [80, -.18], [130, -.26], [180, -.30]], top: .28, amp: 0, curl: .030, fine: 1 }),
  // tied
  ponytail: S({ parts: ['pony'] }), highpony: S({ parts: ['highpony'] }), pigtails: S({ part: 0, parts: ['pigtails'] }), bun: S({ parts: ['bun'] }), topknot: S({ parts: ['topknot'] }), spacebuns: S({ parts: ['spacebuns'] }),
  braid: S({ parts: ['braid'] }), twinbraids: S({ parts: ['twinbraids'] }), frontbraid: S({ part: .3, parts: ['frontbraid'] }), bunfringe: S({ end: [...bang(.105), [58, .0], [72, -.10], [80, -.10], [88, .08], [100, .12], [118, .04], [135, -.20], [180, -.32]], vol: [[0, .05], [90, .025], [180, .03]], parts: ['bun'] }),
  none: null
};

export function buildHair(slot, head, id, q, hat) {
  const st = HAIR[id]; if (!st) return;
  const B = head.body, g = slot('hair'), H = head, hh = head.hh;
  const nA = Math.round((st.hang ? 96 : 84) * Math.max(q, .55)), nT = Math.round((st.hang ? 26 : 18) * Math.max(q, .6));
  const end = table(st.end), vol = table(st.vol), A = a => st.asym ? a / RAD : Math.abs(a) / RAD;
  const part = (st.part || 0) * .10, cy = -.02;
  for (let pass = 0; pass < 1; pass++) g.grid(nA, nT, (u, v, i, j) => {
    const az = u * TAU - PI, ad = A(az), stop = end(ad), t = v;
    // find where along the strand we are: over the skull by elevation, then straight down
    const elStop = this_el(H, az, stop), topEl = st.from ? PI / 2 - st.from * 2.2 : PI / 2, elHang = -.10;
    let el, drop = 0;
    if (st.hang && stop < -.12) { const L1 = topEl - elHang, L2 = -.10 - stop, T = t * (L1 * .42 + L2); if (T < L1 * .42) el = topEl - T / .42; else { el = elHang; drop = T - L1 * .42; } }
    else el = lerp(topEl, elStop, t);
    const R = H.R(az, el), lift = ss(.2, 1, Math.sin(Math.max(el, 0)));
    const lock = Math.sin(az * st.clump + Math.sin(az * 5) * 1.5 + v * st.wave * 3), taper = st.hang && stop < -.12 ? Math.pow(clamp((1 - t) / .10, 0, 1), .5) : Math.pow(clamp((1 - t) / .16, 0, 1), .6), root = clamp(t / .05, 0, 1);
    let th = lerp(vol(ad), st.top, lift) + st.amp * lock * root * (.4 + .6 * t); if (st.spike) th += st.spike * Math.pow(Math.max(0, lock), 3) * ss(.1, .5, el) * root;
    if (part) th *= 1 - .55 * Math.exp(-Math.pow((az - Math.sign(part) * .75) / .10, 2)) * ss(1.45, 1.1, el) * ss(.2, .6, el);
    if (hat) { const yy = Math.sin(el) * R + cy; if (yy > hat.y - .06) th = Math.min(th, lerp(th, hat.off ?? .012, ss(hat.y - .06, hat.y + .02, yy))); }
    th = stop > .55 ? -.03 : th * taper + (1 - taper) * -.012;
    const r = R + th; let x = Math.sin(az) * Math.cos(el) * r, y = Math.sin(el) * r + cy * 0, z = Math.cos(az) * Math.cos(el) * r;
    if (drop) {
      y -= drop; const w = Math.sin(v * 9 + az * 3) * .012 * (st.wave || .4), k = ss(0, .5, drop);
      x *= 1 - (st.tuck || 0) * k * 2.2 + w; z = z * (1 - (st.tuck || 0) * k * 2.2) + w; if (Math.abs(az) < 1.75) z -= .06 * k;
    }
    if (st.curl) { const f = st.fine ? 17 : 9, n = (noise(x * f + 9, y * f + 9, z * f + 9) - .42) * 2 * st.curl * root * taper; const l = Math.hypot(x, y * .5, z) || 1; x += x / l * n; z += z / l * n; y += (drop ? 0 : y / l) * n; }
    let p = H.world(x, y, z);
    if (drop && p[1] < B.y.chin + .03 * B.s) { // long hair goes behind the shoulders
      const yy = p[1], cz = B.cz(yy), a0 = Math.atan2(p[0], p[2] - cz), k = ss(B.y.chin + .03 * B.s, B.y.sh - .01 * B.s, yy), aa = Math.abs(a0), th2 = Math.sign(a0) * lerp(aa, Math.max(aa, 2.02 + .30 * (aa - 1.1)), k), rr = Math.hypot(p[0], p[2] - cz), m = B.torsoR(th2, yy) + (.034 - .012 * v) * B.s, r2 = Math.max(m, lerp(rr, Math.min(rr, m + .035 * B.s), k)); p[0] = Math.sin(th2) * r2; p[2] = cz + Math.cos(th2) * r2;
    }
    return { p, uv: [u * 6, v * (st.hang ? 1.6 : 1)] };
  }, { closed: true, mode: st.hang ? 'hair' : 'head', flip: true });
  const top = !hat || hat.open;
  for (const p of st.parts || []) PARTS[p]?.(slot, head, q, top);
}
const memo = new WeakMap();
function this_el(H, az, y) { // elevation at which the skull reaches height y for this azimuth
  let m = memo.get(H); if (!m) memo.set(H, m = new Map()); const k = Math.round(az * 200) + ':' + Math.round(y * 400); if (m.has(k)) return m.get(k);
  let a = -1.2, b = PI / 2; for (let i = 0; i < 14; i++) { const e = (a + b) / 2; if (Math.sin(e) * H.R(az, e) < y) a = e; else b = e; } const e = (a + b) / 2; m.set(k, e); return e;
}

/* ---- tied-up pieces ---- */
const bez = (P, n) => { const o = []; for (let i = 0; i <= n; i++) { const t = i / n, a = (1 - t) ** 3, b = 3 * (1 - t) ** 2 * t, c = 3 * (1 - t) * t * t, d = t ** 3; o.push([0, 1, 2].map(k => a * P[0][k] + b * P[1][k] + c * P[2][k] + d * P[3][k])); } return o; };
function tail(slot, H, P, r, q, o = {}) {
  const B = H.body, n = Math.round(16 * q) + 4; let pts = bez(P, n).map(p => H.world(...p));
  pts = pts.map((p, i) => { if (p[1] > B.y.neck) return p; const cz = B.cz(p[1]), th = Math.atan2(p[0], p[2] - cz), m = B.torsoR(th, p[1]) + r * H.hh * .9, rr = Math.hypot(p[0], p[2] - cz); return rr < m ? [Math.sin(th) * m, p[1], cz + Math.cos(th) * m] : p; });
  const prof = o.braid ? (t, a) => r * H.hh * (.80 + .30 * Math.abs(Math.sin(t * PI * o.braid + (Math.cos(a) > 0 ? 0 : PI / 2)))) * (t > .93 ? .5 + (1 - t) * 6 : 1) : (t, a) => r * H.hh * (.55 + .6 * Math.sin(PI * Math.pow(clamp(t, 0, 1), .55))) * (1 + .07 * Math.sin(a * 7 + t * 5)) * (t > .85 ? Math.max(.12, (1 - t) / .15) : 1);
  slot('hair').tube(pts, prof, { seg: Math.round(16 * q) + 4, mode: 'hair', uvs: 2 });
  const a = pts[0], b = pts[1]; slot('band').tube([a, [0, 1, 2].map(k => lerp(a[k], b[k], .55))], r * H.hh * .72, { seg: 12, mode: 'head' });
}
const knot = (slot, H, c, r, q) => slot('hair').ball(H.world(...c), r * H.hh, { nu: Math.round(26 * q), nv: Math.round(16 * q), mode: 'head', shape: d => 1 + .06 * Math.sin(Math.atan2(d[0], d[2]) * 3 + d[1] * 9) });
const PARTS = {
  pony: (s, H, q) => tail(s, H, [[0, .10, -.47], [0, .10, -.80], [0, -.45, -.70], [0, -1.0, -.52]], .105, q),
  highpony: (s, H, q, t) => t ? tail(s, H, [[0, .44, -.30], [0, .80, -.66], [0, .05, -.92], [0, -.75, -.60]], .115, q) : PARTS.pony(s, H, q),
  pigtails: (s, H, q) => { for (const k of [-1, 1]) tail(s, H, [[k * .34, .12, -.16], [k * .62, .22, -.20], [k * .60, -.25, -.10], [k * .50, -.62, -.02]], .085, q); },
  bun: (s, H, q) => { knot(s, H, [0, .16, -.52], .145, q); }, topknot: (s, H, q, t) => { t ? knot(s, H, [0, .60, -.10], .125, q) : PARTS.bun(s, H, q); },
  spacebuns: (s, H, q, t) => { if (t) for (const k of [-1, 1]) knot(s, H, [k * .25, .48, -.08], .115, q); },
  braid: (s, H, q) => tail(s, H, [[0, .02, -.46], [0, -.10, -.62], [0, -.9, -.62], [0, -1.55, -.50]], .078, q * 1.4, { braid: 13 }),
  twinbraids: (s, H, q) => { for (const k of [-1, 1]) tail(s, H, [[k * .32, -.18, -.12], [k * .44, -.35, -.06], [k * .42, -.7, .15], [k * .36, -1.15, .30]], .062, q * 1.3, { braid: 10 }); },
  frontbraid: (s, H, q) => tail(s, H, [[.28, -.22, -.18], [.46, -.45, -.02], [.40, -.8, .30], [.32, -1.35, .36]], .072, q * 1.4, { braid: 11 }),
  crest: (s, H, q, t) => { if (!t) return; const n = 22; s('hair').grid(10, n, (u, v) => { const el = lerp(.95, PI - .15, v), a = u * TAU, R = H.R(el > PI / 2 ? PI : 0, el > PI / 2 ? PI - el : el), h = .20 * Math.pow(Math.sin(PI * clamp(v * .9 + .08, 0, 1)), .6) * (1 + .12 * Math.sin(v * 60)), r = R + Math.max(-.02, Math.cos(a)) * h, x = Math.sin(a) * .035; return H.world(x, Math.sin(el) * r, Math.cos(el) * r); }, { closed: true, mode: 'head' }); }
};

/* ---- beards: a shell over the jaw ---- */
export const BEARD = {
  none: null, stubble: null,
  short: { t: .028, low: 1 }, full: { t: .062, low: 1, drop: .05 }, long: { t: .075, low: 1, drop: .34 }, goatee: { t: .045, w: .30, drop: .05 }, moustache: { t: 0, tash: 1 }, handlebar: { t: 0, tash: 1.5 }, sideburns: { t: .024, side: 1 }
};
export function buildBeard(slot, H, id, q) {
  const b = BEARD[id]; if (!b) return; const g = slot('beard');
  if (b.t) g.grid(Math.round(44 * q), Math.round(24 * q), (u, v) => {
    const x0 = lerp(-1.60, 1.60, u), a = Math.abs(x0);
    const topY = b.side ? lerp(-.30, .02, ss(1.0, 1.5, a)) : b.w ? -.315 : lerp(-.315, .0, ss(.45, 1.50, a)), w = b.w ? ss(b.w + .22, b.w - .05, a) : b.side ? ss(.85, 1.05, a) : 1, end = ss(1.62, 1.40, a);
    const e0 = this_el(H, x0, topY), e1 = -1.25, el = lerp(e0, e1, v), R = H.R(x0, el), n = noise(Math.sin(x0) * 24 + 5, el * 24 + 30, 3) * .25 + .85;
    const th = (b.t * Math.pow(Math.sin(PI * clamp(v * .94 + .03, 0, 1)), .55) * w * end * n) - .012, r = R + th, dy = (b.drop || 0) * w * Math.pow(ss(1.2, 0, a), 1.2) * ss(.12, .75, v);
    return H.world(Math.sin(x0) * Math.cos(el) * r * (1 - dy * .5), Math.sin(el) * r - dy, Math.cos(x0) * Math.cos(el) * r + dy * .10);
  }, { mode: 'head', flip: true });
  if (b.tash || b.low && b.t > .03 || b.w) for (const s of [-1, 1]) {
    const k = b.tash || 1, P = b.tash > 1 ? [[0, -.196], [.06, -.215], [.125, -.232], [.165, -.205], [.175, -.170]] : [[0, -.196], [.05, -.208], [.095, -.236], [.118, -.275]];
    g.tube(P.map(([x, y]) => H.world(s * x, y, H.faceZ(x, y) - .002)), t => .027 * H.hh * Math.sqrt(Math.max(.05, 1 - t * .9)) * (k > 1 ? .9 : 1), { seg: 8, mode: 'head' });
  }
}
