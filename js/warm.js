// Getting shaders ready without making the player wait or stutter.
// The driver translates them side by side in the background. The title screen opens as soon as the ones it shows are done;
// anything still being translated is left out of the picture for a moment instead of freezing it.
import * as THREE from 'three';
export class Warm {
  constructor(R, scene, cam, target) {
    Object.assign(this, { R, scene, cam, rt: target }); this.ok = new WeakSet(); this.list = []; this.use = []; this.queue = []; this.asked = new Set(); this.fly = []; const draw = R.renderBufferDirect, seen = new WeakSet(), P = R.properties; this.on = false;
    R.renderBufferDirect = (c, s, geo, mat, o, group) => {
      if (this.only && s === this.scene) return;
      /* a batch with nothing in it would still cost a full material change, so it is skipped once its program exists */ if ((o.isInstancedMesh ? o.count : geo.instanceCount) === 0) { if (this.on || seen.has(mat)) return; seen.add(mat); }
      if (this.on && !this.ok.has(mat)) { const p = P.get(mat).currentProgram; if (p) { if (!p.isReady()) return; this.ok.add(mat); } else if (s === this.scene && mat === o.material) { this.ask(o); return; } } draw(c, s, geo, mat, o, group);
    };
  }
  // Start translating everything under one or more objects
  start(roots, rt = this.rt) { const { R } = this, old = R.getRenderTarget(); for (const o of [roots].flat()) if (o) { /* set every time: a material that brings its own pictures resets it, and the same shader would be translated twice */ R.setRenderTarget(rt); for (const m of R.compile(o, this.o ?? this.cam, this.scene)) this.list.push(m); } R.setRenderTarget(old); }
  /* The plain black shapes that shadows are made of: small, but asked for in the middle of the first frame. Drawn once now, while the driver has nothing else to do */ dark() { const { R } = this, old = R.getRenderTarget(); this.only = true; R.shadowMap.needsUpdate = true; R.setRenderTarget(this.rt); R.render(this.scene, this.cam); R.setRenderTarget(old); this.only = false; }
  /* Everything else is handed over a few at a time. If the driver got all of it at once, the ones needed first would have to queue behind two hundred others */
  key(o) { const m = o.material, g = o.geometry; return `${m.uuid ?? m.map(x => x.uuid).join()}|${o.isInstancedMesh ? 1 : 0}${o.instanceColor ? 1 : 0}${o.isSkinnedMesh ? 1 : 0}${o.receiveShadow ? 1 : 0}${g?.attributes?.color ? 1 : 0}${g?.attributes?.tangent ? 1 : 0}${g?.morphAttributes ? Object.keys(g.morphAttributes).length : 0}`; }
  ask(o) { const k = this.key(o); if (this.hold || this.asked.has(k) || this.fly.length > 6) return false; this.asked.add(k); const n = this.list.length; this.start([o]); for (let i = n; i < this.list.length; i++) this.fly.push(this.list[i]); return true; }
  rest(scene) { const a = [], b = []; scene.traverse(o => { if (!o.material) return; let v = true; for (let q = o; q; q = q.parent) if (!q.visible) { v = false; break; } (v ? a : b).push(o); }); this.queue = [...a, ...b]; }
  /* called in every frame. What is in view has asked for itself already */
  pump(n = 1) { const P = this.R.properties; if (this.fly.length) this.fly = this.fly.filter(m => { const p = P.get(m).currentProgram; return p && !p.isReady(); }); while (this.queue.length && this.fly.length < 5 && n > 0) if (this.ask(this.queue.shift())) n--; return this.queue.length > 0; }
  flat(objs, cam, rt = this.rt) { const { R } = this, old = R.getRenderTarget(); R.setRenderTarget(rt); for (const o of objs) for (const m of R.compile(o, cam)) this.list.push(m); R.setRenderTarget(old); }
  // Shadow versions of skinned things only exist while shadows are drawn, so stand-ins are translated ahead
  shadows() { const f = this.scene.fog, L = [], had = new Set(), side = { [THREE.FrontSide]: THREE.BackSide, [THREE.BackSide]: THREE.FrontSide, [THREE.DoubleSide]: THREE.DoubleSide }; this.scene.traverse(o => { const d = o.customDepthMaterial; if (!d || had.has(d)) return; had.add(d); const m = o.material; d.side = m.shadowSide ?? side[m.side]; d.alphaTest = m.alphaTest; d.map = m.map; d.alphaMap = m.alphaMap; const c = o.isInstancedMesh ? new THREE.InstancedMesh(o.geometry, d, 1) : new THREE.Mesh(o.geometry, d); L.push(c); }); this.scene.fog = null; this.start(L); this.scene.fog = f; }
  done(l) { const P = this.R.properties; return l.every(m => { const p = P.get(m).currentProgram; return !p || p.isReady(); }); }
  async wait(l, ms, tick) { const t = performance.now(); while (!this.done(l) && performance.now() - t < ms) { tick?.(); await new Promise(r => setTimeout(r, 16)); } }
  get share() { const P = this.R.properties, s = new Set(); let n = 0; for (const m of this.list) { const p = P.get(m).currentProgram; if (p) s.add(p); } for (const p of s) if (p.isReady()) n++; return s.size ? n / s.size : 1; }
  // Reading a finished program's inputs takes a few milliseconds the first time: one per frame, while the title screen runs
  idle() { if (this.pump(2)) return true; while (this.list.length) { const m = this.list.pop(), p = this.R.properties.get(m).currentProgram; if (!p || p._read) continue; if (!p.isReady()) { this.list.unshift(m); return true; } p._read = 1; p.getUniforms(); p.getAttributes(); return true; } return false; }
}
