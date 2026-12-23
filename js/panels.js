// Every painted sign, poster and board of the newer places, drawn once onto a single sheet.
import * as THREE from 'three';
import { toGPU } from './texgpu.js';
import { env, ENV } from './env.js';
import { rng } from './lib.js';

const W = 2048, H = 2048, SANS = '"League Gothic","Arial Narrow",sans-serif', SIGN = '"National Park","Trebuchet MS",sans-serif', NEONF = '"Audiowide","Verdana",sans-serif';

// name: [x, y, width, height] on the sheet
export const CELL = {
  marquee: [0, 0, 1024, 224], blade: [1024, 0, 160, 800], studio: [0, 224, 1024, 160], tower: [0, 384, 512, 160], stunt: [512, 384, 512, 160],
  gate: [0, 544, 1024, 192], price: [0, 736, 320, 320], city: [320, 736, 384, 160], valley: [320, 896, 384, 160], garage: [704, 736, 320, 160], tickets: [704, 896, 320, 80], snacks: [704, 976, 320, 80],
  saloon: [1184, 0, 288, 96], hotel: [1472, 0, 288, 96], bank: [1760, 0, 288, 96], sheriff: [1184, 96, 288, 96], store: [1472, 96, 288, 96], docks: [1760, 96, 288, 96], one: [1184, 192, 192, 192], two: [1376, 192, 192, 192], garden: [1568, 192, 192, 384], exit: [1760, 192, 144, 72], hall: [1760, 264, 288, 72], rules: [1760, 336, 288, 240],
  p0: [0, 1072, 256, 384], p1: [256, 1072, 256, 384], p2: [512, 1072, 256, 384], p3: [768, 1072, 256, 384], p4: [1024, 1072, 256, 384], p5: [1280, 1072, 256, 384], p6: [1536, 1072, 256, 384], p7: [1792, 1072, 256, 384],
};
const cell = (g, id, fn) => { const [x, y, w, h] = CELL[id]; g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip(); g.translate(x, y); fn(w, h); g.restore(); };
const text = (g, t, x, y, size, font, col, max, align = 'center', weight = 400) => { g.font = `${weight} ${size}px ${font}`; g.fillStyle = col; g.textAlign = align; g.textBaseline = 'middle'; g.fillText(t, x, y, max); };
const fill = (g, w, h, ...stops) => { const a = g.createLinearGradient(0, 0, 0, h); stops.forEach((c, i) => a.addColorStop(stops.length > 1 ? i / (stops.length - 1) : 0, c)); g.fillStyle = a; g.fillRect(0, 0, w, h); };
const disc = (g, x, y, r, c) => { g.fillStyle = c; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); };
const shape = (g, c, pts) => { g.fillStyle = c; g.beginPath(); pts.forEach(([x, y], i) => i ? g.lineTo(x, y) : g.moveTo(x, y)); g.fill(); };
const ridge = (g, w, h, y, a, c, r) => { const p = [[0, h]]; for (let x = 0; x <= w; x += 8) p.push([x, y - Math.abs(Math.sin(x * .02 + r)) * a - Math.abs(Math.sin(x * .057 + r * 3)) * a * .4]); p.push([w, h]); shape(g, c, p); };

// Eight invented films. Each poster is one simple picture, a title and a line of names.
const FILMS = [
  ['MOTH SEASON', 'They only come out when the lights do', (g, w, h, r) => { fill(g, w, h, '#0d2233', '#28566b', '#e8d9a8'); disc(g, w / 2, 150, 74, '#f4e6b4'); for (const s of [-1, 1]) { shape(g, '#15131c', [[w / 2, 130], [w / 2 + s * 92, 74], [w / 2 + s * 104, 142], [w / 2 + s * 40, 178], [w / 2 + s * 62, 236], [w / 2, 196]]); disc(g, w / 2 + s * 62, 118, 12, '#c98d3b'); } shape(g, '#15131c', [[w / 2 - 7, 104], [w / 2 + 7, 104], [w / 2 + 5, 214], [w / 2 - 5, 214]]); ridge(g, w, h, 286, 26, '#0b1720', 1); }],
  ['DUST & MERCY', 'Six graves. Five names.', (g, w, h) => { fill(g, w, h, '#f2b24a', '#e06a2c', '#8a2618'); disc(g, w / 2, 190, 88, '#fbe3a0'); ridge(g, w, h, 268, 34, '#5a1a14', 4); shape(g, '#1c0b0a', [[118, 290], [118, 186], [98, 180], [98, 172], [112, 170], [114, 150], [142, 150], [144, 170], [158, 172], [158, 180], [140, 186], [146, 240], [150, 290]]); ridge(g, w, h, 300, 8, '#1c0b0a', 2); }],
  ['STATIC ON NINE', 'Do not adjust your set', (g, w, h, r) => { fill(g, w, h, '#141a1c', '#1e3a3a'); g.fillStyle = '#39464a'; g.fillRect(38, 84, 180, 138); g.fillStyle = '#a8f0dc'; g.fillRect(52, 98, 128, 110); for (let i = 0; i < 700; i++) { g.fillStyle = r() < .5 ? '#0b1a1a' : '#e6fff6'; g.fillRect(52 + r() * 126, 98 + r() * 108, 2, 2); } shape(g, '#0b1a1a', [[92, 208], [96, 168], [104, 150], [116, 138], [130, 150], [136, 170], [142, 208]]); for (const y of [118, 142]) disc(g, 200, y, 8, '#d8a23a'); shape(g, '#39464a', [[110, 84], [70, 30], [74, 28], [118, 84]]); shape(g, '#39464a', [[140, 84], [190, 34], [186, 30], [132, 84]]); }],
  ['SATURN IS BURNING', 'The last crew. The wrong planet.', (g, w, h, r) => { fill(g, w, h, '#070914', '#20173c'); for (let i = 0; i < 130; i++) disc(g, r() * w, r() * 300, r() * 1.4, '#fff'); disc(g, w / 2, 150, 72, '#e8742c'); g.fillStyle = '#f7b04a'; g.fillRect(w / 2 - 66, 130, 132, 10); g.fillRect(w / 2 - 70, 156, 140, 14); g.strokeStyle = '#f3dca2'; g.lineWidth = 9; g.beginPath(); g.ellipse(w / 2, 152, 118, 22, -.28, 0, 7); g.stroke(); shape(g, '#cfd8e6', [[126, 300], [118, 268], [122, 236], [128, 222], [134, 236], [138, 268], [130, 300]]); disc(g, 128, 306, 8, '#8fe2ff'); }],
  ['THE ORCHID JOB', 'Everyone gets a cut', (g, w, h) => { fill(g, w, h, '#f0d8d2', '#d99aa6', '#7a2a4e'); for (let i = 0; i < 5; i++) { g.save(); g.translate(w / 2, 146); g.rotate(i * 1.2566); g.fillStyle = i % 2 ? '#a02a62' : '#c94a80'; g.beginPath(); g.ellipse(0, -56, 28, 56, 0, 0, 7); g.fill(); g.restore(); } disc(g, w / 2, 146, 20, '#f6d35a'); shape(g, '#2a1020', [[120, 160], [136, 160], [132, 312], [124, 312]]); shape(g, '#2a1020', [[84, 270], [172, 270], [172, 300], [84, 300]]); }],
  ['BRINE', 'The tide keeps what it takes', (g, w, h) => { fill(g, w, h, '#c9d6cf', '#6f98a0', '#143943'); shape(g, '#1a2226', [[52, 214], [204, 214], [182, 252], [76, 252]]); for (const [x, t] of [[92, 74], [132, 48], [170, 84]]) { g.fillStyle = '#1a2226'; g.fillRect(x - 2, t, 4, 142); shape(g, '#efe6cf', [[x + 4, t + 12], [x + 34, t + 60], [x + 30, 200], [x + 4, 204]]); } for (let k = 0; k < 4; k++) { g.strokeStyle = ['#2c5c66', '#24505a', '#1c444e', '#143943'][k]; g.lineWidth = 20; g.beginPath(); for (let x = -10; x <= w + 10; x += 6) g.lineTo(x, 258 + k * 18 + Math.sin(x * .05 + k * 1.7) * 7); g.stroke(); } }],
  ['LAST CALL AT THE OBSERVATORY', 'She found a star that found her', (g, w, h, r) => { fill(g, w, h, '#0b1430', '#23386e', '#d8836a'); for (let i = 0; i < 90; i++) disc(g, r() * w, r() * 220, r() * 1.6, '#fff'); disc(g, 176, 74, 16, '#fff3c4'); g.fillStyle = '#0d1226'; g.beginPath(); g.arc(112, 268, 62, Math.PI, 0); g.fill(); g.fillRect(50, 266, 124, 60); shape(g, '#0d1226', [[104, 214], [124, 204], [176, 120], [164, 112]]); ridge(g, w, h, 318, 12, '#070b18', 3); }],
  ['NINETY MILES OF NIGHT', 'Drive like the road is ending', (g, w, h) => { fill(g, w, h, '#101a2e', '#2f3d6a', '#f0884a'); shape(g, '#0c0d14', [[0, 320], [w, 320], [w, 226], [0, 226]]); shape(g, '#24252f', [[118, 226], [138, 226], [230, 330], [26, 330]]); for (let k = 0; k < 5; k++) shape(g, '#ffd45e', [[127 - k * .6, 232 + k * k * 4], [129 + k * .6, 232 + k * k * 4], [131 + k, 240 + k * k * 4.6], [125 - k, 240 + k * k * 4.6]]); for (const x of [104, 152]) { const a = g.createRadialGradient(x, 214, 1, x, 214, 34); a.addColorStop(0, '#fffbe0'); a.addColorStop(.3, '#ffe28acc'); a.addColorStop(1, '#ffe28a00'); g.fillStyle = a; g.fillRect(x - 40, 174, 80, 80); } }],
];
export const FILM_NAMES = FILMS.map(f => f[0]);

export const posters = {}; // the eight film posters, kept for the cinema's own slides
export function sheet() {
  const c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d'), r = rng(31); g.fillStyle = '#101416'; g.fillRect(0, 0, W, H);
  cell(g, 'marquee', (w, h) => { g.fillStyle = '#fbf3dc'; g.fillRect(0, 0, w, h); g.fillStyle = '#c9211a'; g.fillRect(0, 0, w, 12); g.fillRect(0, h - 12, w, 12); for (const y of [76, 142]) { g.fillStyle = '#0002'; g.fillRect(20, y + 30, w - 40, 2); } text(g, 'BRING YOUR OWN FILM', w / 2, 74, 86, SANS, '#16181a', w - 60); text(g, 'THE BIG SCREEN IS YOURS FOR $100', w / 2, 152, 62, SANS, '#c9211a', w - 60); });
  cell(g, 'blade', (w, h) => { fill(g, w, h, '#0c3f4a', '#092a36'); g.strokeStyle = '#ffcf5a'; g.lineWidth = 8; g.strokeRect(8, 8, w - 16, h - 16); [...'MERIDIAN'].forEach((ch, i) => text(g, ch, w / 2, 66 + i * 95, 104, SANS, '#fff4d2', 130)); });
  cell(g, 'studio', (w, h) => { fill(g, w, h, '#f2ead6', '#dccfb0'); text(g, 'SILVERLIGHT STUDIOS', w / 2, h / 2 + 6, 124, SANS, '#183036', w - 40); });
  cell(g, 'tower', (w, h) => { fill(g, w, h, '#efe7d3'); text(g, 'SILVERLIGHT', w / 2, 66, 92, SANS, '#b3271c', w - 30); text(g, 'PICTURES SINCE 1931', w / 2, 128, 38, SANS, '#183036', w - 30); });
  cell(g, 'stunt', (w, h) => { fill(g, w, h, '#f5b81f'); for (let k = -2; k < 12; k++) shape(g, '#17191b', [[k * 60, h], [k * 60 + 30, h], [k * 60 + 54, h - 26], [k * 60 + 24, h - 26]]); text(g, 'SKYLINE STUNT YARD', w / 2, 58, 84, SANS, '#17191b', w - 24); text(g, 'EVERY JUMP PAYS', w / 2, 112, 38, SANS, '#17191b', w - 24); });
  cell(g, 'gate', (w, h) => { fill(g, w, h, '#4b2e1a', '#3a2212'); for (let i = 0; i < 60; i++) { g.strokeStyle = `rgba(${r() < .5 ? '20,10,4' : '130,86,52'},${r() * .22})`; g.lineWidth = 1 + r() * 5; const y = r() * h; g.beginPath(); g.moveTo(0, y); g.bezierCurveTo(300, y + r() * 24 - 12, 700, y + r() * 24 - 12, w, y); g.stroke(); } g.strokeStyle = '#f2ddb0'; g.lineWidth = 7; g.strokeRect(14, 14, w - 28, h - 28); text(g, 'BLACKPINE', w / 2, 74, 108, SIGN, '#f2ddb0', w - 80, 'center', 800); text(g, 'NATIONAL PARK', w / 2, 146, 60, SIGN, '#f2ddb0', w - 80, 'center', 800); });
  cell(g, 'price', (w, h) => { fill(g, w, h, '#1f4030'); g.strokeStyle = '#f4ead0'; g.lineWidth = 6; g.strokeRect(10, 10, w - 20, h - 20); text(g, 'Park pass', w / 2, 58, 46, SIGN, '#f4ead0', 270, 'center', 700); text(g, '$1,000', w / 2, 132, 96, SIGN, '#ffd35e', 280, 'center', 800); text(g, 'Buy once, come back', w / 2, 206, 30, SIGN, '#f4ead0', 280, 'center', 700); text(g, 'whenever you like', w / 2, 242, 30, SIGN, '#f4ead0', 280, 'center', 700); text(g, 'Stop at the barrier', w / 2, 286, 25, SIGN, '#bcd3bf', 280, 'center', 700); });
  cell(g, 'city', (w, h) => { fill(g, w, h, '#124a6b'); g.strokeStyle = '#fff'; g.lineWidth = 5; g.strokeRect(8, 8, w - 16, h - 16); text(g, 'Halcyon Bay', w / 2, 58, 58, SIGN, '#fff', w - 40, 'center', 800); text(g, 'Drive carefully. Please.', w / 2, 114, 30, SIGN, '#cfe6f2', w - 40, 'center', 700); });
  cell(g, 'valley', (w, h) => { fill(g, w, h, '#1f4030'); g.strokeStyle = '#f4ead0'; g.lineWidth = 5; g.strokeRect(8, 8, w - 16, h - 16); text(g, 'Blackpine National Park', w / 2, 50, 34, SIGN, '#f4ead0', w - 36, 'center', 800); text(g, 'The Narrows, 1.4 km', w / 2, 90, 28, SIGN, '#bcd3bf', w - 36, 'center', 700); text(g, 'Pass needed: $1,000', w / 2, 126, 28, SIGN, '#ffd35e', w - 36, 'center', 700); });
  cell(g, 'garage', (w, h) => { fill(g, w, h, '#1a1c20'); text(g, 'CINDER GARAGE', w / 2, 60, 66, SANS, '#ff7a2c', w - 20); text(g, 'NEW PAINT, NO QUESTIONS', w / 2, 118, 34, SANS, '#ffe2b8', w - 20); });
  cell(g, 'tickets', (w, h) => { fill(g, w, h, '#0c2d36'); text(g, 'TICKETS  $100', w / 2, h / 2 + 3, 62, SANS, '#ffd35e', w - 20); });
  cell(g, 'snacks', (w, h) => { fill(g, w, h, '#7c1a14'); text(g, 'POPCORN AND SODA', w / 2, h / 2 + 3, 54, SANS, '#fff1d0', w - 20); });
  for (const [id, t] of [['saloon', 'SALOON'], ['hotel', 'HOTEL'], ['bank', 'BANK'], ['sheriff', 'SHERIFF'], ['store', 'DRY GOODS']]) cell(g, id, (w, h) => { fill(g, w, h, '#6d4a2c', '#53361e'); g.strokeStyle = '#e8cf9a'; g.lineWidth = 4; g.strokeRect(7, 7, w - 14, h - 14); text(g, t, w / 2, h / 2 + 3, 62, 'Georgia,"Times New Roman",serif', '#f0dcae', w - 40, 'center', 700); });
  cell(g, 'docks', (w, h) => { fill(g, w, h, '#1b3a52'); text(g, 'SOUTH SHORE DOCKS', w / 2, h / 2 + 3, 50, SANS, '#ffffff', w - 24); });
  for (const [id, t] of [['one', '1'], ['two', '2']]) cell(g, id, (w, h) => { g.fillStyle = '#d9cdb2'; g.fillRect(0, 0, w, h); text(g, t, w / 2, h / 2 + 8, 210, SANS, '#183036', w); });
  cell(g, 'garden', (w, h) => { fill(g, w, h, '#23180f'); ['STILL', 'WATER', 'GARDEN'].forEach((t, i) => text(g, t, w / 2, 90 + i * 100, 84, SANS, '#f2ddb0', w - 24)); });
  cell(g, 'exit', (w, h) => { fill(g, w, h, '#0c6b3a'); text(g, 'EXIT', w / 2, h / 2 + 3, 60, SANS, '#ffffff', w - 20); });
  cell(g, 'hall', (w, h) => { fill(g, w, h, '#0c2d36'); text(g, 'THIS WAY TO THE SCREEN', w / 2, h / 2 + 3, 42, SANS, '#ffe7b0', w - 20); });
  cell(g, 'rules', (w, h) => { fill(g, w, h, '#f2ead6'); ['TONIGHT', 'YOUR FILM,', 'OUR SCREEN'].forEach((t, i) => text(g, t, w / 2, 52 + i * 64, i ? 62 : 46, SANS, i ? '#16181a' : '#b3271c', w - 24)); });
  FILMS.forEach(([t, tag, art], i) => cell(g, 'p' + i, (w, h) => {
    art(g, w, h, rng(50 + i)); const a = g.createLinearGradient(0, 270, 0, h); a.addColorStop(0, '#0000'); a.addColorStop(.5, '#0009'); g.fillStyle = a; g.fillRect(0, 270, w, h - 270);
    let s = 62; g.font = `400 ${s}px ${SANS}`; const L = g.measureText(t).width > 430 ? [t.split(' ').slice(0, 2).join(' '), t.split(' ').slice(2).join(' ')] : [t]; L.forEach((l, k) => text(g, l, w / 2, L.length > 1 ? 296 + k * 40 : 312, L.length > 1 ? 42 : 58, SANS, '#fff6de', w - 24)); text(g, tag, w / 2, 352, 17, SIGN, '#f3e6c4', w - 24, 'center', 700); text(g, 'A SILVERLIGHT PICTURE', w / 2, 372, 15, SANS, '#cbbd99', w - 24);
  }));
  { const p = posters.c = document.createElement('canvas'); p.width = 2048; p.height = 384; p.getContext('2d').drawImage(c, 0, -1072); }
  return toGPU(c, 'c');
}

// list: [cell, x, y, z, yaw, width, height, glow]. All quads of one place become one mesh.
export function boards(list, mat) {
  const P = [], N = [], U = [], E = [], I = [];
  list.forEach(([id, x, y, z, yaw, w, h, glow = 1], i) => {
    const [cx, cy, cw, ch] = CELL[id], s = Math.sin(yaw), c = Math.cos(yaw), k = i * 4, e = .6;
    for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { P.push(x + c * a * w / 2, y + b * h / 2, z - s * a * w / 2); N.push(s, 0, c); U.push((cx + (a < 0 ? e : cw - e)) / W, 1 - (cy + (b < 0 ? ch - e : e)) / H); E.push(glow); }
    I.push(k, k + 1, k + 2, k, k + 2, k + 3);
  });
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setAttribute('glow', new THREE.Float32BufferAttribute(E, 1)); g.setIndex(I);
  const m = new THREE.Mesh(g, mat); m.receiveShadow = true; return m;
}
export function boardMaterial(tex) {
  const m = new THREE.MeshLambertMaterial({ map: tex, emissive: '#fff', emissiveMap: tex, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 });
  m.onBeforeCompile = s => { env(s); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float glow;varying float vGl;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvGl=glow;'); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vGl;').replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance*=vGl*mix(.10,.85,uNight);'); };
  m.customProgramCacheKey = () => 'board'; return m;
}
