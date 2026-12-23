// Getting shaders ready without making the player wait or stutter.
// The driver translates them side by side in the background. The title screen opens as soon as the ones it shows are done;
// anything still being translated is left out of the picture for a moment instead of freezing it.
import * as THREE from 'three';
export class Warm {
  constructor(R, scene, cam, target) {
    Object.assign(this, { R, scene, cam, rt: target }); this.ok = new WeakSet(); this.list = []; this.use = []; const draw = R.renderBufferDirect, seen = new WeakSet(), P = R.properties; this.on = false;
    R.renderBufferDirect = (c, s, geo, mat, o, group) => {
      /* a batch with nothing in it would still cost a full material change, so it is skipped once its program exists */ if ((o.isInstancedMesh ? o.count : geo.instanceCount) === 0) { if (this.on || seen.has(mat)) return; seen.add(mat); }
      if (this.on && !this.ok.has(mat)) { const p = P.get(mat).currentProgram; if (p) { if (!p.isReady()) return; this.ok.add(mat); } } draw(c, s, geo, mat, o, group);
    };
  }
  // Start translating everything under one or more objects
  start(roots, rt = this.rt) { const { R } = this, old = R.getRenderTarget(); R.setRenderTarget(rt); for (const o of [roots].flat()) if (o) for (const m of R.compile(o, this.o ?? this.cam, this.scene)) this.list.push(m); R.setRenderTarget(old); }
  flat(objs, cam, rt = this.rt) { const { R } = this, old = R.getRenderTarget(); R.setRenderTarget(rt); for (const o of objs) for (const m of R.compile(o, cam)) this.list.push(m); R.setRenderTarget(old); }
  // Shadow versions of skinned things only exist while shadows are drawn, so stand-ins are translated ahead
  shadows() { const f = this.scene.fog, L = [], had = new Set(), side = { [THREE.FrontSide]: THREE.BackSide, [THREE.BackSide]: THREE.FrontSide, [THREE.DoubleSide]: THREE.DoubleSide }; this.scene.traverse(o => { const d = o.customDepthMaterial; if (!d || had.has(d)) return; had.add(d); const m = o.material; d.side = m.shadowSide ?? side[m.side]; d.alphaTest = m.alphaTest; d.map = m.map; d.alphaMap = m.alphaMap; const c = o.isInstancedMesh ? new THREE.InstancedMesh(o.geometry, d, 1) : new THREE.Mesh(o.geometry, d); L.push(c); }); this.scene.fog = null; this.start(L); this.scene.fog = f; }
  done(l) { const P = this.R.properties; return l.every(m => { const p = P.get(m).currentProgram; return !p || p.isReady(); }); }
  async wait(l, ms, tick) { const t = performance.now(); while (!this.done(l) && performance.now() - t < ms) { tick?.(); await new Promise(r => setTimeout(r, 16)); } }
  get share() { const P = this.R.properties, s = new Set(); let n = 0; for (const m of this.list) { const p = P.get(m).currentProgram; if (p) s.add(p); } for (const p of s) if (p.isReady()) n++; return s.size ? n / s.size : 1; }
  // Reading a finished program's inputs takes a few milliseconds the first time: one per frame, while the title screen runs
  idle() { while (this.list.length) { const m = this.list.pop(), p = this.R.properties.get(m).currentProgram; if (!p || p._read) continue; if (!p.isReady()) { this.list.unshift(m); return true; } p._read = 1; p.getUniforms(); p.getAttributes(); return true; } return false; }
}
