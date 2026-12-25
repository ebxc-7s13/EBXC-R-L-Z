// Trees in three detail levels, undergrowth, rocks, and grass that follows the camera.
import * as THREE from 'three';
import { sent, rng, vnoise, fbm, smooth, lerp, clamp, GLSL_NOISE } from './lib.js';
import { N, SIZE, CELL, HW, WATER } from './world.js';
import { env, ENV } from './env.js';
const S = N + 1, sunG = 'uSun';
const DITHER = 'uniform float uFr;float ign(vec2 p){p+=5.588238*uFr;return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715))));}';
export const wind = { value: 0 }, eye = { value: new THREE.Vector3() }, treeR = { value: 95 };

function leafy(m, { bark = false, fade = true, sway = 1, back = .5, crown = null } = {}) {
  const cr = m.userData.cr = { value: crown ? new THREE.Vector4(...crown) : new THREE.Vector4(.5, .3, .5, 0) }; /* the crown as an egg: height of its middle, half width, half height, and how much light a meter of leaves takes away */ const lf = { value: new THREE.Vector3(sway, back, fade ? 1 : 0) }; /* wind, light through the leaf, fades with distance */
  m.onBeforeCompile = s => { env(s);
    Object.assign(s.uniforms, { uT: wind, uR: treeR, uE: eye, uLf: lf, uCr: cr, uSunV: ENV.uSun });
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float ao;varying float vA,vF,vTn,vDeep;uniform float uT,uR;uniform vec3 uE,uLf,uSunV;uniform vec4 uCr;')
      .replace('#include <project_vertex>', `
        vec3 io=vec3(instanceMatrix[3]);float hh=length(vec3(instanceMatrix[1]));vec4 mw=instanceMatrix*vec4(transformed,1.);float bend=position.y*position.y;
        mw.xz+=vec2(.8,.5)*(sin(uT*.9+io.x*.13+io.z*.07)*.5+.4)*bend*hh*.012*uLf.x;${bark ? '' : `mw.xyz+=vec3(sin(uT*2.7+mw.y*1.7+mw.x*1.1),cos(uT*3.1+mw.z*1.3)*.5,sin(uT*2.3+mw.x*1.9))*.035*uLf.x;`}
        vTn=fract(sin(dot(io.xz,vec2(12.9,78.2)))*43758.5);vF=uLf.z*smoothstep(uR-9.,uR,distance(io.xz,uE.xz));vA=ao;{vec3 cr=uCr.yzy,o=(position-vec3(0.,uCr.x,0.))/cr,dv=normalize(uSunV*mat3(instanceMatrix))/cr;float A=dot(dv,dv),B=dot(o,dv),K=min(dot(o,o)-1.,-.02);vDeep=exp(-uCr.w*hh*max(0.,(-B+sqrt(max(B*B-A*K,0.)))/A));}vec4 mvPosition=viewMatrix*modelMatrix*mw;gl_Position=projectionMatrix*mvPosition;`)
      .replace('#include <worldpos_vertex>', '#if defined(USE_ENVMAP)||defined(USE_SHADOWMAP)\nvec4 worldPosition=modelMatrix*mw;\n#endif');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying float vA,vF,vTn,vDeep;uniform vec3 uLf;${DITHER}`)
      .replace('#include <map_fragment>', `#include <map_fragment>\nif(vF>ign(gl_FragCoord.xy))discard;diffuseColor.rgb*=mix(.30,1.,vA);${bark ? '' : 'diffuseColor.rgb*=mix(vec3(.80,.86,.82),vec3(1.14,1.06,.92),vTn);diffuseColor.rgb=mix(vec3(dot(diffuseColor.rgb,vec3(.3,.6,.1))),diffuseColor.rgb,.80)*vec3(1.,.93,.90);'}`);
    if (!bark) s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_begin>', 'float faceDirection=1.;vec3 normal=normalize(vNormal);vec3 nonPerturbedNormal=normal;')
      .replace('#include <lights_fragment_end>', `{float dp=receiveShadow?mix(1.,vDeep,.45):vDeep;reflectedLight.directDiffuse*=dp;/* sunlight that comes through the leaf: warmer and greener than what bounces off */vec3 L=normalize((viewMatrix*vec4(${sunG},0.)).xyz),V=normalize(vViewPosition);float b=pow(clamp(dot(-V,L)*.6+.4,0.,1.),2.6)+.14;reflectedLight.directDiffuse+=diffuseColor.rgb*uSunC*vec3(.30,.34,.20)*b*vA*vDeep*sunS*uLf.y;}
        #include <lights_fragment_end>`);
  };
  m.customProgramCacheKey = () => 'leafy' + bark; return m;
}
// Leaves overlap many layers deep. A bare depth pass finds the front ones, so the costly lighting runs about once per pixel.
const veils = new Map(); let exact = true;
const veil = m => {
  let v = veils.get(m.material); if (!v) { const s = m.material, b = s.onBeforeCompile, k = s.customProgramCacheKey, inv = o => { b(o); o.vertexShader = 'invariant gl_Position;\n' + o.vertexShader; }; v = new THREE.MeshBasicMaterial({ map: s.map, alphaTest: s.alphaTest, side: s.side, colorWrite: false, fog: false }); v.onBeforeCompile = inv; v.customProgramCacheKey = () => 'veil' + k(); v.of = s; v.cut = s.alphaTest; veils.set(s, v); s.onBeforeCompile = o => { inv(o); if (exact) o.fragmentShader = o.fragmentShader.replace('if(vF>ign(gl_FragCoord.xy))discard;', ''); }; s.customProgramCacheKey = () => k() + exact; }
  const t = new THREE.InstancedMesh(m.geometry, v, 1); t.instanceMatrix = m.instanceMatrix; t.count = 0; t.frustumCulled = false; t.of = m; return t;
};
// exact: draw a lit leaf only where the first pass left precisely its depth. Otherwise fall back to a tolerant test.
const arm = e => { exact = e; for (const [s, v] of veils) { s.depthWrite = false; s.depthFunc = e ? THREE.EqualDepth : THREE.LessEqualDepth; s.alphaTest = e ? 0 : v.cut; v.polygonOffset = !e; v.polygonOffsetUnits = 2; s.needsUpdate = v.needsUpdate = true; } };
export class Flora {
  constructor(world, trees, T, glb, q, town) { this.w = world; this.q = q; this.cell = 32; this.hash = new Map(); this.place(trees); this.climbers(); const nm = ['ash', 'aspenA', 'oak', 'aspenB'].map(n => this.names.indexOf(n)); for (const [x, z, H, a, k, y = 30.12] of town || []) { const t = { x, y, z, t: nm[k], H, a, r: H * .012 + .06, i: this.P.length }; this.P.push(t); const c = this.key(x, z); let l = this.hash.get(c); if (!l) this.hash.set(c, l = []); l.push(t); } this.trees = trees; this.T = T; this.glb = glb; }
  // Kept free for the railway
  clear(x, z) { const w = this.w, S = N + 1, i = Math.round((x + SIZE / 2) / CELL), j = Math.round((z + SIZE / 2) / CELL); return !!w.K && i >= 0 && j >= 0 && i <= N && j <= N && !!w.K[j * S + i]; }
  place(trees) {
    const w = this.w, r = rng(77), P = this.P = [], names = this.names = Object.keys(trees).filter(n => trees[n].cell !== null && trees[n].cell !== undefined), id = n => names.indexOf(n), pines = ['pineA', 'pineB', 'pineC', 'pineD'].map(id), st = 5.6, half = SIZE / 2 - 8;
    for (let z = -half; z < half; z += st)for (let x = -half; x < half; x += st) {
      const X = x + (r() - .5) * st * .95, Z = z + (r() - .5) * st * .95, D = w.grid(w.D, X, Z), a = r(), b = r(), c = r(), h1 = r(); if (D < HW + 4.6 || this.clear(X, Z)) continue; if (D < 26 && X > 480 && Z < 60) { const o = w.road(X, Z); if (o.link && Math.abs(o.off - w.stream(o.l)) < 5.5) continue; }
      const f = w.grid(w.F, X, Z), h = w.grid(w.H, X, Z); if (h < WATER + 1) continue;
      let p = f * f * .40; if (D < 60) p = Math.max(p, .16 * smooth(.25, .6, vnoise(X * .02 + 5, Z * .02))) * 1.25; if (f < .1) p = Math.max(p, .006); if (a > p) continue;
      const g = fbm(X * .008 + 90, Z * .008 + 30, 3), low = smooth(60, 34, h); let t, H;
      if (g > .565 && h < 95) { t = id(b < .5 ? 'aspenA' : 'aspenB'); H = 13 + h1 * 7; } else if (g < .40 && b < .62 * low + .08) { t = id(b < .28 ? 'ash' : 'oak'); H = 12 + h1 * 6; } else { t = pines[(c * 4) | 0]; H = 15 + h1 * h1 * 17; if (c * 97 % 1 < .12) H *= .45; }
      const T = { x: X, y: h - .25, z: Z, t, H, a: b * 6.283, r: H * (t < 4 ? .021 : .016) + .06, i: P.length }; P.push(T); const k = this.key(X, Z); let l = this.hash.get(k); if (!l) this.hash.set(k, l = []); l.push(T);
    }
  }
  /* woods climb the mountains as far as there is soil: thick in the valleys, a few crooked pines at the top */
  climbers() {
    const pk = this.w.peaks; if (!pk) return; const r = rng(178), P = this.P, id = n => this.names.indexOf(n), pines = ['pineA', 'pineB', 'pineC', 'pineD'].map(id), st = this.q.name === 'low' ? 13 : 9.5, H1 = SIZE / 2 + 6, R = 1430; let n = 0; const cap = this.q.name === 'low' ? 2600 : 6800;
    for (let z = -R; z < R; z += st) for (let x = -R; x < R; x += st) { if (x > -H1 && x < H1 && z > -H1 && z < H1) { x = H1; continue; } const X = x + (r() - .5) * st, Z = z + (r() - .5) * st, a = r(), b = r(), h1 = r(); if (x > 960 && (Math.abs(Z) < 780 || a > .3)) continue; const m = Math.max(Math.abs(X), Math.abs(Z)), f = pk.forest(X, Z), p = f * (.62 - .34 * smooth(1130, 1430, m)) + (f > .01 ? .012 : 0); if (a > p) continue; const h = pk.at(X, Z); if (h < 32 || h > 252) continue; if (n++ > cap) return;
      const low = smooth(235, 120, h), t = b < .10 * low ? id(b < .05 ? 'aspenA' : 'aspenB') : pines[(b * 97 % 1) * 4 | 0], H = (9 + h1 * h1 * 17) * lerp(.42, 1, low), T = { x: X, y: h - .5, z: Z, t, H, a: b * 6.283 * 7, r: H * (t < 4 ? .021 : .016) + .06, i: P.length }; P.push(T); const k = this.key(X, Z); let l = this.hash.get(k); if (!l) this.hash.set(k, l = []); l.push(T); }
  }
  key(x, z) { return (Math.floor((x + 1024) / this.cell)) * 100 + Math.floor((z + 1024) / this.cell); }
  near(x, z, R, fn) { const c = this.cell, a0 = Math.floor((x - R + 1024) / c), a1 = Math.floor((x + R + 1024) / c), b0 = Math.floor((z - R + 1024) / c), b1 = Math.floor((z + R + 1024) / c); for (let a = a0; a <= a1; a++)for (let b = b0; b <= b1; b++) { const l = this.hash.get(a * 100 + b); if (l) for (const t of l) { const d = (t.x - x) ** 2 + (t.z - z) ** 2; if (d < R * R) fn(t, d); } } }
  build(scene) {
    const { T, q, trees } = this, w = this.w; treeR.value = q.treeR;
    const lm = n => leafy(new THREE.MeshLambertMaterial({ map: T['leaf_' + n], alphaTest: .42, side: THREE.DoubleSide }), { back: n === 'aspen' ? 1.15 : n === 'pine' ? .3 : .62 }), bm = n => leafy(new THREE.MeshStandardMaterial({ map: T['bark_' + n], normalMap: T['bark_' + n + 'N'], roughness: .95, envMapIntensity: 1 }), { bark: true });
    const leaf = { pine: lm('pine'), oak: lm('oak'), aspen: lm('aspen'), ash: lm('ash') }, bark = { pine: bm('pine'), oak: bm('oak'), aspen: bm('birch') }; leaf.pine.color.set('#c6d2b4'); leaf.oak.color.set('#dfe6c6'); leaf.ash.color.set('#d5dfc6'); leaf.aspen.color.set('#ffe9b8');
    { const f = (m, o) => leafy(m.clone(), { fade: false, sway: .6, ...o }), L = (n, b) => f(leaf[n], { back: b }), K = n => f(bark[n], { bark: true }); trees._m = { ash: { l: L('ash', .62), b: K('oak') }, oak: { l: L('oak', .62), b: K('oak') }, aspenA: { l: L('aspen', 1.1), b: K('aspen') } }; trees._m.aspenB = trees._m.aspenA; }
    { /* how big is each crown? */ const of = k => { const n = this.names.filter(n => n.replace(/[A-D]$/, '') === k), v = [0, 0, 0]; for (const q of n) { const g = trees[q].lod[1].l; g.boundingBox || g.computeBoundingBox(); const b = g.boundingBox; v[0] += (b.max.y + b.min.y) / 2 / n.length; v[1] += (b.max.x - b.min.x + b.max.z - b.min.z) / 4 / n.length; v[2] += (b.max.y - b.min.y) / 2 / n.length; } return v; }; for (const k in leaf) { const [y, w, h] = of(k), S = { pine: .30, oak: .26, aspen: .17, ash: .24 }[k]; for (const m of [leaf[k], k === 'aspen' ? trees._m.aspenA.l : trees._m[k]?.l]) m?.userData.cr?.value.set(y, w, h, S); } }
    this.tw = []; this.sm = []; /* shadow-only copies, switched on just while the shadow map is drawn */
    this.inst = this.names.map(n => { const k = n.replace(/[A-D]$/, ''); return [0, 1, 2, 3].map(L => { const cap = [40, 110, 260, 340][L], g = trees[n].lod[Math.min(L, 2)]; return ['b', 'l'].map(p => { const m = new THREE.InstancedMesh(g[p], p === 'l' ? leaf[k] : bark[k === 'ash' ? 'oak' : k], cap); if (L === 3 && p === 'l') m.material = veils.get(leaf[k]); m.count = 0; m.frustumCulled = false; m.castShadow = L === 3; m.receiveShadow = L === 0; m.cap = cap; if (L === 3) { m.visible = false; m.userData.still = true; this.sm.push(m); } else { m.renderOrder = p === 'b' ? 2 + L * .1 : 2.8 + L * .01; if (p === 'l') { const v = veil(m); v.renderOrder = 2.4 + L * .1; this.tw.push(v); scene.add(v); } } scene.add(m); if (p === 'l') { m.instanceMatrix = this._b.instanceMatrix; if (m.renderOrder) this.tw[this.tw.length - 1].instanceMatrix = m.instanceMatrix; } else this._b = m; /* trunk and leaves stand in the same places, so they share one list */ return m; }); }); });
    // Distant trees: one card each, facing the camera, lit through a baked normal map.
    const n = this.P.length, g = new THREE.InstancedBufferGeometry(), a = new Float32Array(n * 4), b = new Float32Array(n * 4); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, 0, 0, 1, 0, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
    /* sorted from the city outwards, so that a street only has to draw the first few thousand: the hills it can see */ const od = this.P.map((_, i) => i).sort((p, q) => this.P[q].x - this.P[p].x); this.cardX = new Float32Array(n); od.forEach((p, i) => { const t = this.P[p]; t.i = i; this.cardX[i] = t.x; const m = trees[this.names[t.t]]; a.set([t.x, t.y, t.z, t.H], i * 4); b.set([m.cell, m.hw, t.a, (i * .618) % 1], i * 4); }); g.setAttribute('iA', this.cards = new THREE.InstancedBufferAttribute(a, 4)); g.setAttribute('iB', new THREE.InstancedBufferAttribute(b, 4)); g.instanceCount = n; this.cg = g;
    const im = new THREE.ShaderMaterial({ fog: true, side: 2, uniforms: { ...ENV, ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog), a: { value: T.impA }, n: { value: T.impN }, uR: treeR, uE: eye }, vertexShader: `attribute vec4 iA,iB;varying vec2 vU;varying float vF,vT,vH;varying vec3 vX,vZ,vW;uniform float uR;uniform vec3 uE;
      #include <fog_pars_vertex>
      void main(){vec3 d=uE-iA.xyz;float D=length(d.xz);vF=smoothstep(uR-9.,uR,D);vec2 f=d.xz/max(D,.01);vec3 X=vec3(f.y,0.,-f.x);vX=X;vZ=vec3(f.x,0.,f.y);
        float an=atan(f.x,f.y)-iB.z;float v=mod(floor(an/1.5707963+.5)+8.,4.);v=mod(4.-v,4.);float c=iB.x+v;vec2 cell=vec2(mod(c,8.),floor(c/8.));
        vU=(cell+vec2(position.x*.5+.5,1.-position.y))/vec2(8.,4.);vU.y=1.-vU.y;vT=iB.w;vH=position.y;
        vec3 p=iA.xyz+X*position.x*iB.y*iA.w+vec3(0.,position.y*iA.w,0.);vW=p;vec4 mvPosition=viewMatrix*vec4(p,1.);gl_Position=vF<=0.?vec4(2.,2.,2.,1.):projectionMatrix*mvPosition;
        #include <fog_vertex>
      }`, fragmentShader: `uniform sampler2D a,n;varying vec2 vU;varying float vF,vT,vH;varying vec3 vX,vZ,vW;
      #include <fog_pars_fragment>
      ${DITHER}
      void main(){vec4 t=texture2D(a,vU);float dst=length(cameraPosition-vW);if(t.a<mix(.42,.22,smoothstep(100.,500.,dst))||vF<=ign(gl_FragCoord.xy))discard;
        vec3 m=texture2D(n,vU).xyz*2.-1.;vec3 N=normalize(vX*m.x+vec3(0.,m.y,0.)+vZ*m.z);float l=dot(N,${sunG});vec2 ss=sunSky(vW,vec3(0.));float cs=cloudShade(vW.xz)*ss.x,dp=exp(-1.5*(-.85*l+sqrt(.7225*l*l+.2775)));vec3 V=normalize(cameraPosition-vW);float b=pow(clamp(dot(-V,${sunG})*.6+.4,0.,1.),2.6);
        vec3 c=pow(t.rgb,vec3(2.0))*vec3(.98,1.10,1.)*mix(vec3(.80,.86,.82),vec3(1.14,1.06,.92),vT);c=mix(vec3(dot(c,vec3(.3,.6,.1))),c,.80)*vec3(1.,.93,.90);vec3 li=uSunC*.36*dp*cs*smoothstep(-.05,.45,vH+.12)+mix(uBnc*1.4,uAmb,N.y*.35+.65)*mix(.50,1.,vH)*ss.y+uSunC*vec3(.32,.33,.19)*(b*.62+.06)*vH*sqrt(dp)*cs;
        gl_FragColor=vec4(c*li*1.42,1.);
        #include <fog_fragment>
      }` });
    const M = new THREE.Mesh(g, im); M.frustumCulled = false; scene.add(M);
    this.extras(scene, leaf, bark); this.grass(scene); this.last = new THREE.Vector3(1e9, 0, 0); this.dir = new THREE.Vector3();
  }
  extras(scene, leaf, bark) {
    const w = this.w, r = rng(5), R = SIZE / 2 - 20, bush = [], fern = [], rock = [], log = [];
    for (const o of w.stones || []) rock.push({ ...o }); for (const o of w.bushes || []) bush.push({ ...o });
    for (let k = 0; k < 42000; k++) {
      let x, z; if (k % 3) { const i = r() * w.rn | 0, o = (r() < .5 ? -1 : 1) * (HW + 2.2 + r() ** 1.6 * 55); x = w.rx[i] + w.tz[i] * o; z = w.rz[i] - w.tx[i] * o; } else { x = (r() * 2 - 1) * R; z = (r() * 2 - 1) * R; }
      const D = w.grid(w.D, x, z), h = w.grid(w.H, x, z), f = w.grid(w.F, x, z), c = r(), u = r(); if (D < HW + 2 || h < WATER - .3 || this.clear(x, z)) continue; const o = { x, y: h, z, a: u * 6.28, s: 1 };
      if (h < WATER + 1.4) { if (c < .35) { o.s = .25 + r() * .5; rock.push(o); } continue; }
      if (c < .012 && D > HW + 3) { o.s = .28 + r() ** 3 * 1.5; if (D < 14) o.s = Math.min(o.s, .5); o.y -= .25 * o.s; rock.push(o); } else if (c < .020 && f > .3 && D > 12) { o.s = .7 + r() * .7; log.push(o); }
      else if (f > .12 && c < .14 + f * .36) { o.s = .75 + r() * .9; fern.push(o); } else if (c > .90 && D > HW + 3.2) { o.s = 1.3 + r() * 1.7; bush.push(o); }
    }
    if (w.peaks) for (let k = 0, n = 0; k < 9000 && n < 760; k++) { const x = (r() * 2 - 1) * 1430, z = (r() * 2 - 1) * 1430; if (Math.max(Math.abs(x), Math.abs(z)) < 1034 || x > 960) continue; const h = w.peaks.at(x, z); if (h < 60 || h > 330 || w.peaks.forest(x, z) > .6) continue; n++; const s = .5 + r() ** 3 * 2.4; rock.push({ x, y: h - .3 * s, z, a: r() * 6.28, s }); }
    this.rocks = rock; const m4 = new THREE.Matrix4(), qt = new THREE.Quaternion(), e = new THREE.Euler(), s = new THREE.Vector3(), p = new THREE.Vector3();
    const pack = (l, tilt = 0) => { for (const o of l) { e.set((r() - .5) * tilt, o.a, (r() - .5) * tilt); if (tilt === 0) { w.normal(o.x, o.z, s, 1.2); qt.setFromUnitVectors(new THREE.Vector3(0, 1, 0), s).multiply(new THREE.Quaternion().setFromEuler(e)); } else qt.setFromEuler(e); o.m = new THREE.Matrix4().compose(p.set(o.x, o.y, o.z), qt, s.setScalar(o.s)); } return l; };
    pack(bush, .25); pack(fern, .3); pack(rock, .7); pack(log, 0);
    const G = (n, i = 0) => { const o = this.glb[n][i % this.glb[n].length].clone(); o.computeBoundingBox(); const b = o.boundingBox; o.translate(-(b.min.x + b.max.x) / 2, 0, -(b.min.z + b.max.z) / 2); o.computeBoundingBox(); return [o, new THREE.MeshStandardMaterial({ map: this.T['p_' + n], normalMap: this.T['p_' + n + 'N'] || null, roughness: .9 })]; };
    const lit = q => { const n = q.attributes.position.count, a = new Float32Array(n), y = q.boundingBox.max.y; for (let i = 0; i < n; i++)a[i] = .45 + .55 * clamp(q.attributes.position.getY(i) / y); q.setAttribute('ao', new THREE.BufferAttribute(a, 1)); const N = q.attributes.normal; for (let i = 0; i < n; i++) { const x = N.getX(i) * .4, y2 = Math.abs(N.getY(i)) * .4 + .7, z = N.getZ(i) * .4, l = Math.hypot(x, y2, z); N.setXYZ(i, x / l, y2 / l, z / l); } return q; };
    this.sets = []; const add = (list, geos, mats, R, cap, sh, lo) => { const mk = (gs, sh, only) => { let A; return gs.map((g, i) => { const m = new THREE.InstancedMesh(g, mats[i], cap); if (i) m.instanceMatrix = A; else A = m.instanceMatrix; m.count = 0; m.frustumCulled = false; m.castShadow = sh; m.receiveShadow = true; scene.add(m); if (only) { m.visible = false; m.userData.still = true; if (lo && i) m.material = veils.get(mats[i]); this.sm.push(m); } else if (lo) { m.renderOrder = i ? 2.8 : 2.1; if (i) { const v = veil(m); v.renderOrder = 2.7; this.tw.push(v); scene.add(v); } } return m; }); }, ms = mk(geos, false), h = new Map(); for (const o of list) { const k = this.key(o.x, o.z); let l = h.get(k); if (!l) h.set(k, l = []); l.push(o); } this.sets.push({ h, ms, R, cap, lo: lo && mk(lo, false), sh: sh && mk(lo || geos, true, true) }); };
    const k = this.q.name === 'low' ? .55 : 1, B = this.trees.bushA.lod[1], lf = leafy(leaf.ash.clone(), { fade: false, sway: .5, back: .7 }); lf.color.set('#c8d68c'); const bk = leafy(bark.oak.clone(), { bark: true, fade: false, sway: .5 }); const B2 = this.trees.bushA.lod[2]; add(bush, [B.b, B.l], [bk, lf], 85 * k, 260, true, [B2.b, B2.l]);
    for (let i = 0; i < 2; i++) { const [g, mt] = G('fern', i ? 0 : 2); lit(g); const fm = leafy(new THREE.MeshLambertMaterial({ map: mt.map, alphaTest: .4, side: 2, color: '#cfe0a0' }), { fade: false, sway: .3, back: .6 }); add(fern.filter((_, j) => j % 2 === i), [g], [fm], (i ? 26 : 48) * k, i ? 120 : 420, false); }
    const [rg, rm] = G('rock'); rg.computeBoundingBox(); const sc = 1.6 / (rg.boundingBox.max.x - rg.boundingBox.min.x); rg.scale(sc, sc, sc); rm.envMapIntensity = 1; rm.color.setRGB(1.75, 1.78, 1.86); add(rock, [rg], [rm], 260 * (k < 1 ? .36 : 1), 420, true);
    const [lg, lgm] = G('log'); lg.computeBoundingBox(); const ls = 5.5 / Math.max(lg.boundingBox.max.x - lg.boundingBox.min.x, lg.boundingBox.max.z - lg.boundingBox.min.z); lg.scale(ls, ls, ls); lgm.envMapIntensity = 1; add(log, [lg], [lgm], 130 * k, 60, true);
  }
  grass(scene) {
    // The meadow is made of square tiles that travel with the viewer: lush ones close by, simple ones further out, none behind you.
    const R = this.q.grassR, TS = this.gT = 8, per = Math.round(this.q.grass / (4 * R * R) * TS * TS); const tile = near => {
      const r = rng(3), pos = [], io = [], ix = [], B = near ? 7 : 3; for (let q = 0; q < per; q++) { const o4 = [r() * TS, r() * TS, r(), r()]; for (let b = 0; b < B; b++) { const a = b / B * 6.283 + r(), o = .05 + r() * .20, x = Math.cos(a * 2.4) * o, z = Math.sin(a * 2.4) * o, h = .55 + r() * .45, l = .12 + r() * .30, w = (.013 + r() * .011) * (near ? 1 : 2.5), ca = Math.cos(a), sa = Math.sin(a), k = pos.length / 3; for (const [t, ww] of near ? [[0, 1], [.5, .8], [1, 0]] : [[0, 1], [1, 0]]) { const X = x + ca * l * t * t, Z = z + sa * l * t * t, Y = h * t; if (ww) { pos.push(X - sa * w * ww, Y, Z + ca * w * ww, X + sa * w * ww, Y, Z - ca * w * ww); io.push(...o4, ...o4); } else { pos.push(X, Y, Z); io.push(...o4); } } near ? ix.push(k, k + 1, k + 2, k + 2, k + 1, k + 3, k + 2, k + 3, k + 4) : ix.push(k, k + 1, k + 2); } }
      const g = new THREE.InstancedBufferGeometry(), H = THREE.DataUtils.toHalfFloat, P = new THREE.Float16BufferAttribute(Uint16Array.from(pos, H), 3); g.setAttribute('position', P); g.setAttribute('normal', P); g.setAttribute('iO', new THREE.Float16BufferAttribute(Uint16Array.from(io, H), 4)); g.setIndex(pos.length / 3 < 65536 ? new THREE.Uint16BufferAttribute(ix, 1) : new THREE.Uint32BufferAttribute(ix, 1)); g.setAttribute('iT', new THREE.InstancedBufferAttribute(new Float32Array(400), 2)); g.instanceCount = 0; g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e5); return g; };
    this.press = { value: new THREE.Vector4() }; this.lawn ??= { value: Array.from({ length: 10 }, () => new THREE.Vector3(9e4, 0, 1)) }; this.lawnN = 0;
    const m = new THREE.MeshLambertMaterial({ side: 2 }); m.onBeforeCompile = s => { env(s);
      Object.assign(s.uniforms, { uT: wind, uE: eye, wMap: { value: this.w.map }, uP: this.press, uMow: this.lawn });
      s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\nattribute vec4 iO;attribute vec2 iT;varying vec3 vC;varying float vY;uniform float uT;uniform vec3 uE;uniform vec4 uP;uniform vec3 uMow[10];${this.w.mapGLSL}${GLSL_NOISE}`)
        .replace('#include <beginnormal_vertex>', `float th=fract(sin(dot(iT,vec2(12.9898,78.233)))*43758.5453);vec2 q0=th<.5?iO.xy:iO.yx;if(fract(th*2.)<.5)q0.x=${TS.toFixed(1)}-q0.x;vec4 rO=vec4(q0,fract(iO.zw+vec2(th,th*7.31)));vec2 g0=iT+q0;vec4 wa=wAt(g0);float dE=distance(g0,uE.xz);float nz=n3(vec3(g0*.035,1.))*.6+n3(vec3(g0*.16,4.))*.4;
          float hs=smoothstep(${(HW + .3).toFixed(1)},${(HW + 3.2).toFixed(1)},wa.y+rO.w*1.6-.5)*smoothstep(${(WATER + .3).toFixed(1)},${(WATER + 1.6).toFixed(1)},wa.x)*(1.-smoothstep(.25,.9,wa.z)*.72)*smoothstep(${R.toFixed(1)},${(R * .72).toFixed(1)},dE)*(1.-smoothstep(120.,160.,wa.x));
          hs*=step(g0.x,1008.)*mix(1.,.40,clamp(wa.w,0.,1.))*(1.-smoothstep(1.12,1.5,wa.w));for(int i=0;i<10;i++){float md=distance(g0,uMow[i].xy);hs*=mix(uMow[i].z>20.?.20:.02,1.,smoothstep(uMow[i].z-1.,uMow[i].z+3.,md));}hs*=mix(.42,1.0,smoothstep(.25,.75,nz))*(.7+.6*rO.z);float tall=step(.93,rO.w);hs*=1.+tall*.55;vec3 objectNormal=normalize(vec3(position.x*.8,1.,position.z*.8));`)
        .replace('#include <begin_vertex>', `float ca=cos(rO.z*37.),sa=sin(rO.z*37.);vec3 p=position;p.xz=mat2(ca,sa,-sa,ca)*p.xz;p.y*=hs;p.xz*=.8+hs*.5;float wd=sin(uT*1.6+g0.x*.22+g0.y*.17)*.5+sin(uT*3.7+g0.x*.9)*.18+.35;p.xz+=vec2(.8,.5)*wd*p.y*p.y*.42;
          vec2 dp=g0-uP.xy;float pr=exp(-dot(dp,dp)*.32)*uP.z;p.xz+=normalize(dp+.001)*p.y*pr;p.y*=1.-.75*pr;
          vec3 transformed=vec3(g0.x,wa.x-.03,g0.y)+p;if(hs<.06)transformed=vec3(0.,-999.,0.);vY=position.y;
          vC=mix(vec3(.078,.112,.028),vec3(.27,.235,.092),smoothstep(.25,.75,nz+(rO.w-.5)*.35));vC=mix(vC,vec3(.36,.29,.15),tall*.7*(1.-clamp(wa.w,0.,1.)));vC=mix(vC,mix(vec3(.070,.120,.028),vec3(.115,.170,.044),rO.w),clamp(wa.w,0.,1.));if(rO.w<.035&&wa.z<.3)vC=mix(vC,rO.z<.4?vec3(.85,.80,.72):rO.z<.7?vec3(.75,.50,.03):vec3(.38,.16,.55),smoothstep(.7,.9,position.y));`);
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vC;varying float vY;').replace('#include <map_fragment>', 'diffuseColor.rgb=vC*mix(.32,1.12,vY);').replace('#include <normal_fragment_begin>', 'float faceDirection=1.;vec3 normal=normalize(vNormal);vec3 nonPerturbedNormal=normal;')
        .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>\n{vec3 L=normalize((viewMatrix*vec4(${sunG},0.)).xyz),V=normalize(vViewPosition);reflectedLight.directDiffuse+=diffuseColor.rgb*uSunC*sunS*vec3(.28,.32,.19)*pow(clamp(dot(-V,L)*.6+.4,0.,1.),3.)*vY*.9;}`);
    };
    this.gr = [tile(true), tile(false)].map(g => { const M = new THREE.Mesh(g, m); M.frustumCulled = false; M.receiveShadow = true; M.visible = false; scene.add(M); return M; }); this.fr = new THREE.Frustum(); this.sp = new THREE.Sphere(); this.pm = new THREE.Matrix4();
  }
  // Short grass, or none, inside a circle
  mow(x, z, r) { if (this.lawnN < 10) this.lawn.value[this.lawnN++].set(x, z, r); }
  tiles(cam) {
    const c = cam.position, R = this.q.grassR, T = this.gT, n = [0, 0], w = this.w, G = this.gr; if (c.x < 1008 + R) { this.fr.setFromProjectionMatrix(this.pm.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse)); const s = this.sp; s.radius = T * .78; for (let i = Math.floor((c.x - R) / T); i * T < c.x + R; i++)for (let j = Math.floor((c.z - R) / T); j * T < c.z + R; j++) { const x = (i + .5) * T, z = (j + .5) * T, d = Math.hypot(x - c.x, z - c.z); if (d > R + T * .5 || x > 1008 + T || x < -1012 || z < -1012 || z > 1012) continue; const h = w.grid(w.H, x, z); if (h < WATER - 2 || h > 162) continue; s.center.set(x, h + .5, z); if (!this.fr.intersectsSphere(s)) continue; const L = d < R * .40 ? 0 : 1, a = G[L].geometry.attributes.iT; if (n[L] < 200) a.setXY(n[L]++, i * T, j * T); } }
    G.forEach((M, L) => { M.visible = n[L] > 0; M.geometry.instanceCount = n[L]; sent(M.geometry.attributes.iT, n[L]); });
  }
  // Does this graphics chip give both passes identical depths? Draw a few trees both ways and count.
  prove(R, scene, cam) {
    const rt = new THREE.WebGLRenderTarget(192, 192), px = new Uint8Array(192 * 192 * 4), old = R.getRenderTarget(), hid = [], main = this.tw.map(t => t.of), keep = new Set([...this.tw, ...main]), c = new THREE.PerspectiveCamera(60, 1, .2, 6000), au = R.shadowMap.autoUpdate, bg = scene.background, h = this.w.at(1500, 0, new THREE.Vector3()), f = new THREE.Vector3(h.tx, 0, h.tz); c.position.copy(h); c.position.y += 1.8; c.lookAt(h.x + h.tx * 10, h.y + 6, h.z + h.tz * 10); c.updateMatrixWorld(); this.update(c, f, 1, true);
    scene.traverse(o => { if ((o.isMesh || o.isPoints || o.isLine) && o.visible && !keep.has(o)) { o.visible = false; hid.push(o); } }); scene.background = null; R.shadowMap.autoUpdate = false; const cc = R.getClearColor(new THREE.Color()), ca = R.getClearAlpha(); R.setClearColor(0, 0); const shot = () => { R.setRenderTarget(rt); R.clear(); R.render(scene, c); R.readRenderTargetPixels(rt, 0, 0, 192, 192, px); let n = 0; for (let i = 3; i < px.length; i += 4) if (px[i] > 0) n++; return n; };
    /* first what the bare pass covers, then what the lit pass draws on exactly that depth */ for (const v of veils.values()) v.colorWrite = true; for (const m of main) m.visible = false; const a = shot(); for (const v of veils.values()) v.colorWrite = false; for (const m of main) m.visible = true; const b = shot(), ok = a > 300 && b > a * .985; if (!ok) arm(false); this.proof = [a, b, ok]; R.setClearColor(cc, ca); R.setRenderTarget(old); R.shadowMap.autoUpdate = au; scene.background = bg; for (const o of hid) o.visible = true; rt.dispose(); this.last.set(1e9, 0, 0);
  }
  arm() { arm(true); }
  // Clear a building plot: no trees, bushes or grass
  cut(x, z, R, hx, hz, a = 0) { const c = Math.cos(a), s = Math.sin(a), inside = o => { const dx = o.x - x, dz = o.z - z; return hx ? Math.abs(dx * c - dz * s) < hx && Math.abs(dx * s + dz * c) < hz : dx * dx + dz * dz < R * R; }, prune = h => { for (const [k, l] of h) for (let i = l.length - 1; i >= 0; i--) if (Math.abs(l[i].x - x) < R && Math.abs(l[i].z - z) < R && inside(l[i])) { const [t] = l.splice(i, 1); if (t.H) { this.cards.setW(t.i, 0); this.cards.needsUpdate = true; } } }; prune(this.hash); for (const q of this.sets) prune(q.h); if (hx) { const w = this.w, d = w.map.image.data, r = Math.ceil(R / CELL) + 1, ci = Math.round((x + SIZE / 2) / CELL), cj = Math.round((z + SIZE / 2) / CELL); for (let j = cj - r; j <= cj + r; j++) for (let i = ci - r; i <= ci + r; i++) if (inside({ x: i * CELL - SIZE / 2, z: j * CELL - SIZE / 2 })) d[(j * S + i) * 4 + 1] = 0; w.map.needsUpdate = true; } }
  // Fill the shadow-only copies with everything around the shadow box, whichever way the viewer faces
  shade(x, z, E) {
    const n = this.inst.map(() => 0), m = this._m ??= new THREE.Matrix4(), R = E * 1.12; this.near(x, z, R, t => { const Z = this.inst[t.t][3], k = n[t.t]; if (k >= Z[0].cap) return; const s = Math.sin(t.a) * t.H, q = Math.cos(t.a) * t.H; m.set(q, 0, s, t.x, 0, t.H, 0, t.y, -s, 0, q, t.z, 0, 0, 0, 1); Z[0].setMatrixAt(k, m); n[t.t]++; }); this.inst.forEach((I, i) => { I[3].forEach(M => { M.count = n[i]; }); sent(I[3][0].instanceMatrix, n[i]); });
    const cs = this.cell; for (const s of this.sets) if (s.sh) { let k = 0; for (let a = Math.floor((x - R + 1024) / cs); a <= Math.floor((x + R + 1024) / cs); a++) for (let b = Math.floor((z - R + 1024) / cs); b <= Math.floor((z + R + 1024) / cs); b++) for (const o of s.h.get(a * 100 + b) || []) if (k < s.cap && (o.x - x) ** 2 + (o.z - z) ** 2 < R * R) { s.sh[0].setMatrixAt(k, o.m); k++; } for (const q of s.sh) { q.count = k; sent(q.instanceMatrix, k); } } for (const M of this.sm) M.visible = true;
  }
  unshade() { for (const m of this.sm) m.visible = false; }
  update(cam, fwd, t, force) {
    wind.value = t; eye.value.copy(cam.position); this.tiles(cam); if (this.cg) { const x = cam.position.x, cut = x > 1100 && cam.position.y < 72 ? 420 : x > 1100 ? -200 : -1e9; if (cut !== this.cut) { this.cut = cut; let a = 0, b = this.cardX.length; while (a < b) { const m = a + b >> 1; if (this.cardX[m] >= cut) a = m + 1; else b = m; } this.cg.instanceCount = a; } } const c = cam.position; if (!force && this.last.distanceToSquared(c) < 9 && this.dir.dot(fwd) > .985) return; this.last.copy(c); this.dir.copy(fwd);
    const R1 = this.q.treeR, R0 = this.q.treeR0, Rm = this.q.treeR1, n = this.inst.map(() => [0, 0, 0]), m = this._m ??= new THREE.Matrix4(), sh = this.w.sE;
    this.near(c.x, c.z, R1, (t, d2) => {
      const dx = t.x - c.x, dz = t.z - c.z, f = dx * fwd.x + dz * fwd.z; if (f < -14 - t.H * .4 && d2 > 500) return; const k = n[t.t]; let L = d2 < R0 * R0 ? 0 : d2 < Rm * Rm ? 1 : 2; while (L < 2 && k[L] >= this.inst[t.t][L][0].cap) L++; const I = this.inst[t.t][L]; if (k[L] >= I[0].cap || (t.x > 1040 && this.occ && !this.occ.sees(t.x, t.z, t.H * .35 + 3.2, t.y + t.H))) return;
      const s = Math.sin(t.a) * t.H, q = Math.cos(t.a) * t.H; m.set(q, 0, s, t.x, 0, t.H, 0, t.y, -s, 0, q, t.z, 0, 0, 0, 1); I[0].setMatrixAt(k[L]++, m);
    });
    this.inst.forEach((I, i) => [0, 1, 2].forEach(L => { I[L].forEach(M => { M.count = n[i][L]; }); sent(I[L][0].instanceMatrix, n[i][L]); }));
    const cs = this.cell; for (const s of this.sets) { let k = 0, u = 0; const R = s.R, x = c.x + fwd.x * R * .4, z = c.z + fwd.z * R * .4; const a0 = Math.floor((x - R + 1024) / cs), a1 = Math.floor((x + R + 1024) / cs), b0 = Math.floor((z - R + 1024) / cs), b1 = Math.floor((z + R + 1024) / cs); for (let a = a0; a <= a1; a++)for (let b = b0; b <= b1; b++) { const l = s.h.get(a * 100 + b); if (l) for (const o of l) { if ((o.x - x) ** 2 + (o.z - z) ** 2 > R * R || (o.x - c.x) * fwd.x + (o.z - c.z) * fwd.z < -9) continue; if (s.lo && (o.x - c.x) ** 2 + (o.z - c.z) ** 2 > 400) { if (u < s.cap) { s.lo[0].setMatrixAt(u, o.m); u++; } } else if (k < s.cap) { s.ms[0].setMatrixAt(k, o.m); k++; } } } for (const [l, n] of [[s.ms, k], [s.lo, u]]) if (l) for (const q of l) { q.count = n; sent(q.instanceMatrix, n); } } for (const t of this.tw) t.count = t.of.count;
  }
}
