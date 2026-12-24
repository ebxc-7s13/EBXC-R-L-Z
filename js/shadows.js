// Sun shadows in two layers. Trees, buildings and street furniture never move, so their shadows are drawn once and kept;
// each frame that layer is copied in and only cars, people and animals are drawn on top. The kept layer is redrawn after
// a few steps of travel or when the sun has turned a little.
import * as THREE from 'three';
export const shade = { dirty: true };
export class Shades {
  constructor(R, sun, scene, q, statics) {
    this.R = R; this.sun = sun; this.scene = scene; this.st = statics; this.E = q.shadowR; this.step = this.E * .16; this.at = new THREE.Vector3(1e9, 0, 0); this.sd = new THREE.Vector3(); this.nest = false; this.ok = true; this.n = 0; const sh = this.sh = sun.shadow, w = sh.mapSize.x, S = this, gl = this.gl = R.getContext();
    /* same as the engine's own map, minus an unused colour layer */ const m = sh.map = new THREE.WebGLRenderTarget(w, w, { format: THREE.RedFormat, generateMipmaps: false }), d = m.depthTexture = new THREE.DepthTexture(w, w, THREE.UnsignedIntType); d.format = THREE.DepthFormat; d.compareFunction = THREE.LessEqualCompare; d.minFilter = d.magFilter = THREE.LinearFilter;
    const fb = this.fb = gl.createFramebuffer(), rb = gl.createRenderbuffer(); gl.bindRenderbuffer(gl.RENDERBUFFER, rb); gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT24, w, w); gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, rb); if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE) this.ok = false; gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.bindRenderbuffer(gl.RENDERBUFFER, null); R.resetState(); R.initRenderTarget(m);
    const um = sh.updateMatrices, gf = sh.getFrustum; sh.updateMatrices = function (l, c) { um.call(this, l, c); if (S.nest) return; if (shade.dirty || !S.ok) S.keep(l, c); if (S.ok) { /* twice in one frame is possible: remember only what was there the first time */ for (const o of scene.children) if (o.userData.still) { if (!S.hid) o.userData.v = o.visible; o.visible = false; } S.hid = true; } };
    sh.getFrustum = function (f) { if (!S.nest && S.ok) S.copy(false); return gf.call(this, f); };
  }
  keep(l, cam) { // draw the still layer
    const { R, scene } = this, dyn = []; this.nest = true; this.n++; if (this.ok) for (const o of scene.children) { if (!o.userData.still) { if (o.visible) { o.visible = false; dyn.push(o); } } else if (this.hid) o.visible = o.userData.v; } for (const s of this.st) s.shade(this.at.x, this.at.z, this.E); if (this.ok) { R.shadowMap.needsUpdate = true; R.shadowMap.render([l], scene, cam); this.copy(true); for (const o of dyn) o.visible = true; R.shadowMap.needsUpdate = true; } this.nest = false; shade.dirty = false;
  }
  copy(save) { const gl = this.gl, f = this.R.properties.get(this.sh.map).__webglFramebuffer, w = this.sh.map.width, first = !this.t; if (first) gl.getError(); gl.bindFramebuffer(gl.READ_FRAMEBUFFER, save ? f : this.fb); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, save ? this.fb : f); gl.blitFramebuffer(0, 0, w, w, 0, 0, w, w, gl.DEPTH_BUFFER_BIT, gl.NEAREST); if (first) { this.t = 1; if (gl.getError()) this.ok = false; } gl.bindFramebuffer(gl.FRAMEBUFFER, f); /* the engine rebinds after a save, and expects its own map bound after a paste */ }
  done() { if (!this.hid) return; this.hid = false; for (const o of this.scene.children) if (o.userData.still) o.visible = o.userData.v; for (const s of this.st) s.unshade?.(); }
  // Aim the shadow box ahead of the viewer, in steps, snapped to whole texels so edges don't crawl
  follow(p, f, sun) {
    const E = this.E, x = p.x + f.x * E * .55, z = p.z + f.z * E * .55; if (Math.hypot(x - this.at.x, z - this.at.z) > this.step || Math.abs(p.y - this.at.y) > 6 || this.sd.dot(sun) < .99996) { this.at.set(x, p.y, z); this.sd.copy(sun); shade.dirty = true; const s = this.sun, t = s.target.position, k = 2 * E / this.sh.mapSize.x; t.copy(this.at); const m = (this._m ??= new THREE.Matrix4()).lookAt(sun, this._o ??= new THREE.Vector3(), this._u ??= new THREE.Vector3(0, 1, 0)), mi = (this._mi ??= new THREE.Matrix4()).copy(m).invert(); t.applyMatrix4(mi); t.x = Math.round(t.x / k) * k; t.y = Math.round(t.y / k) * k; t.applyMatrix4(m); s.position.copy(t).addScaledVector(sun, 260); }
  }
}
