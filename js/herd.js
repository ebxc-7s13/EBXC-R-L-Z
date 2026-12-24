// Draws every animal in the park with a handful of calls: all poses live in one small texture, one row per animal,
// and each species is drawn as instances at three levels of detail.
import * as THREE from 'three';
import { hideMaterial, HERD } from './hide.js';
export class Herds {
  constructor(scene, data, rows) {
    this.nb = 22; /* the same for every pack of animals, so they can share one shader */ this.W = this.nb * 3 + 5; this.d = new Float32Array(this.W * 4 * rows); this.tex = new THREE.DataTexture(this.d, this.W, rows, THREE.RGBAFormat, THREE.FloatType); this.tex.needsUpdate = true; this.k = {};
    for (const n in data) {
      const d = data[n], mat = hideMaterial(n === 'elephant' || n === 'rhino' || n === 'hippo' ? 'elephant' : 'fur', this.tex, this.nb), dm = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking });
      dm.onBeforeCompile = s => { s.uniforms.aT = { value: this.tex }; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\n' + HERD).replace('#include <begin_vertex>', 'mat4 pm=pose();vec3 transformed=(pm*vec4(position,1.)).xyz;'); }; dm.customProgramCacheKey = () => 'herdD';
      this.k[n] = [d.geo.index, ...d.lod].map((ix, L) => { const g = new THREE.InstancedBufferGeometry(); for (const a in d.geo.attributes) g.setAttribute({ skinIndex: 'si', skinWeight: 'sw' }[a] || a, d.geo.attributes[a]); g.setIndex(ix); const r = new THREE.InstancedBufferAttribute(new Float32Array(rows), 1); r.setUsage(THREE.DynamicDrawUsage); g.setAttribute('aRow', r); g.instanceCount = 0; g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e5); const m = new THREE.Mesh(g, mat); m.customDepthMaterial = dm; m.frustumCulled = false; m.castShadow = m.receiveShadow = true; m.visible = false; scene.add(m); return { m, g, r, n: 0 }; });
    }
  }
  begin() { for (const n in this.k) for (const l of this.k[n]) l.n = 0; this.shown = 0; }
  add(mesh, row, d) { const l = this.k[mesh][d < 17 ? 0 : d < 62 ? 1 : 2]; l.r.array[l.n++] = row; this.shown++; }
  end() { for (const n in this.k) for (const l of this.k[n]) { l.g.instanceCount = l.n; l.m.visible = l.n > 0; if (l.n) { l.r.clearUpdateRanges(); l.r.addUpdateRange(0, l.n); l.r.needsUpdate = true; } } if (this.shown) this.tex.needsUpdate = true; }
  // Pose row: a 3x4 matrix per bone, then four wounds, then tint
  write(row, P, Q, rest, s) { const d = this.d; let o = row * this.W * 4; for (let i = 0; i < P.length; i++, o += 12) { const p = P[i], q = Q[i], r = rest[i], x = q.x, y = q.y, z = q.z, w = q.w, x2 = x + x, y2 = y + y, z2 = z + z, xx = x * x2, xy = x * y2, xz = x * z2, yy = y * y2, yz = y * z2, zz = z * z2, wx = w * x2, wy = w * y2, wz = w * z2, a = (1 - yy - zz) * s, b = (xy - wz) * s, c = (xz + wy) * s, e = (xy + wz) * s, f = (1 - xx - zz) * s, g = (yz - wx) * s, h = (xz - wy) * s, k = (yz + wx) * s, l = (1 - xx - yy) * s; d[o] = a; d[o + 1] = b; d[o + 2] = c; d[o + 3] = p.x - a * r.x - b * r.y - c * r.z; d[o + 4] = e; d[o + 5] = f; d[o + 6] = g; d[o + 7] = p.y - e * r.x - f * r.y - g * r.z; d[o + 8] = h; d[o + 9] = k; d[o + 10] = l; d[o + 11] = p.z - h * r.x - k * r.y - l * r.z; } }
  extra(row, i, x, y, z, w) { const o = (row * this.W + this.nb * 3 + i) * 4; this.d[o] = x; this.d[o + 1] = y; this.d[o + 2] = z; this.d[o + 3] = w; }
}
