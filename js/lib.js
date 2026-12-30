// Shared helpers: asset loading, noise, small maths.
import * as THREE from 'three';
import { loadGPU, grab } from './texgpu.js';
export const A = 'assets/';
/* send only the first n entries of a per-copy buffer to the graphics chip, and nothing at all when there are none */
export const sent = (a, n) => { const b = a.data || a; b.clearUpdateRanges(); if (n > 0) { b.addUpdateRange(0, n * (a.data ? b.stride : a.itemSize)); b.needsUpdate = true; } };
export const clamp = (x, a = 0, b = 1) => x < a ? a : x > b ? b : x;
export const lerp = (a, b, t) => a + (b - a) * t;
export const smooth = (a, b, x) => { x = clamp((x - a) / (b - a)); return x * x * (3 - 2 * x); };
export const damp = (a, b, k, dt) => lerp(a, b, 1 - Math.exp(-k * dt));
export function rng(seed) { let s = seed >>> 0; return () => { s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
const h2 = (x, y) => { let n = Math.imul(x, 374761393) + Math.imul(y, 668265263) | 0; n = Math.imul(n ^ n >>> 13, 1274126177); return ((n ^ n >>> 16) >>> 0) / 4294967296; };
export function vnoise(x, y) { const i = Math.floor(x), j = Math.floor(y); let u = x - i, v = y - j; u = u * u * u * (u * (u * 6 - 15) + 10); v = v * v * v * (v * (v * 6 - 15) + 10); return lerp(lerp(h2(i, j), h2(i + 1, j), u), lerp(h2(i, j + 1), h2(i + 1, j + 1), u), v); }
export function fbm(x, y, o = 5) { let a = .5, s = 0, n = 0; for (let k = 0; k < o; k++) { s += a * vnoise(x, y); n += a; a *= .5; const t = x * 1.6 - y * 1.2 + 17.3; y = x * 1.2 + y * 1.6 + 9.1; x = t; } return s / n; }
export function ridge(x, y, o = 5) { let a = .5, s = 0, n = 0; for (let k = 0; k < o; k++) { const r = 1 - Math.abs(vnoise(x, y) * 2 - 1); s += a * r * r; n += a; a *= .5; const t = x * 1.6 - y * 1.2 + 5.7; y = x * 1.2 + y * 1.6 + 3.3; x = t; } return s / n; }

const files = { done: 0, total: 0, cb: null };
export const onProgress = f => files.cb = f;
export const track = p => { files.total++; return p.then(r => { files.done++; files.cb?.(files.done / files.total); return r; }); };
export const get = (u, t) => track(grab(A + u, t));
// Model data travels as base64 text so that every viewer of a shared link can load it.
export const bin = u => get(u, 'text').then(t => { if (Uint8Array.fromBase64) return Uint8Array.fromBase64(t).buffer; const s = atob(t), a = new Uint8Array(s.length); for (let i = 0; i < a.length; i++)a[i] = s.charCodeAt(i); return a.buffer; });
export const cfg = { small: false }; // phones fetch the half-size set
export const tex = (u, kind = 'c', o) => track(loadGPU(A + (cfg.small && !/^(bark|fern|gravel|log)/.test(u) ? u.replace('.webp', '_s.webp') : u), kind, o));
// Vertex data is only needed until the graphics card has it.
const gone = function () { this.array = null; };
export function release(g) { if (!g.boundingSphere) g.computeBoundingSphere(); for (const k in g.attributes) if (!g.attributes[k].isInstancedBufferAttribute) g.attributes[k].onUpload(gone); g.index?.onUpload(gone); return g; }
export async function all(o) { const k = Object.keys(o), v = await Promise.all(Object.values(o)); return Object.fromEntries(k.map((n, i) => [n, v[i]])); }

// Quantised mesh packs (see the build notes): positions u16, normals i8, uv u16.
function geo(buf, m) {
  const g = new THREE.BufferGeometry(), q = new Uint16Array(buf, m.p, m.n * 3), p = new Float32Array(m.n * 3);
  for (let i = 0; i < p.length; i++) p[i] = m.pl[i % 3] + q[i] / 65535 * m.ps[i % 3];
  g.setAttribute('position', new THREE.BufferAttribute(p, 3));
  g.setAttribute('normal', new THREE.BufferAttribute(new Int8Array(buf, m.no, m.n * 3).slice(), 3, true));
  g.setIndex(new THREE.BufferAttribute((m.n < 65536 ? new Uint16Array(buf, m.ix, m.i) : new Uint32Array(buf, m.ix, m.i)).slice(), 1));
  if (m.uv !== undefined) { const u = new Uint16Array(buf, m.uv, m.n * 2), v = new Float32Array(m.n * 2); for (let i = 0; i < v.length; i++) v[i] = m.ul[i % 2] + u[i] / 65535 * m.us[i % 2]; g.setAttribute('uv', new THREE.BufferAttribute(v, 2)); }
  return g;
}
// The lightest tree: a quarter of the leaf cards, each about twice as big, on a pruned trunk
const trunk = (g, ix) => { const o = new THREE.BufferGeometry(); for (const k in g.attributes) o.setAttribute(k, g.attributes[k].clone()); o.setIndex(new THREE.BufferAttribute(ix, 1)); return o; };
function thin(g, share = .26, big = 1.85) {
  const n = g.attributes.position.count >> 2, keep = []; for (let q = 0; q < n; q++) if (q * .61803 % 1 < share) keep.push(q); const o = new THREE.BufferGeometry(); for (const k in g.attributes) { const a = g.attributes[k], z = a.itemSize, s = a.array, d = new s.constructor(keep.length * 4 * z); keep.forEach((q, i) => d.set(s.subarray(q * 4 * z, q * 4 * z + 4 * z), i * 4 * z)); o.setAttribute(k, new THREE.BufferAttribute(d, z, a.normalized)); }
  const P = o.attributes.position.array, src = g.index.array, ix = new Uint16Array(keep.length * 6); keep.forEach((q, i) => { for (let c = 0; c < 3; c++) { let m = 0; for (let v = 0; v < 4; v++)m += P[(i * 4 + v) * 3 + c] / 4; for (let v = 0; v < 4; v++) { const p = (i * 4 + v) * 3 + c; P[p] = m + (P[p] - m) * big; } } for (let t = 0; t < 6; t++)ix[i * 6 + t] = src[q * 6 + t] - q * 4 + i * 4; }); o.setIndex(new THREE.BufferAttribute(ix, 1)); return o;
}
export async function loadTrees() {
  const [j, b, lj, lb] = await Promise.all([get('trees.json', 'json'), bin('trees.txt'), get('lods.json', 'json'), bin('lods.txt')]), out = {};
  for (const k in j.m) { const [n, L, p] = k.split('.'), m = j.m[k], g = geo(b, m); g.setAttribute('ao', new THREE.BufferAttribute(new Uint8Array(b, m.c, m.n).slice(), 1, true)); if (L === '1') { const o = (out[n] ??= { ...j.meta[n], lod: [{}, {}] }).lod[2] ??= {}; o[p] = release(p === 'l' ? thin(g) : trunk(g, new Uint16Array(lb, lj.t[n][1], lj.t[n][0]).slice())); } release(g); ((out[n] ??= { ...j.meta[n], lod: [{}, {}] }).lod[L])[p] = g; }
  return out;
}
export async function loadAnimals() {
  const [j, b, lj, lb] = await Promise.all([get('animals.json', 'json'), bin('animals.txt'), get('lods.json', 'json'), bin('lods.txt')]); return beasts(j, b, n => [lj.a[n], lb], { people: { j: lj.p, b: lb } });
}
export async function loadWilds() { const [j, b] = await Promise.all([get('wilds.json', 'json'), bin('wilds.txt')]); return beasts(j, b, n => [j[n].lod, b], {}); }
// Creatures of the lake: no bones, three levels of detail each
export async function loadSea() { const [j, b] = await Promise.all([get('sea.json', 'json'), bin('sea.txt')]), out = {}; for (const n in j) { const m = j[n], g = geo(b, m), c = new Uint8Array(b, m.c, m.n * 3), C = new Float32Array(m.n * 3); for (let i = 0; i < C.length; i++) C[i] = (c[i] / 255) ** 2; g.setAttribute('color', new THREE.BufferAttribute(C, 3)); g.setAttribute('hard', new THREE.BufferAttribute(new Uint8Array(b, m.h, m.n).slice(), 1, true)); out[n] = [g.index, ...m.lod.map(([k, o]) => new THREE.BufferAttribute(new Uint16Array(b, o, k).slice(), 1))].map(ix => { const q = new THREE.BufferGeometry(); for (const a in g.attributes) q.setAttribute(a, g.attributes[a]); q.setIndex(ix); return q; }); } return out; }
export async function loadDogs() { const [j, b] = await Promise.all([get('dogs.json', 'json'), bin('dogs.txt')]); return beasts(j, b, n => [j[n].lod, b], {}); }
export async function loadFauna() { const [j, b] = await Promise.all([get('fauna.json', 'json'), bin('fauna.txt')]); return beasts(j, b, n => [j[n].lod, b], {}); }
function beasts(j, b, lods, out) {
  for (const n in j) { const [la, lb] = lods(n);
    const m = j[n], g = geo(b, m), c = new Uint8Array(b, m.c, m.n * 3), C = new Float32Array(m.n * 3); for (let i = 0; i < C.length; i++) C[i] = (c[i] / 255) ** 2;
    g.setAttribute('color', new THREE.BufferAttribute(C, 3)); g.setAttribute('hard', new THREE.BufferAttribute(new Uint8Array(b, m.h, m.n).slice(), 1, true));
    g.setAttribute('skinIndex', new THREE.BufferAttribute(new Uint8Array(b, m.si, m.n * 4).slice(), 4)); const sw = new Uint8Array(b, m.sw, m.n * 4), W = new Float32Array(m.n * 4); for (let i = 0; i < W.length; i += 4) { const t = sw[i] + sw[i + 1] + sw[i + 2] + sw[i + 3]; for (let c = 0; c < 4; c++)W[i + c] = sw[i + c] / t; } g.setAttribute('skinWeight', new THREE.BufferAttribute(W, 4)); // weights must sum to exactly 1 this far from the origin
    out[n] = { geo: g, lod: la.map(([c, o]) => new THREE.BufferAttribute(new Uint16Array(lb, o, c).slice(), 1)), eye: m.eye, bones: m.bones.map(([name, parent, x, y, z]) => ({ name, parent, pos: new THREE.Vector3(x, y, z) })) };
  }
  return out;
}
export async function loadProps() { const [j, b] = await Promise.all([get('props.json', 'json'), bin('props.txt')]); return Object.fromEntries(Object.entries(j).map(([k, l]) => [k, l.map(m => geo(b, m))])); }
export async function loadCars() {
  const [j, b] = await Promise.all([get('cars.json', 'json'), bin('cars.txt')]), lod = m => { const g = geo(b, m); g.setAttribute('color', new THREE.BufferAttribute(new Uint8Array(b, m.c, m.n * 4).slice(), 4, true)); g.setAttribute('fx', new THREE.BufferAttribute(new Uint8Array(b, m.x, m.n * 4).slice(), 4, true)); return g; }, out = {};
  for (const n in j) { let full = null, q = null; const F = o => Object.fromEntries(Object.entries(o).map(([k, m]) => [k, geo(full, m)])); /* the full model arrives when it is first wanted */ out[n] = { info: j[n].info, lod: release(lod(j[n].lod)), far: release(lod(j[n].far)), get have() { return !!full; }, need: () => q ??= bin(`car_${n}.txt`).then(b => { full = b; }).catch(e => { q = null; throw e; }), body: () => F(j[n].body), wheels: () => j[n].wheels.map(F) }; }
  return out;
}
// Value noise. One filtered lookup into a small volume replaces eight hashes per call.
const HASH = `
float h31(vec3 p){p=fract(p*.3183099+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
float n3(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(mix(h31(i),h31(i+vec3(1,0,0)),f.x),mix(h31(i+vec3(0,1,0)),h31(i+vec3(1,1,0)),f.x),f.y),mix(mix(h31(i+vec3(0,0,1)),h31(i+vec3(1,0,1)),f.x),mix(h31(i+vec3(0,1,1)),h31(i+vec3(1,1,1)),f.x),f.y),f.z);}
`;
export const GLSL_NOISE_EXACT = HASH;
export const GLSL_NOISE = `
#ifndef N3TEX
#define N3TEX
uniform mediump sampler3D uN3;
float n3(vec3 x){vec3 i=floor(x),f=x-i;f=f*f*(3.-2.*f);return textureLod(uN3,(i+f+.5)*.015625,0.).r;}
#endif
`;
export function noiseVolume() { const n = 64, d = new Uint8Array(n ** 3), r = rng(1234); for (let i = 0; i < d.length; i++)d[i] = r() * 256; const t = new THREE.Data3DTexture(d, n, n, n); t.format = THREE.RedFormat; t.type = THREE.UnsignedByteType; t.minFilter = t.magFilter = THREE.LinearFilter; t.wrapS = t.wrapT = t.wrapR = THREE.RepeatWrapping; t.unpackAlignment = 1; t.needsUpdate = true; return t; }
