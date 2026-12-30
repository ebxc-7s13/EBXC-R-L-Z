// The few cars one stands next to are drawn from their full models: real glass with seats and somebody behind it, lacquer, lamps, tyres. All others stay as light as they were.
import * as THREE from 'three';
import { buildCar } from './carmodel.js';
import { merge, sph, cyl, cone, kitMaterial } from './kits.js';
import { ENV } from './env.js';
import { clamp, damp } from './lib.js';
const UP = new THREE.Vector3(0, 1, 0), CLOTH = ['#2b3440', '#5a2a2a', '#3c4a3a', '#77736a', '#1f1f22', '#44506a', '#8a8378'], SKIN = ['#c98f6b', '#8d5a3b', '#e0ac86', '#5d3b28', '#d8a27c'], HAIR = ['#1b1512', '#3a2618', '#6b4a2c', '#8c8a86', '#15110f'];
/* somebody at the wheel: seen through dark glass, so a shape is enough */ const driver = k => { const a = CLOTH[k % CLOTH.length], b = SKIN[k * 3 % SKIN.length], h = HAIR[k * 7 % HAIR.length], arm = s => [[cyl(.042, .050, .30, 7), a, s * .215, .24, .08, 1.05, 0, s * -.12, 0, .9], [cyl(.032, .040, .27, 7), a, s * .185, .20, .31, 1.75, 0, s * .22, 0, .9], [sph(.045, 7, 6), b, s * .150, .235, .44, 0, 0, 0, 0, .7]]; return merge([[new THREE.CapsuleGeometry(.150, .26, 4, 12), a, 0, .13, -.06, -.14, 0, 0, 0, .9], [new THREE.CapsuleGeometry(.090, .24, 4, 10), a, 0, .33, -.085, 0, 0, Math.PI / 2, 0, .9], [cyl(.056, .066, .12, 10), b, 0, .432, -.075, 0, 0, 0, 0, .7], [sph(.100, 16, 12).scale(.84, 1.16, 1.02), b, 0, .532, -.045, 0, 0, 0, 0, .65], [cone(.016, .04, 6), b, 0, .528, .062, 1.3, 0, 0, 0, .65], ...[-1, 1].map(s => [sph(.020, 6, 5).scale(.5, 1.3, 1), b, s * .086, .528, -.045, 0, 0, 0, 0, .7]), [sph(.112, 16, 11, ).scale(.88, .98, 1.02), h, 0, .572, -.074, 0, 0, 0, 0, .95], ...arm(1), ...arm(-1)]); };
export class NearCars {
  constructor(scene, pack, n) { Object.assign(this, { scene, pack, n }); this.pool = []; this.on = new Map(); this.t = 0; this.wait = 0; this.busy = 0; this.at = new THREE.Vector3(); this.km = kitMaterial(); this.dg = []; }
  fits(c) { const I = c.info; return !I.two && !I.heli && !I.boat && !I.oars && this.pack[c.kind].have !== undefined; }
  /* who is close enough. A car keeps its full model until it is a good deal further away again */
  pick(list, cam, dt) {
    { const k = Math.max(dt, .004), l = v => clamp(v, -60, 60); this.vx = damp(this.vx || 0, l((cam.x - this.at.x) / k), 3, dt); this.vz = damp(this.vz || 0, l((cam.z - this.at.z) / k), 3, dt); } this.at.copy(cam); this.wait -= dt; if ((this.t -= dt) > 0) return; this.t = .16; const L = []; for (const c of list) { if (!this.fits(c) || c.fade) continue; const d = Math.hypot(c.x - cam.x, c.z - cam.z) + Math.abs(c.y - cam.y) - c.info.L * .3; if (d < (this.on.has(c) ? 19 : 14)) L.push([d - (this.on.has(c) ? 2.5 : 0), c]); } L.sort((a, b) => a[0] - b[0]); L.length = Math.min(L.length, this.n); const S = new Set(L.map(l => l[1]));
    for (const [c, m] of this.on) if (!S.has(c)) { m.car = null; m.root.visible = false; this.on.delete(c); }
    for (const [, c] of L) { if (this.on.has(c)) continue; let m = this.pool.find(p => !p.car && p.kind === c.kind); if (!m) { /* only for cars that will stay beside us for a while */ const cv = c.st === 'parked' ? 0 : c.v || 0; if (this.busy || this.wait > 0 || Math.hypot(this.vx - Math.sin(c.yaw) * cv, this.vz - Math.cos(c.yaw) * cv) > 7) continue; const P = this.pack[c.kind]; if (!P.have) { this.busy = 1; P.need().catch(() => { }).then(() => { this.busy = 0; }); continue; } m = this.make(c); } this.on.set(c, m); m.car = c; m.used = performance.now(); m.paint(c.col); m.yaw = undefined; const w = c.st === 'parked' || c.st === 'wreck' ? null : m.who; if (m.dv) m.dv.visible = false; if (w) { const k = (Math.abs(Math.round(c.x * 7 + c.z * 3)) + c.kind.length) % 6; m.dv = w[k] ??= this.seat(m, k); m.dv.visible = true; } }
  }
  seat(m, k) { const g = this.dg[k] ??= driver(k), s = m.info.seat, o = new THREE.Mesh(g, this.km); o.position.set(s[0], s[1] - .10, s[2]); o.userData.keep = true; m.body.add(o); return o; }
  make(c) {
    if (this.pool.length >= this.n + 3) { const o = this.pool.filter(p => !p.car).sort((a, b) => a.used - b.used)[0]; if (o) { this.pool.splice(this.pool.indexOf(o), 1); o.dispose(); } }
    const m = buildCar(c.kind, this.pack, c.col); m.who = []; m.root.visible = false; m.root.traverse(o => { if (o.isMesh && o.castShadow === false) o.layers.enable(1); }); this.scene.add(m.root); this.pool.push(m); this.wait = .45; return m;
  }
  hide() { for (const m of this.pool) m.root.visible = false; }
  /* true when this car is drawn from its full model */
  put(c, night, dt) {
    const m = this.on.get(c); if (!m) return false; const r = m.root, M = m.M; r.visible = true; r.position.set(c.x, c.y, c.z); if (c.q) r.quaternion.set(c.q.x, c.q.y, c.q.z, c.q.w); else r.quaternion.setFromAxisAngle(UP, c.yaw);
    const still = c.st === 'parked' || c.st === 'wreck' && !c.occ, on = still ? 0 : night, bk = still ? 0 : c.brake || 0; let st = 0; if (m.yaw !== undefined && c.v > .6) { const d = Math.atan2(Math.sin(c.yaw - m.yaw), Math.cos(c.yaw - m.yaw)); st = clamp(d / Math.max(.05, c.v * dt) * 2.8, -.5, .5); } m.yaw = c.yaw; m.st = damp(m.st || 0, st, 6, dt); for (const w of m.wheels) { w.spin.rotation.x = c.roll; if (w.front) w.hub.rotation.y = m.st; }
    M.ledR.emissiveIntensity = still ? .35 : .7 + on * 1.1 + bk * 6; M.lampW.emissiveIntensity = still ? .10 : .25 + on * 7; M.ledF.emissiveIntensity = still ? .25 : 2 + on * 6; if (c.siren) { const k = ENV.uClock.value * 2.4 % 1; M.barR.emissiveIntensity = k > .5 ? 22 : 0; M.barB.emissiveIntensity = k > .5 ? 0 : 22; } else M.barR.emissiveIntensity = M.barB.emissiveIntensity = 0; m.gore.wet.value = ENV.uWet.value; return true;
  }
}
