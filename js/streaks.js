// Lines of light (tracers, lightning, ropes) and the marks that shots leave behind.
import * as THREE from 'three';
import { sent } from './lib.js';
const M = new THREE.Matrix4(), q = new THREE.Quaternion(), q2 = new THREE.Quaternion(), v = new THREE.Vector3(), s = new THREE.Vector3(), Z = new THREE.Vector3(0, 0, 1);

export class Streaks {
  constructor(scene, n = 200) {
    this.n = n; this.c = 0; this.live = []; const g = this.g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([0, -1, 0, 1, -1, 0, 1, 1, 0, 0, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]); g.instanceCount = 0;
    const b = this.b = new THREE.InstancedInterleavedBuffer(new Float32Array(n * 12), 12); b.setUsage(THREE.DynamicDrawUsage); ['iA', 'iB', 'iC'].forEach((k, i) => g.setAttribute(k, new THREE.InterleavedBufferAttribute(b, 4, i * 4)));
    const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: 2, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, vertexShader: 'attribute vec4 iA,iB,iC;varying vec2 u;varying vec4 c;void main(){u=position.xy;c=iC;vec4 a=viewMatrix*vec4(iA.xyz,1.),b=viewMatrix*vec4(iB.xyz,1.);if(a.z>-.1)a=mix(b,a,clamp((-.1-b.z)/min(a.z-b.z,-1e-4)*-1.,0.,1.));vec4 p=mix(a,b,position.x);vec3 d=normalize(b.xyz-a.xyz),n=cross(d,normalize(-p.xyz));n=length(n)<.02?vec3(0.,1.,0.):normalize(n);float w=max(iA.w,-p.z*.0009);p.xyz+=n*position.y*w;gl_Position=projectionMatrix*p;c.a*=1.;u.x=mix(iB.w,1.,position.x);}', fragmentShader: 'varying vec2 u;varying vec4 c;void main(){float e=1.-abs(u.y);float k=smoothstep(0.,.5,e)*u.x;gl_FragColor=vec4(c.rgb*k*(.6+.8*smoothstep(.4,1.,e)),k*c.a);}' });
    m.onBeforeCompile = () => { }; this.m = new THREE.Mesh(g, m); this.m.frustumCulled = false; this.m.renderOrder = 10; scene.add(this.m);
  }
  // One frame only. fade: how bright the near end is, solid: 1 hides what is behind it, 0 only adds light
  line(a, b, w, col, fade = 1, solid = 0) { if (this.c >= this.n) return; this.b.array.set([a.x, a.y, a.z, w, b.x, b.y, b.z, fade, col[0], col[1], col[2], solid], this.c++ * 12); }
  // Lives for a moment. fly: the bright part travels along the line at this speed
  shot(a, b, w, col, life = .06, fly = 0, fade = .15) { if (this.live.length > 90) this.live.shift(); this.live.push({ a: { x: a.x, y: a.y, z: a.z }, b: { x: b.x, y: b.y, z: b.z }, w, col, l: life, L: life, fly, fade, d: 0, D: Math.hypot(b.x - a.x, b.y - a.y, b.z - a.z) }); }
  bolt(a, b, w, col, life = .12) { this.live.push({ a: { x: a.x, y: a.y, z: a.z }, b: { x: b.x, y: b.y, z: b.z }, w, col, l: life, L: life, jag: 1 }); }
  update(dt) {
    for (let i = this.live.length - 1; i >= 0; i--) {
      const o = this.live[i], { a, b } = o; o.l -= dt; if (o.l <= 0 && !(o.fly && o.d < o.D)) { this.live.splice(i, 1); continue; }
      if (o.fly) { const t0 = Math.max(0, o.d - 14) / o.D, t1 = Math.min(1, (o.d + 4) / o.D), at = t => ({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t, z: a.z + (b.z - a.z) * t }); if (t0 < t1) this.line(at(t0), at(t1), o.w, o.col, 0); o.d += o.fly * dt; if (o.d - 14 > o.D) { this.live.splice(i, 1); } continue; }
      const k = Math.min(1, o.l / o.L * 1.6), col = o.col.map(c => c * k); if (!o.jag) { this.line(a, b, o.w * (.4 + .6 * k), col, o.fade); continue; }
      const L = Math.hypot(b.x - a.x, b.y - a.y, b.z - a.z), n = Math.max(3, Math.min(9, L / 1.2 | 0)); let p = a; for (let j = 1; j <= n; j++) { const t = j / n, w = j === n ? 0 : L * .05, r = { x: a.x + (b.x - a.x) * t + (Math.random() - .5) * w * 2, y: a.y + (b.y - a.y) * t + (Math.random() - .5) * w * 2, z: a.z + (b.z - a.z) * t + (Math.random() - .5) * w * 2 }; this.line(p, r, o.w, col); p = r; }
    }
    this.g.instanceCount = this.c; this.m.visible = this.c > 0; sent(this.b, 0); if (this.c) { this.b.clearUpdateRanges(); this.b.addUpdateRange(0, this.c * 12); this.b.needsUpdate = true; } this.c = 0;
  }
  clear() { this.live.length = 0; }
}

// Bullet holes and scorched ground: dark patches lying on whatever was hit
export class Marks {
  constructor(scene, n = 240) {
    this.n = n; this.i = 0; this.room = null; this.stains = new Map(); const g = new THREE.PlaneGeometry(1, 1); this.k = new THREE.InstancedBufferAttribute(new Float32Array(n * 2), 2); g.setAttribute('iK', this.k);
    const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4, vertexShader: 'attribute vec2 iK;varying vec2 u,k;void main(){u=uv*2.-1.;k=iK;gl_Position=projectionMatrix*viewMatrix*instanceMatrix*vec4(position,1.);}', fragmentShader: 'varying vec2 u,k;float h(vec2 p){return fract(sin(dot(p,vec2(12.9,78.2)))*43758.5);}float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}void main(){float r=length(u);if(r>1.)discard;float a;vec3 c;if(k.x<.5){float e=r+(n(u*5.+k.y*40.)-.5)*.35;a=max(smoothstep(.42,.28,e),smoothstep(.95,.35,e)*.45);c=mix(vec3(.16,.15,.14),vec3(.004),smoothstep(.5,.3,e));}else{float t=atan(u.y,u.x),e=r+(n(vec2(t*4.,k.y*30.))-.5)*.45+(n(u*6.+k.y*9.)-.5)*.25;a=smoothstep(1.,.15,e)*.88;c=vec3(.012,.010,.009);}gl_FragColor=vec4(c,a);}' });
    m.onBeforeCompile = () => { }; this.m = new THREE.InstancedMesh(g, m, n); this.m.frustumCulled = false; this.m.renderOrder = 4; this.m.count = 0; scene.add(this.m);
  }
  shift(set, D) { for (const i of set) { this.m.getMatrixAt(i, M); this.m.setMatrixAt(i, M.premultiply(D)); } this.m.instanceMatrix.needsUpdate = true; }
  wipe(k, set) { for (const i of set) this.m.setMatrixAt(i, M.makeScale(0, 0, 0)); this.m.instanceMatrix.needsUpdate = true; this.stains.delete(k); }
  add(p, nrm, size, kind = 0) { const i = this.i = (this.i + 1) % this.n; for (const s of this.stains.values()) s.delete(i); if (this.room) { let s = this.stains.get(this.room); if (!s) this.stains.set(this.room, s = new Set()); s.add(i); } q.setFromUnitVectors(Z, v.copy(nrm).normalize()).multiply(q2.setFromAxisAngle(Z, Math.random() * 6.28)); this.m.setMatrixAt(i, M.compose(v.set(p.x + nrm.x * .012, p.y + nrm.y * .012 + (i % 7) * .0008, p.z + nrm.z * .012), q, s.setScalar(size))); this.k.setXY(i, kind, Math.random()); this.m.count = Math.max(this.m.count, i + 1); this.m.instanceMatrix.needsUpdate = this.k.needsUpdate = true; }
  clear() { this.m.count = 0; this.i = -1; this.stains.clear(); }
}
