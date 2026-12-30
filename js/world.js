// The park: terrain, road, lake, sky, mountains, light.
import * as THREE from 'three';
import { clamp, lerp, smooth, fbm, ridge, vnoise, rng, GLSL_NOISE } from './lib.js';

import { SIZE, N, CELL, HW, WATER } from './dims.js';
export { SIZE, N, CELL, HW, WATER };
import { WT, WAVES, WAVESV } from './waves.js';
import { env, ENV, CY, SEA } from './env.js';
import { TUN, slope, dryFloor } from './lake.js';
import { Peaks } from './peaks.js';

/* the valley road, from its junction with the loop to the city limits */ export const VALLEY = [[515, -425], [560, -500], [612, -585], [604, -690], [660, -780], [762, -820], [858, -772], [884, -664], [838, -556], [862, -450], [926, -352], [902, -238], [886, -126], [934, -38], [992, -3], [1040, 0], [1090, 0]];
const CP = [[-620, -100], [-560, -400], [-330, -610], [-20, -560], [170, -390], [390, -470], [640, -370], [690, -70], [560, 150], [620, 390], [390, 620], [70, 545], [-50, 350], [-250, 310], [-420, 500], [-650, 420], [-705, 150]];
export class World {
  constructor() { this.uMk = { value: null }; this.uTy = { value: null }; /* where grass is kept short, and which trees stand above: see meadow.js */
    const curve = new THREE.CatmullRomCurve3(CP.map(([x, z]) => new THREE.Vector3(x, 0, z)), true, 'centripetal'); curve.arcLengthDivisions = 2000;
    this.len = curve.getLength(); const n = this.rn = Math.round(this.len / 2); this.step = this.len / n;
    const P = curve.getSpacedPoints(n); this.rx = new Float32Array(n); this.rz = new Float32Array(n); this.ry = new Float32Array(n); this.tx = new Float32Array(n); this.tz = new Float32Array(n);
    for (let i = 0; i < n; i++) { this.rx[i] = P[i].x; this.rz[i] = P[i].z; }
    for (let i = 0; i < n; i++) { const a = (i + 1) % n, b = (i + n - 1) % n, dx = this.rx[a] - this.rx[b], dz = this.rz[a] - this.rz[b], l = Math.hypot(dx, dz); this.tx[i] = dx / l; this.tz[i] = dz / l; }
    let y = new Float32Array(n); for (let i = 0; i < n; i++)y[i] = Math.max(this.base(this.rx[i], this.rz[i]), WATER + 3.2);
    for (let k = 0; k < 3; k++) { const o = new Float32Array(n), R = 34; let s = 0; for (let j = -R; j <= R; j++)s += y[(j + n) % n]; for (let i = 0; i < n; i++) { o[i] = s / (2 * R + 1); s += y[(i + R + 1) % n] - y[(i - R + n) % n]; } y = o; }
    this.ry.set(y);
    { // the Narrows: the only road between the city and the park. It follows a valley north from the city and joins the loop on its northern side.
      let j = 0, jd = 1e9; for (let i = 0; i < n; i++) { const d = Math.hypot(this.rx[i] - VALLEY[0][0], this.rz[i] - VALLEY[0][1]); if (d < jd) { jd = d; j = i; } } this.js = j * this.step; const pts = VALLEY.map(p => [...p]); pts[0] = [this.rx[j], this.rz[j]];
      const c2 = new THREE.CatmullRomCurve3(pts.map(([x, z]) => new THREE.Vector3(x, 0, z)), false, 'centripetal'); c2.arcLengthDivisions = 1200; const m = Math.round(c2.getLength() / 2), Q = c2.getSpacedPoints(m), gr = a => { const b = new Float32Array(n + m + 1); b.set(a); return b; }; this.rx = gr(this.rx); this.rz = gr(this.rz); this.ry = gr(this.ry); this.tx = gr(this.tx); this.tz = gr(this.tz); this.nT = n + m + 1; this.ls = c2.getLength() / m; this.ll = this.ls * m;
      for (let i = 0; i <= m; i++) { const k = n + i, a = Q[Math.min(m, i + 1)], b = Q[Math.max(0, i - 1)], l = Math.hypot(a.x - b.x, a.z - b.z), u = i / m; this.rx[k] = Q[i].x; this.rz[k] = Q[i].z; this.tx[k] = (a.x - b.x) / l; this.tz[k] = (a.z - b.z) / l; this.ry[k] = lerp(this.ry[j], CY, smooth(.02, .93, u)) + Math.sin(Math.PI * smooth(.03, .9, u)) * 13 + Math.sin(Math.PI * 3 * smooth(.05, .85, u)) * 3.5; } }
    this.H = new Float32Array((N + 1) ** 2); this.D = new Float32Array((N + 1) ** 2).fill(999); this.I = new Int32Array((N + 1) ** 2).fill(-1); this.F = new Float32Array((N + 1) ** 2);
    const S = N + 1;
    for (let i = 0; i < this.nT; i++) {
      const cx = Math.round((this.rx[i] + SIZE / 2) / CELL), cz = Math.round((this.rz[i] + SIZE / 2) / CELL);
      for (let b = Math.max(0, cz - 26); b <= Math.min(N, cz + 26); b++)for (let a = Math.max(0, cx - 26); a <= Math.min(N, cx + 26); a++) { const d = Math.hypot(a * CELL - SIZE / 2 - this.rx[i], b * CELL - SIZE / 2 - this.rz[i]), k = b * S + a; if (d < this.D[k]) { this.D[k] = d; this.I[k] = i; } }
    }
    for (let b = 0; b <= N; b++)for (let a = 0; a <= N; a++) {
      const k = b * S + a, x = a * CELL - SIZE / 2, z = b * CELL - SIZE / 2; let h = this.base(x, z); const d = this.D[k];
      if (d < 104) { const r = this.road(x, z), w = smooth(10, 78, d); h = lerp(r.y, h, w); if (d > 10) h += (vnoise(x * .045, z * .045) - .45) * 5 * smooth(10, 30, d) * (1 - w); if (r.link) h = this.gorge(x, z, d, r, h); }
      this.H[k] = h;
    }
    for (let b = 0; b <= N; b++)for (let a = 0; a <= N; a++) { // forest cover 0..1
      const x = a * CELL - SIZE / 2, z = b * CELL - SIZE / 2, k = b * S + a, h = this.H[k]; let f = smooth(.40, .58, fbm(x * .0052 + 40, z * .0052 - 11, 4) + .06);
      f *= smooth(WATER + .8, WATER + 3.5, h) * (1 - smooth(150, 215, h)); const gx = this.H[k + (a < N ? 1 : 0)] - h, gz = this.H[k + (b < N ? S : 0)] - h; f *= 1 - smooth(.75, 1.25, Math.hypot(gx, gz) / CELL); this.F[k] = f;
    }
  }
  // Valley walls beside the Narrows, with a stream bed along one side
  gorge(x, z, d, r, h) {
    const u = r.l / this.ll, k = smooth(.05, .12, u) * (1 - smooth(.86, .94, u)) * (1 - smooth(935, 992, x)), rough = ridge(x * .011, z * .011, 4), wall = smooth(15, 66, d) * (30 + rough * 62) + smooth(30, 50, d) * (vnoise(x * .07, z * .07) - .5) * 9, far = smooth(66, 104, d);
    h = lerp(h, Math.max(h, lerp(r.y + wall, h, far)), k); const o = r.off - this.stream(r.l); return lerp(h, r.y - 3.5, Math.exp(-o * o / 24) * smooth(.08, .13, u) * (1 - smooth(.82, .88, u)));
  }
  stream(l) { return 17 + Math.sin(l * .021) * 3.2; } // how far from the middle of the road the water runs
  base(x, z) {
    const nz = (vnoise(x * .006, z * .006) - .5) * 160, cz = 1 - smooth(690, 900, Math.abs(z)), e = Math.max(smooth(690, 1010, Math.max(-x, Math.abs(z)) + nz), smooth(705, 835, x + nz * .4) * .8) * (1 - smooth(870, 1012, x) * cz), lake = 1 - smooth(110, 250, Math.hypot(x - 170, (z - 95) * 1.15) + (vnoise(x * .012, z * .012) - .5) * 90);
    let h = 30 + (fbm(x * .0031 + 7, z * .0031 + 3, 5) - .42) * 62; h = lerp(h, 15, lake); return lerp(h + e * (40 + ridge(x * .0036, z * .0036, 5) * 175), CY - .4, smooth(880, 1014, x) * cz);
  }
  grid(A, x, z) { const S = N + 1; x = clamp((x + SIZE / 2) / CELL, 0, N - .001); z = clamp((z + SIZE / 2) / CELL, 0, N - .001); const i = x | 0, j = z | 0, u = x - i, v = z - j, k = j * S + i, a = A[k], b = A[k + 1], c = A[k + S], d = A[k + S + 1]; return u + v < 1 ? a + (b - a) * u + (c - a) * v : d + (c - d) * (1 - u) + (b - d) * (1 - v); }
  // Closest point on the road: distance, arc position, height, direction, side (+1 = left of travel)
  road(x, z, o = this._r ??= {}) {
    const S = N + 1, i = clamp(Math.round((x + SIZE / 2) / CELL), 0, N), j = clamp(Math.round((z + SIZE / 2) / CELL), 0, N); let c = this.I[j * S + i], n = this.rn; o.d = 999; o.i = c; if (c < 0) { o.y = 0; return o; }
    let bd = 1e9; for (let k = c - 5; k <= c + 5; k++) {
      const L = c >= n; if (L && (k < n || k > this.nT - 2)) continue; const a = L ? k : (k + n) % n, b = L ? k + 1 : (k + 1 + n) % n, ax = this.rx[a], az = this.rz[a], ex = this.rx[b] - ax, ez = this.rz[b] - az, t = clamp(((x - ax) * ex + (z - az) * ez) / (ex * ex + ez * ez)), qx = ax + ex * t - x, qz = az + ez * t - z, d = qx * qx + qz * qz;
      if (d < bd) { bd = d; o.i = a; o.t = t; o.y = lerp(this.ry[a], this.ry[b], t); o.tx = lerp(this.tx[a], this.tx[b], t); o.tz = lerp(this.tz[a], this.tz[b], t); }
    }
    o.link = c >= n; const i2 = o.link ? o.i + 1 : (o.i + 1) % n; o.d = Math.sqrt(bd); o.s = o.link ? this.js : (o.i + o.t) * this.step; o.l = o.link ? (o.i - n + o.t) * this.ls : 0; /* metres from the junction, on the valley road */ const px = lerp(this.rx[o.i], this.rx[i2], o.t), pz = lerp(this.rz[o.i], this.rz[i2], o.t); o.off = (x - px) * o.tz - (z - pz) * o.tx; return o;
  }
  // How far from tarmac, for tyre grip
  rough(x, z) { return x > 1020 ? this.city?.rough(x, z) ?? 0 : this.grid(this.D, x, z); }
  height(x, z) { if (this.trail) { const y = this.trail.over(x, z); if (y !== null) return y; } if (x > 1020 && this.city) { const c = this.city.height(x, z); return x > 1024 && this.peaks && Math.abs(z) > 690 ? Math.max(c, this.peaks.height(x, z)) : c; } if (this.peaks && (x < -1024 || z < -1024 || z > 1024)) return this.peaks.height(x, z); const S = N + 1, i = clamp(Math.round((x + SIZE / 2) / CELL), 0, N), j = clamp(Math.round((z + SIZE / 2) / CELL), 0, N); if (this.D[j * S + i] < 11) { const r = this.road(x, z); if (r.d < HW + 1.4) return r.y; const t = this.grid(this.H, x, z); return r.d < HW + 3 ? lerp(r.y, t, (r.d - HW - 1.4) / 1.6) : t; } return this.grid(this.H, x, z); }
  // Roofs and pads that carry somebody who is already up there. Null when there is none under this height
  decks = [];
  deck(x, z, y) { let b = null; for (const d of this.decks) if (y > d.y - 1.1 && (d.r ? (x - d.x) ** 2 + (z - d.z) ** 2 < d.r * d.r : Math.abs(x - d.x) < d.hx && Math.abs(z - d.z) < d.hz)) { const q = d.f ? d.f(x, z, y) : d.y; if (q > -1e8 && (b === null || q > b)) b = q; } return b; }
  floor(x, z, y) { if (x < 100 && x > 20 && z < -70 && z > -250) { const f = dryFloor(x, z, y); if (f !== null) return f; } const h = this.height(x, z), d = this.decks.length ? this.deck(x, z, y) : null; return d === null ? h : Math.max(h, d); }
  normal(x, z, v, e = 1) { return v.set(this.height(x - e, z) - this.height(x + e, z), 2 * e, this.height(x, z - e) - this.height(x, z + e)).normalize(); }
  at(s, off = 0, v = new THREE.Vector3()) { const f = ((s / this.step) % this.rn + this.rn) % this.rn, i = f | 0, j = (i + 1) % this.rn, t = f - i, tx = lerp(this.tx[i], this.tx[j], t), tz = lerp(this.tz[i], this.tz[j], t); v.set(lerp(this.rx[i], this.rx[j], t) + tz * off, 0, lerp(this.rz[i], this.rz[j], t) - tx * off); v.y = this.height(v.x, v.z); v.tx = tx; v.tz = tz; return v; }
  // The same for the valley road: l metres from the junction, up to ll at the city
  linkAt(l, off = 0, v = new THREE.Vector3()) { const f = clamp(l / this.ls, 0, this.nT - this.rn - 1.001), i = this.rn + (f | 0), t = f - (f | 0), tx = lerp(this.tx[i], this.tx[i + 1], t), tz = lerp(this.tz[i], this.tz[i + 1], t); v.set(lerp(this.rx[i], this.rx[i + 1], t) + tz * off, 0, lerp(this.rz[i], this.rz[i + 1], t) - tx * off); v.y = this.height(v.x, v.z); v.tx = tx; v.tz = tz; return v; }
  linkBend(l) { const a = this.linkAt(l - 12, 0, this._b1 ??= new THREE.Vector3()), ax = a.tx, az = a.tz, b = this.linkAt(l + 12, 0, this._b1); return Math.asin(clamp(ax * b.tz - az * b.tx, -1, 1)) / 24; }
  curvature(s) { const i = ((Math.round(s / this.step) % this.rn) + this.rn) % this.rn, a = (i + 6) % this.rn, b = (i - 6 + this.rn) % this.rn; return Math.asin(clamp(this.tx[b] * this.tz[a] - this.tz[b] * this.tx[a], -1, 1)) / (12 * this.step); }

  build(scene, T, q, R, peaks) {
    const S = N + 1; this.scene = scene;
    // Height, road distance and forest cover, for shaders that place grass and shorelines.
    const d = new Float32Array(S * S * 4); for (let k = 0; k < S * S; k++) { d[k * 4] = this.H[k]; d[k * 4 + 1] = this.D[k]; d[k * 4 + 2] = this.F[k]; d[k * 4 + 3] = this.zone?.[k] || 0; }
    const map = this.map = new THREE.DataTexture(d, S, S, THREE.RGBAFormat, THREE.FloatType); map.needsUpdate = true;
    this.mapGLSL = `uniform sampler2D wMap;vec4 wAt(vec2 p){vec2 q=clamp((p+${(SIZE / 2).toFixed(1)})/${CELL.toFixed(1)},vec2(0.),vec2(${N}.-.001));ivec2 i=ivec2(q);vec2 f=q-vec2(i);vec4 a=texelFetch(wMap,i,0),b=texelFetch(wMap,i+ivec2(1,0),0),c=texelFetch(wMap,i+ivec2(0,1),0),d=texelFetch(wMap,i+ivec2(1,1),0);return f.x+f.y<1.?a+(b-a)*f.x+(c-a)*f.y:d+(c-d)*(1.-f.x)+(b-d)*(1.-f.y);}`;
    this.ripples(); this.terrain(scene, T, q); if (peaks) this.peaks = new Peaks(this, peaks, T, q, R, scene); this.roadMesh(scene, T); this.water(scene);
    scene.fog = new THREE.FogExp2(0xffffff, .00074);
    const sun = this.sun = new THREE.DirectionalLight('#ffdcae', 4.6); sun.castShadow = true; sun.shadow.mapSize.setScalar(q.shadow); const c = sun.shadow.camera, E = this.sE = q.shadowR; c.left = c.bottom = -E; c.right = c.top = E; c.near = 10; c.far = 520; c.updateProjectionMatrix(); sun.shadow.bias = -.00012; sun.shadow.normalBias = .05; scene.add(sun, sun.target);
  }
  terrain(scene, T, q) {
    const S = N + 1, mat = this.tMat = new THREE.MeshStandardMaterial({ roughness: 1, metalness: 0, envMapIntensity: 1 }), far = q.name === 'low';
    mat.onBeforeCompile = s => { env(s);
      Object.assign(s.uniforms, { uMk: this.uMk, uTy: this.uTy, uGr: { value: q.grassR }, uZ: { value: this.grounds || [0, 1, 2, 3].map(() => new THREE.Vector4(0, 0, 1e-3, 1)) } });
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 splat;varying vec3 vS,vW,vN2;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvS=splat;vW=position;vN2=normal;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
        varying vec3 vS,vW,vN2;uniform vec4 uZ[4];uniform sampler2D uMk,uTy;uniform float uGr,uFall;vec3 gNm;float gR;${GLSL_NOISE}
float ridgeN(vec3 p){float s=0.,a=.5;for(int i=0;i<4;i++){s+=a*(1.-abs(n3(p)*2.-1.));p=p*2.1+3.7;a*=.5;}return s;}`)
        .replace('#include <map_fragment>', `
        float ds=length(vViewPosition),fk=smoothstep(12.,120.,ds);vec2 u=vW.xz;float nz=n3(vec3(u*.035,1.))*.6+n3(vec3(u*.16,4.))*.4,n1=n3(vec3(u*.9,2.));vec3 fn=normalize(vN2);
        float sl=1.-fn.y,rw=smoothstep(.16,.34,sl+(nz-.5)*.16),gv=smoothstep(8.6,5.6,vS.y+(n1-.5)*2.6),lawn=clamp(-vS.x,0.,1.),wood=max(vS.x,0.),fw=smoothstep(.18,.62,wood+(nz-.5)*.5+(n1-.5)*.25)*(1.-lawn);vec2 mu=(u+1024.)/2048.;vec4 ty=texture2D(uTy,mu);fw=max(fw*smoothstep(.0,.22,ty.a+wood*.25),smoothstep(.12,.62,ty.a+(nz-.5)*.45+(n1-.5)*.35)*(1.-lawn));vec3 c=vec3(0.),nm=vec3(.5,.5,1.);bool nr=ds<140.;
        if(rw<.995){float gk=.35+.4*fk;vec3 g=sf2(SF_grass,u*.31,gk);float lum=dot(g,vec3(.33));c=mix(vec3(.082,.118,.030),vec3(.215,.182,.074),smoothstep(.30,.80,nz)*.86)*(.35+2.1*lum)*1.05;/* between the blades it is dark; further away one only sees the tips */float gA=texture2D(uMk,mu).r*(1.-smoothstep(uGr*.30,uGr*.98,ds))*(1.-lawn*.45)*smoothstep(7.,9.,vS.y);c*=mix(1.,clamp(lum*lum*8.5,.22,1.25)*mix(.72,.42,n3(vec3(u*7.,1.))),gA);c*=mix(1.,.74+.52*(n3(vec3(u*.85,8.))*.6+n3(vec3(u*2.9,5.))*.4),smoothstep(uGr*.35,uGr*.95,ds)*(1.-lawn)*(1.-smoothstep(200.,420.,ds)));if(lawn>0.){float mw=smoothstep(-.12,.12,sin(u.x*.55+u.y*.32));c=mix(c,mix(vec3(.082,.132,.034),vec3(.108,.158,.042),mw)*(.45+1.7*lum)*(.88+.24*n1),lawn);}if(nr)nm=(sfn(SF_grass,u*.31)*.5+.5);if(fw>.004){float sm=ty.r+ty.g+ty.b+.02;vec3 lt=sf2(SF_litter,u*.26,.3+.4*fk);float ll=dot(lt,vec3(.3,.5,.2));lt=mix(vec3(ll),lt,.55);/* what lies on the ground under each kind of tree, as photographed: needles, gold leaves, brown leaves */vec3 l1=sf2(SF_leaves,u*.43,.18),l2=sf2(SF_leaves2,u*.39,.22);vec3 pt=mix(ll*vec3(.46,.33,.235),l2*vec3(1.25,1.05,1.),.40),as=mix(ll*vec3(.62,.46,.30),mix(vec3(dot(l1,vec3(.33)))*vec3(1.25,.92,.62),l1*1.15,.35+.65*uFall),.62),bl=mix(lt*vec3(.52,.42,.31),l2*vec3(1.75,1.55,1.5),.62);lt=mix(bl,(pt*ty.r+as*ty.g+bl*ty.b)/sm,min(1.,sm*2.));/* moss in the damp hollows */lt=mix(lt,vec3(.075,.105,.022)*(.5+1.6*ll),smoothstep(.52,.70,n3(vec3(u*.31,6.))*.65+n1*.35)*.75*(1.-smoothstep(150.,220.,vW.y)));c=mix(c,lt,fw*.90);if(nr)nm=mix(nm,mix(sfn(SF_litter,u*.26),sfn(SF_leaves2,u*.39),.6)*.5+.5,fw);}}
        float big=ds>80.||vW.y>130.?ridgeN(vW*.022):.5;
        if(rw>.004){vec3 an=abs(fn);vec2 q=an.y>.62?u:an.x>an.z?vW.zy:vW.xy;vec3 r=ds<320.?sf2(SF_rock,q*.07,.4):vec3(0.);/* close by: the grain and the cracks of the stone */if(ds<110.)r*=mix(vec3(1.),sf(SF_cliff,q*.21)*SFM,.75*(1.-smoothstep(45.,110.,ds)));if(ds>60.)r=mix(r,mix(sf(SF_rock,q*.0131),sf(SF_rock,q.yx*.0047+.3),.5)*vec3(.95,.92,.92),ds<320.?smoothstep(60.,320.,ds)*.92:1.);r*=vec3(1.05,1.,.96)*mix(1.,.35+1.0*big,smoothstep(80.,400.,ds));c=mix(c,r,rw);if(nr)nm=mix(nm,normalize(sfn(SF_rock,q*.07)+vec3(sfn(SF_cliff,q*.21).xy*1.1*(1.-smoothstep(30.,110.,ds)),0.))*.5+.5,rw);}
        float far=smoothstep(120.,520.,ds);if(far>0.&&wood>0.){vec3 trees=mix(vec3(.030,.052,.018),vec3(.10,.085,.02),smoothstep(.55,.8,nz));c=mix(c,trees*(.6+.8*n3(vec3(u*.12,9.))),far*wood*.8*(1.-rw*.6));}
        if(gv>.004)c=mix(c,sf2(SF_gravel,u*.42,.2)*vec3(.92,.84,.72),gv);
        float wet=smoothstep(1.5,-.3,vS.z+(nz-.5)*1.4);c=mix(c,vec3(.30,.25,.17)*(.7+.6*n1),wet*.9);c*=1.-.45*smoothstep(.6,-.1,vS.z)*smoothstep(-1.6,-.2,vS.z);
        /* the lake bed: pale rippled sand, darker stones in the hollows, and dancing light */if(vS.z<-.2){float dk=smoothstep(-.2,-2.,vS.z),rp=sin(u.x*3.1+nz*9.+sin(u.y*.7)*1.6)*.5+.5;vec3 sd=mix(vec3(.25,.22,.15),vec3(.44,.39,.27),rp*.45+n1*.55);sd*=.72+.5*n3(vec3(u*.021,3.));sd=mix(sd,sf2(SF_gravel,u*.3,.2)*vec3(.62,.60,.55),smoothstep(.50,.66,n3(vec3(u*.075,6.)))*.8);sd=mix(sd,vec3(.10,.17,.09),smoothstep(.60,.74,n3(vec3(u*.05,9.)))*.65);{float pe=n3(vec3(u*6.5,2.));sd=mix(sd,vec3(.24,.23,.21)*(.5+n1),smoothstep(.66,.80,pe)*.45);}c=mix(c,sd,dk*(1.-rw*.8));/* from the noise and not from the picture of waves: most graphics cards allow 16 pictures in one material, and this one has them all */float a=n3(vec3(u*1.7+uClock*vec2(.13,.08),uClock*.21)),b=n3(vec3(u.yx*2.1-uClock*vec2(.10,.14),uClock*.17+7.));float cs=pow(clamp(1.-abs(a-b)*4.6,0.,1.),4.);c*=1.+cs*.85*dk*smoothstep(-.4,-3.,vS.z)*exp(vS.z*.05)*(1.-uNight*.7)*(1.-uOver*.8)*smoothstep(130.,40.,ds);}
        float sn=vW.y>100.?smoothstep(215.,330.,vW.y+(nz-.5)*70.+(big-.5)*150.)*smoothstep(.66,.40,sl+(big-.5)*.55):0.;c=mix(c,vec3(.86,.90,.97),sn);
        /* places with ground of their own: x, z, size, kind. 1 white crust and rust, 2 dry dig, 3 red rock, 4 snow */
        for(int i=0;i<4;i++){vec4 q=uZ[i];float d=length(u-q.xy)/q.z+(nz-.5)*.34+(n1-.5)*.10;if(d>1.)continue;float k=1.-smoothstep(.72,.96,d);vec3 a;if(q.w<1.5)a=mix(mix(vec3(.25,.205,.155),vec3(.37,.325,.265),n1),mix(vec3(.36,.155,.05),vec3(.42,.28,.075),nz),smoothstep(.52,.72,n3(vec3(u*.13,3.)))*.75);else if(q.w<2.5)a=mix(vec3(.36,.27,.17),vec3(.50,.40,.26),n1*.6+nz*.4);else if(q.w<3.5)a=mix(vec3(.40,.16,.075),vec3(.56,.29,.15),n1*.5+nz*.5);else {a=mix(vec3(.58,.66,.78),vec3(.76,.81,.88),n1*.4+nz*.6);k=1.-smoothstep(.84,.94,d);sn=max(sn,k);}c=mix(c,a,k);rw*=1.-k;}
        c*=1.-.40*max(wood*.55,ty.a)*(1.-gv);/* right in front of the feet: crumbs of earth, stalks, single leaves and the dark between them */float mk2=ds<46.?1.-smoothstep(13.,46.,ds):0.;if(mk2>0.){float m=mix(dot(sf(SF_gravel,u*.97),vec3(1.64)),dot(sf(SF_leaves,u.yx*.83),vec3(2.76)),min(1.,fw*1.3));c*=mix(1.,clamp(m,.28,2.2),.60*mk2*(1.-rw)*(1.-sn)*(1.-lawn*.6)*(1.-wet));}diffuseColor.rgb*=c;
        gNm=mix(nm*2.-1.,vec3(0.,0.,1.),fk*.75*(1.-rw)+sn*.7*(1.-fk));gNm.xy*=1.+.7*mk2;gR=mix(mix(.95,.6,wet),.55,sn);diffuseColor.rgb*=1.-.30*uPud*(1.-sn);gR=mix(gR,.62,uPud*.7);`)
        .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=gR;')
        .replace('#include <normal_fragment_maps>', '{vec3 wn=normalize(vN2);wn=normalize(vec3(wn.x+gNm.x*wn.y,wn.y*max(gNm.z,.2),wn.z+gNm.y*wn.y));normal=normalize((viewMatrix*vec4(wn,0.)).xyz);}');
    };
    const M = 16, C = N / M, idx = [1, 2, 4].map(st => { const a = [], W = C + 1, v = (i, j) => j * W + i, sk = W * W; for (let j = 0; j < C; j += st)for (let i = 0; i < C; i += st) { const p = v(i, j), r = v(i + st, j), t = v(i, j + st), w = v(i + st, j + st); a.push(p, t, r, r, t, w); } for (let i = 0; i < C; i += st) { const e = [[v(i, 0), v(i + st, 0), 0], [v(i, C), v(i + st, C), 1], [v(0, i), v(0, i + st), 2], [v(C, i), v(C, i + st), 3]]; for (const [p, r, k] of e) { const p2 = sk + k * W + i, r2 = p2 + st; k === 0 || k === 3 ? a.push(p, r, p2, r, r2, p2) : a.push(p, p2, r, r, p2, r2); } } return new THREE.BufferAttribute(new Uint16Array(a), 1); });
    const nor = (i, j) => { const g = (a, b) => this.H[clamp(b, 0, N) * S + clamp(a, 0, N)]; const x = g(i - 1, j) - g(i + 1, j), z = g(i, j - 1) - g(i, j + 1), l = Math.hypot(x, 2 * CELL, z); return [x / l, 2 * CELL / l, z / l]; };
    this.chunks = [];
    for (let cz = 0; cz < M; cz++)for (let cx = 0; cx < M; cx++) {
      const W = C + 1, n = W * W + 4 * W, p = new Float32Array(n * 3), no = new Float32Array(n * 3), sp = new Float32Array(n * 3);
      const set = (o, i, j, dy) => { const k = j * S + i, h = this.H[k], D = this.D[k], x = i * CELL - SIZE / 2, z = j * CELL - SIZE / 2; p[o * 3] = x; p[o * 3 + 1] = h + dy - (D < HW + 1 ? .5 : D < 10 ? .16 : 0); p[o * 3 + 2] = z; const m = nor(i, j); no.set(m, o * 3); sp[o * 3] = this.zone?.[k] ? -1 : this.F[k] * smooth(8, 16, D); sp[o * 3 + 1] = Math.min(D, 50); sp[o * 3 + 2] = h - WATER; };
      for (let j = 0; j < W; j++)for (let i = 0; i < W; i++)set(j * W + i, cx * C + i, cz * C + j, 0);
      for (let i = 0; i < W; i++) { set(W * W + i, cx * C + i, cz * C, -7); set(W * W + W + i, cx * C + i, cz * C + C, -7); set(W * W + 2 * W + i, cx * C, cz * C + i, -7); set(W * W + 3 * W + i, cx * C + C, cz * C + i, -7); }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.BufferAttribute(no, 3)); g.setAttribute('splat', new THREE.BufferAttribute(sp, 3)); g.setIndex(idx[0]); g.computeBoundingSphere(); const m = new THREE.Mesh(g, mat); m.receiveShadow = true; m.matrixAutoUpdate = false; m.renderOrder = 60; m.L = 0; scene.add(m); this.chunks.push(m);
    }
    /* Far ground: sixteen tiles joined into one, so a distant mountainside is one call and not sixteen */
    const F4 = 4, used = [...new Set(idx[2].array)], to = new Map(used.map((v, i) => [v, i])), nu = used.length, joined = []; for (let bz = 0; bz < M; bz += F4) for (let bx = 0; bx < M; bx += F4) { const kids = []; for (let z = 0; z < F4; z++) for (let x = 0; x < F4; x++) kids.push(this.chunks[(bz + z) * M + bx + x]); const g = new THREE.BufferGeometry(); for (const n of ['position', 'normal', 'splat']) { const a = new Float32Array(nu * 3 * kids.length); kids.forEach((m, q) => { const b = m.geometry.attributes[n].array; used.forEach((v, i) => { for (let c = 0; c < 3; c++) a[(q * nu + i) * 3 + c] = b[v * 3 + c]; }); }); g.setAttribute(n, new THREE.BufferAttribute(a, 3)); } const ix = new Uint16Array(idx[2].count * kids.length); kids.forEach((_, q) => idx[2].array.forEach((v, i) => { ix[q * idx[2].count + i] = to.get(v) + q * nu; })); g.setIndex(new THREE.BufferAttribute(ix, 1)); g.computeBoundingSphere(); const m = new THREE.Mesh(g, mat); m.receiveShadow = true; m.matrixAutoUpdate = false; m.renderOrder = 60; m.visible = false; scene.add(m); joined.push({ m, kids }); }
    this.lod = c => { for (const m of this.chunks) { const s = m.geometry.boundingSphere, d = Math.hypot(s.center.x - c.x, s.center.z - c.z) - 90, L = d < (far ? 60 : 170) ? 0 : d < (far ? 260 : 480) ? 1 : 2; if (L !== m.L) { m.L = L; m.geometry.setIndex(idx[L]); } } for (const b of joined) { const all = b.kids.every(k => k.L === 2); if (b.m.visible !== all) { b.m.visible = all; for (const k of b.kids) k.visible = !all; } } for (const r of this.strips) { const s = r.geometry.boundingSphere; r.visible = Math.hypot(s.center.x - c.x, s.center.z - c.z) < 1000 + s.radius; } };
  }
  roadMesh(scene, T) {
    const n = this.rn, prof = [[-HW - 1.5, -.55], [-HW - .25, -.03], [-HW, .012], [0, .022], [HW, .012], [HW + .25, -.03], [HW + 1.5, -.55]], W = prof.length, seg = 60;
    const mat = this.rMat = new THREE.MeshStandardMaterial({ roughness: .86, envMapIntensity: 1 }); mat.polygonOffset = true; mat.polygonOffsetFactor = -1; mat.polygonOffsetUnits = -1;
    mat.onBeforeCompile = s => { env(s);
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec2 rd;varying vec2 vRd;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvRd=rd;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec2 vRd;float rR;${GLSL_NOISE}`).replace('#include <map_fragment>', `
        vec2 q=vRd;float x=abs(q.x),nz=n3(vec3(q*vec2(.5,.13),3.)),nf=n3(vec3(q*vec2(6.,6.),1.)),nh=n3(vec3(q*22.,7.));vec3 a2=sf2(SF_asph2,q*.16,.35)*SFM,a=mix(sf2(SF_asph,q*.19,.42)*1.12,a2*vec3(.132,.129,.123),.46)*mix(.70,1.04,nz);
        float tr=exp(-pow((x-1.75),2.)*2.2)*.0+exp(-pow(abs(x-2.55)-.82,2.)*7.);a*=1.-.20*tr;a=mix(a,a*vec3(1.08,1.02,.92),.5);
        float wr=smoothstep(.30,.62,nf*.55+nh*.45+.18);float yl=(1.-smoothstep(.055,.075,abs(x-.17)));float ed=1.-smoothstep(.055,.075,abs(x-${(HW - .45).toFixed(2)}));
        a=mix(a,vec3(.72,.44,.05),yl*wr*.92);a=mix(a,vec3(.70,.69,.64),ed*wr*.85);
        float gv=smoothstep(${(HW - .22).toFixed(2)},${(HW + .1).toFixed(2)},x+(nf-.5)*.55);a=mix(a,sf2(SF_gravel,q*.42,.3)*vec3(.92,.84,.72),gv);rR=mix(.62+.30*nz-.12*tr,.97,gv);if(uPud>.01){float pd=uPud*(1.-gv)*mix(.45,1.,smoothstep(.42,.62,nz+tr*.25));a*=1.-.42*pd;rR=mix(rR,.10,pd*.92);}diffuseColor.rgb*=a;`)
        .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=rR;').replace('#include <normal_fragment_maps>', '{vec3 t=sfn(SF_asph,vRd*.19);t.xy*=.75;normal=reliefN(normal,-vViewPosition,vRd*.19,t);}');
    };
    this.strips = []; const parts = []; for (let c = 0; c < n; c += seg) parts.push([c, Math.min(seg, n - c), false]); for (let c = n + 3; c < this.nT - 1; c += seg) parts.push([c, Math.min(seg, this.nT - 1 - c), true]);
    for (const [c, m, link] of parts) {
      const _ = 0, p = [], no = [], uv = [], rd = [], ix = [];
      for (let k = 0; k <= m; k++) { const i = link ? c + k : (c + k) % n, a = link ? Math.min(this.nT - 1, i + 1) : (i + 1) % n, b = link ? Math.max(n, i - 1) : (i + n - 1) % n, gy = (this.ry[a] - this.ry[b]) / (2 * this.step); prof.forEach(([o, y], w) => { const x = this.rx[i] + this.tz[i] * o, z = this.rz[i] - this.tx[i] * o; p.push(x, this.ry[i] + y, z); const sl = w === 0 ? -.4 : w === W - 1 ? .4 : 0, nx = -gy * this.tx[i] + sl * this.tz[i], nz = -gy * this.tz[i] - sl * this.tx[i], l = Math.hypot(nx, 1, nz); no.push(nx / l, 1 / l, nz / l); uv.push(o * .19, (c + k) * this.step * .19); rd.push(o, (c + k) * this.step); if (k < m && w < W - 1) { const q = k * W + w; ix.push(q, q + W, q + 1, q + 1, q + W, q + W + 1); } }); }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(no, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('rd', new THREE.Float32BufferAttribute(rd, 2)); g.setIndex(ix); const t = new THREE.Vector3().fromArray(p, 0), u = new THREE.Vector3().fromArray(p, W * 3), v = new THREE.Vector3().fromArray(p, 3); if (u.sub(t).cross(v.sub(t)).y < 0) { for (let k = 0; k < ix.length; k += 3) { const h = ix[k]; ix[k] = ix[k + 1]; ix[k + 1] = h; } g.setIndex(ix); }
      const me = new THREE.Mesh(g, mat); me.receiveShadow = true; me.renderOrder = 1; scene.add(me); g.computeBoundingSphere(); this.strips.push(me);
    }
  }
  // Lake and stream water. What stands around it is mirrored by following the reflected ray over the height map, so no second picture is drawn
  waterMat(level, flow = [0, 0, 0], near = 0) {
    const lake = level === WATER, RG = near ? near.toFixed(1) : '0.';
    const m = new THREE.MeshStandardMaterial({ color: '#0b2426', roughness: .05, metalness: .02, transparent: true, premultipliedAlpha: true, envMapIntensity: 1.25 }), n = this.fine === false ? 7 : 15;
    m.onBeforeCompile = s => { env(s);
      Object.assign(s.uniforms, { wMap: { value: this.map }, nt: { value: this.nt }, uT: this.wT, uLv: { value: level }, uFl: { value: new THREE.Vector3(...flow) }, uFoam: this.foam, ...(lake ? this.wv : {}) }); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vW;' + (near ? `\n${this.mapGLSL}${WAVESV}` : '')).replace('#include <begin_vertex>', '#include <begin_vertex>\nvW=(modelMatrix*vec4(position,1.)).xyz;' + (near ? `\n{float q=1.-smoothstep(.72,.98,max(abs(position.x),abs(position.z))/${RG});float up=(windW(vW.xz,0.).x*smoothstep(0.,1.8,vW.y-wAt(vW.xz).x)+rippleW(vW.xz).x)*q;transformed.y+=up;vW.y+=up;}` : ''));
      s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vW;uniform sampler2D nt;uniform float uT,uLv;uniform vec3 uFl,uFoam;vec3 gW;float gFo,gEd,gVar;vec4 gRp;${this.mapGLSL}${GLSL_NOISE}${lake ? WAVES : ''}
        /* the lake's own shoreline, as smooth as the land beside it: see shore() in lake.js */ float shoreD(vec2 p){p-=vec2(60.,5.);float t=atan(p.y,p.x),c=abs(cos(t))/292.,s=abs(sin(t))/222.,r=pow(pow(c,2.4)+pow(s,2.4),-1./2.4)*(1.+.040*sin(3.*t+.6)+.026*sin(5.*t+2.)+.010*sin(11.*t+1.));vec3 b=vec3(t)-vec3(.7333,2.55,2.95);b=atan(sin(b),cos(b))/vec3(.30,.16,.16);b=exp(-b*b);return length(p)-r-60.*b.x+20.*b.y-14.*b.z;}
        vec4 wN(vec2 p){return texelFetch(wMap,ivec2(clamp((p+${(SIZE / 2).toFixed(1)})/${CELL.toFixed(1)}+.5,vec2(0.),vec2(${N}.))),0);}`).replace('#include <map_fragment>', `${level === WATER ? `if(abs(vW.x-${TUN.x.toFixed(1)})<${(TUN.w + .1).toFixed(2)}&&vW.z>${(TUN.z0 - .5).toFixed(1)}&&vW.z<${this.dryEnd().toFixed(1)})discard;${near ? '' : 'if(uNr.z>0.&&max(abs(vW.x-uNr.x),abs(vW.z-uNr.y))<uNr.z)discard;'}` : ''}vec2 fl=uFl.xy*uFl.z*uT;float dp=uLv-wAt(vW.xz).x,D=length(vViewPosition);${lake ? `if(abs(dp)<1.8&&abs(vW.x-60.)<400.&&abs(vW.z-5.)<380.){float sd1=shoreD(vW.xz);dp=mix(dp,-sd1*.15,1.-smoothstep(6.,10.,abs(sd1)));}` : ''}float n0=n3(vec3((vW.xz-fl)*.55,uT*.35));
        float lap=dp+.10*sin(uT*1.1+vW.x*.5+vW.z*.38)+.07*(n0-.5);float fo=smoothstep(.13,.02,lap)*.42*smoothstep(.2,.7,n0)+smoothstep(.05,.0,abs(lap-.36-.12*sin(uT*.7+vW.x*.21)))*.14*smoothstep(.3,.7,n0);
        if(uFoam.z>0.){float q=distance(vW.xz,uFoam.xy);if(q<34.&&uLv<40.){float b=n3(vec3(vW.xz*1.1+uT*vec2(-.35,-.8),uT*.8)),c=n3(vec3(vW.xz*3.1-uT*.7,uT*1.4));fo=max(fo,smoothstep(30.,3.,q+(b-.5)*16.)*smoothstep(.34,.68,b*.6+c*.45+smoothstep(12.,0.,q)*.35));}}if(uFl.z>0.)fo=max(fo,smoothstep(.60,.85,n3(vec3((vW.xz-fl*2.)*1.7,uT*.6))*.6+n3(vec3((vW.xz-fl*3.)*4.3,2.))*.4)*.28);
        gVar=0.;gRp=vec4(0.);${lake ? `gRp=rippleW(vW.xz);fo=max(fo,smoothstep(.30,.85,length(gRp.zw)+abs(gRp.y)*.16)*smoothstep(.25,.65,n3(vec3(vW.xz*2.6,uT*.8))*.6+n3(vec3(vW.xz*7.,uT*1.3))*.4)*.85);` : ''}
        fo=clamp(fo,0.,1.);gFo=fo;gEd=smoothstep(-.06,.05,dp);diffuseColor.rgb=mix(diffuseColor.rgb*.35,vec3(.82),fo);diffuseColor.a=1.;`)
        .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=mix(roughness,.7,gFo);' + (lake ? '{vec4 q=windW(vW.xz,0.);float v=max(q.w*1.3-dot(q.yz,q.yz),0.);roughnessFactor=max(roughnessFactor,pow(v*1.6+.00001,.25)*.92);}' : ''))
        .replace('#include <normal_fragment_maps>', `float k=1./(1.+D*.010);${lake ? `vec4 wv=windW(vW.xz,0.);float am=mix(.45,1.2,n3(vec3(vW.xz*.013,uT*.04)))*smoothstep(0.,1.6,dp);vec2 gn=-(wv.yz*am+gRp.zw);gVar=max(wv.w*1.3-dot(wv.yz,wv.yz),0.)*am*am;` : `vec3 a=texture2D(nt,(vW.xz-fl)*.021+uT*vec2(.006,.004)).xyz*2.-1.,b=texture2D(nt,(vW.zx-fl.yx)*.071-uT*vec2(.011,.015)).xyz*2.-1.,c=texture2D(nt,(vW.xz-fl)*.23+uT*vec2(-.03,.026)).xyz*2.-1.;vec2 gn=(a.xy*.10+b.xy*.12*k+c.xy*.10*k*k)*(.55+.75*n3(vec3(vW.xz*.018,uT*.05)));`}
        if(uFoam.z>0.&&uLv<40.){vec2 q=vW.xz-uFoam.xy;float l=length(q);gn+=q/max(l,.1)*sin(l*1.25-uT*4.2)*.10*exp(-l*.055)*k;}gW=normalize(vec3(gn.x,1.,gn.y));normal=normalize((viewMatrix*vec4(gW,0.)).xyz);`)
        .replace('#include <opaque_fragment>', `{vec2 jw=vec2(0.);/* waves too small to be drawn still tilt the mirror: far away its edge melts into streaks */if(gVar>1e-6){vec2 q=gl_FragCoord.xy+fract(uT*7.77)*61.;jw=(vec2(fract(52.9829189*fract(dot(q,vec2(.06711056,.00583715)))),fract(52.9829189*fract(dot(q.yx+19.,vec2(.06711056,.00583715)))))-.5)*sqrt(gVar)*1.5;}vec3 V=normalize(vW-cameraPosition),R=reflect(V,normalize(vec3(gW.x*.7+jw.x,gW.y,gW.z*.7+jw.y)));R.y=abs(R.y)+.012;vec3 gHit=vec3(0.);float gHk=0.;float t=5.,pt=0.,hit=0.;vec4 g;for(int i=0;i<${n};i++){vec3 p=vW+R*t;g=wN(p.xz);if(p.y<g.x+g.z*13.+2.2){hit=1.;break;}pt=t;t*=${n > 8 ? '1.36' : '1.75'};if(p.y>330.||abs(p.x)>1020.||abs(p.z)>1020.)break;}
        if(hit>.5){for(int i=0;i<4;i++){float md=(pt+t)*.5;vec3 p=vW+R*md;vec4 q=wAt(p.xz);if(p.y<q.x+q.z*13.*(.7+.5*n3(vec3(p.xz*.35,1.)))){t=md;g=q;}else pt=md;}vec3 p=vW+R*t;/* the quick search works on coarse squares; the smooth map decides where the mirror image really ends */vec4 qe=wAt(p.xz);float hk=smoothstep(-1.4,.9,qe.x+qe.z*13.*(.7+.5*n3(vec3(p.xz*.35,1.)))-p.y);g=mix(g,qe,.6);float up=clamp((p.y-g.x)/9.,0.,1.);vec3 gc=mix(vec3(.12,.13,.035),vec3(.20,.18,.15),smoothstep(90.,150.,g.x));vec3 tc=mix(vec3(.035,.060,.018),vec3(.075,.095,.025),up)*(.7+.6*n3(vec3(p.xz*.12,4.)));vec3 c=mix(gc,tc,smoothstep(.12,.5,g.z)*step(.02,g.z));c*=uAmb*.95+uSunC*(.16+.16*up);c=mix(c,uHz,1.-exp(-t*.0012));
          gHit=c;gHk=hk;}
        /* what comes through is tinted by the thing below it; here only the mirror image and the foam are laid on top */float f=.025+.975*pow(1.-clamp(dot(-V,normalize(vec3(gW.x*.6,gW.y,gW.z*.6))),0.,1.),4.8);outgoingLight=mix(outgoingLight,gHit*f,(1.-gFo)*gHk);diffuseColor.a=clamp(f+gFo*.85+.03,0.,1.)*gEd;outgoingLight*=mix(gEd,mix(1.,.85,gFo)*gEd,gFo);}
        #include <opaque_fragment>`).replace('#include <premultiplied_alpha_fragment>','').replace('#include <fog_fragment>',`#include <fog_fragment>
#ifdef USE_FOG
{float q=1.-exp(-length(vFogP)*fogDensity);gl_FragColor.a=max(gl_FragColor.a,q*gEd);}
#endif`);
    }; m.customProgramCacheKey = () => 'lake' + n + lake + near; return m;
  }
  // Where along the tunnel its roof goes under
  dryEnd() { let z = TUN.z0; while (slope(z) + TUN.h > WATER && z < TUN.z1) z += .5; return z; }
  ripples() {
    const K = 256, d = new Uint8Array(K * K * 4), h = (x, y) => { let s = 0; for (const [a, b, c, p] of [[1, 2, 1, 0], [3, -1, .7, 1.3], [-2, 5, .5, 2.1], [7, 4, .32, .4], [-6, 9, .25, 4.2], [13, -5, .16, 3.3], [9, 14, .12, 5.1], [-17, 11, .09, 1.9]]) s += c * Math.sin((a * x + b * y) / K * Math.PI * 2 + p); return s; };
    for (let j = 0; j < K; j++)for (let i = 0; i < K; i++) { const x = h(i - 1, j) - h(i + 1, j), y = h(i, j - 1) - h(i, j + 1), l = Math.hypot(x, y, .35), k = (j * K + i) * 4; d[k] = (x / l * .5 + .5) * 255; d[k + 1] = (y / l * .5 + .5) * 255; d[k + 2] = (.35 / l * .5 + .5) * 255; d[k + 3] = 255; }
    const nt = this.nt = new THREE.DataTexture(d, K, K); nt.wrapS = nt.wrapT = THREE.RepeatWrapping; nt.generateMipmaps = true; nt.minFilter = THREE.LinearMipmapLinearFilter; nt.magFilter = THREE.LinearFilter; nt.needsUpdate = true; this.wT = WT;
  }
  water(scene) {
    const nil = new THREE.DataTexture(new Uint8Array(4), 1, 1); nil.needsUpdate = true; this.wv = { tW: { value: nil }, tR: { value: nil }, uRp: { value: new THREE.Vector4() }, uNr: { value: new THREE.Vector3() } }; this.foam = { value: new THREE.Vector3(0, 0, 0) }; const m = this.waterMat(WATER);
    const g = new THREE.PlaneGeometry(2036, 2036); g.rotateX(-Math.PI / 2); const w = this.lakeM = new THREE.Mesh(g, m); w.position.set(-4, WATER, 0); w.receiveShadow = true; w.renderOrder = 2; scene.add(w);
    /* the same surface from below: a round window to the sky, and round it a mirror of the deep */
    const c = new THREE.ShaderMaterial({ side: THREE.BackSide, uniforms: { ...ENV, nt: { value: this.nt }, uT: this.wT, ...this.wv }, vertexShader: 'varying vec3 vW;void main(){vW=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(vW,1.);}', fragmentShader: `varying vec3 vW;uniform sampler2D nt;uniform float uT,uNight,uOver;uniform vec3 uSun,uSunC,uAmb,uHz;${SEA}${WAVES}
      void main(){if(abs(vW.x-${TUN.x.toFixed(1)})<${(TUN.w + .1).toFixed(2)}&&vW.z>${(TUN.z0 - .5).toFixed(1)}&&vW.z<${this.dryEnd().toFixed(1)})discard;vec3 V=vW-cameraPosition;float D=length(V);V/=D;vec3 a=texture2D(nt,vW.xz*.045+uT*vec2(.010,.007)).xyz*2.-1.,b=texture2D(nt,vW.zx*.13-uT*vec2(.021,.026)).xyz*2.-1.;vec4 ww=windW(vW.xz,0.),rr=rippleW(vW.xz);vec3 N=normalize(vec3(-(ww.y*1.3+rr.z),1.,-(ww.z*1.3+rr.w)));float cs=clamp(dot(V,N),0.,1.),k=1.-1.77*(1.-cs*cs);vec3 r=normalize(V*1.33+N*(sqrt(max(k,0.))-1.33*cs));
      float dayL=dot(uAmb,vec3(.33));vec3 sky=mix(uHz*1.25,vec3(.16,.36,.78)*dayL*2.2,pow(clamp(r.y,0.,1.),.6))+uSunC*(pow(max(dot(r,uSun),0.),220.)*9.+pow(max(dot(r,uSun),0.),14.)*.35)*(1.-uOver);float w=smoothstep(0.,.10,k)*(1.-pow(1.-sqrt(max(k,0.)),5.));float cau=pow(max(0.,1.-abs(a.x+b.y)*1.5),6.);vec3 mir=seaCol(vec3(0.,-.4,0.),17.)*1.15+cau*uSunC*.05*(1.-uNight);
      gl_FragColor=vec4(mix(mir,sky,w*.94)*exp(-D*vec3(.078,.030,.024))+seaCol(V,min(23.,cameraPosition.y+V.y*22.))*(1.-exp(-D*.036)),1.);}` }); c.onBeforeCompile = () => { }; const u = this.ceil = new THREE.Mesh(g, c); u.position.copy(w.position); u.visible = false; u.renderOrder = 1; scene.add(u);
  }
}
