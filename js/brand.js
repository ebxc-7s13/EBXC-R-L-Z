// The EBXC logo in the city: lit boxes on walls, billboards on roofs, neon and paint on the pavement.
// The spots are drawn afresh for every visit, so it never hangs in the same places twice.
import * as THREE from 'three';
import { toGPU } from './texgpu.js';
import { CY } from './env.js';
import { AV, ST, KERB, LM } from './citygen.js';
import { merge, box, kitMaterial } from './kits.js';
import { boardMaterial } from './panels.js';

export const loadLogo = () => new Promise(r => { const i = new Image(); i.onload = () => r(i); i.onerror = () => r(null); i.src = 'icons/logo.webp'; });
const W = 1024, CELL = { box: [0, 0, 1024, 640], paint: [0, 640, 512, 320], neon: [512, 640, 512, 320] }, R = (a, b) => a + Math.random() * (b - a);

function sheet(img) {
  const c = document.createElement('canvas'); c.width = c.height = W; const g = c.getContext('2d'), k = img.height / img.width; g.clearRect(0, 0, W, W);
  { const [x, y, w, h] = CELL.box, a = g.createLinearGradient(0, y, 0, y + h); a.addColorStop(0, '#12383c'); a.addColorStop(.55, '#0a2023'); a.addColorStop(1, '#040d0f'); g.fillStyle = a; g.fillRect(x, y, w, h); const b = g.createRadialGradient(512, 300, 20, 512, 300, 520); b.addColorStop(0, '#ffc24766'); b.addColorStop(1, '#ffc24700'); g.fillStyle = b; g.fillRect(x, y, w, h); g.strokeStyle = '#d7dee0'; g.lineWidth = 12; g.strokeRect(x + 14, y + 14, w - 28, h - 28); const lw = 880; g.drawImage(img, x + (w - lw) / 2, y + (h - lw * k) / 2, lw, lw * k); }
  const shape = (w, col) => { const s = document.createElement('canvas'); s.width = w; s.height = Math.round(w * k); const q = s.getContext('2d'); q.drawImage(img, 0, 0, s.width, s.height); q.globalCompositeOperation = 'source-in'; q.fillStyle = col; q.fillRect(0, 0, s.width, s.height); return s; };
  { const [x, y, w, h] = CELL.paint, s = shape(500, '#ece6d6'); g.drawImage(s, x + 6, y + (h - s.height) / 2); g.globalCompositeOperation = 'destination-out'; for (let i = 0; i < 900; i++) { g.globalAlpha = R(.3, 1); g.fillRect(x + R(0, w), y + R(0, h), R(1, 5), R(1, 3)); } g.globalAlpha = 1; g.globalCompositeOperation = 'source-over'; }
  { const [x, y, w, h] = CELL.neon, s = shape(488, '#8ff4ff'); g.drawImage(s, x + 12, y + (h - s.height) / 2); g.globalAlpha = .55; g.drawImage(img, x + 12, y + (h - 488 * k) / 2, 488, 488 * k); g.globalAlpha = 1; }
  return toGPU(c, 'a', { wrap: false });
}

export class Brand {
  constructor(scene, city, img) {
    this.list = []; if (!img) return; const D = city.D, B = D.boxes, inside = (x, z) => B.some(b => Math.abs(b[0] - x) < b[2] + .2 && Math.abs(b[1] - z) < b[3] + .2);
    const walls = [], roofs = [], floor = []; for (const [x, z, hx, hz, h8, balc] of B) {
      const h = h8 - 8; if (h < 9 || hx < 4 || hz < 4) continue; for (const [nx, nz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const fx = x + nx * hx, fz = z + nz * hz, half = nx ? hz : hx, road = nx ? AV.some(a => Math.abs(a.c - fx) < a.h + 9 && (a.c - fx) * nx > 0) : ST.some(a => Math.abs(a.c - fz) < a.h + 9 && (a.c - fz) * nz > 0); if (!road || half < 4.5 || inside(fx + nx * 2.5, fz + nz * 2.5)) continue;
        const o = { fx, fz, nx, nz, half, h }; if (h > 14 && !balc && !D.signs.some(s => s.type === 'v' && Math.hypot(s.x - fx, s.z - fz) < 6)) walls.push(o); if (h > 11 && h < 34 && half > 5.5) roofs.push(o);
      }
    }
    const pz = D.plaza; for (let k = 0; k < 6; k++) floor.push({ x: pz.x0 + 14 + (k % 3) * (pz.x1 - pz.x0 - 28) / 2, z: k < 3 ? pz.z0 + 9 : pz.z1 - 9, yaw: k < 3 ? 0 : Math.PI, s: 7 }); for (const s of D.shops) if (Math.random() < .3) floor.push({ x: s[0] + s[2] * .7, z: s[1] + s[3] * .7, yaw: Math.atan2(s[2], s[3]), s: 3.6 });
    const all = this.list, far = (x, z, d) => all.every(o => Math.hypot(o.x - x, o.z - z) > d), draw = (L, n, d, fn) => { L = L.slice(); for (let t = 0; n > 0 && L.length && t < 900; t++) { const o = L.splice(Math.random() * L.length | 0, 1)[0], x = o.fx ?? o.x, z = o.fz ?? o.z; if (!far(x, z, d)) continue; fn(o); n--; } };
    const P = [], N = [], U = [], E = [], I = [], K = [], quad = (id, c, r, u, w, h, n, glow) => { const [cx, cy, cw, ch] = CELL[id], k = P.length / 3; for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { for (let i = 0; i < 3; i++) P.push(c[i] + r[i] * a * w / 2 + u[i] * b * h / 2); N.push(...n); U.push((cx + (a < 0 ? 1 : cw - 1)) / W, 1 - (cy + (b < 0 ? ch - 1 : 1)) / W); E.push(glow); } I.push(k, k + 1, k + 2, k, k + 2, k + 3); };
    const up = [0, 1, 0], put = (o, id, y, w, out, glow) => { const h = w * CELL[id][3] / CELL[id][2], c = [o.fx + o.nx * out, y, o.fz + o.nz * out]; quad(id, c, [o.nz, 0, -o.nx], up, w, h, [o.nx, 0, o.nz], glow); all.push({ x: c[0], y, z: c[2], id, nx: o.nx, nz: o.nz, w }); return [c, h]; };
    /* boxes of light at first-floor height, where a driver sees them */
    draw(walls, 12, 85, o => { const w = Math.min(8.8, o.half * 1.1), y = CY + 5.4 + w * .32, [c, h] = put(o, 'box', y, w, .62, 1.15), sx = o.nx ? .5 : w + .24, sz = o.nx ? w + .24 : .5; K.push([box(sx, h + .24, sz), '#1a1f21', c[0] - o.nx * .28, y, c[2] - o.nz * .28, 0, 0, 0, 0, .5, .6]); });
    draw(walls.filter(o => o.half > 5), 9, 60, o => put(o, 'neon', CY + 8.4, Math.min(8, o.half * 1.05), .34, 2.6));
    /* billboards standing on the edge of lower roofs */
    draw(roofs, 9, 75, o => { const w = Math.min(13, o.half * 1.7), y = CY + o.h + 1.7 + w * .3125, [c, h] = put(o, 'box', y, w, -.9, 1.3), tx = o.nz, tz = -o.nx; K.push([box(o.nx ? .3 : w + .3, h + .3, o.nx ? w + .3 : .3), '#23282a', c[0] - o.nx * .18, y, c[2] - o.nz * .18, 0, 0, 0, 0, .6, .5]); for (const s of [-.38, 0, .38]) { const px = c[0] - o.nx * .5 + tx * w * s, pz = c[2] - o.nz * .5 + tz * w * s; K.push([box(.2, h + 2, .2), '#3b4346', px, y - 1, pz, 0, 0, 0, 0, .6, .6], [box(.14, h * 1.15, .14), '#3b4346', px - o.nx * h * .28, y - h * .32, pz - o.nz * h * .28, o.nz * .5, 0, -o.nx * .5, 0, .6, .6]); } });
    draw(floor, 14, 40, o => { const s = Math.sin(o.yaw), c = Math.cos(o.yaw), y = CY + KERB + .035; quad('paint', [o.x, y, o.z], [c, 0, -s], [-s, 0, -c], o.s, o.s * .625, up, .12); all.push({ x: o.x, y, z: o.z, id: 'paint', nx: s, nz: c, w: o.s }); });
    const g = new THREE.BufferGeometry(), f = (k, a, n) => g.setAttribute(k, new THREE.Float32BufferAttribute(a, n)); f('position', P, 3); f('normal', N, 3); f('uv', U, 2); f('glow', E, 1); g.setIndex(I); const m = boardMaterial(sheet(img)); m.alphaTest = .45; m.customProgramCacheKey = () => 'boardcut';
    this.m = new THREE.Mesh(g, m); this.k = new THREE.Mesh(merge(K), city.km ?? kitMaterial()); for (const o of [this.m, this.k]) { o.receiveShadow = true; o.matrixAutoUpdate = false; o.layers.enable(1); city.g.add(o); } this.k.castShadow = true;
  }
}
