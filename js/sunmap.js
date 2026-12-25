// Where the sun reaches. One picture of the whole map holds, for every 4 by 4 meters, how high you would have to climb to stand in the sun.
// Hills, forests and towers all go into it, so their shadows fall as far as they really would, for the price of one lookup.
// A second value holds how high the surroundings are on average: the deeper a place lies between them, the less sky it sees.
import * as THREE from 'three';
import { N, SIZE, CELL } from './dims.js';
import { ENV, CY } from './env.js';
const X0 = -1024, Z0 = -1024, W = 896, H = 512, C = 4;
const quad = () => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3)); return g; };
/* The method, for any piece of land: h holds W by H heights, one every C meters */
export class HeightShade {
  constructor(R, h, W, H, C) {
    this.R = R; this.h = h; this.n = [W, H, C]; this.shown = () => { };
    /* average height round about, two passes of a running mean */ let m = Float32Array.from(h), t = new Float32Array(W * H); const mean = (src, dst, n, m2, st, st2, r) => { for (let q = 0; q < m2; q++) { let s = 0; const o = q * st2, at = i => src[o + Math.min(n - 1, Math.max(0, i)) * st]; for (let i = -r; i <= r; i++) s += at(i); for (let i = 0; i < n; i++) { dst[o + i * st] = s / (2 * r + 1); s += at(i + r + 1) - at(i - r); } } }; for (let k = 0; k < 2; k++) { mean(m, t, W, H, 1, W, 4); mean(t, m, H, W, W, 1, 4); }
    const d = new Uint16Array(W * H * 2), hf = THREE.DataUtils.toHalfFloat; for (let k = 0; k < W * H; k++) { d[k * 2] = hf(h[k]); d[k * 2 + 1] = hf(m[k]); } const base = this.base = new THREE.DataTexture(d, W, H, THREE.RGFormat, THREE.HalfFloatType); base.minFilter = base.magFilter = THREE.LinearFilter; base.needsUpdate = true;
    const rt = () => new THREE.WebGLRenderTarget(W, H, { type: THREE.HalfFloatType, format: THREE.RGFormat, depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, generateMipmaps: false }); this.t = [rt(), rt(), rt()]; this.show = 0; this.k = -1; this.dir = new THREE.Vector3(0, -1, 0); this.want = new THREE.Vector3();
    const mt = this.m = new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, blending: THREE.NoBlending, uniforms: { t: { value: null }, d: { value: new THREE.Vector3() } }, vertexShader: 'void main(){gl_Position=vec4(position.xy,0.,1.);}', fragmentShader: `uniform highp sampler2D t;uniform vec3 d;void main(){vec2 q=gl_FragCoord.xy/vec2(${W}.,${H}.);vec2 a=texture(t,q).rg;float b=texture(t,q+d.xy).r-d.z;gl_FragColor=vec4(max(a.r,b),a.g,0.,1.);}` }); mt.onBeforeCompile = () => { }; this.q = new THREE.Mesh(quad(), mt); this.q.frustumCulled = false; this.cam = new THREE.Camera();
  }
  pass(src, dst, k) { const [W, H, C] = this.n, s = this.dir, l = Math.hypot(s.x, s.z) || 1, st = 2 ** k, R = this.R, o = R.getRenderTarget(); this.m.uniforms.t.value = src; this.m.uniforms.d.value.set(s.x / l * st / W, s.z / l * st / H, Math.max(.02, s.y) / l * C * st); R.setRenderTarget(dst); R.render(this.q, this.cam); R.setRenderTarget(o); }
  // Eight passes, each reaching twice as far as the one before. Two a frame, then the finished picture takes over
  step() { const T = this.t, [a, b] = [1, 2].map(i => T[(this.show + i) % 3]); this.pass(this.k === 0 ? this.base : (this.k & 1 ? a : b).texture, this.k & 1 ? b : a, this.k); if (++this.k === 8) { this.k = -1; this.show = (this.show + 2) % 3; this.shown(T[this.show].texture); } }
  go(all) { this.dir.copy(ENV.uSun.value); this.k = 0; if (all) while (this.k >= 0) this.step(); }
  update(sun, fast) { if (this.k >= 0) { this.step(); if (this.k >= 0) this.step(); return; } if (this.dir.dot(sun) < .999994) this.go(fast || this.dir.dot(sun) < .996); }
}
export class SunMap extends HeightShade {
  constructor(R, world, flora, occ) {
    const h = new Float32Array(W * H);
    for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) { const x = X0 + (i + .5) * C, z = Z0 + (j + .5) * C; h[j * W + i] = x < 1012 ? world.grid(world.H, x, z) : x > 2440 ? CY - 6 : CY; }
    /* tree crowns: as high as four fifths of the tree, over the width of the crown */ const crown = (x, z, y, H1) => { const r = H1 * .16, a = Math.floor((x - r - X0) / C), b = Math.floor((x + r - X0) / C), c = Math.floor((z - r - Z0) / C), d = Math.floor((z + r - Z0) / C); for (let j = c; j <= d; j++) for (let i = a; i <= b; i++) { if (i < 0 || j < 0 || i >= W || j >= H) continue; const dx = X0 + (i + .5) * C - x, dz = Z0 + (j + .5) * C - z; if (dx * dx + dz * dz < (r + 1.4) ** 2) h[j * W + i] = Math.max(h[j * W + i], y + H1 * .8); } }; for (const t of flora.P) if (t.H > 5) crown(t.x, t.z, t.y, t.H);
    for (const [x0, z0, x1, z1, top] of occ) { const a = Math.round((x0 - X0) / C), b = Math.round((x1 - X0) / C), c = Math.round((z0 - Z0) / C), d = Math.round((z1 - Z0) / C); for (let j = Math.max(0, c); j < Math.min(H, d); j++) for (let i = Math.max(0, a); i < Math.min(W, b); i++) h[j * W + i] = Math.max(h[j * W + i], top); }
    super(R, h, W, H, C); this.shown = t => { ENV.uShM.value = t; }; ENV.uShM.value = this.base; ENV.uShP.value.set(X0, Z0, 1 / (W * C), 1 / (H * C)); this.go(true);
  }
}
// The same drifting cloud shadow the shaders use, for whatever needs it as a number
export const shadeAt = (x, z) => { const t = ENV.uClock.value * .006, a = Math.sin(x * .0128 + 1.7 * Math.sin(z * .0093 + t) + t * 3.) + Math.sin(z * .0151 + 1.3 * Math.sin(x * .0112 - t * .7)) + .5 * Math.sin((x + z) * .0290 + t * 2.); return a; };
