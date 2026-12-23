// The Narrows: 1.5 km of road between the city and the park, with a stream, a railway trestle, a waterfall, and the park gate at its end.
import * as THREE from 'three';
import { clamp, damp, smooth, rng, GLSL_NOISE } from './lib.js';
import { HW } from './world.js';
import { env, ENV } from './env.js';
import { G } from './vehicle.js';
import { merge, box, cyl, sph, cone, kitMaterial, Field } from './kits.js';
import { boards } from './panels.js';

export const PASS = 1000, GATE = 150; // price in dollars, metres from the park's loop road
const V = () => new THREE.Vector3(), WOOD = '#6d4a2c', WOOD2 = '#8f6a42', DARK = '#1b1e21', STONE = '#7d7a72', see = { sees: () => true };

export class Valley {
  constructor(RP, phys, world, scene, flora, bm, q) {
    Object.assign(this, { RP, phys, w: world, scene, flora }); this.F = []; this.near = []; const w = world, km = this.km = kitMaterial(), far = q.name === 'low' ? .6 : 1, L = w.ll, ground = (x, z) => w.grid(w.H, x, z);
    const solid = (hx, hy, hz, x, y, z, yaw) => phys.createCollider(RP.ColliderDesc.cuboid(hx, hy, hz).setTranslation(x, y, z).setRotation({ x: 0, y: Math.sin(yaw / 2), z: 0, w: Math.cos(yaw / 2) }).setFriction(.4).setCollisionGroups(G.world));
    const still = (m, x, z, R) => { m.castShadow = m.receiveShadow = true; m.userData.still = true; scene.add(m); this.near.push({ m, x, z, R }); return m; }, field = (geo, list, R, cap, sh) => { const f = new Field(geo, km, list, R * far, cap, sh); for (const m of [f.m, f.s]) if (m) { m.userData.still = true; scene.add(m); } this.F.push(f); };
    /* a frame of reference at one point of the road: x to the left, z towards the park */
    const frame = l => { const p = w.linkAt(l, 0, V()), yaw = Math.atan2(-p.tx, -p.tz), c = Math.cos(yaw), s = Math.sin(yaw); return { p, yaw, to: (x, z) => [p.x + c * x + s * z, p.z - s * x + c * z] }; };
    this.water(scene, L, ground); this.falls(scene, L * .47, ground);

    { // guard rail on the water side, boulders along the stream
      const R = [], B = [], r = rng(414); for (let l = L * .13; l < L * .86; l += 4) { const p = w.linkAt(l, HW + 1.35, V()), a = Math.atan2(p.tx, p.tz), y = ground(p.x, p.z); if (Math.abs(l - L * .58) < 9) continue; R.push([p.x, w.linkAt(l, 0, V()).y - .12, p.z, a, 1]); solid(.09, .5, 2.05, p.x, y + .5, p.z, a); }
      for (let l = L * .12; l < L * .86; l += 4.2) for (let k = 0; k < 2; k++) if (r() < .62) { const p = w.linkAt(l + r() * 4, w.stream(l) + (k ? 1 : -1) * (4.4 + r() * 3), V()), s = .45 + r() * r() * 1.9; B.push([p.x, ground(p.x, p.z) - s * .25, p.z, r() * 6.3, s]); }
      field(merge([[box(.07, .3, 4.06), '#a9b0b3', 0, .72, 0, 0, 0, 0, 0, .35, .8], [box(.12, .1, 4.06), '#8d9599', -.03, .72, 0, 0, 0, 0, 0, .35, .8], [box(.12, .95, .12), '#6b4a30', -.12, .4, -1.6], [box(.03, .14, .1), '#ff8a2a', .06, .72, 0, 0, 0, 0, 1.2]]), R, 230, 150, true);
      const g = new THREE.IcosahedronGeometry(1, 2), a = g.attributes.position, v = V(); for (let i = 0; i < a.count; i++) { v.fromBufferAttribute(a, i); v.multiplyScalar(.82 + .2 * Math.sin(v.x * 3.1 + v.y * 2.3) + .12 * Math.sin(v.z * 7.3 + v.x * 4)); a.setXYZ(i, v.x * 1.15, v.y * .75, v.z); } g.computeVertexNormals(); field(merge([[g, '#6e6b64', 0, 0, 0, 0, 0, 0, 0, .92]]), B, 170, 90, true);
    }
    { // the trestle: a timber railway bridge high over the road
      const { p, yaw, to } = frame(L * .58), H = p.y + 23, P = []; for (let k = -11; k <= 11; k++) P.push([box(4.05, .5, 2.8), WOOD, k * 4, 0, 0]); for (const s of [-1, 1]) P.push([box(92, .16, .1), '#8b8f92', 0, .36, s * .72, 0, 0, 0, 0, .3, .8], [box(92, .1, .1), WOOD2, 0, 1.5, s * 1.45], [box(92, 1.1, .3), WOOD, 0, -.7, s * 1.1]); for (let k = -45; k <= 45; k += 3) for (const s of [-1, 1]) P.push([box(.1, 1.2, .1), WOOD2, k, .9, s * 1.45]);
      for (const x of [-37, -24, -11.5, 11.5, 24, 37]) { const [gx, gz] = to(x, 0), y0 = ground(gx, gz) - 1, h = H - y0; if (h < 3) continue; for (const s of [-1, 1]) P.push([box(.42, h, .42), WOOD, x, -h / 2 - .4, s * (1.2 + h * .055), s * -.11 * Math.min(1, h / 24), 0, 0]); for (let y = 3; y < h; y += 5) { const b = 1.2 + y * .11; P.push([box(.3, .3, b * 2 + .8), WOOD2, x, -y, 0]); if (y + 5 < h) for (const s of [-1, 1]) P.push([box(.2, 5.6, .24), WOOD2, x, -y - 2.5, 0, s * .52, 0, 0]); } solid(.6, h / 2, 2.4, gx, y0 + h / 2, gz, yaw); }
      const m = still(new THREE.Mesh(merge(P), km), p.x, p.z, 620); m.position.set(p.x, H, p.z); m.rotation.y = yaw; this.trestle = { x: p.x, z: p.z };
    }
    this.gate(frame(GATE), scene, bm, solid, still, ground);
    { // signs along the way: [cell, metres along, side, width, height]
      const Q = [], P = [], put = (id, l, side, back, W, H, glow = .5) => { const f = frame(l), [x, z] = f.to(side * (HW + 3.1), 0), y = ground(x, z), yaw = f.yaw + (back ? 0 : Math.PI); Q.push([id, x, y + 2.6 + H / 2 - 1, z, yaw, W, H, glow]); const s = Math.sin(yaw), c = Math.cos(yaw); P.push([box(W + .16, H + .16, .1), DARK, x - s * .08, y + 1.6 + H / 2, z - c * .08, 0, yaw, 0]); for (const e of [-1, 1]) P.push([box(.13, 3 + H / 2, .13), WOOD, x + c * e * W * .38 - s * .16, y + 1 + H / 4, z - s * e * W * .38 - c * .16, 0, yaw, 0]); };
      put('valley', L - 64, -1, false, 4.8, 2); put('city', L - 88, 1, true, 4.8, 2); put('valley', L * .5, -1, false, 4.8, 2); put('price', GATE + 34, -1, false, 2.6, 2.6, .8); const o = frame(L * .5).p; scene.add(this.sg = boards(Q, bm)); this.sg.userData.still = true; const m = new THREE.Mesh(merge(P), km); m.castShadow = true; m.userData.still = true; scene.add(m); this.sp = m;
    } this.ft = 0;
  }

  gate(f, scene, bm, solid, still, ground) {
    const { p, yaw, to } = f, y = p.y, P = [], Q = [], S = HW + 3.2; this.at = p; this.yaw = yaw; this.to = to;
    for (const s of [-1, 1]) { // two stone piers, a log beam, a wall to each side of the valley
      for (let k = 0; k < 7; k++) P.push([box(2.5 - k * .06, .92, 2.3 - k * .06), k % 2 ? STONE : '#89867d', s * S, .45 + k * .9, 0, 0, k * .04 * s, 0, 0, .95]); P.push([box(2.9, .3, 2.7), '#5d5a53', s * S, 6.5, 0], [sph(.42, 10, 8), '#ffd792', s * S, 7.0, 0, 0, 0, 0, 5]); const [cx, cz] = to(s * S, 0); solid(1.25, 4, 1.15, cx, y + 4, cz, yaw);
      for (let X = S + 1.2; X < 38; X += 3) { const [gx, gz] = to(s * (X + 1.5), 0), g = ground(gx, gz) - y; if (g > 13) break; P.push([box(3.06, 5.3, .8), X % 6 < 3 ? STONE : '#89867d', s * (X + 1.5), g - .6, 0, 0, 0, 0, 0, .95], [box(3.2, .22, 1), '#5d5a53', s * (X + 1.5), g + 2.12, 0]); solid(1.6, 4, .4, gx, y + g + 3, gz, yaw); }
    }
    P.push([cyl(.36, .4, S * 2 + 5, 12), WOOD, 0, 7.7, -.1, 0, 0, Math.PI / 2], [cyl(.28, .32, S * 2 + 3.6, 12), WOOD2, 0, 8.6, -.1, 0, 0, Math.PI / 2], [box(10.6, 2.2, .22), WOOD, 0, 5.75, 0]); for (const s of [-4, 4]) P.push([cyl(.04, .04, 1.2, 5), DARK, s, 7.2, 0]); Q.push(['gate', 0, 5.75, -.13, Math.PI, 10.2, 1.92, .7], ['gate', 0, 5.75, .13, 0, 10.2, 1.92, .7]);
    /* ranger's hut on the right, with a window over the road */ const X = -(HW + 2.4), Z = -3.6; P.push([box(2.4, 2.6, 3), WOOD2, X, 1.3, Z], [box(2.44, .9, 2.2), '#ffd89a', X, 1.75, Z, 0, 0, 0, 2.2], [box(1.6, .9, 3.04), '#ffd89a', X, 1.75, Z, 0, 0, 0, 2.2], [box(3.4, .2, 4), '#2f4a3a', X, 2.75, Z, 0, 0, .06], [box(.5, .08, 1.4), WOOD, X + 1.35, 1.2, Z], ...[-1, 1].flatMap(a => [-1, 1].map(b => [box(.14, 2.6, .14), WOOD, X + a * 1.16, 1.3, Z + b * 1.46]))); { const [hx, hz] = to(X, Z); solid(1.2, 1.4, 1.5, hx, y + 1.4, hz, yaw); }
    /* log cabin and a flag behind the gate */ { const [cx, cz] = to(15, 13), g = ground(cx, cz) - y; for (let k = 0; k < 9; k++) P.push([cyl(.19, .19, 8.6, 8), k % 2 ? WOOD : WOOD2, 15, g + .2 + k * .36, 10.2, 0, 0, Math.PI / 2], [cyl(.19, .19, 8.6, 8), k % 2 ? WOOD : WOOD2, 15, g + .2 + k * .36, 15.8, 0, 0, Math.PI / 2], [cyl(.19, .19, 5.8, 8), k % 2 ? WOOD2 : WOOD, 11, g + .38 + k * .36, 13, Math.PI / 2], [cyl(.19, .19, 5.8, 8), k % 2 ? WOOD2 : WOOD, 19, g + .38 + k * .36, 13, Math.PI / 2]); P.push([box(9.8, .2, 4.2), '#2f4a3a', 15, g + 4.2, 11.3, -.52, 0, 0], [box(9.8, .2, 4.2), '#2f4a3a', 15, g + 4.2, 14.7, .52, 0, 0], [box(1.1, 1, .1), '#ffd89a', 13, g + 1.7, 9.98, 0, 0, 0, 2.4], [box(1.1, 2, .12), DARK, 15.6, g + 1, 9.98], [box(1.1, 1, .1), '#ffd89a', 17.4, g + 1.7, 9.98, 0, 0, 0, 2.4]); solid(4.2, 2.4, 3, cx, y + g + 2.4, cz, yaw); const [fx, fz] = to(9.6, 7), h = ground(fx, fz) - y; P.push([cyl(.06, .08, 9, 8), '#d9d9d9', 9.6, h + 4.5, 7, 0, 0, 0, 0, .3, .7], [box(2.4, 1.4, .04), '#1f5a3a', 10.8, h + 8.2, 7], [box(2.4, .3, .05), '#ffd35e', 10.8, h + 8.2, 7]); }
    const grp = new THREE.Group(), m = new THREE.Mesh(merge(P), this.km), q = boards(Q, bm); grp.add(m, q); m.castShadow = m.receiveShadow = true; still(grp, p.x, p.z, 420); grp.castShadow = false; grp.position.copy(p); grp.rotation.y = yaw;
    /* the two arms */ const arm = merge([[box(.4, 1.15, .4), '#d9d4c6', 0, -.42], [box(5.5, .13, .13), '#f5f2ea', 2.75, 0], ...Array.from({ length: 5 }, (_, i) => [box(.55, .14, .14), '#c9211a', .8 + i * 1.08, 0]), [sph(.09, 8, 6), '#ff3b28', 2.7, .15, 0, 0, 0, 0, 9], [box(.7, .3, .3), '#c9211a', -.45, 0]]); this.arms = [-1, 1].map(s => { const a = new THREE.Mesh(arm, this.km); const [x, z] = to(s * (HW + .55), -1.2); a.position.set(x, y + 1, z); a.rotation.order = 'YZX'; a.rotation.y = yaw + (s > 0 ? Math.PI : 0); a.castShadow = true; scene.add(a); const [bx, bz] = to(s * 2.75, -1.2), c = solid(2.8, .8, .14, bx, y + .9, bz, yaw); this.near.push({ m: a, x: p.x, z: p.z, R: 260 }); return { a, c }; }); this.open = 0; this.want = false; this.hold = 0;
    this.booth = { x: to(X + .1, Z)[0], z: to(X + .1, Z)[1], y: y + .02, yaw: yaw + Math.PI / 2 };
  }

  // Water follows the road at a distance and drops with it
  water(scene, L, ground) {
    const w = this.w, P = [], U = [], I = [], N = []; let n = 0; for (let l = L * .10; l < L * .87; l += 5) { const o = w.stream(l), y = w.linkAt(l, 0, V()).y - 1.45, a = w.linkAt(l, o - 6, V()), b = w.linkAt(l, o + 6, V()); P.push(a.x, y, a.z, b.x, y, b.z); N.push(0, 1, 0, 0, 1, 0); U.push(0, l, 1, l); if (n) I.push(n - 2, n, n - 1, n - 1, n, n + 1); n += 2; }
    { /* no grass in the water */ const D = w.map.image.data, n1 = Math.round(Math.sqrt(D.length / 4)), cell = 2048 / (n1 - 1); for (let l = L * .1; l < L * .87; l += 2) { const p = w.linkAt(l, w.stream(l), V()), i = Math.round((p.x + 1024) / cell), j = Math.round((p.z + 1024) / cell); for (const [a, b] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]]) D[((j + b) * n1 + i + a) * 4 + 1] = 0; } w.map.needsUpdate = true; }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setIndex(I);
    const m = new THREE.MeshStandardMaterial({ color: '#23464a', roughness: .08, envMapIntensity: 1.3, transparent: true, side: THREE.DoubleSide }), nt = w.nt; m.onBeforeCompile = s => {
      env(s); s.uniforms.nt = { value: nt }; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vR;varying vec3 vW;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvR=uv;vW=position;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec2 vR;varying vec3 vW;uniform sampler2D nt;${GLSL_NOISE}`).replace('#include <map_fragment>', 'float e=abs(vR.x-.5)*2.;float f=n3(vec3(vR.x*9.,vR.y*.22+uClock*.9,1.));float fo=smoothstep(.60,.80,f)*(.35+.65*e);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.80,.86,.86),fo*.7);diffuseColor.a=mix(.92,.55,smoothstep(.5,1.,e));').replace('#include <normal_fragment_maps>', 'vec3 a=texture2D(nt,vec2(vR.x*.7,vR.y*.05+uClock*.13)).xyz*2.-1.,b=texture2D(nt,vec2(vR.x*1.3,vR.y*.11+uClock*.24)).xyz*2.-1.;normal=normalize((viewMatrix*vec4(normalize(vec3((a.x+b.x)*.35,1.,(a.y+b.y)*.35)),0.)).xyz);');
    }; const o = this.creek = new THREE.Mesh(g, m); o.renderOrder = 2; o.frustumCulled = true; o.receiveShadow = true; g.computeBoundingSphere(); scene.add(o);
  }
  // A ribbon of white water laid down the valley wall
  falls(scene, l, ground) {
    const w = this.w, P = [], U = [], I = []; let n = 0; const o0 = w.stream(l) + 1; for (let k = 0; k <= 26; k++) { const o = o0 + k * 1.75; if (k % 2) { const p = w.linkAt(l, o, V()); this.flora.cut(p.x, p.z, 7); } } for (let k = 0; k <= 26; k++) { const o = o0 + k * 1.75, W = 2.6 - k * .035, a = w.linkAt(l - W, o, V()), b = w.linkAt(l + W, o, V()), y = Math.max(ground(a.x, a.z), ground(b.x, b.z)) + .35; P.push(a.x, k ? y : y - .6, a.z, b.x, k ? y : y - .6, b.z); U.push(0, k / 26, 1, k / 26); if (n) I.push(n - 2, n - 1, n, n - 1, n + 1, n); n += 2; }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setIndex(I); g.computeVertexNormals();
    const m = new THREE.MeshStandardMaterial({ color: '#dfeaec', roughness: .5, transparent: true, side: THREE.DoubleSide, depthWrite: false }); m.onBeforeCompile = s => { env(s); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vR;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvR=uv;'); s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec2 vR;${GLSL_NOISE}`).replace('#include <map_fragment>', 'float a0=n3(vec3(vR.x*7.,vR.y*9.+uClock*2.6,1.)),a1=n3(vec3(vR.x*17.,vR.y*20.+uClock*4.4,5.));float e=1.-pow(abs(vR.x-.5)*2.,3.);diffuseColor.a=e*smoothstep(.28,.62,a0*.6+a1*.5)*.95;'); };
    const o = this.fall = new THREE.Mesh(g, m); o.renderOrder = 3; scene.add(o); const f = w.linkAt(l, o0, V()); this.foot = { x: f.x, y: w.linkAt(l, 0, V()).y - 1.2, z: f.z }; this.near.push({ m: o, x: f.x, z: f.z, R: 420 });
  }

  // me: position of whoever the player is. pass: has a ticket. movers: other traffic near the gate.
  update(dt, cam, fwd, me, pass, traffic, fx) {
    const c = cam.position, d = Math.hypot(c.x - this.at.x, c.z - this.at.z), inside = c.x < 1100; if (--this.ft < 0) { this.ft = 14; for (const n of this.near) n.m.visible = Math.hypot(c.x - n.x, c.z - n.z) < n.R; this.sg.visible = this.sp.visible = c.x < 1200 && c.z < 120; this.creek.visible = c.x < 1080 && c.x > 420 && c.z < 160; for (const f of this.F) { if (inside) f.update(c.x, c.z, fwd.x, fwd.z, see); else f.m.visible = false; } }
    const g = this.dist = Math.hypot(me.x - this.at.x, me.z - this.at.z); let want = false; const [ux, uz] = [me.x - this.at.x, me.z - this.at.z], z = this.side = ux * Math.sin(this.yaw) + uz * Math.cos(this.yaw); /* positive once through */
    if (g < 26 && (pass || z > -1)) want = true; for (const o of traffic) if (o.st === 'pass' && Math.abs(o.l - GATE) < 24) want = true; if (this.hold > 0) { this.hold -= dt; want = true; } if (want !== this.want) { this.want = want; this.moved = true; }
    this.open = damp(this.open, want ? 1 : 0, want ? 2.6 : 3.4, dt); this.arms.forEach(({ a, c }) => { a.rotation.z = this.open * 1.42; c.setEnabled(this.open < .45); });
    if (fx && Math.hypot(c.x - this.foot.x, c.z - this.foot.z) < 130 && Math.random() < dt * 22) { const f = this.foot; fx.puff({ x: f.x + (Math.random() - .5) * 5, y: f.y + .3, z: f.z + (Math.random() - .5) * 5 }, { x: (Math.random() - .5) * 2, y: 1.2 + Math.random() * 1.6, z: (Math.random() - .5) * 2 }, .7, 3.4, [.70, .76, .79], .20, 1.7, .3); }
  }
  // Behind the barrier: anywhere in the park proper
  beyond(x, z) { if (x > 1000) return false; const r = this.w.road(x, z, this._r ??= {}); return r.i >= 0 && r.d < 90 && (r.link ? r.l < GATE - 6 : Math.hypot(x - this.at.x, z - this.at.z) > 24); }
  shade(x, z, E) { for (const f of this.F) f.shade(x, z, E * 1.1); }
  unshade() { for (const f of this.F) if (f.s) f.s.visible = false; }
}
