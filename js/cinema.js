// Inside the Meridian: a foyer, a hall with 442 seats, and a screen that shows whatever film the player brings.
// The video is read straight from the player's own disk. It is never sent anywhere.
import * as THREE from 'three';
import { clamp, damp, smooth, rng } from './lib.js';
import { ENV } from './env.js';
import { G } from './vehicle.js';
import { merge, box, cyl, sph, cone, tor } from './kits.js';
import { boards, posters, FILM_NAMES } from './panels.js';

export const TICKET = 100;
const OX = 3000, OY = 30, OZ = 0, PI = Math.PI, LAYER = 2;                    // far out at sea, where nothing else is drawn
const FX = 11, FZ = 14, HX = 13, H0 = 17, H1 = 50, SW = 20, SH = 8.4, SZ = 49.2, SY = 1.5; // foyer, hall and screen, in metres
const PLAIN = 0, CARPET = 1, VELVET = 2, GOLD = 3, MARBLE = 4, PANEL = 5, SEAT = 6, STARS = 7;
const slope = z => z < 19 ? 0 : z > 43 ? -4 : -4 * (z - 19) / 24;
const V = () => new THREE.Vector3();

export class Cinema {
  constructor(o) { // {RP, phys, scene, world, people, tex, post, R, sun, hemi, snd}
    Object.assign(this, o); this.on = false; this.built = false; this.film = null; this.seat = null; this.fill = false; this.glow = new THREE.Color(.5, .5, .5); this.dim = 1; this.cast = [];
    const hall=this, w = this.world, h0 = w.height; w.height = (x, z) => hall.on && Math.abs(x-OX)<40 ? this.floor(x - OX, z - OZ) : h0(x, z); const n0 = w.normal; w.normal = function (x, z, v, e) { return hall.on && Math.abs(x-OX)<40 ? v.set(0, 1, 0) : n0.call(this, x, z, v, e); };
  }
  floor(x, z) { return OY + (z < H0 ? 0 : slope(z)); }

  build() {
    this.built = true; const P = [], B = [], S = [], r = rng(8), g = this.g = new THREE.Group(); g.position.set(OX, OY, OZ); this.scene.add(g);
    const p = (w, h, d, c, x, y, z, code = PLAIN, glow = 0, rx = 0, ry = 0, rz = 0) => P.push([box(w, h, d), c, x, y, z, rx, ry, rz, glow, code]);
    this.indoorWalls=[];
    const indoor=desc=>{
      const c=this.phys.createCollider(desc);
      c.setEnabled(this.on);
      this.indoorWalls.push(c);
      return c;
    };
    const wall = (hx, hy, hz, x, y, z) => indoor(this.RP.ColliderDesc.cuboid(hx, hy, hz).setTranslation(OX + x, OY + y, OZ + z).setCollisionGroups(G.world));
    const teal = '#1d4a50', cream = '#d9c9a4', gold = '#c8963a', wood = '#4a2a18', red = '#7c1420', dark = '#15110f';

    /* ---- the foyer */
    p(FX * 2, .1, FZ, '#6e1822', 0, -.05, FZ / 2, CARPET); for (const [w, d, x, z] of [[FX * 2, .8, 0, .4], [FX * 2, .8, 0, FZ - .4], [.8, FZ, -FX + .4, FZ / 2], [.8, FZ, FX - .4, FZ / 2]]) p(w, .03, d, '#cfc4ae', x, .01, z, MARBLE);
    for (const s of [-1, 1]) { p(.3, 6.6, FZ, teal, s * (FX + .15), 3.3, FZ / 2); p(.12, 1.25, FZ, wood, s * (FX - .02), .62, FZ / 2, PANEL); p(.18, .1, FZ, gold, s * (FX - .05), 1.3, FZ / 2, GOLD); p(.22, .2, FZ, gold, s * (FX - .05), 5.3, FZ / 2, GOLD); wall(.2, 4, FZ / 2, s * (FX + .2), 3, FZ / 2); for (const z of [2.4, 6.9, 11.4]) { p(.26, 5.2, .5, cream, s * (FX - .06), 2.7, z); p(.3, .4, .7, gold, s * (FX - .08), 5.05, z, GOLD); p(.2, .7, .16, '#ffdca0', s * (FX - .26), 3.4, z, PLAIN, 2.6); } }
    /* street side: doors to the outside */ for (const s of [-1, 1]) { p(7.6, 6.6, .3, teal, s * 7.2, 3.3, -.15); p(7.6, 1.25, .12, wood, s * 7.2, .62, .02, PANEL); p(7.6, .1, .18, gold, s * 7.2, 1.3, .05, GOLD); } p(6.8, 3.4, .3, teal, 0, 4.9, -.15); wall(FX, 4, .2, 0, 3, -.2); for (let k = -1; k <= 1; k++) { p(2.1, 3.1, .08, '#22303a', k * 2.24, 1.6, -.02, GOLD, .12); p(.1, 3.2, .16, gold, k * 2.24 - 1.12, 1.6, .02, GOLD); p(.05, .7, .1, gold, k * 2.24 + .8, 1.3, .08, GOLD); } p(6.9, .16, .2, gold, 0, 3.24, .03, GOLD); B.push(['exit', 0, 3.75, .12, 0, 1.2, .6, 1.3]);
    /* screen side: two ways into the hall */ for (const [x0, x1] of [[-FX, -7.6], [-4.4, 4.4], [7.6, FX]]) { const w = x1 - x0, x = (x0 + x1) / 2; p(w, 6.6, 3, teal, x, 3.3, FZ + 1.5); p(w, 1.25, .12, wood, x, .62, FZ - .04, PANEL); p(w, .1, .18, gold, x, 1.3, FZ - .06, GOLD); wall(w / 2, 4, 1.5, x, 3, FZ + 1.5); } p(FX * 2, 3.2, 3, teal, 0, 5, FZ + 1.5); for (const s of [-1, 1]) { p(3.2, .1, 3.2, '#4c1018', s * 6, -.05, FZ + 1.5, CARPET); for (const e of [-1, 1]) { p(.22, 3.4, .3, gold, s * 6 + e * 1.62, 1.7, FZ - .08, GOLD); p(.5, 3.3, .3, red, s * 6 + e * 1.34, 1.65, FZ + 1.4, VELVET); } p(3.5, .24, .3, gold, s * 6, 3.45, FZ - .08, GOLD); B.push(['hall', s * 6, 4.0, FZ - .06, PI, 3.2, .8, 1.1]); }
    /* ceiling: stepped cream and gold with a chandelier */ p(FX * 2, .3, FZ, cream, 0, 6.6, FZ / 2); [[17, 10], [12, 7], [7, 4.4]].forEach(([w, d], i) => { for (const s of [-1, 1]) { p(w, .16, .3, gold, 0, 6.38 - i * .02, FZ / 2 + s * d / 2, GOLD, .15); p(.3, .16, d, gold, s * w / 2, 6.38 - i * .02, FZ / 2, GOLD, .15); p(w - .4, .05, .12, '#ffdc9c', 0, 6.34, FZ / 2 + s * (d / 2 - .3), PLAIN, 2.4); p(.12, .05, d - .4, '#ffdc9c', s * (w / 2 - .3), 6.34, FZ / 2, PLAIN, 2.4); } });
    P.push([cyl(.05, .05, 1.2, 8), gold, 0, 6, FZ / 2, 0, 0, 0, 0, GOLD]); [[1.7, 5.1, 22], [1.15, 4.75, 16], [.6, 4.45, 9]].forEach(([R, y, n]) => { P.push([tor(R, .05, 36), gold, 0, y, FZ / 2, PI / 2, 0, 0, .2, GOLD]); for (let k = 0; k < n; k++) { const a = k / n * PI * 2; P.push([cone(.045, .34, 6), '#fff0cc', Math.cos(a) * R, y - .2, FZ / 2 + Math.sin(a) * R, PI, 0, 0, 3.2, 0], [sph(.05, 6, 5), '#ffe7b0', Math.cos(a) * R, y + .1, FZ / 2 + Math.sin(a) * R, 0, 0, 0, 5, 0]); } });
    /* tickets on the left, popcorn on the right */ for (const [s, c, id] of [[-1, teal, 'tickets'], [1, '#7c1a14', 'snacks']]) { p(1.1, 1.08, 6, c, s * 7.2, .54, 6.6, PANEL); p(1.4, .08, 6.3, '#cfc4ae', s * 7.1, 1.12, 6.6, MARBLE); p(1.16, .08, 6.05, gold, s * 7.2, .1, 6.6, GOLD); p(.1, .12, 6, '#ffd98a', s * 6.62, .96, 6.6, PLAIN, 2); wall(.62, .8, 3.1, s * 7.2, .8, 6.6); p(.3, 1.2, 5, '#0f1c20', s * (FX - .3), 3.9, 6.6, PLAIN); B.push([id, s * (FX - .46), 3.9, 6.6, s < 0 ? PI / 2 : -PI / 2, 4.6, 1.15, 1.2]); for (const z of [3.4, 9.8]) P.push([cyl(.11, .11, 1.1, 10), gold, s * 6.6, .55, z, 0, 0, 0, 0, GOLD]); }
    p(.9, 1.3, 1.1, '#b3271c', 7.3, 1.8, 5.2, GOLD); p(.92, .8, .9, '#ffdf8a', 7.3, 1.86, 5.2, PLAIN, 1.7); p(1, .22, 1.2, gold, 7.3, 2.55, 5.2, GOLD); for (let k = 0; k < 40; k++) P.push([sph(.05, 5, 4), '#ffeebb', 6.98 + r() * .6, 1.55 + r() * .2, 4.85 + r() * .7, 0, 0, 0, .5, 0]); for (let k = 0; k < 5; k++) { p(.3, .55, .34, ['#d8482e', '#2f7f8f', '#d9a441', '#5b8f4e', '#8a3f5e'][k], 7.5, 1.44, 7 + k * .42, GOLD, .25); P.push([cyl(.07, .055, .2, 10), '#f4efe2', 6.75, 1.27, 7.1 + k * .32, 0, 0, 0, .1, 0]); } p(.5, .36, .06, '#17232a', -7.0, 1.42, 5.4, GOLD, 0, -.3, 1.2); p(.02, .28, .44, '#9fe8ff', -6.86, 1.42, 5.4, PLAIN, 1.2, 0, .35);
    let q = 0; for (const s of [-1, 1]) for (const z of [4.65, 9.15]) if (true) { p(.1, 2.3, 1.6, gold, s * (FX - .06), 3.0 - .0, z + (s > 0 ? 0 : 0), GOLD); P.pop(); } for (const [x, z, a] of [[-9.3, .16, 0], [-5.4, .16, 0], [5.4, .16, 0], [9.3, .16, 0], [-3.1, FZ - .06, PI], [-1.05, FZ - .06, PI], [1.05, FZ - .06, PI], [3.1, FZ - .06, PI]]) { p(1.62, 2.4, .1, gold, x, 2.65, z + (a ? .04 : -.04), GOLD); B.push(['p' + q++ % 8, x, 2.65, z + (a ? -.03 : .03), a, 1.44, 2.16, 1]); }
    /* a round sofa under the chandelier, plants */ P.push([cyl(1.5, 1.5, .42, 28), red, 0, .26, FZ / 2, 0, 0, 0, 0, SEAT], [cyl(.55, .62, 1.05, 20), red, 0, .62, FZ / 2, 0, 0, 0, 0, SEAT], [cyl(.4, .3, .5, 14), gold, 0, 1.36, FZ / 2, 0, 0, 0, 0, GOLD]); for (let k = 0; k < 16; k++) { const a = k * 2.4, l = .5 + (k % 4) * .16; P.push([cone(.07, l, 4), k % 2 ? '#2f5a34' : '#3d6f3a', Math.cos(a) * .22, 1.6 + l / 3, FZ / 2 + Math.sin(a) * .22, Math.sin(a) * .6, 0, -Math.cos(a) * .6]); } indoor(this.RP.ColliderDesc.cylinder(.6, 1.5).setTranslation(OX, OY + .6, OZ + FZ / 2).setCollisionGroups(G.world));

    /* ---- the hall */
    const L = H1 - H0, Zc = (H0 + H1) / 2; { const g0 = new THREE.PlaneGeometry(HX * 2, 1, 1, 1); g0.rotateX(-PI / 2); for (let z = H0; z < H1; z++) { const y0 = slope(z), y1 = slope(z + 1), a = Math.atan2(y0 - y1, 1); P.push([g0, '#3d1016', 0, (y0 + y1) / 2 + .003, z + .5, a, 0, 0, 0, CARPET]); } }
    for (const s of [-1, 1]) { p(.3, 14, L, '#1a1416', s * (HX + .15), 2, Zc, VELVET); wall(.2, 8, L / 2, s * (HX + .2), 2, Zc); for (const z of [21, 27, 33, 39, 45]) { const y = slope(z); p(.4, 9.6, .8, '#3a2417', s * (HX - .1), y + 4.6, z, PANEL); p(.44, .14, 1, gold, s * (HX - .12), y + 1.2, z, GOLD); p(.44, .2, 1, gold, s * (HX - .12), y + 6.4, z, GOLD); P.push([cone(.3, .7, 12), '#ffd9a0', s * (HX - .42), y + 3.1, z, PI, 0, 0, 1.5, 0]); if (z < 44) p(1.0, .05, .08, '#ffbf70', s * 11.4, slope(z + 2) + .05, z + 2, PLAIN, 2.2); } B.push(['exit', s * (HX - .04), 3.3, 19.6, s < 0 ? PI / 2 : -PI / 2, 1, .5, 1.1]); }
    p(HX * 2, 9, .3, '#1a1416', 0, 7.7, H0 + .1, VELVET); for (const [x0, x1] of [[-HX, -7.6], [-4.4, 4.4], [7.6, HX]]) p(x1 - x0, 3.4, .3, '#241a1c', (x0 + x1) / 2, 1.6, H0 + .1, PANEL); wall(2, 4, .3, -HX + 1, 2, H0); wall(2, 4, .3, HX - 1, 2, H0); p(3, 1, .2, '#0c0a0b', 0, 6.1, H0 + .32); p(1.1, .5, .12, '#fff2d6', 0, 6.1, H0 + .42, PLAIN, 2.4);
    p(HX * 2, .3, L, '#0b0a10', 0, 8.6, Zc, STARS); for (let z = H0 + 4; z < H1; z += 6) p(HX * 2, .5, .5, '#1c1316', 0, 8.3, z, PLAIN);
    /* stage, gold frame, curtains */ p(HX * 2, .9, 4.4, '#2a1812', 0, -3.6, 48.0, PANEL); p(HX * 2, .1, .3, gold, 0, -3.14, 45.9, GOLD); wall(HX, 1.6, 2.2, 0, -3.4, 48.1); p(HX * 2, 14, .3, '#0a0809', 0, 2, H1 + .1); wall(HX, 8, .2, 0, 2, H1);
    for (const s of [-1, 1]) { p(.5, SH + 1.2, .5, gold, s * (SW / 2 + .45), SY, SZ - .3, GOLD); for (let k = 0; k < 9; k++) P.push([cyl(.19, .24, SH + 2.6, 10), '#8c1420', s * (SW / 2 + .8 + k * .27), SY + .1, SZ - .5 - (k % 2) * .2, 0, 0, 0, 0, VELVET]); } p(SW + 1.4, .5, .5, gold, 0, SY + SH / 2 + .4, SZ - .3, GOLD); for (let k = 0; k < 44; k++) P.push([cyl(.28, .22, 1.5, 8), '#8c1420', -HX + .3 + k * .59, SY + SH / 2 + 1.3 + Math.abs(Math.sin(k * .143 * PI)) * .22, SZ - .75, 0, 0, 0, 0, VELVET]); p(SW + .4, SH + .4, .1, '#020202', 0, SY, SZ + .1);

    /* seats */ this.seats = []; for (let row = 0; row < 17; row++) { const z = 21.4 + row * 1.28, y = slope(z); for (const s of [-1, 1]) for (let k = 0; k < 13; k++) this.seats.push({ x: s * (1.45 + k * .63), y, z }); for (const s of [-1, 1]) wall(4.05, .48, .16, s * 5.25, y + .48, z - .28); }
    const seat = merge([[box(.52, .13, .48), '#7c1420', 0, .42, .04, 0, 0, 0, 0, SEAT], [box(.52, .66, .12), '#7c1420', 0, .78, -.25, -.14, 0, 0, 0, SEAT], [box(.07, .5, .5), '#2a1a12', -.3, .36, 0, 0, 0, 0, 0, PANEL], [box(.08, .05, .46), '#8a5a2c', -.3, .62, .02, 0, 0, 0, 0, GOLD], [box(.4, .3, .08), '#1a1214', 0, .16, -.16]]);
    const mat = this.mat = this.material(), im = new THREE.InstancedMesh(seat, mat, this.seats.length), M = new THREE.Matrix4(); this.seats.forEach((s, i) => im.setMatrixAt(i, M.makeTranslation(s.x, s.y, s.z))); im.frustumCulled = false; const room = new THREE.Mesh(merge(P), mat), sign = boards(B, this.poster()); g.add(room, im, sign);

    /* the picture */ this.canvas = document.createElement('canvas'); this.canvas.width = 1024; this.canvas.height = 430; this.still = new THREE.CanvasTexture(this.canvas); this.still.colorSpace = THREE.NoColorSpace; this.still.generateMipmaps = false; this.still.minFilter = THREE.LinearFilter; this.slide = -1; this.slideT = 0;
    this.sm = new THREE.ShaderMaterial({ uniforms: { t: { value: this.still }, lut: { value: this.lut() }, fit: { value: new THREE.Vector4(1, 1, 0, 0) }, k: { value: 1 }, uClock: ENV.uClock, film: { value: 0 } }, vertexShader: 'varying vec2 u;void main(){u=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'varying vec2 u;uniform sampler2D t,lut;uniform vec4 fit;uniform float k,uClock,film;float h(vec2 p){return fract(sin(dot(p,vec2(12.99,78.23)))*43758.5);}void main(){vec2 q=(u-.5)/fit.xy+.5;vec3 c=vec3(0.);if(q.x>0.&&q.y>0.&&q.x<1.&&q.y<1.)c=texture2D(t,q).rgb;if(film<.5)c*=.94+.09*h(floor(gl_FragCoord.xy*.5)+floor(uClock*18.))-.05*step(.985,h(vec2(floor(uClock*12.),3.)));c=clamp(c*k,0.,1.);gl_FragColor=vec4(texture2D(lut,vec2(c.r*.998+.001,.5)).r,texture2D(lut,vec2(c.g*.998+.001,.5)).r,texture2D(lut,vec2(c.b*.998+.001,.5)).r,1.)+vec4(vec3(.0035),0.);}' }); this.sm.onBeforeCompile = () => { };
    const scr = this.scr = new THREE.Mesh(new THREE.PlaneGeometry(SW, SH), this.sm); scr.position.set(0, SY, SZ); scr.rotation.y = PI; g.add(scr);
    { /* dust in the projector beam */ const a = V().set(0, 6.1, H0 + .5), c = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([x, y]) => V().set(x * SW * .47, SY + y * SH * .47, SZ - .3)), Q = [], D = []; for (let i = 0; i < 4; i++) for (const [v, t] of [[a, 0], [c[i], 1], [c[(i + 1) % 4], 1]]) { Q.push(v.x, v.y, v.z); D.push(t); } const bg = new THREE.BufferGeometry(); bg.setAttribute('position', new THREE.Float32BufferAttribute(Q, 3)); bg.setAttribute('d', new THREE.Float32BufferAttribute(D, 1)); this.bm = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: 2, blending: THREE.AdditiveBlending, uniforms: { c: { value: new THREE.Color() }, uClock: ENV.uClock }, vertexShader: 'attribute float d;varying float v;varying vec3 w;void main(){v=d;w=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'varying float v;varying vec3 w;uniform vec3 c;uniform float uClock;void main(){float a=.5+.5*sin(w.x*3.1+uClock*.5+sin(w.y*2.3+w.z*.7+uClock*.3)*2.);gl_FragColor=vec4(c*(.010+.018*a)*pow(1.-v,1.2)*3.,1.);}' }); this.bm.onBeforeCompile = () => { }; const b = new THREE.Mesh(bg, this.bm); b.renderOrder = 8; g.add(b); }
    g.traverse(o => { o.layers.set(LAYER); }); this.px = document.createElement('canvas'); this.px.width = 16; this.px.height = 8; this.pg = this.px.getContext('2d', { willReadFrequently: true }); this.video = document.createElement('video'); Object.assign(this.video, { playsInline: true, loop: true, controls: false, preload: 'auto' }); this.video.setAttribute('playsinline', ''); this.vt = null;
  }

  // Walls, carpet and seats: painted by a dozen lamps and by the light coming off the screen
  material() {
    const L = [[0, 4.6, 7, 15, 1, .80, .52, 2.3], [-8, 3.2, 6.6, 7, 1, .78, .5, 1.2], [8, 3.2, 6.6, 7, 1, .72, .42, 1.2], [0, 3, 1, 7, .9, .8, .7, .6]]; for (const s of [-1, 1]) for (const z of [21, 27, 33, 39]) L.push([s * 11.4, slope(z) + 3.4, z, 12.5, 1, .62, .34, 2.6]); L.push([0, 7.4, 24, 20, 1, .74, .50, 1.5], [0, 6, 38, 22, 1, .74, .50, 1.4]);
    const m = this.im = new THREE.ShaderMaterial({ vertexColors: true, defines: { NL: L.length }, uniforms: { P: { value: L.map(l => new THREE.Vector4(l[0], l[1], l[2], l[3])) }, C: { value: L.map(l => new THREE.Vector3(l[4], l[5], l[6]).multiplyScalar(l[7])) }, dim: { value: 1 }, scr: { value: new THREE.Color() }, uClock: ENV.uClock }, vertexShader: 'attribute vec3 fx;varying vec3 c,p,n,f;void main(){c=color;f=fx;vec4 q=vec4(position,1.);\n#ifdef USE_INSTANCING\nq=instanceMatrix*q;\n#endif\np=q.xyz;n=normal;gl_Position=projectionMatrix*modelViewMatrix*q;}',
      fragmentShader: `varying vec3 c,p,n,f;uniform vec4 P[NL];uniform vec3 C[NL];uniform float dim,uClock;uniform vec3 scr;
float h(vec2 a){return fract(sin(dot(a,vec2(41.3,289.1)))*43758.5);}
void main(){vec3 N=normalize(n),a=c;int k=int(f.y+.5);float gl=0.;vec3 V=normalize(cameraPosition-vec3(${OX.toFixed(1)},${OY.toFixed(1)},${OZ.toFixed(1)})-p);
if(k==1){vec2 q=p.xz/1.1;q.x+=.5*mod(floor(q.y),2.);vec2 e=vec2(fract(q.x)-.5,fract(q.y));float r=length(e*vec2(1.,1.))*1.05;float fan=step(r,.98)*step(.5,fract(r*4.));float ray=step(.86,cos(atan(e.x,e.y)*9.));a=mix(a,a*1.9+vec3(.05,.03,.005),fan*.5);a=mix(a,vec3(.55,.36,.12)*.55,ray*step(r,.9)*step(.25,r)*.8);a*=.82+.3*h(floor(p.xz*60.));}
else if(k==2){float w=abs(N.x)>.7?p.z:p.x;float s=sin(w*9.+sin(w*2.7)*1.3);a*=.55+.45*s*s+.1*h(vec2(floor(w*70.),floor(p.y*70.)));N=normalize(N+vec3(abs(N.x)>.7?0.:cos(w*9.)*.5,0.,abs(N.x)>.7?cos(w*9.)*.5:0.));}
else if(k==3)gl=.9;else if(k==4){float v=h(floor(p.xz*1.6));a*=.86+.2*v;gl=.35;}
else if(k==5){float w=abs(N.x)>.7?p.z:p.x;vec2 q=vec2(fract(w/.92),p.y);float ed=smoothstep(.0,.03,q.x)*smoothstep(1.,.97,q.x);a*=mix(.45,1.,ed)*(.8+.3*sin(p.y*46.+sin(w*4.)*3.)*.5+.1);gl=.18;}
else if(k==6){float v=.75+.25*sin(p.x*62.);a*=v*(.75+.5*max(N.y,0.));}
else if(k==7){vec2 q=p.xz*2.2;vec2 id=floor(q);float s=h(id);vec2 e=fract(q)-.5-(vec2(h(id+3.),h(id+7.))-.5)*.6;a+=vec3(1.,.9,.75)*step(.86,s)*smoothstep(.07,.0,length(e))*2.2*(.6+.4*sin(uClock*(.6+s*2.)+s*40.))*max(dim,.22);}
vec3 l=(p.z<16.?vec3(.05,.047,.054):vec3(.085,.066,.062))*mix(.35,1.,p.z<16.?1.:dim),sp=vec3(0.);for(int i=0;i<NL;i++){vec3 d=P[i].xyz-p;float D=dot(d,d),r=P[i].w;float at=max(0.,1.-D/(r*r));at*=at;d*=inversesqrt(D+1e-4);vec3 cc=C[i]*at*(i<4?(p.z<16.5?1.:.12):(p.z<15.?0.:dim));l+=cc*(max(dot(N,d),0.)*.82+.18);if(gl>0.)sp+=cc*pow(max(dot(N,normalize(d+V)),0.),40.)*gl*3.;}
if(p.z>16.5){vec3 d=vec3(clamp(p.x,-8.,8.),${SY.toFixed(1)}+clamp(p.y-${SY.toFixed(1)},-3.,3.),${SZ.toFixed(1)})-p;float D=dot(d,d);d*=inversesqrt(D+.01);l+=scr*(max(dot(N,d),0.)*.85+.06)*max(-d.z*-1.,.05)*95./(D+95.);}
gl_FragColor=vec4(a*l+sp+c*f.x*mix(.55,1.,p.z<16.?1.:dim),1.);}` }); m.onBeforeCompile = () => { }; return m;
  }
  poster() { const m = new THREE.ShaderMaterial({ uniforms: { t: { value: this.tex }, dim: { value: 1 } }, vertexShader: 'attribute float glow;varying float g;varying vec2 u;void main(){u=uv;g=glow;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'varying float g;varying vec2 u;uniform sampler2D t;void main(){vec3 c=texture2D(t,u).rgb;gl_FragColor=vec4(c*g*1.05,1.);}' }); m.onBeforeCompile = () => { }; return m; }
  // The game's film-like colour curve would wash out a video, so the picture is sent through the curve's inverse first
  lut() {
    const E = .9, F = L => { let c = L * E / .6; c = (c * (c + .0245786) - .000090537) / (c * (.983729 * c + .4329510) + .238081); c = clamp(c); c = c + (c * c * (3 - 2 * c) - c) * .32; return c <= .0031308 ? c * 12.92 : 1.055 * c ** (1 / 2.4) - .055; };
    const n = 256, d = new Float32Array(n); for (let i = 0; i < n; i++) { const want = i / (n - 1) * .93; let a = 0, b = 6; for (let k = 0; k < 30; k++) { const m = (a + b) / 2; if (F(m) < want) a = m; else b = m; } d[i] = a; } const t = new THREE.DataTexture(d, n, 1, THREE.RedFormat, THREE.FloatType); t.minFilter = t.magFilter = this.R.getContext().getExtension('OES_texture_float_linear') ? THREE.LinearFilter : THREE.NearestFilter; t.needsUpdate = true; this.expo = E; return t;
  }

  /* ---------- going in and out ---------- */
  enter(hero) {
    if (!this.built) this.build(); this.on = true; for(const c of this.indoorWalls)c.setEnabled(true); this.g.visible = true; this.visitor = hero; hero.hallBounds = [OX - HX, OX + HX]; hero.place(OX, OZ + 1.4, 0); this.kept = this.post.scale; this.post.setScale(Math.min(.85, this.kept || .66)); this.post.cut = 1; const P = this.people, have = P.names.filter(n => P.av[n] && !/Child|Police|Chef|Construction|Male_Adult_20/.test(n)); this.crowd = [];
    const add = (n, x, z, yaw, clip, y) => { const p = P.add(n, OX + x, OY + (y ?? this.floor(x, z) - OY), OZ + z, yaw, { clip }); p.noBlob = true; this.crowd.push(p); return p; };
    if (have.length) {
      // Keep aisle seats open around the automatic ticket seat.
      const r = rng(have.length + 3);
      const free = this.seats.filter(s => Math.abs(s.x) > 2 || (Math.abs(s.z - 33.4) > 2 && r() > .55));
      const target = {low: 184, medium: 266, high: 326}[P.q.name] || 184;
      for (let k = 0; k < target && free.length; k++) {
        const i = Math.floor(r() * free.length), s = free[i];
        free[i] = free[free.length - 1]; free.pop();
        s.taken = 1;
        add(have[k % have.length], s.x, s.z + .02, 0, 'sit', s.y - .02);
      }
      add(have[0], -8.4, 6, PI / 2, 'idle'); add(have[1 % have.length], 8.4, 6.8, -PI / 2, 'idle'); add(have[2 % have.length], 5.6, 6.2, PI / 2, 'talk'); add(have[3 % have.length], -2.6, 10.4, 2.2, 'listen'); add(have[4 % have.length], -1.7, 11.1, -1, 'talk'); }
    const visit = this.crowd; this.stars = [['Cast_Ambrose', 3.4, 3.6, -2.4, 'look'], ['Cast_Odette', -3.6, 3.4, 2.2, 'talk']]; for (const [n, x, z, a, c] of this.stars) P.need(n).then(A => { if (A && this.on && visit === this.crowd) { const p = add(n, x, z, a, c); this.cast.push({ id: n, p }); } });
  }
  leave() { this.on = false; for(const c of this.indoorWalls||[])c.setEnabled(false); if (this.visitor) { if (this.seat) this.visitor.p.hide = false; this.visitor.hallBounds = null; this.visitor = null; } if (this.cw !== undefined) { ENV.uCityR.value.w = this.cw; this.cw = undefined; } this.g.visible = false; for (const p of this.crowd) this.people.remove(p); for (const s of this.seats) s.taken = 0; this.crowd = []; this.cast = []; this.seat = null; this.fill = false; this.stop(); this.post.setScale(this.kept || .66); this.post.cut = 1; this.post.f.u.bloom.value = .34; this.post.still = null; }
  sit(hero) { const x = hero.pos.x - OX, z = hero.pos.z - OZ; let b = null, bd = 1e9; for (const s of this.seats) { if (s.taken) continue; const d = Math.hypot(s.x - x, s.z - z); if (d < bd) { bd = d; b = s; } } if (!b || bd > 2.6) return false; this.seat = b; b.taken = 2; this.back = [hero.pos.x, hero.pos.z]; hero.p.hide = true; return true; }
  stand(hero) { const s = this.seat; if (!s) return; s.taken = 0; this.seat = null; this.fill = false; hero.place(this.back[0], this.back[1], 0); hero.p.hide = false; }
  // What can be done from here?
  offer(hero) {
    const x = hero.pos.x - OX, z = hero.pos.z - OZ; if (this.seat) return { id: 'stand', text: 'Stand up' }; if (z < 2.2 && Math.abs(x) < 3.6) return { id: 'out', text: 'Go outside' }; if (!this.film && Math.abs(x + 6.2) < 1.3 && Math.abs(z - 6.6) < 3.4) return { id: 'film', text: `Buy a ticket, $${TICKET}` };
    for (const c of this.cast) if (Math.hypot(c.p.x - hero.pos.x, c.p.z - hero.pos.z) < 1.9) return { id: 'talk', who: c.id, text: 'Talk' }; if (z > 20 && this.seats.some(s => !s.taken && Math.hypot(s.x - x, s.z - z) < 1.5)) return { id: 'sit', text: 'Take a seat' }; return null;
  }

  /* ---------- showing a film ---------- */
  // Resolves once the first picture is there. Rejects if this browser cannot play the file.
  load(file) { if (!this.built) this.build(); const v = this.video; if (this.url) URL.revokeObjectURL(this.url); this.url = URL.createObjectURL(file); this.film = null; return new Promise((ok, no) => { const done = f => { clearTimeout(t); v.onloadeddata = v.onerror = null; f(); }, t = setTimeout(() => done(() => no(Error('slow'))), 20000); v.onloadeddata = () => done(() => v.videoWidth ? ok({ name: file.name, w: v.videoWidth, h: v.videoHeight, s: v.duration }) : no(Error('sound only'))); v.onerror = () => done(() => no(Error('format'))); v.src = this.url; v.load(); }); }
  play(info) { const v = this.video; this.film = info; if (this.vt) this.vt.dispose(); const t = this.vt = new THREE.VideoTexture(v); t.colorSpace = THREE.NoColorSpace; t.generateMipmaps = false; t.minFilter = t.magFilter = THREE.LinearFilter; const u = this.sm.uniforms; u.t.value = t; u.film.value = 1; const a = info.w / info.h, s = SW / SH; u.fit.value.set(a > s ? 1 : a / s, a > s ? s / a : 1, 0, 0); v.currentTime = 0; v.muted = false; return v.play(); }
  stop() { if (!this.built) return; const v = this.video; v.pause(); this.was = false; this.film = null; this.vt?.dispose(); this.vt = null; const u = this.sm.uniforms; u.t.value = this.still; u.film.value = 0; u.fit.value.set(1, 1, 0, 0); if (this.url) { URL.revokeObjectURL(this.url); this.url = null; v.removeAttribute('src'); v.load(); } }
  pause(on) { if (!this.film) return; if (on) { this.was = !this.video.paused; this.video.pause(); } else if (this.was) this.video.play().catch(() => 0); }

  // House programme between films: a card, the coming attractions, and how to book the screen
  card() {
    const n = this.slide = (this.slide + 1) % 6, g = this.canvas.getContext('2d'), W = 1024, H = 430, F = '"League Gothic","Arial Narrow",sans-serif', T = (t, x, y, s, c, a = 'center') => { g.font = `400 ${s}px ${F}`; g.fillStyle = c; g.textAlign = a; g.textBaseline = 'middle'; g.fillText(t, x, y); }; g.fillStyle = '#0a1418'; g.fillRect(0, 0, W, H);
    const img = posters.c; if (n === 0) { const a = g.createRadialGradient(W / 2, H / 2, 20, W / 2, H / 2, 560); a.addColorStop(0, '#c9211a'); a.addColorStop(1, '#3a0a0c'); g.fillStyle = a; g.fillRect(0, 0, W, H); T('THE MERIDIAN', W / 2, 176, 190, '#fff0cf'); T('Halcyon Bay, since 1931', W / 2, 312, 58, '#ffcf72'); }
    else if (n === 5) { T('THIS SCREEN IS FOR HIRE', W / 2, 120, 118, '#fff0cf'); T('Buy a ticket at the counter for $100', W / 2, 232, 64, '#ffcf72'); T('and show a film of your own', W / 2, 306, 64, '#ffcf72'); }
    else { const k = (n * 3 + (this.lap = (this.lap || 0) + 1)) % 8; g.fillStyle = ['#122a33', '#3a1a12', '#10201f', '#120f2a', '#3a1626'][k % 5]; g.fillRect(0, 0, W, H); if (img) { g.drawImage(img, k * 256, 0, 256, 384, 96, 26, 252, 378); } T('Coming to the Meridian', 410, 116, 48, '#ffcf72', 'left'); const L = FILM_NAMES[k].length > 18 ? [FILM_NAMES[k].split(' ').slice(0, 2).join(' '), FILM_NAMES[k].split(' ').slice(2).join(' ')] : [FILM_NAMES[k]]; L.forEach((t, i) => T(t, 410, L.length > 1 ? 200 + i * 104 : 226, L.length > 1 ? 108 : 132, '#fff0cf', 'left')); T('Friday', 410, 366, 48, '#d9e2e0', 'left'); } this.still.needsUpdate = true;
  }

  /* ---------- every frame while inside ---------- */
  update(dt, cam, hero, sky, playing) {
    const v = this.video, z = cam.position.z - OZ, inHall = smooth(14, 19, z), film = this.film && !v.paused; this.dim = damp(this.dim, this.film ? .07 : this.seat ? .55 : 1, 1.3, dt); if (!this.film && (this.slideT -= dt) < 0) { this.slideT = 6.5; this.card(); this.probe(this.canvas); }
    if (this.film) { if ((this.pt = (this.pt || 0) - dt) < 0) { this.pt = .12; this.probe(v); } const near = this.fill ? 1 : clamp(.12 + inHall * .88); if (Math.abs((this.vol ?? 1) * near - v.volume) > .01) v.volume = clamp((this.vol ?? 1) * near); }
    this.glow.lerp(this.aim ??= new THREE.Color(.3, .3, .3), Math.min(1, dt * 14)); const u = this.im.uniforms; u.dim.value = this.dim; u.scr.value.copy(this.glow).multiplyScalar(this.film ? 1.5 : .9); this.bm.uniforms.c.value.copy(this.glow).multiplyScalar(this.film ? 1 : .55);
    /* the people inside are lit by the same lamps */ const s = this.sun, h = this.hemi, q = inHall; const D = this._d ??= V(); if (q > .5) D.set(0, 26, 100); else D.set(-40, 90, -34); s.position.copy(s.target.position).add(D); if (q > .5) { s.color.copy(this.glow); s.intensity = (this.film ? 2.2 : 1.3) * (q * 2 - 1); } else { s.color.setRGB(1, .84, .62); s.intensity = 2.2 * (1 - q * 2); } ENV.uSun.value.copy(D).normalize(); ENV.uSunC.value.set(s.color.r, s.color.g, s.color.b).multiplyScalar(s.intensity); h.color.setRGB(1, .78, .56); h.intensity = (1 - q) * 2.6 + q * (.14 + 1.7 * this.dim); ENV.uAmb.value.set(.42, .36, .28).multiplyScalar(.2 + this.dim); this.cw ??= ENV.uCityR.value.w; ENV.uCityR.value.w = 0; ENV.uRain.value = 0; ENV.uWet.value = 0; ENV.uPud.value = 0; this.scene.fog.density = 0; this.scene.environmentIntensity = .10 + .25 * this.dim + (1 - q) * .6; sky.exposure = this.expo; const f = this.post.f.u; f.expo.value = this.expo; f.bloom.value = .05; f.wetl.value = 0; f.blur.value = 0;
    this.post.still = this.scr; // tells the picture rebuild not to blend a moving film with its own past
  }
  probe(src) { try { this.pg.drawImage(src, 0, 0, 16, 8); const d = this.pg.getImageData(0, 0, 16, 8).data; let r = 0, g = 0, b = 0; for (let i = 0; i < d.length; i += 4) { r += (d[i] / 255) ** 2.2; g += (d[i + 1] / 255) ** 2.2; b += (d[i + 2] / 255) ** 2.2; } const n = d.length / 4; (this.aim ??= new THREE.Color()).setRGB(r / n + .015, g / n + .015, b / n + .018); } catch { } }
  // Seated: look at the screen from the player's own seat. Filling the view moves to the middle, so the picture stands square.
  view(cam, S, rdt, lens) {
    const s = this.seat, y = OY + s.y + 1.22, dz = SZ - s.z, k = this.sq = damp(this.sq || 0, this.fill ? 1 : 0, 5, rdt), a = this.film ? this.film.w / this.film.h : SW / SH, w = Math.min(SW, SH * a), h = Math.min(SH, SW / a), c = Math.cos(S.cp), L = this._l ??= V(); cam.position.set(OX + s.x * (1 - k), y + (OY + SY - y) * k, OZ + s.z - .05); L.set(cam.position.x + Math.sin(S.cy) * c * dz, cam.position.y + Math.sin(S.cp) * dz, cam.position.z + Math.cos(S.cy) * c * dz); if (k > 0) L.lerp(this._m ??= V().set(OX, OY + SY, OZ + SZ), k); cam.up.set(0, 1, 0); cam.lookAt(L);
    const full = 2 * Math.atan(Math.max(h / 2, w / 2 / cam.aspect) * 1.03 / dz) * 180 / PI; cam.fov = lens(58) * (1 - k) + full * k; S.fov = 58; cam.updateProjectionMatrix();
  }
}
