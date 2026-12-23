// Rain, and the city minimap.
import * as THREE from 'three';
import { damp, clamp } from './lib.js';
import { ENV, CY } from './env.js';
import { AV, ST, blockRect } from './citygen.js';
export class Rain {
  constructor(scene) {
    const N = 5200, p = new Float32Array(N * 6), e = new Float32Array(N * 2); for (let i = 0; i < N; i++) { const x = Math.random() * 44, y = Math.random() * 22, z = Math.random() * 44; p.set([x, y, z, x, y, z], i * 6); e[i * 2 + 1] = 1; } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('e', new THREE.BufferAttribute(e, 1));
    const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { ...ENV, k: { value: 0 }, c: { value: new THREE.Vector3() } }, vertexShader: 'attribute float e;uniform float uClock;uniform vec3 c;varying float a;void main(){vec3 p=position;float h=fract(p.x*7.31+p.z*3.77);p.y-=uClock*(15.+h*6.);p.x+=uClock*1.4;p=mod(p-c+vec3(22.,8.,22.),vec3(44.,22.,44.))-vec3(22.,8.,22.)+c;p.y+=e*(.42+h*.3);p.x-=e*.04;vec4 v=viewMatrix*vec4(p,1.);a=smoothstep(.6,3.,-v.z)*smoothstep(24.,8.,-v.z);gl_Position=projectionMatrix*v;}', fragmentShader: 'uniform float k,uNight;uniform vec3 uAmb;varying float a;void main(){gl_FragColor=vec4(uAmb*1.3+vec3(.16,.18,.24),a*k*.30);}' }); m.onBeforeCompile = () => { };
    this.m = new THREE.LineSegments(g, m); this.m.frustumCulled = false; this.m.renderOrder = 10; this.m.visible = false; scene.add(this.m); this.k = 0;
  }
  update(cam, on, dt) { this.k = on; this.m.visible = this.k > .01; this.m.material.uniforms.k.value = this.k; this.m.material.uniforms.c.value.copy(cam.position); }
}
export class CityMap {
  constructor(D) {
    const c = this.c = document.createElement('canvas'), k = this.k = 1; this.x = 1000; this.z = -700; c.width = 1500 * k; c.height = 1400 * k; const g = c.getContext('2d'); g.fillStyle = '#2b3a33'; g.fillRect(0, 0, c.width, c.height); g.fillStyle = '#1d4a63'; g.fillRect(2285 - this.x, 0, 900, 1400); g.fillStyle = '#c9b182'; g.fillRect(2168 - this.x, 0, 117, 1400); g.fillStyle = '#8d6d4c'; g.fillRect(2160 - this.x, 92 - this.z, 280, 56);
    g.fillStyle = '#e9e2d2'; g.fillRect(0, -9 - this.z, 120, 18); g.fillRect(AV[0].c - AV[0].h - this.x, ST[0].c - ST[0].h - this.z, AV[8].c + AV[8].h - AV[0].c + AV[0].h, ST[10].c + ST[10].h - ST[0].c + ST[0].h); for (let i = 0; i < 8; i++)for (let j = 0; j < 10; j++) { const b = blockRect(i, j); g.fillStyle = '#5d6472'; g.fillRect(b.x0 - this.x, b.z0 - this.z, b.x1 - b.x0, b.z1 - b.z0); }
    for (const [b, col] of [[D.park, '#4f8a4f'], [D.yard, '#4f8a4f'], [D.plaza, '#8d86a8'], [D.market, '#a87a5a'], [D.lot, '#7d828c']]) if (b) { g.fillStyle = col; g.fillRect(b.x0 - this.x, b.z0 - this.z, b.x1 - b.x0, b.z1 - b.z0); } g.fillStyle = '#343a46'; for (const [x, z, hx, hz] of D.boxes) g.fillRect(x - hx - this.x, z - hz - this.z, hx * 2, hz * 2);
  }
  draw(g, me, yaw, cops, own, extra) { // heading up
    const S = 1.15; g.clearRect(0, 0, 352, 352); g.save(); g.beginPath(); g.arc(176, 176, 172, 0, 7); g.clip(); g.fillStyle = '#2b3a33'; g.fillRect(0, 0, 352, 352); g.translate(176, 200); g.rotate(yaw + Math.PI); g.scale(S, S); g.translate(-(me.pos.x - this.x), -(me.pos.z - this.z)); g.drawImage(this.c, 0, 0); extra?.mini(g, (x, z) => [x - this.x, z - this.z], S);
    const dot = (x, z, r, c) => { g.fillStyle = c; g.strokeStyle = '#000a'; g.lineWidth = 2; g.beginPath(); g.arc(x - this.x, z - this.z, r, 0, 7); g.fill(); g.stroke(); }; if (own) dot(own.pos.x, own.pos.z, 7, '#ffb52e'); const f = performance.now() / 250 % 2 < 1; for (const u of cops) dot(u.v.pos.x, u.v.pos.z, 8, f ? '#ff3030' : '#3a6cff'); g.restore();
    g.save(); g.translate(176, 200); g.fillStyle = '#ff3a1f'; g.strokeStyle = '#fff'; g.lineWidth = 3; g.beginPath(); g.moveTo(0, -16); g.lineTo(11, 12); g.lineTo(0, 6); g.lineTo(-11, 12); g.closePath(); g.fill(); g.stroke(); g.restore(); g.strokeStyle = '#1c110acc'; g.lineWidth = 6; g.beginPath(); g.arc(176, 176, 172, 0, 7); g.stroke();
  }
}
