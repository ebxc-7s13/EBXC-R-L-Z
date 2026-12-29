// Turns a design from the dressing room into somebody the game can move.
// The tailor sews with the arms straight out; here the body is laid over the skeleton the recorded motion was made for,
// so walking, climbing, swimming, riding, aiming and falling all work without a single new animation.
// Everything becomes one mesh with one picture stack, so the player costs one draw call, whatever they wear.
import * as THREE from 'three';
import { env } from './env.js';
import { ID, NB, SKIN } from './people.js';
import { tailor } from './wr_person.js';
import { BONES } from './wr_body.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), Q = () => new THREE.Quaternion();
const TO = { Hips: 'Pelvis', Spine: 'Spine', Spine1: 'Spine1', Spine2: 'Spine2', Neck: 'Neck', Head: 'Head' }; for (const [a, b] of [['Left', 'L_'], ['Right', 'R_']]) Object.assign(TO, { [a + 'Shoulder']: b + 'Clavicle', [a + 'Arm']: b + 'UpperArm', [a + 'ForeArm']: b + 'Forearm', [a + 'Hand']: b + 'Hand', [a + 'UpLeg']: b + 'Thigh', [a + 'Leg']: b + 'Calf', [a + 'Foot']: b + 'Foot', [a + 'ToeBase']: b + 'Toe0' });
/* how fine the cloth is cut, and how sharp its pictures are */ const FINE = { low: [.34, 256], medium: [.44, 512], high: [.56, 512] };

/* Joints and turns that carry the tailor's pose over to the resting pose of the recorded skeleton */
function lay(B, base) {
  const at = {}, par = {}, T = {}, D = {}, P = {}, R = i => V().setFromMatrixPosition(base.rest[ID[i]]); for (const [n, p, x, y, z] of B.bones()) { T[n] = V(x, y, z); par[n] = p; }
  const dir = (a, b) => R(b).sub(R(a)).normalize(), swing = (from, to) => Q().setFromUnitVectors(from.clone().normalize(), to), m = new THREE.Matrix4(); for (const n of BONES) D[n] = Q();
  for (const [S, L, s] of [['Left', 'L_', 1], ['Right', 'R_', -1]]) {
    const X = V(s, 0, 0); D[S + 'Shoulder'].setFromAxisAngle(V(0, 0, 1), -s * .10); D[S + 'Arm'] = swing(X, dir(L + 'UpperArm', L + 'Forearm'));
    /* the hand hangs the way the recorded one does: fingers down and out, palm to the body */ const y = V(s * .43, -.86, .29).normalize(), n = V(s * -.85, -.49, -.18); n.addScaledVector(y, -n.dot(y)).normalize(); D[S + 'Hand'].setFromRotationMatrix(m.makeBasis(y, n, V().crossVectors(y, n))).multiply(Q().setFromRotationMatrix(new THREE.Matrix4().makeBasis(X, V(0, -1, 0), V().crossVectors(X, V(0, -1, 0)))).invert());
    const f = dir(L + 'Forearm', L + 'Hand'), q = swing(X.clone().applyQuaternion(D[S + 'Arm']), f).multiply(D[S + 'Arm']), r = D[S + 'Hand'].clone().multiply(q.clone().invert()), k = V(r.x, r.y, r.z).dot(f), half = Q().set(f.x * k, f.y * k, f.z * k, r.w).normalize(); D[S + 'ForeArm'] = Q().slerp(half, .5).multiply(q);
    const a = T[S + 'Leg'].clone().sub(T[S + 'UpLeg']), b = T[S + 'Foot'].clone().sub(T[S + 'Leg']); D[S + 'UpLeg'] = swing(a, dir(L + 'Thigh', L + 'Calf')); D[S + 'Leg'] = swing(b, dir(L + 'Calf', L + 'Foot')); const t = dir(L + 'Foot', L + 'Toe0'); D[S + 'Foot'].setFromAxisAngle(V(0, 1, 0), Math.atan2(t.x, t.z)); D[S + 'ToeBase'].copy(D[S + 'Foot']);
  }
  T.Hips.y = T.LeftUpLeg.y; /* the recorded pelvis sits level with the hip joints */ for (const n of BONES) P[n] = par[n] ? T[n].clone().sub(T[par[n]]).applyQuaternion(D[par[n]]).add(P[par[n]]) : T[n].clone();
  return { T, D, P };
}

/* All parts in one set of buffers. fx: glow (or -1 for skin), roughness, metal, picture */
function sew(parts, L, size) {
  const pics = new Map(), order = [null], pic = map => { if (!map) return 0; const k = map.image; if (!pics.has(k)) { pics.set(k, order.length); order.push(k); } return pics.get(k); }, G = []; let n = 0, ni = 0;
  for (const [name, geo, make] of parts) { const m = make(); if (/_lens$/.test(name) && m.opacity < .5) { m.dispose(); continue; } const g = geo.finish(); G.push([name, g, m]); n += g.attributes.position.count; ni += g.index.count; }
  const pos = new Float32Array(n * 3), nor = new Int8Array(n * 3), uv = new Float32Array(n * 2), tint = new Uint8Array(n * 3), fx = new Float32Array(n * 4), si = new Uint8Array(n * 4), sw = new Uint8Array(n * 4), ix = n < 65536 ? new Uint16Array(ni) : new Uint32Array(ni); let o = 0, io = 0;
  const B = BONES.map(k => [ID[TO[k]], L.D[k], L.P[k].clone().sub(L.T[k].clone().applyQuaternion(L.D[k]))]), v = V(), w = V(), a = V(), b = V();
  for (const [name, g, m] of G) {
    const p = g.attributes.position, q = g.attributes.normal, t = g.attributes.uv, S = g.attributes.skinIndex, W = g.attributes.skinWeight, c = m.color.clone().convertLinearToSRGB(), skin = /^(skin|face|lid|bareskin)$/.test(m.name) ? -1 : m.emissiveIntensity > 1 ? 1.7 : 0, layer = pic(m.map);
    for (let i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p, i); w.fromBufferAttribute(q, i); a.set(0, 0, 0); b.set(0, 0, 0); const k = o + i; let sum = 0, top = 0;
      for (let j = 0; j < 4; j++) { const e = W.getComponent(i, j); if (!e) continue; const [id, r, d] = B[S.getComponent(i, j)]; a.addScaledVector(V1.copy(v).applyQuaternion(r).add(d), e); b.addScaledVector(V1.copy(w).applyQuaternion(r), e); const u = Math.round(e * 255); si[k * 4 + j] = id; sw[k * 4 + j] = u; sum += u; if (sw[k * 4 + top] < u) top = j; }
      sw[k * 4 + top] += 255 - sum; a.toArray(pos, k * 3); b.normalize(); nor[k * 3] = b.x * 127; nor[k * 3 + 1] = b.y * 127; nor[k * 3 + 2] = b.z * 127; uv[k * 2] = t.getX(i); uv[k * 2 + 1] = t.getY(i); tint[k * 3] = c.r * 255; tint[k * 3 + 1] = c.g * 255; tint[k * 3 + 2] = c.b * 255; fx[k * 4] = skin; fx[k * 4 + 1] = m.roughness; fx[k * 4 + 2] = m.metalness; fx[k * 4 + 3] = layer;
    }
    for (let i = 0; i < g.index.count; i++) ix[io++] = g.index.array[i] + o; o += p.count; g.dispose(); m.normalMap?.dispose(); if (/^(face|eye)$/.test(m.name)) m.map.dispose(); m.dispose();
  }
  const data = new Uint8Array(size * size * 4 * order.length), c = document.createElement('canvas'); c.width = c.height = size; const x = c.getContext('2d', { willReadFrequently: true }); data.fill(255, 0, size * size * 4); order.forEach((k, i) => { if (!k) return; x.clearRect(0, 0, size, size); x.drawImage(k, 0, 0, size, size); data.set(x.getImageData(0, 0, size, size).data, i * size * size * 4); });
  const tex = new THREE.DataArrayTexture(data, size, size, order.length); Object.assign(tex, { colorSpace: THREE.SRGBColorSpace, wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, generateMipmaps: true, anisotropy: 4, needsUpdate: true }); const layers = order.length; tex.onUpdate = t => { t.image = { data: null, width: size, height: size, depth: layers }; t.onUpdate = null; };
  const at = (r, s, z) => new THREE.BufferAttribute(r, s, z); return { tex, tris: ni / 3, ix: at(ix, 1), at: { position: at(pos, 3), normal: at(nor, 3, true), uv: at(uv, 2), tint: at(tint, 3, true), fx: at(fx, 4), si: at(si, 4), sw: at(sw, 4, true) } };
}
const V1 = V();

function cloth(un, tex, shown) { // lit like everybody else in the city: same air, same rain, same blood
  const m = new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, envMapIntensity: 1 }); m.onBeforeCompile = s => {
    if (!shown) env(s); Object.assign(s.uniforms, un, { uWearPic: { value: tex } }); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 tint;attribute vec4 fx;varying vec3 vTi;varying vec4 vFx;varying vec2 vU;\n' + SKIN).replace('#include <beginnormal_vertex>', 'mat4 pm=pose();mat3 ym=yaw();vec3 objectNormal=normalize(ym*(mat3(pm)*normal));').replace('#include <begin_vertex>', 'vec3 transformed=ym*((pm*vec4(position,1.)).xyz*iB.z)+iP.xyz;vSk=fx.x<0.?1.:0.;vBl=iA.w;vTi=pow(tint,vec3(2.2));vFx=vec4(max(fx.x,0.),fx.yzw);vU=uv;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2DArray uWearPic;varying vec3 vTi;varying vec4 vFx;varying vec2 vU;varying float vSk,vBl;float hB(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}float nB(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hB(i),hB(i+vec2(1,0)),f.x),mix(hB(i+vec2(0,1)),hB(i+vec2(1,1)),f.x),f.y);}').replace('#include <map_fragment>', 'vec4 ct=texture(uWearPic,vec3(vU,floor(vFx.w+.5)));if(ct.a<.4)discard;diffuseColor.rgb=ct.rgb*vTi;float bS=0.;if(vBl>0.){float q=nB(vU*7.)*.6+nB(vU*23.)*.4;bS=smoothstep(1.-vBl*.5,1.05-vBl*.5,q);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.13,.004,.003),bS*.93);}').replace('#include <roughnessmap_fragment>', shown ? 'float roughnessFactor=vFx.y;' : 'float roughnessFactor=mix(vFx.y,.22,bS);roughnessFactor*=1.-uWet*mix(.21,.31,vSk);diffuseColor.rgb*=1.-.15*uWet*(1.-vSk);').replace('#include <metalnessmap_fragment>', 'float metalnessFactor=vFx.z;').replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance+=diffuseColor.rgb*vFx.x;'); if (!shown) s.fragmentShader = s.fragmentShader.replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\nreflectedLight.directDiffuse+=diffuseColor.rgb*vec3(.55,.16,.09)*vSk*uSunC*.10*clamp(dot(geometryNormal,(viewMatrix*vec4(uSun,0.)).xyz)*.5+.5,0.,1.);');
  }; m.customProgramCacheKey = () => shown ? 'wearroom' : 'wear'; return m;
}

/** Sews `spec` and teaches it to move. Returns the same kind of record as every other character. */
export async function wearer(people, spec, tier, only) { // only: a short list of movements, for the mirror in the dressing room
  const base = await people.need(spec.sex === 'f' ? 'Female_Adult_05' : 'Male_Adult_20'); if (!base) throw Error('No skeleton to dress'); const [fine, size] = FINE[tier] || FINE.medium, D = tailor(spec, { quality: fine }), L = lay(D.body, base), g = sew(D.parts, L, size);
  const A = { name: 'Cast_You', own: true, g: base.g, h: D.body.H, clips: {}, rest: [], inv: [], loc: [], tris: g.tris, spec }, J = Object.fromEntries(Object.entries(TO).map(([k, v]) => [ID[v], L.P[k]])), rq = [], one = V(1, 1, 1); J[0] = J[1];
  for (let i = 0; i < NB; i++) { rq.push(Q().setFromRotationMatrix(base.rest[i])); const m = new THREE.Matrix4().compose(J[i], rq[i], one), p = people.par[i]; A.rest.push(m); A.inv.push(m.clone().invert()); A.loc.push(p < 0 ? J[i].clone() : J[i].clone().sub(J[p]).applyQuaternion(rq[p].clone().invert())); }
  /* stand on the soles: pose the first moment of standing still and see how far the lowest point is off the ground */ A.hip = J[1].y; { const C = people.j.clips[A.g].idle, ref = new Float32Array(people.cb, C.p, 3), q0 = new Int16Array(people.cb, C.q, NB * 4), qs = Array.from({ length: NB }, (_, i) => Q().fromArray(q0, i * 4).normalize()), feet = [ID.L_Foot, ID.L_Toe0, ID.R_Foot, ID.R_Toe0], pos = g.at.position.array, si = g.at.si.array, v = V(), ms = []; const r = V().fromArray(ref).multiplyScalar(A.hip / ref[1]), [P, R] = people.fk(A, qs, r); for (let i = 0; i < NB; i++) ms.push(new THREE.Matrix4().compose(P[i], R[i], one).multiply(A.inv[i])); let low = 9; for (let i = 0; i < g.at.position.count; i++) if (feet.includes(si[i * 4])) low = Math.min(low, v.fromArray(pos, i * 3).applyMatrix4(ms[si[i * 4]]).y); A.hip -= low; }
  const all = people.j.clips[A.g]; await people.bake(A, only ? Object.fromEntries(only.map(k => [k, all[k]])) : all, people.cb);
  const un = A.un = { bT: { value: A.tex }, bD: { value: people.dT } }; A.mat = cloth(un, g.tex); A.pic = g.tex; const d = A.dm = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, side: THREE.DoubleSide }); d.onBeforeCompile = s => { Object.assign(s.uniforms, un); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\n' + SKIN).replace('#include <begin_vertex>', 'mat4 pm=pose();vec3 transformed=yaw()*((pm*vec4(position,1.)).xyz*iB.z)+iP.xyz;vSk=0.;vBl=0.;'); }; d.customProgramCacheKey = () => 'costumeD'; /* the same shadow program as every costume, so nothing new to translate */
  const ib = new THREE.InstancedInterleavedBuffer(new Float32Array(24), 12), I = { iP: new THREE.InterleavedBufferAttribute(ib, 4, 0), iA: new THREE.InterleavedBufferAttribute(ib, 4, 4), iB: new THREE.InterleavedBufferAttribute(ib, 4, 8) }; ib.setUsage(THREE.DynamicDrawUsage);
  const geo = new THREE.InstancedBufferGeometry(); for (const k in g.at) geo.setAttribute(k, g.at[k]); geo.setIndex(g.ix); for (const k in I) geo.setAttribute(k, I[k]); geo.instanceCount = 0; geo.boundingSphere = new THREE.Sphere(V(), 1e4); const gone = function () { this.array = null; }; for (const k in g.at) g.at[k].onUpload(gone); g.ix.onUpload(gone);
  const m = new THREE.Mesh(geo, A.mat); m.customDepthMaterial = d; m.frustumCulled = false; m.castShadow = m.receiveShadow = true; m.visible = false; m.layers.enable(2); const l = { m, g: geo, I, cap: 2, n: 0 }; A.lod = [l, l, l, l]; A.seen = null; return A;
}
/** A lamp-lit twin of the material for the dressing room, on the very same mesh */
export const shown = A => A.seen ??= cloth(A.un, A.pic, true);
export function undress(A) { if (!A?.own) return; const l = A.lod[0]; l.m.removeFromParent(); l.g.dispose(); A.tex.dispose(); A.pic.dispose(); A.mat.dispose(); A.dm.dispose(); A.seen?.dispose(); }
