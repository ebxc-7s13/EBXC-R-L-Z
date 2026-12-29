// The body: turns age, sex, height, weight and build into a shape every garment can be cut from.
// Character faces +z. Its left side is +x. Bind pose is a T-pose. Units are metres.
import { PI, TAU, clamp, lerp, ss, table, curve, smin, ellipsoid } from './wr_math.js';

const HF = table([[3, .96], [6, 1.16], [10, 1.39], [13, 1.55], [16, 1.63], [20, 1.66], [55, 1.66], [90, 1.58]]);
const HM = table([[3, .97], [6, 1.17], [10, 1.39], [13, 1.57], [16, 1.72], [20, 1.78], [55, 1.78], [90, 1.70]]);
const HHF = table([[3, .220], [6, .234], [10, .242], [16, .250], [20, .254]]);
const HHM = table([[3, .222], [6, .236], [10, .245], [16, .258], [20, .265]]);

export const heightFor = s => lerp(HM(s.age), HF(s.age), s.sex === 'f' ? 1 : 0) * (1 + (s.height || 0) * .09);

export class Body {
  constructor(spec) {
    const age = clamp(spec.age ?? 28, 3, 90), f = spec.sex === 'f' ? 1 : 0;
    const w = clamp(spec.weight || 0, -1, 1), m = clamp(spec.build || 0, -1, 1);
    const c = 1 - ss(4, 17, age), old = ss(55, 85, age), mat = ss(12, 19, age);
    const H = heightFor({ ...spec, age }), hh = lerp(HHM(age), HHF(age), f) * (1 + (spec.height || 0) * .025), s = H / 1.7;
    // v(man, woman, child): sizes at 1.70 m, scaled to this body
    const fm = f * lerp(.25, 1, mat), v = (a, b, k) => lerp(lerp(a, b, fm), k, c) * s;
    Object.assign(this, { spec, age, f, c, old, H, hh, s, w });
    const chin = H - hh, sh = H * lerp(.806, .752, c), waist = H * lerp(.622, .585, c), hip = H * lerp(.527, .487, c), crotch = hip - .062 * s, knee = H * lerp(.283, .262, c), ankle = H * .05, gap = chin - sh;
    this.y = { chin, sh, waist, hip, crotch, knee, ankle, neck: sh + gap * .8, chest: lerp(waist, sh, .66), arm: lerp(waist, sh, .84), head: chin + hh * .5 };
    const fat = 1 + w * (w > 0 ? .20 : .11), mus = 1 + m * .09 * (1 - c), thin = 1 - old * .06;
    this.shX = v(.176, .149, .150) * (1 + m * .07 * (1 - c)) * (1 + w * .03) * (1 - old * .04);
    this.hipX = v(.088, .090, .080) * (1 + w * .05);
    this.neckR = v(.054, .0435, .050) * (1 + w * .1 + m * .08 * (1 - f));
    const belly = Math.max(0, w) * .055 * s + old * .014 * s + c * .004;
    const Y = this.y, up = waist - crotch, rib = lerp(waist, sh, .34);
    const A = [
      [crotch - .05 * s, .05 * s], [crotch, v(.150, .160, .146) * fat], [hip + .015 * s, v(.160, .173, .152) * fat], [lerp(hip, waist, .6), v(.150, .146, .148) * fat],
      [waist, v(.142, .117, .143) * fat * thin], [rib, v(.150, .125, .146) * lerp(1, fat, .8)], [Y.chest, v(.165, .136, .149) * mus * lerp(1, fat, .6)], [Y.arm, v(.167, .138, .146) * mus * lerp(1, fat, .4)],
      [sh, this.shX * 1.0], [sh + gap * .36, this.shX * .90], [sh + gap * .54, this.shX * .68], [sh + gap * .74, this.neckR * 1.48], [sh + gap * .95, this.neckR * 1.04], [chin + hh * .3, this.neckR]];
    const F = [
      [crotch - .05 * s, .03 * s], [crotch, v(.080, .078, .088)], [hip + .015 * s, v(.093, .090, .106) * fat + belly * .5], [lerp(hip, waist, .6), v(.096, .088, .118) * fat + belly],
      [waist, v(.094, .080, .118) * fat + belly * .9], [rib, v(.106, .088, .112) * lerp(1, fat, .8) + belly * .35], [Y.chest, v(.117, .092, .104) * mus * lerp(1, fat, .5)], [Y.arm, v(.105, .084, .094) * mus],
      [sh, v(.074, .062, .070)], [sh + gap * .36, v(.067, .057, .062)], [sh + gap * .54, v(.062, .052, .057)], [sh + gap * .74, this.neckR * 1.08], [sh + gap * .98, this.neckR], [chin + hh * .3, this.neckR]];
    const B = [
      [crotch - .05 * s, .04 * s], [crotch, v(.098, .104, .102) * fat], [hip + .015 * s, v(.113, .121, .112) * fat], [lerp(hip, waist, .6), v(.094, .090, .096) * fat],
      [waist, v(.083, .074, .088) * fat], [rib, v(.092, .080, .092) * fat], [Y.chest, v(.108, .090, .097) * mus * lerp(1, fat, .5)], [Y.arm, v(.110, .092, .096) * mus],
      [sh, v(.094, .080, .082)], [sh + gap * .36, v(.082, .070, .070)], [sh + gap * .54, v(.072, .062, .061)], [sh + gap * .74, this.neckR * 1.18], [sh + gap * .98, this.neckR], [chin + hh * .3, this.neckR]];
    this.pA = curve(A); this.pF = curve(F); this.pB = curve(B);
    this.cz = curve([[crotch, 0], [waist, .004 * s], [Y.chest, -.008 * s], [sh, -.014 * s], [chin, .002 * s], [H, .006 * s]]);
    // limbs
    const armL = H * lerp(.330, .315, c), upper = armL * .53;
    this.elbowX = this.shX + upper; this.wristX = this.shX + armL; this.handL = H * lerp(.100, .098, c); this.armZ = this.cz(sh);
    const af = lerp(1, fat, .7) * lerp(1, mus, 1.2) * (1 - old * .08);
    this.armProf = curve([[-.1, v(.044, .036, .039) * af], [0, v(.0495, .040, .0425) * af], [.24, v(.049, .039, .044) * af], [.5, v(.038, .032, .039) * af], [.64, v(.0405, .0335, .039) * af], [.95, v(.0265, .0225, .030) * lerp(1, af, .4)], [1.1, v(.0265, .0225, .030)]]);
    const lf = lerp(1, fat, .8) * lerp(1, mus, .7) * (1 - old * .07);
    this.legProf = curve([[-.1, v(.085, .088, .080) * lf], [0, v(.086, .087, .080) * lf], [.22, v(.074, .075, .071) * lf], [.52, v(.050, .046, .053) * lerp(1, lf, .7)], [.68, v(.055, .048, .053) * lf], [.94, v(.033, .028, .036)], [1.05, v(.035, .031, .037)]]);
    this.kneeX = this.hipX * .98; this.ankX = this.hipX * .93; this.ankZ = -.012 * s; this.kneeZ = .006 * s;
    this.footL = H * lerp(.150, .152, c); this.footW = this.footL * lerp(.185, .20, c);
    this.bust = f * ss(13, 20, age) * (1 + w * .25) * s;
    this.k = .045 * s;
    this.sample();
  }
  torso(x, y, z) {
    const a = this.pA(y), zz = z - this.cz(y), d = zz > 0 ? this.pF(y) : this.pB(y), n = 2.25;
    const l = Math.hypot(x, zz), k = Math.pow(Math.pow(Math.abs(x) / a, n) + Math.pow(Math.abs(zz) / d, n), 1 / n);
    let r = k < 1e-4 ? -Math.min(a, d) : l * (1 - 1 / k);
    if (this.bust > .01) {
      const b = this.bust, ax = Math.abs(x);
      if (y > this.y.waist && y < this.y.sh) r = smin(r, ellipsoid(ax - .064 * b, y - this.y.chest + .012 * b, z - .058 * b, .062 * b, .064 * b, .062 * b), .05 * b);
    }
    return r;
  }
  arm(x, y, z) {
    const ax = Math.abs(x), L = this.wristX - this.shX, t = (ax - this.shX) / L, r = this.armProf(t), yy = y - this.y.sh, zz = z - this.armZ;
    if (t < 0) return Math.hypot(ax - this.shX, yy, zz) - r;
    if (t > 1) return Math.hypot(ax - this.wristX, yy, zz) - r;
    return Math.hypot(yy, zz) - r * (1 - .1 * Math.abs(yy) / (Math.hypot(yy, zz) + 1e-5) * ss(.7, 1, t));
  }
  legAxis(y) {
    const Y = this.y, k = clamp((Y.hip - y) / (Y.hip - Y.knee), 0, 1), q = clamp((Y.knee - y) / (Y.knee - Y.ankle), 0, 1);
    return [lerp(lerp(this.hipX, this.kneeX, k), this.ankX, q), lerp(lerp(0, this.kneeZ, k), this.ankZ, q) - Math.sin(q * PI) * .010 * this.s];
  }
  legR(y) { const Y = this.y; return this.legProf((Y.hip - y) / (Y.hip - Y.ankle)); }
  leg(x, y, z) {
    const Y = this.y, ax = Math.abs(x), yy = clamp(y, Y.ankle * .6, Y.hip), [cx, cz] = this.legAxis(yy);
    return Math.hypot(ax - cx, y - yy, z - cz) - this.legR(yy);
  }
  field(x, y, z) {
    let d = 9; const Y = this.y;
    if (y > Y.crotch - .1) d = this.torso(x, y, z);
    if (y > Y.sh - .2) d = smin(d, this.arm(x, y, z), this.k);
    if (y < Y.hip + .15) d = smin(d, this.leg(x, y, z), this.k * .8);
    return d;
  }
  grad(fn, x, y, z) {
    const e = .003, a = fn.call(this, x + e, y - e, z - e), b = fn.call(this, x - e, y - e, z + e), c = fn.call(this, x - e, y + e, z - e), d = fn.call(this, x + e, y + e, z + e);
    let X = a - b - c + d, Yy = -a - b + c + d, Z = -a + b - c + d; const l = Math.hypot(X, Yy, Z) || 1;
    return [X / l, Yy / l, Z / l];
  }
  normal(x, y, z) { return this.grad(this.field, x, y, z); }
  ray(fn, ox, oy, oz, dx, dy, dz, max) {
    let r = 0;
    for (let i = 0; i < 18; i++) { const d = fn.call(this, ox + dx * r, oy + dy * r, oz + dz * r); r -= d * .95; if (r > max) return max; if (Math.abs(d) < 3e-4) break; }
    return Math.max(r, .002);
  }
  // Radius tables, so garments can look the surface up instead of tracing it again
  sample() {
    const Y = this.y, NT = this.NT = 48, NY = this.NY = 64, y0 = this.ty0 = Y.crotch - .03 * this.s, y1 = this.ty1 = Y.chin + .02 * this.s, lim = .016 * this.s;
    const T = this.T = new Float32Array(NT * NY), G = this.G = new Float32Array(NT * NY), nl = (x, y, z) => { let d = this.torso(x, y, z); if (y < Y.hip + .15) d = smin(d, this.leg(x, y, z), this.k * .8); return d; };
    for (let j = 0; j < NY; j++) {
      const y = lerp(y0, y1, j / (NY - 1)), cz = this.cz(y);
      for (let i = 0; i <= NT / 2; i++) {
        const th = i / NT * TAU, dx = Math.sin(th), dz = Math.cos(th), a = this.ray(nl, 0, y, cz, dx, 0, dz, .6);
        const r = y > Y.sh - .2 ? Math.min(this.ray(this.field, 0, y, cz, dx, 0, dz, .6), a + lim) : a;
        T[j * NT + i] = r; T[j * NT + (NT - i) % NT] = r;
      }
    }
    // hang line: loose cloth falls from the widest point above it instead of hugging the waist
    const jc = Math.round((Y.chest - y0) / (y1 - y0) * (NY - 1));
    for (let i = 0; i < NT; i++) { let mx = 0; for (let j = NY - 1; j >= 0; j--) { const r = T[j * NT + i]; if (j > jc) { G[j * NT + i] = r; mx = r; } else { mx = Math.max(mx, r); G[j * NT + i] = mx; } } }
  }
  look(tab, th, y) {
    const { NT, NY } = this, u = ((th / TAU) % 1 + 1) % 1 * NT, v = clamp((y - this.ty0) / (this.ty1 - this.ty0), 0, 1) * (NY - 1);
    const i = Math.floor(u) % NT, i1 = (i + 1) % NT, j = Math.min(Math.floor(v), NY - 2), a = u - Math.floor(u), b = v - j;
    return lerp(lerp(tab[j * NT + i], tab[j * NT + i1], a), lerp(tab[(j + 1) * NT + i], tab[(j + 1) * NT + i1], a), b);
  }
  /** Distance from the spine axis to the skin at angle th (0 = front, + = its left) and height y. hang 0..1 lets cloth fall straight. */
  torsoR(th, y, hang = 0) { return hang ? lerp(this.look(this.T, th, y), this.look(this.G, th, y), hang) : this.look(this.T, th, y); }
  /** Outline that wraps both legs, for skirts */
  hullR(th, y) {
    const Y = this.y, yy = Math.max(y, Y.ankle), [cx, cz] = this.legAxis(Math.min(yy, Y.hip)), r = this.legR(Math.min(yy, Y.hip)), ax = cx + r, az = r * 1.12;
    const e = 1 / Math.hypot(Math.sin(th) / ax, Math.cos(th) / az);
    return lerp(e, this.torsoR(th, Math.max(y, this.ty0)), ss(Y.crotch - .06 * this.s, Y.crotch + .05 * this.s, y));
  }
  /** Skin weights are a function of position alone, so skin and cloth at the same place always move together. */
  weights(x, y, z, mode) {
    const Y = this.y, s = this.s, ax = Math.abs(x), S = x >= 0 ? 0 : 1, W = [], add = (b, w) => { if (w > .002) W.push([b, w]); };
    const B = BONE, side = (l) => B[(S ? 'Right' : 'Left') + l];
    const spine = (k) => {
      const c = [[Y.hip + .03 * s, B.Hips], [Y.waist, B.Spine], [lerp(Y.waist, Y.sh, .42), B.Spine1], [lerp(Y.waist, Y.sh, .85), B.Spine2], [Y.neck, B.Neck], [Y.chin + .02 * s, B.Head]];
      if (y <= c[0][0]) return add(c[0][1], k); if (y >= c[5][0]) return add(c[5][1], k);
      for (let i = 1; i < 6; i++) if (y <= c[i][0]) { const t = ss(c[i - 1][0], c[i][0], y); add(c[i - 1][1], k * (1 - t)); add(c[i][1], k * t); return; }
    };
    if (mode === 'head') add(B.Head, 1);
    else if (mode === 'hair') { const t = ss(Y.sh - .03 * s, Y.chin, y); add(B.Head, t); add(B.Spine2, 1 - t); }
    else if (mode === 'hand') add(side('Hand'), 1);
    else if (mode === 'arm' || mode === 'torso') {
      let a = ss(this.shX - .030 * s, this.shX + .062 * s, ax);
      if (mode === 'torso') a *= ss(Y.sh - .12 * s, Y.sh - .03 * s, y);
      if (a > 0) {
        const e = ss(this.elbowX - .035 * s, this.elbowX + .035 * s, ax), h = ss(this.wristX - .02 * s, this.wristX + .012 * s, ax);
        add(side('Arm'), a * (1 - e)); add(side('ForeArm'), a * e * (1 - h)); add(side('Hand'), a * e * h);
      }
      const r = 1 - a;
      if (r > 0) {
        const cl = ss(.03 * s, this.shX, ax) * ss(Y.arm - .02 * s, Y.sh + .01 * s, y) * .75 * (y > Y.neck ? 0 : 1);
        add(side('Shoulder'), r * cl);
        const l = ss(Y.hip + .05 * s, Y.crotch - .01 * s, y) * r * (1 - cl), k = ss(-.05 * s, .05 * s, x);
        if (l > 0) { add(B.LeftUpLeg, l * k * .85); add(B.RightUpLeg, l * (1 - k) * .85); }
        spine(r * (1 - cl) - l * .85);
      }
    } else if (mode === 'leg') {
      const u = ss(Y.hip + .07 * s, Y.hip - .07 * s, y), k = ss(Y.knee + .045 * s, Y.knee - .045 * s, y), t = ss(Y.ankle + .015 * s, Y.ankle - .012 * s, y);
      add(B.Hips, 1 - u); add(side('UpLeg'), u * (1 - k)); add(side('Leg'), u * k * (1 - t));
      if (t > 0) { const q = ss(this.footL * .40, this.footL * .52, z); add(side('Foot'), u * k * t * (1 - q)); add(side('ToeBase'), u * k * t * q); }
    } else if (mode === 'skirt') {
      if (y > Y.hip + .05 * s) spine(1);
      else {
        const u = ss(Y.hip + .05 * s, Y.crotch - .12 * s, y) * .8, k = ss(-.16 * s, .16 * s, x), n = ss(Y.knee + .1 * s, Y.knee - .15 * s, y) * .55;
        add(B.Hips, 1 - u); add(B.LeftUpLeg, u * k * (1 - n)); add(B.RightUpLeg, u * (1 - k) * (1 - n)); add(B.LeftLeg, u * k * n); add(B.RightLeg, u * (1 - k) * n);
      }
    } else add(B[mode] ?? 0, 1); // any bone name
    W.sort((p, q) => q[1] - p[1]); W.length = Math.min(W.length, 4);
    let t = 0; for (const q of W) t += q[1]; for (const q of W) q[1] /= t || 1;
    return W;
  }
  /** Bone list: [name, parent, x, y, z] in bind pose */
  bones() {
    const Y = this.y, s = this.s, z = this.cz, o = [];
    const b = (n, p, x, y, zz) => o.push([n, p, x, y, zz]);
    b('Hips', null, 0, Y.hip + .03 * s, 0); b('Spine', 'Hips', 0, Y.waist - .02 * s, z(Y.waist)); b('Spine1', 'Spine', 0, lerp(Y.waist, Y.sh, .3), z(Y.chest)); b('Spine2', 'Spine1', 0, lerp(Y.waist, Y.sh, .65), z(Y.chest));
    b('Neck', 'Spine2', 0, Y.sh + (Y.chin - Y.sh) * .55, z(Y.sh)); b('Head', 'Neck', 0, Y.chin + .012 * s, 0);
    for (const [S, k] of [['Left', 1], ['Right', -1]]) {
      b(S + 'Shoulder', 'Spine2', k * .03 * s, Y.sh + .008 * s, this.armZ); b(S + 'Arm', S + 'Shoulder', k * this.shX, Y.sh, this.armZ); b(S + 'ForeArm', S + 'Arm', k * this.elbowX, Y.sh, this.armZ); b(S + 'Hand', S + 'ForeArm', k * this.wristX, Y.sh, this.armZ);
    }
    for (const [S, k] of [['Left', 1], ['Right', -1]]) {
      b(S + 'UpLeg', 'Hips', k * this.hipX, Y.hip, 0); b(S + 'Leg', S + 'UpLeg', k * this.kneeX, Y.knee, this.kneeZ); b(S + 'Foot', S + 'Leg', k * this.ankX, Y.ankle, this.ankZ); b(S + 'ToeBase', S + 'Foot', k * this.ankX, .02 * s, this.footL * .45);
    }
    return o;
  }
}
export const BONES = ['Hips', 'Spine', 'Spine1', 'Spine2', 'Neck', 'Head', 'LeftShoulder', 'LeftArm', 'LeftForeArm', 'LeftHand', 'RightShoulder', 'RightArm', 'RightForeArm', 'RightHand', 'LeftUpLeg', 'LeftLeg', 'LeftFoot', 'LeftToeBase', 'RightUpLeg', 'RightLeg', 'RightFoot', 'RightToeBase'];
export const BONE = Object.fromEntries(BONES.map((n, i) => [n, i]));
