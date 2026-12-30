// Light that has already touched something. A shady pavement is lit by the sky, but also by the sunny wall across the road,
// by the road in front of it and by the leaves overhead. This file keeps a picture of all that light in space: two boxes of 64 by 64
// places that travel with the viewer, one with a place every 4 meters and one with a place every 16, each at ten heights above the
// ground, and for every place how much light arrives from six directions. Rays are sent out from a few of these places in every
// frame through a height picture of the whole map; what they hit is lit by the sun, by the lamps and by the same picture of light,
// so light goes on from wall to wall. Every surface in the game then reads it with three lookups (see giAt in env.js).
import * as THREE from 'three';
import { ENV, CY, GI_LAYERS } from './env.js';
import { Indoor } from './indoor.js';
import { MAP } from './sunmap.js';
import { WALL, AV, ST, SPECIAL, blockRect } from './citygen.js';
import { smooth, lerp } from './lib.js';
import { WATER } from './dims.js';
const { X0, Z0, W, H, C } = MAP, NC = 64, NS = 10, RN = 32, SETS = 4, LAY = GI_LAYERS, CELLS = [4, 16], high = i => 2.2 * (1.62 ** i - 1) + .6;
const quad = () => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3)); return g; };
/* 128 directions spread evenly over the sphere, used in four turns of 32 */
const DIR = (() => { const n = RN * SETS, o = [...Array(SETS)].map(() => []); for (let i = 0; i < n; i++) { const y = 1 - (2 * i + 1) / n, r = Math.sqrt(1 - y * y), a = i * 2.39996323 + .37; o[i % SETS].push(new THREE.Vector3(Math.cos(a) * r, y, Math.sin(a) * r)); } return o; })();
/* What stands on the map: ground and houses (first value), and what hangs over it: leaves and railway decks (bottom, top, how dense) */
function solids(map, { flora, rails, occ }) {
  const n = W * H, s = Float32Array.from(map.gr), b = new Float32Array(n), t = new Float32Array(n), a = new Float32Array(n), roof = new Uint8Array(n);
  for (const [x0, z0, x1, z1, top] of occ) { const i0 = Math.max(0, Math.round((x0 - X0) / C)), i1 = Math.min(W, Math.round((x1 - X0) / C)), j0 = Math.max(0, Math.round((z0 - Z0) / C)), j1 = Math.min(H, Math.round((z1 - Z0) / C)); for (let j = j0; j < j1; j++) for (let i = i0; i < i1; i++) { const k = j * W + i; if (top > s[k]) s[k] = top; roof[k] = 1; } }
  const disc = (x, z, r, f) => { const i0 = Math.max(0, Math.floor((x - r - X0) / C)), i1 = Math.min(W - 1, Math.floor((x + r - X0) / C)), j0 = Math.max(0, Math.floor((z - r - Z0) / C)), j1 = Math.min(H - 1, Math.floor((z + r - Z0) / C)); for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const dx = X0 + (i + .5) * C - x, dz = Z0 + (j + .5) * C - z, d = Math.hypot(dx, dz); if (d < r + 1.6) f(j * W + i, Math.min(1, (r + 2 - d) / 4)); } };
  for (const p of flora.P) { if (p.H < 4) continue; const m = flora.trees[flora.names[p.t]], r = Math.max(1.5, (m?.hw || .2) * p.H * .86), lo = p.y + p.H * .26, hi = p.y + p.H * .92; disc(p.x, p.z, r, (k, w) => { const d = .055 * w; if (a[k]) { b[k] = Math.min(b[k], lo); t[k] = Math.max(t[k], hi); } else { b[k] = lo; t[k] = hi; } a[k] = Math.min(.085, a[k] + d); }); }
  for (const l in rails) { const p = rails[l]; for (let i = 0; i < p.n; i++) disc(p.X[i], p.Z[i], 3.6, (k, w) => { if (w < .4 || s[k] > p.Y[i] - 3) return; if (a[k] < .5) { b[k] = p.Y[i] - 2.4; t[k] = p.Y[i] + .4; } a[k] = Math.max(a[k], .9); }); }
  const d = new Uint16Array(n * 4), hf = THREE.DataUtils.toHalfFloat; for (let k = 0; k < n; k++) { d[k * 4] = hf(s[k]); d[k * 4 + 1] = hf(b[k] * a[k]); d[k * 4 + 2] = hf(t[k] * a[k]); d[k * 4 + 3] = hf(a[k]); }
  const x = new THREE.DataTexture(d, W, H, THREE.RGBAFormat, THREE.HalfFloatType); x.magFilter = THREE.LinearFilter; x.minFilter = THREE.LinearMipmapLinearFilter; x.generateMipmaps = true; x.needsUpdate = true; x.onUpdate = () => { x.image = { data: null, width: W, height: H }; x.onUpdate = null; }; return { x, roof };
}
/* The colour of the ground and the roofs (lower half) and of the walls (upper half), as square roots so that dark tones keep their steps */
function colours(world, map, roof) {
  const d = new Uint8Array(W * H * 8), put = (k, c, a = 0) => { for (let i = 0; i < 3; i++) d[k * 4 + i] = Math.round(Math.sqrt(Math.min(1, Math.max(0, c[i]))) * 255); d[k * 4 + 3] = Math.round(a * 255); }, mix = (a, b, t) => [0, 1, 2].map(i => lerp(a[i], b[i], t)), g = map.gr;
  const green = ['park', 'garden'].map(k => SPECIAL[k]).filter(Boolean).map(([i, j]) => blockRect(i, j));
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
    const k = j * W + i, x = X0 + (i + .5) * C, z = Z0 + (j + .5) * C; let c;
    if (x < 1012) {
      const y = world.grid(world.H, x, z), F = Math.max(0, world.grid(world.F, x, z)), D = world.grid(world.D, x, z), gx = g[k + (i < W - 1 ? 1 : 0)] - g[k - (i ? 1 : 0)], gz = g[k + (j < H - 1 ? W : 0)] - g[k - (j ? W : 0)], sl = 1 - 1 / Math.hypot(1, gx / 8, gz / 8);
      c = mix([.105, .118, .040], [.088, .066, .042], smooth(.15, .7, F)); c = mix(c, [.27, .25, .225], smooth(.16, .34, sl)); if (D < 5.6) c = [.085, .083, .080]; c = mix(c, [.80, .84, .90], smooth(250, 320, y) * smooth(.62, .42, sl)); c = mix(c, [.27, .235, .165], smooth(WATER + 1.4, WATER, y)); if (y < WATER - .3) c = [.022, .046, .050];
    } else if (x > 2166) c = x > 2420 ? [.03, .075, .09] : [.56, .48, .36];
    else { const rx = AV.some(a => Math.abs(x - a.c) < a.h), rz = ST.some(a => Math.abs(z - a.c) < a.h); c = rx || rz ? [.105, .102, .098] : green.some(r => x > r.x0 + 5 && x < r.x1 - 5 && z > r.z0 + 5 && z < r.z1 - 5) ? [.095, .118, .040] : Math.abs(z) > 640 ? [.12, .125, .07] : [.27, .26, .24]; }
    if (roof[k]) c = [.24, .235, .23]; put(k, c);
  }
  const w = WALL, m = w.W * w.H, q = w.d || new Float32Array(m * 5), at = (i, j) => (j * w.W + i) * 5; let miss = [];
  for (let k = 0; k < m; k++) if (q[k * 5 + 4] > 0) { const s = 1 / q[k * 5 + 4]; for (let c = 0; c < 4; c++) q[k * 5 + c] *= s; q[k * 5 + 4] = 1; }
  for (let t = 0; t < 3; t++) { const add = []; for (let j = 1; j < w.H - 1; j++) for (let i = 1; i < w.W - 1; i++) { const o = at(i, j); if (q[o + 4]) continue; for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const p = at(i + a, j + b); if (q[p + 4]) { add.push([o, p]); break; } } } for (const [o, p] of add) for (let c = 0; c < 5; c++) q[o + c] = q[p + c]; }
  const off = Math.round((w.X - X0) / C); for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) { const k = (j + H) * W + i, x = i - off; let c = [.38, .33, .27], a = .2; if (x >= 0 && x < w.W) { const o = at(x, j); if (q[o + 4]) { c = [q[o], q[o + 1], q[o + 2]]; a = q[o + 3]; } } put(k, c, a); } w.d = null;
  const x = new THREE.DataTexture(d, W, H * 2, THREE.RGBAFormat, THREE.UnsignedByteType); x.minFilter = x.magFilter = THREE.LinearFilter; x.needsUpdate = true; x.onUpdate = () => { x.image = { data: null, width: W, height: H * 2 }; x.onUpdate = null; }; return x;
}
const VS = 'void main(){gl_Position=vec4(position.xy,0.,1.);}';
export class Bounce {
  constructor(R, sky, map, o) {
    this.R = R; this.sky = sky; this.map = map; this.on = true; this.n = o.n || 2; this.it = 0; this.set = 0; this.org = [...Array(NS * 2)].map(() => null); this.mid = [0, 0]; this.cam = new THREE.Camera(); this.sun = new THREE.Vector3(); this.hurry = 0;
    const { x, roof } = solids(map, o); this.sol = x; this.col = colours(o.world, map, roof); map.mirror(this.sol, this.col);
    const v = this.vol = new THREE.Data3DTexture(new Uint16Array(NC * NC * LAY * 4), NC, NC, LAY); v.format = THREE.RGBAFormat; v.type = THREE.HalfFloatType; v.minFilter = v.magFilter = THREE.LinearFilter; v.wrapS = v.wrapT = THREE.RepeatWrapping; v.generateMipmaps = false; v.unpackAlignment = 4; v.needsUpdate = true; ENV.uGI.value = v; R.initTexture(v); v.image = { data: null, width: NC, height: NC, depth: LAY };
    const rt = (w, h, l) => new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, format: THREE.RGBAFormat, depthBuffer: false, minFilter: l || THREE.NearestFilter, magFilter: l || THREE.NearestFilter, generateMipmaps: false });
    this.tP = rt(NC, NC); this.tR = rt(NC * 8, NC * 4); this.tO = rt(NC * 6, NC);
    const u = this.u = { tS: { value: this.sol }, tC: { value: this.col }, tP: { value: this.tP.texture }, tR: { value: this.tR.texture }, tE: { value: sky.em.rt.texture }, uD: { value: DIR[0] }, uQ: { value: new THREE.Vector4() }, o0: { value: new THREE.Vector2() }, o1: { value: new THREE.Vector2(1e6, 1e6) }, lay: { value: 0 }, al: { value: 1 } };
    const mat = fs => { const m = new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, blending: THREE.NoBlending, uniforms: { ...u, ...ENV }, vertexShader: VS, fragmentShader: `#define OUTDOOR\n#include <common>\nuniform highp sampler2D tS,tP,tR;uniform sampler2D tC;uniform highp samplerCube tE;uniform vec3 uD[${RN}];uniform vec4 uQ;uniform vec2 o0,o1;uniform float lay,al;vec4 sol(vec2 x,float l){return textureLod(tS,(x-uShP.xy)*uShP.zw,l);}ivec2 cellOf(ivec2 t){ivec2 o=ivec2(o0);return o+((t-o)&63);}\n` + fs }); m.onBeforeCompile = () => { }; return new THREE.Mesh(quad(), m); };
    /* 1. where the rays start: in the middle of the cell, or beside the wall if the middle is inside a house */
    this.mP = mat(`void main(){ivec2 t=ivec2(gl_FragCoord.xy);vec2 x=(vec2(cellOf(t))+.5)*uQ.x;float l=log2(uQ.x*.25),g=texture(uShM,(x-uShP.xy)*uShP.zw).b,s=sol(x,l).r;vec4 r=vec4(x.x,g+uQ.y,x.y,1.);
if(s>r.y-.25&&s-g>1.2){r.w=0.;float best=1e9;for(int i=0;i<16;i++){float a=float(i&7)*.7854,k=i<8?1.:2.;vec2 q=x+vec2(cos(a),sin(a))*uQ.x*k*((i&1)==1?1.2:1.);float g2=textureLod(uShM,(q-uShP.xy)*uShP.zw,0.).b,s2=sol(q,l).r;if(s2<g2+uQ.y-.2&&k*2.+s2*.01<best){best=k*2.+s2*.01;r=vec4(q.x,g2+uQ.y,q.y,1.);}}if(r.w<.5){r.y=s+1.;}}gl_FragColor=r;}`);
    /* 2. the rays themselves: each step half as long again as the one before, through ever coarser pictures of the map */
    this.mR = mat(`
vec3 lit(vec3 q,vec3 n){vec3 cL;float w,s=sunSky(q,n).x*cloudShade(q.xz);vec4 g=giAt(q,n,.5,w);return uSunC*max(dot(n,uSun),0.)*s+mix(uAmb*1.6,g.rgb,w)+cityLight(q,n,cL);}
void main(){ivec2 f=ivec2(gl_FragCoord.xy),t=f&63;int r=(f.x>>6)+(f.y>>6)*8;vec4 P=texelFetch(tP,t,0);vec3 d=uD[r],p=P.xyz;float ch=max(length(d.xz),.02);
float T=1.,s=uQ.z,s0=0.,hw=0.,cw=0.,sl=0.,wl=0.,h0=sol(p.xz,0.).r,yp=p.y;vec3 hq=p,cq=vec3(0.);
for(int i=0;i<13;i++){float ds=s-s0;vec3 q=p+d*s;vec4 m=sol(q.xz,max(log2(ds*.32),0.));
if(m.a>.004){float b=m.g/m.a,c=m.b/m.a,lo=min(yp,q.y)-.4,hi=max(yp,q.y)+.4,fr=clamp((min(hi,c)-max(lo,b))/(hi-lo),0.,1.),op=T*(1.-exp(-m.a*1.15*fr*ds));cw+=op;cq+=q*op;sl+=op*step(.4,m.a);T-=op;}
float k=clamp((m.r-q.y)/max(.5,ds*.22),0.,1.);if(k>.01){float a=T*k;if(a>hw){hw=a;float u=clamp((yp-h0)/max((yp-h0)-(q.y-m.r),.01),0.,1.);hq=p+d*mix(s0,s,u);wl=smoothstep(.7,1.7,(m.r-h0)/max(ch*ds,.6));}T-=a;}
if(T<.03)break;yp=q.y;h0=m.r;s0=s;s*=1.5;}
vec2 g0=(p.xz-uShP.xy)*uShP.zw;if(d.y<-.02&&T>.03){float g=texture(uShM,g0).b,l=(p.y-g)/-d.y;if(T>hw){hq=p+d*l;wl=0.;hw=T;}T=0.;}
/* the sky, as seen from here */ vec3 L=min(textureLod(tE,d,0.).rgb,vec3(7.))*T;/* what comes through leaves is green */L*=mix(vec3(1.),vec3(.93,1.05,.62),min(cw*1.5,1.)*(1.-sl/max(cw,.001)));float ha=max(1.-T-cw,0.);
if(ha>.004){bool wall=wl>.5&&hq.x>1008.;vec3 n=wall?(abs(d.x)>abs(d.z)?vec3(-sign(d.x),0.,0.):vec3(0.,0.,-sign(d.z))):vec3(0.,1.,0.);vec2 x=hq.xz+(wall?d.xz/ch*3.:vec2(0.)),c=(x-uShP.xy)*uShP.zw;vec4 a=textureLod(tC,vec2(c.x,c.y*.5+(wall?.5:0.)),0.);a.rgb*=a.rgb;vec3 q=hq+n*.4,e=a.rgb*.3183*lit(q,n);
if(wall){/* glass gives back the sky of the other side, and at night the rooms behind it */ vec3 m=reflect(d,n);m.y=max(m.y,.04);e+=a.a*.16*min(textureLod(tE,normalize(m),0.).rgb,vec3(3.))*smoothstep(-20.,30.,q.y-sol(q.xz-d.xz/ch*24.,2.).r);e+=vec3(1.,.70,.40)*uNight*a.a*mix(.050,.34,smoothstep(5.4,3.6,q.y-${CY.toFixed(1)}));}
L+=ha*e;}
if(cw>.004){cq/=cw;sl/=cw;float w,sv=sunSky(cq+vec3(0.,4.,0.),vec3(0.,1.,0.)).x*cloudShade(cq.xz);vec4 g=giAt(cq,-d,.5,w);vec3 am=mix(uAmb*1.4,g.rgb,w),e=mix(vec3(.085,.135,.032)*.3183*(uSunC*sv*(.30+.25*max(dot(d,uSun),0.))+am),vec3(.26,.255,.25)*.3183*(am+uSunC*sv*max(-d.y,0.)*max(uSun.y,0.)),step(.5,sl));L+=cw*e;}
if(P.w<.5)L*=.12;if(any(isnan(L))||any(isinf(L)))L=vec3(0.);gl_FragColor=vec4(L,P.w<.5?.1:T);}`);
    /* 3. from 32 rays to six directions, blended into what was there */
    this.mO = mat(`void main(){ivec2 f=ivec2(gl_FragCoord.xy),t=ivec2(f.x&63,f.y);int b=f.x>>6;vec3 ax=b==0?vec3(1.,0.,0.):b==1?vec3(-1.,0.,0.):b==2?vec3(0.,1.,0.):b==3?vec3(0.,-1.,0.):b==4?vec3(0.,0.,1.):vec3(0.,0.,-1.);vec4 s=vec4(0.);float w=0.;for(int i=0;i<${RN};i++){float c=dot(uD[i],ax);if(c>0.){s+=texelFetch(tR,t+ivec2((i&7)*64,(i>>3)*64),0)*c;w+=c;}}s/=w;s.rgb*=3.14159;ivec2 c=cellOf(t)-ivec2(o1);bool old=c.x>=0&&c.y>=0&&c.x<64&&c.y<64;gl_FragColor=mix(texelFetch(uGI,ivec3(t,int(lay)+b*${NS}),0),s,old?al:1.);}`);
  }
  pass(m, t) { this.R.setRenderTarget(t); this.R.render(m, this.cam); }
  /* one height of one of the two boxes */
  /* six squares go into six layers. (copyTexSubImage3D would do the same, but costs fifty times as much on some machines.) */
  store(lay, step) { const R = this.R, gl = R.getContext(), a = R.properties.get(this.tO).__webglFramebuffer, w = R.properties.get(this.vol).__webglTexture, d = this.fb ??= gl.createFramebuffer(); gl.bindFramebuffer(gl.READ_FRAMEBUFFER, a); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, d); for (let b = 0; b < 6; b++) { gl.framebufferTextureLayer(gl.DRAW_FRAMEBUFFER, gl.COLOR_ATTACHMENT0, w, 0, lay + b * step); gl.blitFramebuffer(b * NC, 0, b * NC + NC, NC, 0, 0, NC, NC, gl.COLOR_BUFFER_BIT, gl.NEAREST); } gl.bindFramebuffer(gl.FRAMEBUFFER, a); }
  /* a house has been opened, or closed again */ room(r, P, shell, o) { if (!r) { if (this.in) { this.in.clear(); this.in.key = null; } return; } this.quad ??= quad(); (this.in ??= new Indoor(this)).set(r, P, shell, o); this.in.key = o?.key || r; }
  slice(j, al) {
    const R = this.R, u = this.u, k = j < NS ? 0 : 1, i = j % NS, c = CELLS[k], o = [Math.floor(this.mid[0] / c) - 32, Math.floor(this.mid[1] / c) - 32], p = this.org[j]; u.uQ.value.set(c, high(i), Math.max(1.6, Math.min(c * .55, 4)), k); u.o0.value.set(...o); u.o1.value.set(...(p || [1e6, 1e6])); u.lay.value = i + k * NS * 6; u.al.value = al; this.org[j] = o;
    this.pass(this.mP, this.tP); this.pass(this.mR, this.tR); this.pass(this.mO, this.tO); this.store(u.lay.value, NS);
  }
  turn() { this.set = (this.set + 1) % SETS; this.u.uD.value = DIR[this.set]; }
  /* everything at once: after a jump to another place or hour */
  all(rounds = 3) { const R = this.R, o = R.getRenderTarget(), a = R.autoClear; R.autoClear = false; for (let r = 0; r < rounds; r++) { for (let j = NS * 2 - 1; j >= 0; j--) this.slice(j, r ? 1 / (r + 1) : 1); this.turn(); } R.autoClear = a; R.setRenderTarget(o); this.sun.copy(ENV.uSun.value); }
  /* p: the eye, dt: seconds since the last call */ update(p, fast, dt = .016) {
    if (!this.on) { ENV.uGIc.value.w = 0; return; } const c = ENV.uGIc.value, step = Math.hypot(p.x - this.mid[0], p.z - this.mid[1]), far = step > 60 || !this.org[0]; { /* who flies fast sees the edge of the boxes before they are filled: they shrink with speed */ const v = this.v = far ? 0 : Math.max((this.v || 0) * .97, Math.min(400, step / Math.max(dt, .004))), k = 2 / this.n; ENV.uGIr.value.set(112 - Math.min(86, Math.max(0, v * .30 * k - 14)), 470 - Math.min(300, Math.max(0, v * .34 * k - 38))); } this.mid[0] = p.x; this.mid[1] = p.z; c.x = p.x; c.y = p.z; c.w = 1; if (p.x > 2700 || p.x < -1200) { c.w = 0; this.org[0] = null; return; }
    if (far) { this.org.fill(null); this.all(); return; } if (this.sun.dot(ENV.uSun.value) < .9995) { this.hurry = 24; this.sun.copy(ENV.uSun.value); }
    const R = this.R, o = R.getRenderTarget(), a = R.autoClear, al = fast ? .7 : this.hurry > 0 ? .5 : .2; if (this.hurry > 0) this.hurry--; R.autoClear = false;
    /* the near box twice as often as the far one */ for (let i = 0; i < (this.in?.room ? 1 : this.n); i++) { const q = this.it++ % 30, j = q % 3 === 2 ? NS + ((q / 3 | 0) * 7) % NS : ((q - (q / 3 | 0)) * 3) % NS; this.slice(j, al); if (this.it % 30 === 0) this.turn(); } this.in?.update(dt); R.autoClear = a; R.setRenderTarget(o);
  }
}
