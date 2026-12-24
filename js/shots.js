// The title screen is a film of the game itself: slow camera moves through the real, running world, one place after another.
import * as THREE from 'three';
import { clamp, smooth } from './lib.js';
import { CY } from './env.js';
import { WONDERS as W } from './wonders.js';
const V = () => new THREE.Vector3(), LEN = 11;
export class Shots {
  constructor({ world, city, valley, side }) {
    const w = world, D = city.D.dist, c = D.cinema, L = w.ll, link = (l, o, h) => { const p = w.linkAt(l, o, V()); return [p.x, w.linkAt(l, 0, V()).y + h, p.z]; }, loop = (s, o, h) => { const p = w.at(s, o, V()); return [p.x, w.at(s, 0, V()).y + h, p.z]; };
    const at = (o, x, h, z) => { const s = Math.sin(o.a), c = Math.cos(o.a); return [o.x + c * x + s * z, o.y + h, o.z - s * x + c * z]; }, spot = o => [o.x, o.z];
    /* from, to: camera; a, b: what it looks at; f: lens; focus: where people and traffic gather */
    this.L = [
      { from: [1629.5, CY + 2.4, 186], to: [1628.5, CY + 4.2, 166], a: [1612, CY + 17, 66], b: [1611, CY + 19, 50], f: 58, focus: [1622, 150], h: 20.2 },
      { from: [330, 92, -262], to: [262, 70, -300], a: [90, 22, 10], b: [70, 22, 20], f: 52, focus: [150, -230], h: 16.6 },
      { from: [246, 27.6, 158], to: [256, 28.6, 166], a: [294, 43, 226], b: [295, 45, 226], f: 50, focus: [230, 140], h: 17.3 },
      { from: [2168, CY + 4.5, -262], to: [2172, CY + 6.5, -244], a: [2216, CY + 15, -150], b: [2216, CY + 16, -140], f: 54, focus: [2140, -190], h: 18.1 },
      { from: [1636, CY + 1.9, 131], to: [1634.5, CY + 1.4, 126], a: [1609, CY + 7.2, 70], b: [1608, CY + 8, 68], f: 50, focus: [1618, 92], h: 21.5 },
      { from: link(L * .80, -2.5, 9), to: link(L * .73, -2, 6.5), a: link(L * .60, 6, 9), b: link(L * .56, 5, 12), f: 50, focus: link(L * .7, 0, 0), h: 17.1 },
      { from: [2210, CY + 5, 40], to: [2202, CY + 6.5, 58], a: [2345, CY + 18, 132], b: [2345, CY + 20, 124], f: 48, focus: [2170, 90], h: 17.95 },
      { from: at(W.temple, 17, 4, 33), to: at(W.temple, 11, 6, 27), a: at(W.temple, 0, 7, 0), b: at(W.temple, 0, 9, 0), f: 50, focus: spot(W.temple), h: 16.2 },
      { from: at(W.springs, 30, 9, 34), to: at(W.springs, 18, 7, 36), a: at(W.springs, 0, 2, -8), b: at(W.springs, 0, 4, -10), f: 54, focus: spot(W.springs), h: 9.2 },
      { from: [1492, CY + 1.3, -436], to: [1491, CY + 2.2, -414], a: [1482, CY + 10, -330], b: [1482, CY + 11, -330], f: 50, focus: [1486, -385], h: 21.5 },
      { from: [valley.to(3, -46)[0], valley.at.y + 3.4, valley.to(3, -46)[1]], to: [valley.to(1.5, -30)[0], valley.at.y + 2.4, valley.to(1.5, -30)[1]], a: [valley.at.x, valley.at.y + 4.2, valley.at.z], b: [valley.at.x, valley.at.y + 4.6, valley.at.z], f: 50, focus: valley.to(0, -20), h: 16.9 },
    ]; this.i = 0; this.t = 0; this.f = { pos: V(), vel: V(), fwd: V().set(0, 0, 1), speed: 0 }; this.p = V(); this.l = V(); this.dark = 0; this.still = matchMedia('(prefers-reduced-motion:reduce)').matches; this.aim();
  }
  get now() { return this.L[this.i]; }
  aim() { const f = this.now.focus; this.f.pos.set(f[0], CY, f.length > 2 ? f[2] : f[1]); }
  go(i) { this.i = i % this.L.length; this.t = 0; this.aim(); this.cut?.(this.now.h); }
  // Moves the camera. Returns how dark the picture should be (the cut happens in the dark).
  update(dt, cam, world) {
    this.t += dt; if (this.t > LEN) this.go(this.i + 1); const s = this.now, u = this.still ? .5 : this.t / LEN, m = u, mix = (a, b, v) => v.set(a[0] + (b[0] - a[0]) * m, a[1] + (b[1] - a[1]) * m, a[2] + (b[2] - a[2]) * m); mix(s.from, s.to, cam.position); mix(s.a, s.b, this.l); cam.position.y = Math.max(cam.position.y, world.height(cam.position.x, cam.position.z) + .7); cam.up.set(0, 1, 0); cam.lookAt(this.l); const a = cam.aspect, wide = a >= 1.2; cam.fov = wide ? s.f : Math.min(82, 2 * Math.atan(Math.tan(s.f * Math.PI / 360) * (a < 1 ? 1.35 : 1.15)) * 180 / Math.PI); return 1 - smooth(0, .7, this.t - .15) * (1 - smooth(LEN - .5, LEN - .05, this.t));
  }
}
