// Park furniture: the entrance gate, warning signs and marker posts, all of which can be knocked over.
import * as THREE from 'three';
import { rng } from './lib.js';
import { HW } from './world.js';
import { G } from './vehicle.js';
import { shade } from './shadows.js';
const Y = new THREE.Vector3(0, 1, 0);
function sil(g, kind, x, y, s) { // simple animal silhouettes for the signs
  g.save(); g.translate(x, y); g.scale(s, s); g.beginPath(); const L = (...p) => { p.forEach(([a, b], i) => i ? g.lineTo(a, b) : g.moveTo(a, b)); g.closePath(); };
  if (kind === 'deer') { L([-52, -8], [-40, -20], [8, -18], [26, -52], [30, -66], [44, -64], [58, -52], [46, -46], [38, -20], [30, 2], [40, 22], [58, 30], [54, 38], [32, 30], [18, 8], [-18, 8], [-34, 14], [-50, 40], [-66, 48], [-68, 40], [-54, 30], [-46, 8]); g.fill(); g.lineWidth = 5; g.beginPath(); g.moveTo(32, -64); g.lineTo(22, -92); g.moveTo(26, -80); g.lineTo(38, -96); g.moveTo(40, -64); g.lineTo(50, -92); g.stroke(); }
  else if (kind === 'bull') { L([-62, -24], [-30, -34], [10, -44], [34, -34], [62, -26], [76, -8], [70, 4], [50, 2], [38, 16], [36, 48], [24, 48], [22, 18], [-30, 18], [-36, 48], [-48, 48], [-50, 10], [-62, 0]); g.fill(); g.lineWidth = 6; g.beginPath(); g.moveTo(50, -28); g.quadraticCurveTo(62, -50, 48, -58); g.moveTo(-60, -20); g.quadraticCurveTo(-78, 0, -70, 30); g.stroke(); }
  else { L([-66, -20], [-46, -50], [0, -56], [34, -52], [58, -40], [68, -10], [66, 26], [76, 40], [68, 46], [56, 30], [54, 2], [42, -4], [36, 14], [36, 50], [16, 50], [14, 16], [-22, 16], [-24, 50], [-46, 50], [-48, 10], [-64, 8]); g.fill(); g.lineWidth = 6; g.strokeStyle = '#f3c318'; g.beginPath(); g.moveTo(26, -44); g.quadraticCurveTo(4, -30, 18, -4); g.quadraticCurveTo(34, -8, 34, -30); g.stroke(); }
  g.restore();
}
const canvas = (w, h, fn) => { const c = document.createElement('canvas'); c.width = w; c.height = h; fn(c.getContext('2d')); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; };
export class Props {
  constructor(R, phys, world, scene, T, font) {
    this.R = R; this.phys = phys; this.list = []; const r = rng(12), wood = new THREE.MeshStandardMaterial({ map: T.bark_oak, normalMap: T.bark_oakN, roughness: .95, color: '#c9a583', envMapIntensity: .5 }), steel = new THREE.MeshStandardMaterial({ color: '#8b8e90', roughness: .5, metalness: .7 }), F = font;
    const diamond = Object.fromEntries(['deer', 'bull', 'elephant'].map(k => [k, new THREE.MeshStandardMaterial({ roughness: .5, envMapIntensity: .6, map: canvas(512, 512, g => { g.fillStyle = '#f3c318'; g.fillRect(0, 0, 512, 512); g.save(); g.translate(256, 256); g.rotate(-Math.PI / 4); g.strokeStyle = '#141312'; g.fillStyle = '#141312'; g.restore(); g.lineWidth = 12; g.strokeStyle = '#141312'; g.strokeRect(20, 20, 472, 472); g.translate(256, 256); g.rotate(-Math.PI / 4); g.fillStyle = '#141312'; sil(g, k, -4, 8, 2.05); }) })]));
    const plate = (l, o) => new THREE.MeshStandardMaterial({ roughness: .8, envMapIntensity: .5, map: canvas(1024, 512, g => { g.fillStyle = '#4b2e1a'; g.fillRect(0, 0, 1024, 512); for (let i = 0; i < 60; i++) { g.strokeStyle = `rgba(${r() < .5 ? '20,10,4' : '130,86,52'},${r() * .22})`; g.lineWidth = 1 + r() * 5; const y = r() * 512; g.beginPath(); g.moveTo(0, y); g.bezierCurveTo(300, y + r() * 24 - 12, 700, y + r() * 24 - 12, 1024, y); g.stroke(); } g.strokeStyle = '#f2ddb0'; g.lineWidth = 8; g.strokeRect(22, 22, 980, 468); g.fillStyle = '#f2ddb0'; g.textAlign = 'center'; g.textBaseline = 'middle'; l.forEach(([t, y, s]) => { g.font = `800 ${s}px ${F}`; g.fillText(t, 512, y, 930); }); }) });
    const grp = (parts, x, z, a, o) => { const g = new THREE.Group(); parts.forEach(m => { m.castShadow = m.receiveShadow = true; g.add(m); }); g.position.set(x, world.height(x, z) - .05, z); g.rotation.y = a; g.scale.setScalar(o.s || 1); scene.add(g); g.userData.still = true; this.list.push({ g, x, z, home: g.position.clone(), hq: g.quaternion.clone(), body: null, ...o }); };
    const box = (w, h, d, m, x, y, z, rz = 0) => { const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); b.position.set(x, y, z); b.rotation.z = rz; return b; }, cyl = (ra, h, m, x, y, z) => { const b = new THREE.Mesh(new THREE.CylinderGeometry(ra, ra * 1.08, h, 12), m); b.position.set(x, y, z); return b; };
    const L = world.len, words = ['deer', 'bull', 'elephant'];
    for (let i = 0; i < 26; i++) { const s = 120 + i * (L - 200) / 26 + r() * 40, d = i % 2 ? 1 : -1, p = world.at(s, -d * (HW + 1.9)), a = Math.atan2(-p.tx * d, -p.tz * d), k = words[i % 3], face = box(.95, .95, .02, [steel, steel, steel, steel, diamond[k], steel], 0, 2.15, .05, Math.PI / 4); grp([box(.06, 2.6, .06, steel, 0, 1.3, 0), face], p.x, p.z, a, { h: 2.6, m: 14, rad: .5 }); }
    const slogans = [[['PLEASE DRIVE', 170, 120], ['SLOWLY', 330, 170]], [['WILDLIFE HAS', 170, 120], ['RIGHT OF WAY', 330, 120]], [['DO NOT FEED', 170, 120], ['THE BULLS', 330, 150]], [['LAKE VIEW', 180, 140], ['NO SWIMMING ELEPHANTS', 340, 76]]];
    slogans.forEach((l, i) => { const s = 260 + i * L / 4.1, p = world.at(s, HW + 3.2), a = Math.atan2(-p.tx, -p.tz); grp([box(2.4, 1.2, .1, [wood, wood, wood, wood, plate(l), wood], 0, 1.45, .08), cyl(.09, 2.2, wood, -.95, 1.1, 0), cyl(.09, 2.2, wood, .95, 1.1, 0)], p.x, p.z, a, { h: 2, m: 40, rad: 1.2 }); });
    // marker posts on the outside of bends
    const pm = new THREE.MeshStandardMaterial({ color: '#e9e4d6', roughness: .7 }), rm = new THREE.MeshStandardMaterial({ color: '#c9301c', roughness: .4, emissive: '#5a0d06' }); for (let s = 0; s < L; s += 17) { const c = world.curvature(s); if (Math.abs(c) < .0052) continue; const p = world.at(s, -Math.sign(c) * -1 * (HW + 1.25)), a = Math.atan2(p.tx, p.tz); grp([box(.11, 1.0, .08, pm, 0, .5, 0), box(.115, .12, .085, rm, 0, .82, 0)], p.x, p.z, a, { h: 1, m: 4, rad: .3 }); }
    // the gate
    const p = world.at(42, 0), a = Math.atan2(-p.tx, -p.tz), g = new THREE.Group(), W = HW + 2.1; const gate = plate([['BLACKPINE', 165, 190], ['NATIONAL PARK', 345, 118]]); const bd = box(7.2, 2.0, .16, [wood, wood, wood, wood, gate, gate], 0, 6.35, 0); g.add(cyl(.34, 7.6, wood, -W, 3.8, 0), cyl(.34, 7.6, wood, W, 3.8, 0), bd); for (const [y, r2] of [[7.5, .24], [5.15, .19]]) { const l = cyl(r2, W * 2 + 1.6, wood, 0, y, 0); l.rotation.z = Math.PI / 2; g.add(l); } g.traverse(m => m.castShadow = m.receiveShadow = true); g.position.copy(p); g.rotation.y = a; g.userData.still = true; scene.add(g);
    for (const o of [-W, W]) { const q = world.at(42, o); phys.createCollider(R.ColliderDesc.cylinder(3, .36).setTranslation(q.x, q.y + 3, q.z).setCollisionGroups(G.world)); }
    this.v = new THREE.Vector3();
  }
  update(car, onHit) {
    for (const o of this.list) {
      const dx = o.x - car.pos.x, dz = o.z - car.pos.z, d2 = dx * dx + dz * dz;
      if (!o.body) { if (d2 > 30 || car.vel.length() < 2.5) continue; car.toLocal(o.home, this.v); if (Math.abs(this.v.x) < .95 + o.rad && this.v.z < 2.45 + car.speed * .02 + o.rad * .4 && this.v.z > -2.3) { o.g.userData.still = false; shade.dirty = true; const b = o.body = this.phys.createRigidBody(this.R.RigidBodyDesc.dynamic().setTranslation(o.home.x, o.home.y, o.home.z).setRotation(o.hq).setLinearDamping(.1).setAngularDamping(.4)); this.phys.createCollider(this.R.ColliderDesc.cuboid(o.rad * .8, o.h / 2, .06).setTranslation(0, o.h / 2, 0).setMass(o.m).setFriction(.8).setCollisionGroups(G.prop), b); const v = car.vel, k = Math.random(); b.setLinvel({ x: v.x * 1.02, y: 2 + v.length() * .13, z: v.z * 1.02 }, true); b.setAngvel({ x: v.z * .35 + k, y: (k - .5) * 9, z: -v.x * .35 }, true); onHit(o, v.length()); } }
      else { if (d2 > 260 ** 2) { this.phys.removeRigidBody(o.body); o.body = null; o.g.userData.still = shade.dirty = true; o.g.position.copy(o.home); o.g.quaternion.copy(o.hq); o.x = o.home.x; o.z = o.home.z; continue; } if (o.body.isSleeping()) continue; const t = o.body.translation(), r = o.body.rotation(); o.g.position.set(t.x, t.y, t.z); o.g.quaternion.set(r.x, r.y, r.z, r.w); o.x = t.x; o.z = t.z; }
    }
  }
  reset() { for (const o of this.list) if (o.body) { this.phys.removeRigidBody(o.body); o.body = null; o.g.userData.still = shade.dirty = true; o.g.position.copy(o.home); o.g.quaternion.copy(o.hq); o.x = o.home.x; o.z = o.home.z; } }
}
