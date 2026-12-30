// Builds a car from the packed meshes, with paint, glass, lamps and blood/dirt shading.
import * as THREE from 'three';
import { toGPU } from './texgpu.js';
import { env } from './env.js';
import { GLSL_NOISE } from './lib.js';
import { oar } from './craft.js';
const std = (color, roughness, metalness = 0, o = {}) => new THREE.MeshStandardMaterial({ color, roughness, metalness, ...o });
// Shut lines, handles and stripes, drawn in the body's own (length, girth) coordinates.
function detail(kind, info) {
  const c = document.createElement('canvas'); c.width = 1024; c.height = 512; const g = c.getContext('2d'); g.scale(.5, .5); const nP = 7;
  g.fillStyle = '#fff'; g.fillRect(0, 0, 2048, 1024);
  const [z0, z1] = kind === 'vandal' ? [-2.36, 2.40] : kind === 'marlow' ? [-2.25, 2.28] : info.z, X = z => (z - z0) / (z1 - z0) * 2048, Y = t => (1 - t / nP) * 1024;
  const line = (pts, w = 4, s = '#0b0b0c') => { g.strokeStyle = s; g.lineWidth = w; g.lineJoin = 'round'; g.beginPath(); pts.forEach(([z, t], i) => i ? g.lineTo(X(z), Y(t)) : g.moveTo(X(z), Y(t))); g.stroke(); };
  if (kind !== 'vandal' && kind !== 'marlow' && (info.lines || !info.door)) ; /* shut lines are part of the mesh */
  else if (kind !== 'vandal' && kind !== 'marlow') { const d = info.door, n = d.length; for (let i = 0; i < n; i++) { const z = d[i], lean = i === n - 1 && n > 2 ? .28 : 0; line([[z, 5.0], [z - lean * .2, 3.4], [i === 0 ? z - .06 : z + lean, 2.1]], 4); } line([[d[0] - .06, 2.1], [d[n - 1] + (n > 2 ? .28 : 0), 2.1]], 4); line([[info.cowl + .05, 5.1], [info.cowl + .05, 7]], 4); line([[info.cowl + .05, 5.1], [z1 - .32, 5.0], [z1 - .06, 4.7]], 4); if (info.rgb > z0 + .2) { line([[info.rgb - .03, 5.1], [info.rgb - .03, 7]], 4); line([[info.rgb - .03, 5.1], [z0 + .06, 4.8]], 4); } line([[z0 + .30, 4.95], [z0 + .26, 3.2]], 3); line([[z1 - .34, 3.4], [z1 - .30, 2.2]], 3); if (kind === 'van') { line([[.30, 6.0], [.30, 2.1], [-1.2, 2.1], [-1.2, 6.0], [.30, 6.0]], 4); } if (kind === 'police') { g.fillStyle = '#0c0d10'; g.fillRect(X(z1 - 1.35), 0, X(z1) - X(z1 - 1.35), 1024); g.fillRect(X(z0), 0, X(z0 + 1.15) - X(z0), 1024); } if (kind === 'taxi') { g.fillStyle = '#111'; for (let i = 0; i < 60; i++) for (let k = 0; k < 2; k++) if ((i + k) % 2) g.fillRect(X(-1.35) + i * 19, Y(4.55) + k * 19, 19, 19); } }
  else if (kind === 'vandal') {
    line([[.86, 5.0], [.80, 3.6], [.66, 2.1], [-.50, 2.1], [-.60, 3.6], [-.58, 5.0]]); line([[.55, 6.02], [-.55, 6.02]], 3);
    line([[1.16, 5.05], [1.16, 7]], 4); line([[1.16, 5.03], [2.22, 5.03]], 4); line([[-.62, 4.1], [-1.9, 4.5], [-1.9, 7]], 4);
    g.fillStyle = '#111'; for (let i = 0; i < 5; i++) { g.save(); g.translate(X(1.36 + (i - 2) * .075), Y(4.55)); g.rotate(.15); g.fillRect(-5, -18, 10, 40); g.restore(); }
    g.fillStyle = '#1a1a1c'; g.beginPath(); g.moveTo(X(1.95), Y(7)); g.lineTo(X(1.95), Y(6.2)); g.lineTo(X(1.62), Y(5.7)); g.lineTo(X(1.55), Y(7)); g.fill();
    line([[.35, 4.35], [.12, 4.35]], 9, '#151517');
  } else {
    line([[.74, 5.0], [.78, 3.5], [.70, 2.1], [-.42, 2.1], [-.50, 3.4], [-.46, 5.0]]); line([[.90, 5.12], [.90, 7]], 4); line([[.90, 5.1], [2.2, 5.1]], 4); line([[-1.70, 5.1], [-1.70, 7]], 4); line([[-1.70, 5.1], [-2.2, 5.1]], 4);
    line([[2.2, 5.1], [2.2, 7]], 3);
    g.fillStyle = '#111'; for (let i = 0; i < 4; i++)g.fillRect(X(.98 + i * .06), Y(4.0), 12, 60);
  }
  return toGPU(c, 'c');
}
/* what people really drive: mostly white, black, silver and gray */ const STREET = ['#e9eae8', '#e9eae8', '#e9eae8', '#16181a', '#16181a', '#a4a9ad', '#a4a9ad', '#7f858a', '#4c5156', '#4c5156', '#2a3036', '#233a5c', '#1d2f4a', '#7c1b1a', '#a3231c', '#3b4a3f', '#b3a78f', '#5b4a3c'];
export const CARS = {
  vandal: { name: 'Skarn Vandal', blurb: 'Gray track hypercar', paints: ['#8b9095', '#17181b', '#b3401a', '#d9d6cc', '#1f4a3a'], accent: '#ff5a14', mass: 1380, power: 980, grip: 1.42, top: 420, drag: .36, down: 2.6, brake: 1.35, steer: .52, gears: [3.1, 2.2, 1.68, 1.33, 1.08, .88, .74], final: 3.1, redline: 8800, com: .36, tone: 1.0, armor: 1 },
  marlow: { name: 'Marlow Comet 77', blurb: 'Retro coupe that slides', paints: ['#b8521c', '#c9b27c', '#2d4d6e', '#6d7277', '#7a1712'], accent: '#c9c9c4', mass: 1240, power: 460, grip: 1.08, top: 285, drag: .44, down: .5, brake: 1.05, steer: .62, gears: [3.3, 2.15, 1.55, 1.2, .95], final: 3.6, redline: 7200, com: .44, tone: .72, armor: .8 },
  // City fleet. Handling is tuned per body type; every one of these can be taken from traffic.
  nyx: { name: 'Corso GT', blurb: 'Sports coupe', paints: ['#a3141c', '#16181a', '#a4a9ad', '#e9eae8', '#1c4a35', '#1d3a78', '#c9a227'], accent: '#c8a21a', mass: 1460, power: 480, grip: 1.24, top: 306, drag: .3, down: .9, brake: 1.25, steer: .56, gears: [3.2, 2.1, 1.56, 1.22, 1, .82], final: 3.4, redline: 8200, com: .38, tone: .96, armor: 1 },
  sedan: { name: 'Orla S', blurb: 'Family sedan', paints: ['#a9adb2', '#22252a', '#e9e8e4', '#27405f', '#6d1f1c', '#4b5a4a'], mass: 1480, power: 210, grip: .96, top: 220, down: .1, brake: .95, steer: .6, gears: [3.5, 2.1, 1.4, 1, .8], final: 3.7, redline: 6500, com: .46, tone: .62, armor: 1, street: 1 },
  taxi: { name: 'City Cab', blurb: 'Taxi', paints: ['#e8a912'], mass: 1500, power: 220, grip: .98, top: 215, down: .1, brake: .95, steer: .62, gears: [3.5, 2.1, 1.4, 1, .8], final: 3.7, redline: 6500, com: .46, tone: .6, armor: 1.1 },
  police: { name: 'Interceptor', blurb: 'Police cruiser', paints: ['#e8e9ea'], mass: 1620, power: 430, grip: 1.12, top: 265, down: .4, brake: 1.1, steer: .6, gears: [3.3, 2.1, 1.5, 1.1, .85], final: 3.6, redline: 6800, com: .44, tone: .7, armor: 1.5 },
  hatch: { name: 'Pico', blurb: 'Small hatchback', paints: ['#d9562a', '#e9e6df', '#3e7ea6', '#d5b13a', '#3a3d42', '#7c9a6d'], mass: 1080, power: 120, grip: .94, top: 185, down: .1, brake: .95, steer: .64, gears: [3.6, 2.1, 1.4, 1, .8], final: 3.9, redline: 6800, com: .45, tone: .7, armor: .8, street: 1 },
  suv: { name: 'Grove XL', blurb: 'Big SUV', paints: ['#1d1f22', '#dcdcd8', '#54606b', '#3c4a37', '#6b4a33'], mass: 2150, power: 340, grip: .94, top: 210, down: .1, brake: .95, steer: .58, gears: [3.6, 2.2, 1.5, 1, .8], final: 3.6, redline: 6000, com: .60, tone: .5, armor: 1.6, street: 1 },
  pickup: { name: 'Hauler 90', blurb: 'Pickup truck', paints: ['#8c2a1c', '#e4e2dc', '#2a4a6a', '#2b2d30', '#a58b5a'], mass: 2250, power: 330, grip: .9, top: 195, down: .1, brake: .9, steer: .58, gears: [3.7, 2.2, 1.5, 1, .8], final: 3.6, redline: 5600, com: .62, tone: .45, armor: 1.7, street: 1 },
  van: { name: 'Parcel Van', blurb: 'Delivery van', paints: ['#eceae4', '#c7a24a', '#51708a', '#9b9c9e'], mass: 2100, power: 170, grip: .86, top: 165, down: 0, brake: .85, steer: .58, gears: [3.8, 2.2, 1.4, 1, .8], final: 3.9, redline: 5000, com: .66, tone: .45, armor: 1.4 },
  bus: { name: 'City Bus', blurb: 'Twelve tonnes of bus', paints: ['#d8dcdc', '#c8412b', '#1f6a6a'], mass: 9500, power: 420, grip: .8, top: 110, down: 0, brake: .75, steer: .7, gears: [4, 2.4, 1.5, 1], final: 4, redline: 3200, com: .75, tone: .3, armor: 4 },
  truck: { name: 'Box Truck', blurb: 'Box truck', paints: ['#dfe2e4', '#2c5b8c', '#b5402a', '#3a6b4a'], mass: 5200, power: 330, grip: .8, top: 135, down: 0, brake: .75, steer: .62, gears: [4, 2.4, 1.5, 1, .8], final: 4, redline: 3600, com: .8, tone: .32, armor: 3 },
  moto: { name: 'Kite 900', blurb: 'Roadster', paints: ['#b5160f', '#15171a', '#1f5fb8', '#d7b21f'], mass: 290, power: 140, grip: 1.12, top: 265, down: 0, brake: 1.05, steer: .6, gears: [2.8, 2, 1.6, 1.3, 1.1, 1], final: 3, redline: 11500, com: .30, tone: 1.15, armor: .7 },
  aether: { name: 'Strada V10', blurb: 'Mid-engined supercar', paints: ['#c8c42a', '#a3141c', '#16181a', '#e06a1c', '#e9eae8', '#4c5156', '#1f6f9a'], accent: '#d8b21c', mass: 1440, power: 690, grip: 1.40, top: 336, down: 2, brake: 1.4, steer: .53, gears: [3.1, 2.2, 1.65, 1.3, 1.05, .86], final: 3.3, redline: 8700, com: .34, tone: 1.06, armor: 1 },
  ronin: { name: 'Ridgeback', blurb: 'Square four-by-four', paints: ['#59604a', '#e2ddd0', '#16181a', '#7f858a', '#a3703c', '#2f4a5c'], mass: 2350, power: 380, grip: .98, top: 188, down: 0, brake: .95, steer: .6, gears: [3.9, 2.4, 1.6, 1.1, .85], final: 3.8, redline: 5600, com: .58, tone: .5, armor: 2.2 },
  pod: { name: 'Mio', blurb: 'Little city car', paints: ['#e8dcc0', '#9fc4c4', '#b3231c', '#e9eae8', '#d8b23a', '#5a7a8c', '#16181a'], mass: 960, power: 88, grip: .94, top: 162, down: 0, brake: .95, steer: .68, gears: [3.7, 2.1, 1.4, 1, .8], final: 4, redline: 6600, com: .44, tone: .78, armor: .8 },
  levin: { name: 'Orla Estate', blurb: 'Estate car', paints: ['#2a3036', '#e9eae8', '#a4a9ad', '#233a5c', '#5b4a3c', '#3b4a3f'], mass: 1560, power: 230, grip: .97, top: 222, down: .1, brake: .95, steer: .6, gears: [3.5, 2.1, 1.4, 1, .8], final: 3.7, redline: 6300, com: .47, tone: .6, armor: 1.1, street: 1 },
  saber: { name: 'Falco 1000', blurb: 'Sports bike', paints: ['#a3141c', '#16181a', '#1d4a9a', '#e9eae8', '#3a9a3c'], accent: '#d8b21c', mass: 265, power: 205, grip: 1.24, top: 299, down: 0, brake: 1.2, steer: .6, gears: [2.6, 1.9, 1.55, 1.3, 1.12, 1], final: 3, redline: 13800, com: .3, tone: 1.3, armor: .7 },
  manta: { name: 'Vesta 125', blurb: 'Scooter', paints: ['#9fc4b4', '#e8dcc0', '#b3231c', '#e9eae8', '#16181a', '#d8a23a'], mass: 180, power: 15, grip: 1, top: 104, down: 0, brake: .9, steer: .66, gears: [2.2, 1.2], final: 3.2, redline: 9000, com: .28, tone: 1.2, armor: .5 },
  rig: { name: 'Titan 480', blurb: 'Lorry and trailer', paints: ['#b3231c', '#e9eae8', '#1d3a78', '#16181a', '#2f6a4a'], mass: 11500, power: 520, grip: .84, top: 118, down: 0, brake: .8, steer: .62, gears: [4.2, 2.7, 1.7, 1.15, .85], final: 4, redline: 2600, com: .85, tone: .26, armor: 4 },
  muscle: { name: 'Stallion 68', blurb: 'Old V8 coupe', paints: ['#a3141c', '#16181a', '#1f4a3a', '#c8842a', '#e9eae8', '#1d3a78'], mass: 1620, power: 390, grip: .98, top: 236, down: 0, brake: .9, steer: .6, gears: [3, 1.9, 1.35, 1], final: 3.5, redline: 5800, com: .46, tone: .5, armor: 1.2 },
  cabrio: { name: 'Riviera', blurb: 'Open car from the sixties', paints: ['#e8dcc0', '#b3231c', '#9fc4c4', '#16181a', '#1f4a3a'], mass: 1080, power: 130, grip: .98, top: 188, down: 0, brake: .9, steer: .62, gears: [3.4, 2.1, 1.4, 1], final: 3.8, redline: 6200, com: .42, tone: .74, armor: .8 },
  ambulance: { name: 'Ambulance', blurb: 'Ambulance', paints: ['#f1f1ee'], accent: '#c8201a', mass: 2700, power: 260, grip: .9, top: 172, down: 0, brake: .9, steer: .58, gears: [3.8, 2.2, 1.4, 1, .8], final: 3.9, redline: 5000, com: .68, tone: .45, armor: 1.8 },
  fire: { name: 'Engine 9', blurb: 'Fire engine', paints: ['#b3181a'], accent: '#d8d8d4', mass: 10500, power: 520, grip: .84, top: 122, down: 0, brake: .8, steer: .64, gears: [4.2, 2.6, 1.6, 1.1, .85], final: 4, redline: 2800, com: .8, tone: .28, armor: 4 },
  kestrel: { name: 'Kestrel', blurb: 'Helicopter', neon: '#38ffc0', paints: ['#8f99a0', '#12161a', '#7c1f16', '#1b4a63', '#c99a1f'], accent: '#38ffc0', mass: 2400, power: 900, grip: .9, top: 270, down: 0, brake: 1, steer: .5, gears: [1], redline: 6000, com: .7, tone: .3, armor: 1.4, ev: 1, heli: 1 },
  // For the water (js/craft.js). draft: how deep it sits, acc: thrust, turn: how sharply it answers, grip2: how little it slides sideways
  jetski: { name: 'Riptide', blurb: 'Jet ski', neon: '#19d2ff', paints: ['#e23a1e', '#f3c51c', '#1fb8b2', '#f4f6f6', '#6b3fd0'], accent: '#ffffff', mass: 340, power: 180, grip: .7, top: 104, down: 0, brake: .8, steer: .6, gears: [1], redline: 9000, com: .30, tone: 1.25, armor: 1.2, boat: 1, draft: .22, acc: 12, turn: 1.75, grip2: 1.9 },
  rowboat: { name: 'Willow', blurb: 'Rowing boat', paints: ['#2f6b8f', '#b5402a', '#3f7a4a', '#d9b04a'], mass: 220, power: 1.2, grip: .7, top: 13, down: 0, brake: .6, steer: .6, gears: [1], redline: 100, com: .22, tone: 0, armor: .8, boat: 1, draft: .16, acc: 1.5, turn: .75, grip2: 1.6 },
  speedboat: { name: 'Marlin 21', blurb: 'Speedboat', neon: '#19d2ff', paints: ['#123247', '#a3201c', '#1f7f8f', '#e8e2d2'], accent: '#ffffff', mass: 1300, power: 420, grip: .7, top: 118, down: 0, brake: .7, steer: .6, gears: [1], redline: 6400, com: .45, tone: .62, armor: 1.6, boat: 1, draft: .38, acc: 9, turn: 1.15, grip2: 1.7 },
  bike: { name: 'Bicycle', blurb: 'Bicycle', paints: ['#c43a2a', '#2f7ac0', '#e3e0d8', '#2f8f5a', '#222428'], mass: 95, power: 2.4, grip: .85, top: 46, down: 0, brake: .7, steer: .7, gears: [1], final: 1, redline: 120, com: .28, tone: 0, armor: .5 },
};
export const colour = k => { const c = CARS[k], l = c.street ? STREET : c.paints; return l[Math.random() * l.length | 0]; }, STREETS = STREET;
const SHADE = new THREE.MeshBasicMaterial(), shared = {}, LAMP = { ledR: 1, lampW: 2, ledF: 3, barR: 4, barB: 5 };
// Lamps, chrome, rubber and all the small parts share one material and are drawn together: a car is 9 draws instead of 33.
// Each corner carries its own colour, glow, roughness and metal, plus the number of the lamp it belongs to.
function join(list) {
  let n = 0, t = 0; for (const [g] of list) { n += g.attributes.position.count; t += g.index.count; } const P = new Float32Array(n * 3), N = new Float32Array(n * 3), C = new Float32Array(n * 3), E = new Float32Array(n * 3), X = new Float32Array(n * 3), I = new (n > 65535 ? Uint32Array : Uint16Array)(t); let o = 0, q = 0;
  for (const [g, m, k] of list) { const p = g.attributes.position, a = g.attributes.normal, c = m.color, e = m.emissive, ch = LAMP[k] || 0, s = ch ? 1 : m.emissiveIntensity; for (let i = 0; i < p.count; i++) { const v = (o + i) * 3; P[v] = p.getX(i); P[v + 1] = p.getY(i); P[v + 2] = p.getZ(i); N[v] = a.getX(i); N[v + 1] = a.getY(i); N[v + 2] = a.getZ(i); C[v] = c.r; C[v + 1] = c.g; C[v + 2] = c.b; E[v] = e.r * s; E[v + 1] = e.g * s; E[v + 2] = e.b * s; X[v] = m.roughness; X[v + 1] = m.metalness; X[v + 2] = ch; } const ix = g.index.array; for (let i = 0; i < ix.length; i++) I[q++] = ix[i] + o; o += p.count; g.dispose(); }
  const g = new THREE.BufferGeometry(); for (const [k, a] of [['position', P], ['normal', N], ['color', C], ['em', E], ['fx', X]]) g.setAttribute(k, new THREE.BufferAttribute(a, 3)); g.setIndex(new THREE.BufferAttribute(I, 1)); return g;
}
function trimMaterial(M) {
  const lamps = { value: new Float32Array(6).fill(1) }, m = new THREE.MeshStandardMaterial({ vertexColors: true }); m.lamps = () => { for (const k in LAMP) lamps.value[LAMP[k]] = M[k].emissiveIntensity; };
  m.onBeforeCompile = s => { env(s, 'S'); s.uniforms.uLamp = lamps; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 em,fx;varying vec3 vEm;varying vec2 vRm;uniform float uLamp[6];').replace('#include <begin_vertex>', '#include <begin_vertex>\nvEm=em*uLamp[int(fx.z+.5)];vRm=fx.xy;'); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vEm;varying vec2 vRm;').replace('#include <roughnessmap_fragment>', 'float roughnessFactor=vRm.x;').replace('#include <metalnessmap_fragment>', 'float metalnessFactor=vRm.y;').replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance+=vEm;'); }; m.customProgramCacheKey = () => 'trim'; return m;
}
/* the back of the Vandal: a grille of fine bars, lamps behind the red line, a plate, the lip of the diffuser, joints between the panels */
function tail(B, M) {
  const L = [], b = (k, x, y, z, w, h, d, rx = 0, rz = 0) => { const g = new THREE.BoxGeometry(w * 2, h * 2, d * 2); if (rx) g.rotateX(rx); if (rz) g.rotateZ(rz); g.translate(x, y, z); L.push([g, M[k], k]); }, z = -2.366;
  for (let i = -11; i <= 11; i++) if (Math.abs(i * .04) > .19 || Math.abs(i * .04) < .03) b('well', i * .04, .585, -2.386, .004, .070, .004, 0, .25); for (const y of [.545, .585, .625]) b('louver', 0, y, -2.389, .455, .0025, .003); for (const s of [-1, 1]) { b('chrome', s * .462, .585, -2.384, .003, .077, .003); for (let i = 0; i < 4; i++) b('ledR', s * (.60 + i * .048), .672, z - .004, .018, .010, .003); b('lampO', s * .725, .640, z - .002, .035, .006, .003); b('well', s * .55, .60, z + .002, .0022, .098, .004); b('well', s * .66, .502, z + .004, .11, .0022, .004); b('louver', s * .655, .29, -2.27, .008, .085, .12, .32); b('ledR', s * .70, .47, z + .01, .05, .010, .006); }
  b('chrome', 0, .663, z - .006, .455, .002, .003); b('plate', 0, .404, -2.384, .15, .046, .004); b('louver', 0, .218, -2.375, .66, .007, .055, .10); b('louver', 0, .245, -2.30, .66, .004, .10, .22); b('chrome', 0, .752, z - .003, .020, .020, .004, 0, Math.PI / 4); b('hot', 0, .752, z - .007, .013, .013, .002, 0, Math.PI / 4);
  /* the twin fins are only as high as the wing they carry */ const p = B.paint.attributes.position; for (let i = 0; i < p.count; i++) if (p.getZ(i) < -1.6 && p.getY(i) > .80) { const x = Math.abs(p.getX(i)); if (x > .762 && x < .788 && p.getY(i) > .885) p.setY(i, .885 + (p.getY(i) - .885) * .32); } return L;
}
export function buildCar(kind, pack, paintHex) {
  const spec = CARS[kind], src = pack[kind], root = new THREE.Group(), body = new THREE.Group(); root.add(body);
  const tex = shared[kind] ??= detail(kind, src.info), B = src.body(), WH = src.wheels();
  const gore = { hits: { value: Array.from({ length: 8 }, () => new THREE.Vector4(0, -99, 0, 0)) }, wet: { value: 0 }, dirt: { value: .12 }, stripe: { value: kind === 'marlow' ? 1 : 0 } };
  const bloody = (m, stripe) => {
    m.onBeforeCompile = s => { env(s, 'S');
      Object.assign(s.uniforms, gore);
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vR;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvR=position;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vR;uniform vec4 hits[8];uniform float dirt,stripe;float vBl;${GLSL_NOISE}`)
        .replace('#include <color_fragment>', `#include <color_fragment>
        ${stripe ? 'if(stripe>.5&&vR.y>.62&&!(vR.z>-1.66&&vR.z<-.72&&false)){float sx=abs(vR.x);float st=smoothstep(.095,.100,sx)-smoothstep(.235,.24,sx);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.80,.72,.55),st);}' : ''}
        float grazing=1.-abs(dot(normalize(vViewPosition),normalize(vNormal)));
        diffuseColor.rgb*=mix(vec3(.97),vec3(1.14,1.18,1.21),grazing*grazing);
        vBl=0.;float bn=n3(vR*11.)*.5+n3(vR*vec3(34.,34.,9.))*.35+n3(vR*90.)*.15;
        for(int i=0;i<8;i++){float r=hits[i].w;if(r>0.){vec3 d=vR-hits[i].xyz;d.z*=d.z<0.?.42:1.;vBl=max(vBl,smoothstep(1.02,.55,length(d)/r+(bn-.5)*1.7));}}
        float dt=clamp((.62-vR.y)*1.7,0.,1.)*(.35+n3(vR*5.))*dirt;diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.16,.11,.07),clamp(dt,0.,.85));
        diffuseColor.rgb=mix(diffuseColor.rgb,mix(vec3(.23,.004,.003),vec3(.07,.001,.001),bn),vBl);`)
        .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor=mix(mix(roughnessFactor,.9,clamp(dt,0.,1.)),.16,vBl);float beads=smoothstep(.56,.84,bn)*uRain;roughnessFactor=mix(roughnessFactor,.12,uWet*.36+beads*.39);')
        .replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\nmetalnessFactor*=(1.-vBl)*(1.-clamp(dt,0.,1.));')
        .replace('#include <opaque_fragment>', 'diffuseColor.a=max(diffuseColor.a,vBl);\n#include <opaque_fragment>');
    }; m.customProgramCacheKey = () => 'bloody' + (stripe ? 1 : 0); return m;
  };
  const paint = bloody(new THREE.MeshPhysicalMaterial({ color: paintHex ?? spec.paints[0], map: tex, metalness: kind === 'vandal' ? .5 : ['taxi', 'police', 'bus', 'van', 'ambulance', 'fire', 'truck', 'rig', 'pod', 'cabrio', 'manta'].includes(kind) ? .05 : spec.neon ? .62 : .5, roughness: .34, clearcoat: 1, clearcoatRoughness: .095, envMapIntensity: 1.02 }), true);
  const M = {
    paint, carbon: bloody(std('#1d1d20', .42, .3, { envMapIntensity: 1.15 })), glass: bloody(new THREE.MeshPhysicalMaterial({ color: '#07090b', roughness: .05, metalness: 0, transparent: true, opacity: .80, clearcoat: 1, envMapIntensity: 1.2 })), louver: std('#0c0c0d', .5, .4),
    ledF: std('#fff', .3, 0, { emissive: '#dfeaff', emissiveIntensity: 5 }), lampW: std('#fff6e0', .15, 0, { emissive: '#ffe3ad', emissiveIntensity: 2.4 }), lampglass: std('#0a0b0d', .08, .2), ledR: std('#500', .3, 0, { emissive: '#ff1208', emissiveIntensity: 2.2 }), lampO: std('#803800', .3, 0, { emissive: '#ff7a10', emissiveIntensity: .7 }),
    accent: std(spec.accent || '#c9c9c4', .4, .2), accentB: std('#1d5fa8', .4, .1), plate: bloody(std('#dcdcd6', .5)), sign: std('#ffb63a', .5, 0, { emissive: '#ffa52a', emissiveIntensity: 1.6 }), barR: std('#ff1010', .3, 0, { emissive: '#ff1010', emissiveIntensity: 0 }), barB: std('#1040ff', .3, 0, { emissive: '#1a4bff', emissiveIntensity: 0 }), neon: std('#0a3038', .3, 0, { emissive: spec.neon || '#19d2ff', emissiveIntensity: 3 }), ac: std('#a5a5a5', .7), cabin: std('#fff', .6, 0, { emissive: '#ffe9c0', emissiveIntensity: 1.2 }), seat: std('#23406e', .8), seat2: std('#2a2622', .8), well: std('#060606', 1), chrome: std('#dfe2e4', .12, 1), hot: std('#120a06', .6, .3), mirror: std('#aab4bb', .04, 1), inside: std('#1c1815', .85), rubber: std('#121212', .92), rim: std(kind === 'vandal' ? '#2a2b2e' : '#b9bbbd', .3, .9), disc: std('#77736e', .35, .9),
  };
  const deform = []; M.trim = trimMaterial(M); { const L = []; for (const k in B) if (!['paint', 'carbon', 'glass'].includes(k)) { L.push([B[k], M[k], k]); delete B[k]; } if (kind === 'vandal') L.push(...tail(B, M)); if (L.length) B.trim = join(L); }
  for (const k in B) { const g = B[k], n8 = g.attributes.normal, nf = new Float32Array(n8.count * 3); for (let i = 0; i < n8.count; i++) { nf[i * 3] = n8.getX(i); nf[i * 3 + 1] = n8.getY(i); nf[i * 3 + 2] = n8.getZ(i); } g.setAttribute('normal', new THREE.BufferAttribute(nf, 3)); g.userData.rest = g.attributes.position.array.slice(); g.userData.nrm = nf.slice(); const m = new THREE.Mesh(g, M[k]); m.castShadow = false; m.receiveShadow = true; if (k === 'trim') m.onBeforeRender = M.trim.lamps; m.name = k; if (k === 'glass') m.renderOrder = 3; body.add(m); deform.push(m); }
  const wheels = [];
  for (let i = 0; i < 4; i++) { // front-left, front-right, rear-left, rear-right (left is +x when looking along +z)
    const ax = i >> 1, side = i % 2 ? -1 : 1, hub = new THREE.Group(), spin = new THREE.Group(), flip = new THREE.Group(); flip.rotation.y = side < 0 ? Math.PI : 0;
    WH[ax].all ??= join(Object.entries(WH[ax]).map(([k, g]) => [g, M[k], k])); { const m = new THREE.Mesh(WH[ax].all, M.trim); m.receiveShadow = true; flip.add(m); }
    const cal = new THREE.Mesh(new THREE.BoxGeometry(.05, .15, .08), M.accent); cal.position.set(0, .06, -src.info.R[ax] * .5 * 1); spin.add(flip); if (!src.info.two || side > 0) hub.add(spin); if (!src.info.two && src.info.R[ax] < .4 && !ax) hub.add(cal); if (src.info.two) flip.position.x = 0;
    hub.position.set(src.info.two ? 0 : src.info.track[ax] * side, src.info.R[ax], src.info.wb[ax]); root.add(hub); wheels.push({ hub, spin, R: src.info.R[ax], side, front: !ax, x: src.info.track[ax] * side, z: src.info.wb[ax] });
  }
  /* its shadow is thrown by the small far-away version, seen by the sun only (layer 5) */ { const f = src.far, g = src.shadow ??= (() => { const g = new THREE.BufferGeometry(); g.setAttribute('position', f.attributes.position); g.setIndex(f.index); g.boundingSphere = f.boundingSphere; return g; })(), m = new THREE.Mesh(g, SHADE); m.castShadow = true; m.layers.set(5); m.userData.keep = true; root.add(m); }
  let rotor = null; if (src.info.heli) { rotor = new THREE.Group(); rotor.position.set(...src.info.mast); const g = new THREE.BoxGeometry(.21, .025, 4.7); g.translate(0, 0, 2.55); const bm = std('#17191c', .5, .3); for (let i = 0; i < 4; i++) { const b = new THREE.Mesh(g, bm); b.rotation.set(0, i * Math.PI / 2, .05); b.castShadow = true; rotor.add(b); } const tip = new THREE.BoxGeometry(.215, .03, .3).translate(0, 0, 4.75); for (let i = 0; i < 4; i++) { const b = new THREE.Mesh(tip, M.neon); b.rotation.set(0, i * Math.PI / 2, .05); rotor.add(b); } const blur = new THREE.Mesh(new THREE.RingGeometry(.4, 4.9, 48).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#1a1d20', transparent: true, opacity: 0, side: 2, depthWrite: false, fog: false })); blur.renderOrder = 4; rotor.add(blur); rotor.userData = { blur, v: 0 }; root.add(rotor); M.blade = bm; M.blur = blur.material; }
  let oars = null; if (src.info.oars) { const g = (shared.oar ??= oar()), om = std('#b98a55', .7); oars = [1, -1].map(e => { const p = new THREE.Group(), o = new THREE.Mesh(g, om); o.userData.keep = true; o.castShadow = true; o.rotation.y = e < 0 ? Math.PI : 0; p.add(o); p.position.set(e * .74, .62, .18); root.add(p); return p; }); M.oar = om; }
  return {
    root, body, wheels, spec, kind, M, gore, info: src.info, rotor, oars,
    paint: h => paint.color.set(h),
    // Push panels in around a hit, in car space.
    dent(p, dir, depth, radius) {
      const px = p.x, py = p.y, pz = p.z, r2 = radius * radius, mx = .42; /* never fold further than this */
      for (const m of deform) { // only the panels that moved get new normals and are sent again, so a crash costs well under a millisecond
        const G = m.geometry, a = G.attributes.position, A = a.array, R = G.userData.rest, Nr = G.userData.nrm, nA = G.attributes.normal, N = nA.array, n = A.length / 3, mark = G.userData.mark ??= new Uint8Array(n); let lo = n, hi = -1;
        for (let v = 0, i = 0; v < n; v++, i += 3) {
          const dx = A[i] - px, dy = (A[i + 1] - py) * 1.2, dz = A[i + 2] - pz, q = dx * dx + dy * dy + dz * dz; if (q > r2) continue; if (v < lo) lo = v; hi = v; mark[v] = 1;
          const f = (1 - Math.sqrt(q) / radius) ** 1.4, w = Math.sin(R[i] * 23 + R[i + 2] * 17) * .5 + Math.sin(R[i + 1] * 41 + R[i] * 31) * .5, k = depth * f * (1 + w * .55), x = A[i] + dir.x * k, y = A[i + 1] + dir.y * k + w * f * depth * .3, z = A[i + 2] + dir.z * k;
          A[i] = Math.min(R[i] + mx, Math.max(R[i] - mx, x)); A[i + 1] = Math.min(R[i + 1] + mx, Math.max(R[i + 1] - mx, y)); A[i + 2] = Math.min(R[i + 2] + mx, Math.max(R[i + 2] - mx, z)); N[i] = N[i + 1] = N[i + 2] = 0;
        } if (hi < 0) continue;
        const I = G.index.array; for (let t = 0; t < I.length; t += 3) { const u = I[t], v = I[t + 1], w = I[t + 2]; if (!(mark[u] | mark[v] | mark[w])) continue; const a0 = u * 3, b0 = v * 3, c0 = w * 3, ex = A[c0] - A[b0], ey = A[c0 + 1] - A[b0 + 1], ez = A[c0 + 2] - A[b0 + 2], fx = A[a0] - A[b0], fy = A[a0 + 1] - A[b0 + 1], fz = A[a0 + 2] - A[b0 + 2], nx = ey * fz - ez * fy, ny = ez * fx - ex * fz, nz = ex * fy - ey * fx; if (mark[u]) { N[a0] += nx; N[a0 + 1] += ny; N[a0 + 2] += nz; } if (mark[v]) { N[b0] += nx; N[b0 + 1] += ny; N[b0 + 2] += nz; } if (mark[w]) { N[c0] += nx; N[c0 + 1] += ny; N[c0 + 2] += nz; } }
        for (let v = lo, i = lo * 3; v <= hi; v++, i += 3) { if (!mark[v]) continue; mark[v] = 0; const l = Math.hypot(N[i], N[i + 1], N[i + 2]); if (l < 1e-9 || Math.abs(A[i] - R[i]) + Math.abs(A[i + 1] - R[i + 1]) + Math.abs(A[i + 2] - R[i + 2]) < .004) { N[i] = Nr[i]; N[i + 1] = Nr[i + 1]; N[i + 2] = Nr[i + 2]; } else { N[i] /= l; N[i + 1] /= l; N[i + 2] /= l; } }
        for (const q of [a, nA]) { q.addUpdateRange(lo * 3, (hi - lo + 1) * 3); q.needsUpdate = true; }
      }
    },
    dispose() { root.removeFromParent(); root.traverse(o => { if (!o.userData.keep) o.geometry?.dispose(); }); for (const k in M) M[k]?.dispose?.(); if (shared[kind] === tex && kind !== 'police') { tex.free(); delete shared[kind]; } },
    n: 0, splat(p, r) { gore.hits.value[this.n++ % 8].set(p.x, p.y, p.z, r); },
    clean() { gore.hits.value.forEach(v => v.w = 0); for (const m of deform) { m.geometry.attributes.position.clearUpdateRanges(); m.geometry.attributes.normal.clearUpdateRanges(); m.geometry.attributes.position.array.set(m.geometry.userData.rest); m.geometry.attributes.position.needsUpdate = true; m.geometry.attributes.normal.array.set(m.geometry.userData.nrm); m.geometry.attributes.normal.needsUpdate = true; } },
  };
}
