// Rain, and the city minimap.
import * as THREE from 'three';
import { damp, clamp } from './lib.js';
import { ENV, CY } from './env.js';
export class Rain {
  constructor(scene) {
    const N = 5200, p = new Float32Array(N * 6), e = new Float32Array(N * 2); for (let i = 0; i < N; i++) { const x = Math.random() * 44, y = Math.random() * 22, z = Math.random() * 44; p.set([x, y, z, x, y, z], i * 6); e[i * 2 + 1] = 1; } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('e', new THREE.BufferAttribute(e, 1));
    const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { ...ENV, k: { value: 0 }, c: { value: new THREE.Vector3() } }, vertexShader: 'attribute float e;uniform float uClock;uniform vec3 c;varying float a;void main(){vec3 p=position;float h=fract(p.x*7.31+p.z*3.77);p.y-=uClock*(15.+h*6.);p.x+=uClock*1.4;p=mod(p-c+vec3(22.,8.,22.),vec3(44.,22.,44.))-vec3(22.,8.,22.)+c;p.y+=e*(.42+h*.3);p.x-=e*.04;vec4 v=viewMatrix*vec4(p,1.);a=smoothstep(.6,3.,-v.z)*smoothstep(24.,8.,-v.z);gl_Position=projectionMatrix*v;}', fragmentShader: 'uniform float k,uNight;uniform vec3 uAmb;varying float a;void main(){gl_FragColor=vec4(uAmb*1.3+vec3(.16,.18,.24),a*k*.30);}' }); m.onBeforeCompile = () => { };
    this.m = new THREE.LineSegments(g, m); this.m.frustumCulled = false; this.m.renderOrder = 10; this.m.visible = false; scene.add(this.m); this.k = 0;
  }
  update(cam, on, dt) { this.k = on; this.m.visible = this.k > .01; this.m.material.uniforms.k.value = this.k; this.m.material.uniforms.c.value.copy(cam.position); }
}
