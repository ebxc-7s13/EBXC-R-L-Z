// The skateboard and the kick scooter: two powers for the streets of Halcyon Bay. They only roll in town, on foot and on dry ground.
import * as T from 'three';
export class Roller {
  constructor(scene, hero) { this.scene = scene; this.hero = hero; this.kind = null; this.models = {}; }
  gear(kind) {
    if (this.kind === kind) return;
    this.kind = kind; this.hero.rolling = kind === 'BOARD' ? 11 : kind === 'SCOOT' ? 14 : 0;
    if (this.gears) this.gears.visible = false;
    if (!kind) return;
    if (!this.models[kind]) {
      const group = new T.Group(), scooter = kind === 'SCOOT';
      const part = (geo, c, x, y, z, rot = 0) => { const m = new T.Mesh(geo, new T.MeshStandardMaterial({ color: c })); m.position.set(x, y, z); m.rotation.z = rot; m.castShadow = m.receiveShadow = true; group.add(m); };
      part(new T.BoxGeometry(.25, .055, .92), scooter ? 0xe6bc49 : 0xcf4934, 0, .105, 0);
      for (const z of [-.36, .36]) for (const side of scooter ? [0] : [-.105, .105]) part(new T.CylinderGeometry(.062, .062, .055, 14), 0x202027, side, .062, z, Math.PI / 2);
      if (scooter) { part(new T.CylinderGeometry(.025, .025, 1.08), 0x888e91, 0, .62, .36); part(new T.BoxGeometry(.55, .05, .05), 0x222732, 0, 1.16, .36); }
      this.models[kind] = group; this.scene.add(group);
    }
    this.gears = this.models[kind]; this.gears.visible = true;
  }
  update(S, codes) {
    const h = this.hero, p = h.pos, live = S.foot && !S.ride && !S.downT && S.mode === 'play', town = p.x > 1030 && p.x < 2230 && Math.abs(p.z) < 665;
    this.gear(live && town && !h.mount && !h.climb && !h.swim && !(h.jet && h.held) ? codes.on.BOARD ? 'BOARD' : codes.on.SCOOT ? 'SCOOT' : null : null);
  }
  draw() { if (!this.kind) return; const h = this.hero, p = h.pos; this.gears.position.copy(p); this.gears.rotation.y = h.yaw; h.p.y = p.y + .13; }
}
