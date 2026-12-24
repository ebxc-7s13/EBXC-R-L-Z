// Water that behaves. Two parts:
//  1. Wind waves. Forty-odd wave trains, each travelling at the speed its length demands (long waves run faster than short ones). Boats feel exactly the waves you see.
//  2. Ripples. A sheet of water around the player is simulated for real: whatever pushes it, hull, swimmer, wheel, falling body or raindrop, sends out waves that spread, cross and die away.
import * as THREE from 'three';
import { rng, clamp, sent } from './lib.js';
import { WATER } from './dims.js';
import { ENV } from './env.js';
const TAU = Math.PI * 2, L = 32; export const WT = { value: 0 };
const W = (() => { // [kx, kz, speed of the phase, height, start]
  const r = rng(1971), o = [], wind = .62; for (let n = 0; n < 44; n++) { const l = 9.5 * Math.pow(.62 / 9.5, n / 43), a = wind + (r() + r() + r() - 1.5) * (n < 10 ? .8 : 1.7), i = Math.round(L / l * Math.cos(a)), j = Math.round(L / l * Math.sin(a)); if (!i && !j) continue; const k = TAU * Math.hypot(i, j) / L, s = k / 1.25, e = Math.exp(-1.1 / (s * s)) * Math.pow(k, -1.72); o.push([TAU * i / L, TAU * j / L, Math.sqrt(9.81 * k + 7.3e-5 * k * k * k), e, r() * TAU]); }
  const v = Math.sqrt(o.reduce((s, w) => s + w[3] * w[3] / 2, 0)); for (const w of o) w[3] *= .042 / v; return o; })(), BIG = [...W].sort((a, b) => b[3] - a[3]).slice(0, 9);
export const wave = (x, z) => { const t = WT.value; let h = 0; for (const [a, b, w, e, p] of BIG) h += e * Math.sin(a * x + b * z - w * t + p); return h; };
const f = v => { const s = v.toFixed(5); return s.includes('.') ? s : s + '.'; };
export class Waves {
  constructor(R, world, q) {
    this.R = R; this.w = world; const low = q.name === 'low', N = low ? 128 : 256; this.low = low; const pass = (u, fs) => { const m = new THREE.ShaderMaterial({ uniforms: u, depthTest: false, depthWrite: false, blending: THREE.NoBlending, vertexShader: 'varying vec2 u;void main(){u=uv;gl_Position=vec4(position.xy,0.,1.);}', fragmentShader: fs }); m.onBeforeCompile = () => { }; const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 2, 0, 0, 2], 2)); const o = new THREE.Mesh(g, m); o.frustumCulled = false; o.u = u; return o; }, rt = (n, o) => new THREE.WebGLRenderTarget(n, n, { type: THREE.HalfFloatType, depthBuffer: false, ...o }); this.cam = new THREE.Camera();
    /* the wind waves on one tile, 32 m wide: height, slope x, slope z, roughness of what is too fine to see */ this.tile = rt(N, { wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, generateMipmaps: true }); this.tile.texture.anisotropy = low ? 1 : 4;
    this.sum = pass({ t: WT }, `varying vec2 u;uniform float t;void main(){vec2 p=u*${f(L)};vec3 s=vec3(0.);float c,a;${W.map(([a, b, w, e, p]) => `a=${f(a)}*p.x+${f(b)}*p.y-${f(w)}*t+${f(p)};c=cos(a);s+=vec3(sin(a)*${f(e)},c*${f(a * e)},c*${f(b * e)});`).join('')}gl_FragColor=vec4(s,dot(s.yz,s.yz));}`);
    /* the live sheet */ const n = this.n = low ? 128 : 224, S = this.S = low ? 40 : 56, o = { minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, generateMipmaps: false }; this.s = [rt(n, o), rt(n, o)]; this.i = 0; this.c = new THREE.Vector2(1e9, 0); this.K = 14; this.P = Array.from({ length: this.K }, () => new THREE.Vector4()); this.q = []; this.idle = 9; this.acc = 0;
    this.sim = pass({ a: { value: null }, d: { value: new THREE.Vector2() }, c: { value: this.c }, P: { value: this.P }, np: { value: 0 }, rain: ENV.uRain, sd: { value: 0 }, wet: { value: 0 } }, `varying vec2 u;uniform sampler2D a;uniform vec2 d,c;uniform vec4 P[${this.K}];uniform int np;uniform float rain,sd;float hs(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
      void main(){const float e=1./${f(n)},dx=${f(S / n)};vec2 q=u+d;vec4 s=vec4(0.);float l=0.,r=0.,b=0.,t=0.;if(q.x>e&&q.y>e&&q.x<1.-e&&q.y<1.-e){s=texture(a,q);l=texture(a,q-vec2(e,0.)).r;r=texture(a,q+vec2(e,0.)).r;b=texture(a,q-vec2(0.,e)).r;t=texture(a,q+vec2(0.,e)).r;}
      float lap=(l+r+b+t-4.*s.r)/(dx*dx),v=s.g+lap*7.2*.016667;vec2 w=c+(u-.5)*${f(S)};for(int i=0;i<np;i++){vec4 p=P[i];float k=dot(w-p.xy,w-p.xy)/(p.z*p.z);if(k<6.)v+=p.w*exp(-k)*(1.-k*.55);}
      if(rain>.02){vec2 g=floor(w/.8);float k=hs(g+sd);if(k>1.-rain*.05){vec2 o=(g+.2+.6*vec2(hs(g+sd+3.),hs(g+sd+7.)))*.8;float y=dot(w-o,w-o)/.016;v-=.55*exp(-y);}}
      v*=.9905;float h=(s.r+v*.016667)*.9975;vec2 m=smoothstep(vec2(.5),vec2(.42),abs(u-.5));float k=m.x*m.y;gl_FragColor=vec4(clamp(h,-1.2,1.2)*mix(.9,1.,k),v*mix(.85,1.,k),(r-l)/(2.*dx),(t-b)/(2.*dx));}`);
    Object.assign(world.wv, { tW: { value: this.tile.texture }, tR: { value: this.s[0].texture }, uRp: { value: new THREE.Vector4(0, 0, 1 / S, 0) } }); this.near(world, low);
  }
  /* close by, the surface is a real mesh that rises and falls */
  near(world, low) { const G = low ? 72 : 120, R = this.nR = low ? 34 : 52, p = [], ix = [], at = i => { const u = i / G * 2 - 1; return Math.sign(u) * Math.pow(Math.abs(u), 1.7) * R; }; for (let j = 0; j <= G; j++) for (let i = 0; i <= G; i++) p.push(at(i), 0, at(j)); for (let j = 0; j < G; j++) for (let i = 0; i < G; i++) { const k = j * (G + 1) + i; ix.push(k, k + G + 1, k + 1, k + 1, k + G + 1, k + G + 2); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(p.map((_, i) => i % 3 === 1 ? 1 : 0), 3)); g.setIndex(ix); g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), R * 1.5); const m = this.m = new THREE.Mesh(g, world.waterMat(WATER, undefined, R)); m.receiveShadow = true; m.renderOrder = 2; m.visible = false; m.layers.mask = world.lakeM.layers.mask; world.scene.add(m); }
  // Push the water at x, z: r how wide, p how hard (meters per second, down is negative)
  push(x, z, r, p) { if (this.q.length < this.K) this.q.push([x, z, r, p]); }
  draw(o, rt) { const R = this.R, t = R.getRenderTarget(), c = R.autoClear; R.autoClear = false; R.setRenderTarget(rt); R.render(o, this.cam); R.setRenderTarget(t); R.autoClear = c; }
  update(dt, cam, fx, fz, wet) {
    const c = cam.position, on = c.x < 1010 && c.y < WATER + 220, u = this.w.wv; if (!on) { this.m.visible = false; u.uNr.value.set(0, 0, 0); this.q.length = 0; return; } this.draw(this.sum, this.tile);
    const show = Math.abs(c.y - WATER) < 60 && this.w.lakeM.visible, k = this.m.position; this.m.visible = show; if (show) { k.set(Math.round(c.x * 2) / 2, WATER, Math.round(c.z * 2) / 2); u.uNr.value.set(k.x, k.z, this.nR); } else u.uNr.value.set(0, 0, 0);
    /* the sheet follows, one cell at a time; when nothing has moved for a while it sleeps */ if (this.q.length || ENV.uRain.value > .05) this.idle = 0; else this.idle += dt; if (this.idle > 7) { u.uRp.value.w = 0; return; } const e = this.S / this.n, X = Math.round(fx / e) * e, Z = Math.round(fz / e) * e; let dx = (X - this.c.x) / this.S, dz = (Z - this.c.y) / this.S; if (Math.abs(dx) > 1 || Math.abs(dz) > 1) dx = dz = 3;
    this.acc = Math.min(this.acc + dt, .05); const n = this.sim.u; let first = true; this.q.forEach((q, i) => this.P[i].set(...q)); n.np.value = this.q.length; const steps = Math.floor(this.acc * 60 + 1e-6); if (!steps) return; this.acc -= steps / 60; for (let i = 0; i < steps; i++) { n.a.value = this.s[this.i].texture; n.d.value.set(first ? dx : 0, first ? dz : 0); if (first) this.c.set(X, Z); first = false; n.sd.value = Math.random() * 97; this.i ^= 1; this.draw(this.sim, this.s[this.i]); } this.q.length = 0; u.tR.value = this.s[this.i].texture; u.uRp.value.set(this.c.x, this.c.y, 1 / this.S, 1);
  }
}
/* for every water shader: wind waves and live ripples as height (x) and slope (yz) */
export const WAVES = `uniform sampler2D tW,tR;uniform vec4 uRp;uniform vec3 uNr;
vec4 windW(vec2 p,float b){vec4 a=texture(tW,p/${f(L)},b);vec2 q=mat2(.8,.6,-.6,.8)*p/${f(L * .37)};vec4 c=texture(tW,q,b);vec2 g=mat2(.8,-.6,.6,.8)*c.yz;return vec4(a.x,a.yz+g*.55,a.w+c.w*.3);}
vec4 rippleW(vec2 p){vec2 q=(p-uRp.xy)*uRp.z+.5;if(uRp.w<.5||q.x<=0.||q.y<=0.||q.x>=1.||q.y>=1.)return vec4(0.);vec2 m=smoothstep(vec2(.5),vec2(.40),abs(q-.5));return texture(tR,q)*m.x*m.y;}`;
/* vertex shaders have to name the level of detail themselves */ export const WAVESV = WAVES.replaceAll(',b);', ',0.);').replaceAll('texture(', 'textureLod(').replace('textureLod(tR,q)', 'textureLod(tR,q,0.)');
