// Time of day: sun, moon, sky, haze and the shared light values every material reads.
import * as THREE from 'three';
import { HDR } from './post.js';
import { clamp, lerp, smooth, noiseVolume } from './lib.js';
import { SKY, light, lift } from './sky.js';
const v3 = (x, y, z) => new THREE.Vector3(x, y, z), black = new THREE.DataTexture(new Uint8Array(4), 1, 1); black.needsUpdate = true;
export const RISE = 5.5, SET = 20;
export const ENV = { uSun: { value: v3(-.62, .4, .66).normalize() }, uSunC: { value: v3(4.6, 3.3, 1.95) }, uAmb: { value: v3(.46, .5, .56) }, uHz: { value: v3(.5, .62, .78) }, uHg: { value: v3(1.25, .92, .62) }, uNight: { value: 0 }, uCity: { value: black }, uCityR: { value: new THREE.Vector4(0, 0, 0, 0) }, uWet: { value: 0 }, uClock: { value: 0 }, uRain: { value: 0 }, uFr: { value: 0 }, uPud: { value: 0 }, uOver: { value: 0 }, uMist: { value: 0 }, uSub: { value: new THREE.Vector4(0, 0, 0, 0) }, uN3: { value: noiseVolume() }, uShM: { value: black }, uShP: { value: new THREE.Vector4(0, 0, 0, 0) }, uShC: { value: new THREE.Vector4(0, 0, 80, 1) }, uBnc: { value: v3(.2, .17, .1) }, uCl: { value: 0 }, uRm: { value: [0, 0, 0].map(() => new THREE.Vector4()) }, uRmS: { value: new THREE.Vector4(0, 0, 0, 0) }, uRmC: { value: v3(1.46, 1.40, 1.28) } };
/* The picture is drawn smaller than it is shown, so textures are read a little sharper than usual */
export const env = s => { s.fragmentShader = '#undef texture2D\n#define texture2D(a,b) texture(a,b,-.55)\n' + s.fragmentShader; return Object.assign(s.uniforms, ENV); };
export const CY = 30; // city ground level
/* Looking through the lake. Light loses its red first, and the water itself glows a little: turquoise near the top, deep blue below.
   uSub.x: 0 the eye is above the water, 1 it is under, 2 it is under but behind the glass of the dome; uSub.y: clear meters in front of the eye */
export const SEA = `
vec3 seaCol(vec3 wd,float y){float L=dot(uSunC,vec3(.3,.5,.2))*max(uSun.y,.12)*.20+dot(uAmb,vec3(.33))*.62+uNight*.10,d=max(23.4-y,0.);vec3 a=mix(vec3(.062,.300,.300),vec3(.009,.085,.130),smoothstep(-1.,15.,d));return a*L*(.62+.55*smoothstep(-.6,.9,wd.y));}
vec3 sea(vec3 c,float l,float y,vec3 wd){float d=max(23.4-y,0.);return c*exp(-l*vec3(.078,.030,.024)-d*vec3(.040,.012,.008))+seaCol(wd,y)*(1.-exp(-l*.036));}
`;
const DECL = `
#ifndef ENVU
#define ENVU
vec3 nmZ(vec4 t){vec2 n=t.xy*2.-1.;return vec3(n,sqrt(max(0.,1.-dot(n,n))));}vec3 nm01(vec4 t){return nmZ(t)*.5+.5;}
uniform vec3 uSun,uSunC,uAmb,uHz,uHg;uniform float uNight,uWet,uClock,uRain,uPud,uOver,uMist;uniform sampler2D uCity;uniform vec4 uCityR,uSub;uniform highp sampler2D uShM;uniform vec4 uShP,uShC;uniform vec3 uBnc;uniform float uCl;uniform vec4 uRm[3],uRmS;uniform vec3 uRmC;
${SEA}
vec3 cityLight(vec3 p,vec3 n){vec2 c=(p.xz-uCityR.xy)*uCityR.z;if(uCityR.w<=0.||c.x<0.||c.y<0.||c.x>1.||c.y>1.)return vec3(0.);vec3 l=texture2D(uCity,c+n.xz*.0016).rgb;l=l*l*uCityR.w+vec3(.34,.35,.50)*uNight;float h=p.y-${CY.toFixed(1)};return l*mix(.45,1.,n.y*.5+.5)*exp(-max(h-4.,0.)*.12);}
/* rooms that move: the three railway cars around the player, each a box with lamps along its ceiling. uRm: center and heading, uRmS: half sizes and how many */ float roomLamp(vec3 p,vec3 n){float r=0.;for(int i=0;i<3;i++){if(float(i)>=uRmS.w)break;vec3 d=p-uRm[i].xyz;float s=sin(uRm[i].w),c=cos(uRm[i].w);vec2 l=vec2(d.x*c-d.z*s,d.x*s+d.z*c);if(abs(l.x)<uRmS.x&&abs(l.y)<uRmS.z&&abs(d.y)<uRmS.y)r=mix(.42,1.,n.y*.5+.5)*mix(1.1,.8,clamp(.5-d.y/uRmS.y*.5,0.,1.));}return r;}
/* shadows of drifting clouds */ float cloudShade(vec2 p){float t=uClock*.006,a=sin(p.x*.0128+1.7*sin(p.y*.0093+t)+t*3.)+sin(p.y*.0151+1.3*sin(p.x*.0112-t*.7))+.5*sin((p.x+p.y)*.0290+t*2.);return 1.-uCl*smoothstep(.55,1.35,a);}
/* x: does the sun get here past every hill, wood and tower? y: how much of the sky can be seen */ vec2 sunSky(vec3 p,vec3 n){vec2 q=(p.xz+n.xz*5.-uShP.xy)*uShP.zw;if(uShP.z<=0.||q.x<0.||q.y<0.||q.x>1.||q.y>1.)return vec2(1.);vec2 h=texture(uShM,q).rg;return vec2(smoothstep(h.r-6.,h.r+1.2,p.y+max(n.y,0.)*1.2),mix(.30,1.,exp(-max(0.,h.g-p.y-1.5)*.040)));}
#endif
`;
const C = THREE.ShaderChunk;
/* headlights are the only lamps with a range: whatever stands closer than 9 m gets no more light than at 9 m, so people and walls at the bumper keep their colours */
C.lights_pars_begin = C.lights_pars_begin.replace('pow( lightDistance, decayExponent )', 'pow( max( lightDistance, 9. ), decayExponent )');
C.common = C.common + DECL;
C.normal_fragment_maps = C.normal_fragment_maps.replaceAll('texture2D( normalMap, vNormalMapUv ).xyz * 2.0 - 1.0', 'nmZ( texture2D( normalMap, vNormalMapUv ) )');
/* every lamp-lit and sunlit material asks the same two questions before the sun is added */
C.lights_fragment_begin = C.lights_fragment_begin.replace('vec3 geometryClearcoatNormal = vec3( 0.0 );', `vec3 geometryClearcoatNormal = vec3( 0.0 );
float sunS=1.,skyS=1.;
#ifdef USE_FOG
{vec3 wp=cameraPosition+(vec4(vFogP,0.)*viewMatrix).xyz,wn=(vec4(geometryNormal,0.)*viewMatrix).xyz;vec2 k=sunSky(wp,wn);float far=smoothstep(uShC.z*.72,uShC.z*.95,distance(wp.xz,uShC.xy));skyS=mix(1.,k.y,uShC.w);sunS=mix(1.,k.x,far*uShC.w)*cloudShade(wp.xz);}
#endif`).replace('getDirectionalLightInfo( directionalLight, directLight );', 'getDirectionalLightInfo( directionalLight, directLight );directLight.color*=sunS;');
C.fog_pars_vertex = '#ifdef USE_FOG\nvarying vec3 vFogP;\n#endif';
C.fog_vertex = '#ifdef USE_FOG\nvFogP=mvPosition.xyz;\n#endif';
C.fog_pars_fragment = `#ifdef USE_FOG
${DECL}varying vec3 vFogP;uniform vec3 fogColor;uniform float fogDensity;
vec3 hazeColor(vec3 wd){float s=max(dot(wd,uSun),0.);return mix(uHz,uHg,(.18+.82*pow(s,5.))*(1.-uNight*.7))+uHg*pow(s,40.)*.3*(1.-uNight);}
#endif`;
C.fog_fragment = `#ifdef USE_FOG
{float fd=length(vFogP);vec3 wd=(vec4(vFogP/fd,0.)*viewMatrix).xyz;float hy=max(cameraPosition.y+wd.y*fd*.5-24.,0.);float f=1.-exp(-fd*fogDensity*exp(-hy*.0042)),wy=cameraPosition.y+wd.y*fd;if(uSub.x>.5){{float l=max(0.,fd-uSub.y);gl_FragColor.rgb=gl_FragColor.rgb*exp(-l*vec3(.078,.030,.024)-max(23.4-wy,0.)*vec3(.040,.012,.008))+seaCol(wd,min(23.,cameraPosition.y+wd.y*22.))*(1.-exp(-l*.036));}f=0.;}else if(wy<23.36&&cameraPosition.x+wd.x*fd<1008.)gl_FragColor.rgb=sea(gl_FragColor.rgb*(1.-.6*uNight),min((23.4-wy)/max(.16,-wd.y),fd),wy,wd);gl_FragColor.rgb=mix(gl_FragColor.rgb,hazeColor(wd),clamp(f,0.,.97));if(any(isnan(gl_FragColor))||any(isinf(gl_FragColor)))gl_FragColor=vec4(0.,0.,0.,1.);gl_FragColor.rgb=clamp(gl_FragColor.rgb,0.,120.);}
#endif`;
C.lights_fragment_end = C.lights_fragment_end + `
#ifdef USE_FOG
#ifdef LAMBERT
{float up=(vec4(geometryNormal,0.)*viewMatrix).y*.5+.5;reflectedLight.indirectDiffuse+=diffuseColor.rgb*mix(uBnc,uAmb*.64,up);}
#endif
reflectedLight.indirectDiffuse*=skyS;
#ifdef STANDARD
/* what a shiny surface mirrors is not only sky: look along the mirrored ray and see whether houses or trees stand in the way */
{vec3 wp0=cameraPosition+(vec4(vFogP,0.)*viewMatrix).xyz,Rw=(vec4(reflect(-geometryViewDir,geometryNormal),0.)*viewMatrix).xyz;float hl=max(length(Rw.xz),.05);vec2 hp=wp0.xz+Rw.xz/hl*24.,hq=(hp-uShP.xy)*uShP.zw;if(uShP.z>0.&&uShC.w>.5&&hq.x>0.&&hq.y>0.&&hq.x<1.&&hq.y<1.){vec2 cl=floor(hp/17.);float top=texture(uShM,hq).g+(fract(sin(dot(cl,vec2(12.9898,78.233)))*43758.5453)-.45)*16.*step(1008.,wp0.x),sf=3.+26.*material.roughness,hid=smoothstep(-sf,sf,top-(wp0.y+24.*Rw.y/hl))*(1.-smoothstep(.75,.98,Rw.y));reflectedLight.indirectSpecular*=mix(vec3(1.),clamp(uBnc*1.7/max(uHz,vec3(.02)),vec3(.12),vec3(1.)),hid);}else reflectedLight.indirectSpecular*=mix(1.,skyS,.7);}
#endif
if(uRmS.w>0.){float rl=roomLamp(cameraPosition+(vec4(vFogP,0.)*viewMatrix).xyz,(vec4(geometryNormal,0.)*viewMatrix).xyz);if(rl>0.){reflectedLight.indirectDiffuse=reflectedLight.indirectDiffuse*.45+rl*uRmC*diffuseColor.rgb*.318;reflectedLight.indirectSpecular*=.5;}}
if(uCityR.w>0.){vec3 wp=cameraPosition+(vec4(vFogP,0.)*viewMatrix).xyz;vec3 wn=(vec4(geometryNormal,0.)*viewMatrix).xyz;vec3 cl=cityLight(wp,wn);reflectedLight.indirectDiffuse+=cl*diffuseColor.rgb*.318;
#ifdef STANDARD
vec3 rv=reflect(-geometryViewDir,geometryNormal);reflectedLight.indirectSpecular+=cl*(1.-material.roughness)*(.03+.35*pow(1.-clamp(dot(geometryNormal,geometryViewDir),0.,1.),4.));
#endif
}
#endif
`;
THREE.Material.prototype.onBeforeCompile = function (s) { env(s); };

// The filters that turn the sky into soft light take a graphics driver seconds to translate. Asked for at the very start, that time is spent while files download.
let early = null; export const primeSky = R => { const pm = new THREE.PMREMGenerator(R), rt = new THREE.WebGLCubeRenderTarget(128, { type: THREE.HalfFloatType, generateMipmaps: false, minFilter: THREE.LinearFilter }); early = { pm, pr: pm.fromCubemap(rt.texture) }; rt.dispose(); };
export class Env {
  constructor(R, scene, q, sun, air) { this.slim = q.slim; this.A = air;
    this.R = R; this.scene = scene; this.sun = sun; this.hour = 16.2; this.speed = 0; this.over = 0; this.mist = 0; this.exposure = .8; const u = this.u = { envp: { value: 0 }, uKs: { value: 0 }, uGain: { value: 1 }, uDrift: { value: 0 }, uSunT: { value: v3() }, uSunN: { value: v3() }, uSkyA: { value: v3() }, uGr: { value: v3() }, tAir: { value: air.air }, tDay: { value: air.day }, tLow: { value: air.low }, tGrey: { value: air.grey }, uTrue: { value: v3(0, 1, 0) }, uMoon: { value: v3(.42, .55, -.72).normalize() }, ...ENV };
    const m = new THREE.ShaderMaterial({ side: 1, depthWrite: false, uniforms: u, vertexShader: 'varying vec3 p;void main(){p=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: DECL + SKY }); m.onBeforeCompile = () => { }; const s = this.s = new THREE.Scene(); s.add(new THREE.Mesh(new THREE.BoxGeometry(10, 10, 10), m));
    const mk = (z, f) => { const rt = new THREE.WebGLCubeRenderTarget(z, { ...f, generateMipmaps: false, minFilter: THREE.LinearFilter }), c = new THREE.CubeCamera(.1, 50, rt); c.coordinateSystem = R.coordinateSystem; c.updateCoordinateSystem(); c.updateMatrixWorld(true); return { rt, c }; };
    this.sky = mk(q.cube, HDR(R)); this.em = mk(128, { type: THREE.HalfFloatType }); this.pm = early?.pm ?? new THREE.PMREMGenerator(R); this.pr = early?.pr; this.hemi = new THREE.HemisphereLight('#a9c8f5', '#6a6038', .8); scene.add(this.hemi); this.face = 0; this.last = -99; this.apply(); this.full();
  }
  draw(o, f, e, a = 0, n = 1) { const R = this.R, t = R.getRenderTarget(), tm = R.toneMapping, z = o.rt.width; o.rt.scissorTest = n > 1; o.rt.scissor.set(0, Math.floor(z * a / n), z, Math.ceil(z / n)); R.toneMapping = 0; this.u.envp.value = e; R.setRenderTarget(o.rt, f); R.render(this.s, o.c.children[f]); R.setRenderTarget(t); R.toneMapping = tm; }
  full() { for (let i = 0; i < 6; i++)this.draw(this.sky, i, 0); this.scene.background = this.sky.rt.texture; this.bakeEnv(); }
  bakeEnv() { const sh = this.R.shadowMap.enabled; this.R.shadowMap.enabled = false; for (let i = 0; i < 6; i++)this.draw(this.em, i, 1); this.pr = this.pm.fromCubemap(this.em.rt.texture, this.pr); this.scene.environment = this.pr.texture; this.last = this.hour; this.R.shadowMap.enabled = sh; }
  // A small reflection probe that follows the player, so paint and glass pick up nearby neon
  probe(pos, mats, on) {
    const R = this.R; if (!this.pb) { const rt = new THREE.WebGLCubeRenderTarget(128, { type: THREE.HalfFloatType, generateMipmaps: false }), c = new THREE.CubeCamera(.6, 900, rt); c.coordinateSystem = R.coordinateSystem; c.updateCoordinateSystem(); c.children.forEach(k => k.layers.set(1)); this.pb = { rt, c, f: 0, w: 0 }; }
    const b = this.pb; if (!on) { if (b.on) { b.on = false; for (const m of mats) m.envMap = null; } return; } b.k = (b.k || 0) + 1; if (b.f === 0 && b.on && b.k < (this.slim ? 300 : 150) && Math.hypot(pos.x - b.c.position.x, pos.z - b.c.position.z) < (this.slim ? 22 : 7)) return; if (b.on && b.k % (this.slim ? 6 : 2)) return; if (b.f === 0) { b.k = 0; b.c.position.copy(pos); b.c.position.y += 1.3; b.c.updateMatrixWorld(true); }
    if (b.f < 6) { const t = R.getRenderTarget(), sh = R.shadowMap.autoUpdate, tm = R.toneMapping; R.toneMapping = 0; R.shadowMap.autoUpdate = false; const k = b.c.children[b.f]; k.matrixWorldInverse.copy(k.matrixWorld).invert(); R.setRenderTarget(b.rt, b.f); R.clear(); R.render(this.scene, k); R.setRenderTarget(t); R.shadowMap.autoUpdate = sh; R.toneMapping = tm; b.f++; return; }
    const sh = R.shadowMap.enabled; b.pr = this.pm.fromCubemap(b.rt.texture, b.pr); b.f = 0; b.on = true; for (const m of mats) m.envMap = b.pr.texture;
  }
  set(h) { this.hour = (h % 24 + 24) % 24; this.apply(); this.full(); }
  apply() {
    /* up over the mountains at half past five, down into the sea at eight in the evening */ const H = this.hour, a = H >= RISE && H < SET ? (H - RISE) / (SET - RISE) * Math.PI : Math.PI * (1 + ((H - SET + 24) % 24) / (24 - SET + RISE)), sa = Math.sin(a), t = this.u.uTrue.value.set(-Math.cos(a) * .86, sa * .88, .09 + .40 * Math.max(0, sa)).normalize() /* low sun shines straight down the streets */, e = t.y, day = this.day = smooth(-.14, .16, e), dim = 1 - .88 * smooth(.25, 1, this.over), night = ENV.uNight.value = 1 - smooth(-.10, .10, e);
    const moon = e < .0, k = moon ? smooth(0, -.12, e) * .75 * dim : 1, q = this._l = light(this.A.j, e, this._l), g = lift(e), rise = smooth(-.035, .02, e); ENV.uSun.value.copy(moon ? this.u.uMoon.value : t); if (!moon && e < .05) { ENV.uSun.value.y = Math.max(.05, e); ENV.uSun.value.normalize(); }
    /* sunlight as it is after its way through the air: white-hot at noon, deep orange when it has to cross forty times as much of it */
    const gold = smooth(.36, .14, e) * smooth(-.01, .05, e) * (1 - this.over * .8), S = moon ? [.80 * k, .98 * k, 1.32 * k] : q.sun.map((v, i) => v * dim * rise * (1 + gold * [1.25, .72, .22][i]) * (1-.16*this.over*(.5+.5*Math.sin(ENV.uClock.value*.083)))), m = Math.max(...S, 1e-5), sr = Math.max(e, 0), u = this.u; this.sun.color.setRGB(S[0] / m, S[1] / m, S[2] / m); this.sun.intensity = m; ENV.uSunC.value.set(...S); const T = light(this.A.j, Math.max(e, .03), this._n), tm = Math.max(...(this._n = T).sun);
    u.uKs.value = q.k; u.uGain.value = g; u.uSunT.value.set(...q.sun); u.uSunN.value.set(T.sun[0] / tm, T.sun[1] / tm, T.sun[2] / tm); u.uSkyA.value.set(...q.amb);
    /* light from the sky itself: blue air, white cloud, and what the ground throws back */ const nd = 1 - day, cl = smooth(0, .4, e) * .135, sky = c => q.amb[c] * g * .65 + q.sun[c] * cl, N = [.050, .062, .098], G = [.14, .125, .085]; ENV.uAmb.value.set(...[0, 1, 2].map(c => sky(c) * .5 + N[c] * nd)); u.uGr.value.set(...[0, 1, 2].map(c => G[c] * (q.sun[c] * sr * dim * rise + sky(c)) / Math.PI + .006 * nd)); ENV.uBnc.value.copy(u.uGr.value); ENV.uCl.value = moon ? 0 : .72 * smooth(.03, .2, e) * (1 - smooth(.3, .7, this.over));
    ENV.uHz.value.set(...[.022, .026, .050].map((n, c) => q.hz[c] * g + n * nd)); ENV.uHg.value.set(...[.05, .055, .09].map((n, c) => q.hs[c] * g * 1.2 + n * nd));
    { /* in the evening the far air turns pale and rosy, not mustard */ const w = smooth(.30, .08, e) * smooth(-.14, -.03, e) * .86, v = ENV.uHz.value, l = (v.x + v.y + v.z) / 3; v.set(lerp(v.x, l * 1.20, w), lerp(v.y, l * .91, w), lerp(v.z, l * .90, w)); /* and towards the sun it glows orange, never brick red */ const g = ENV.uHg.value, k = (g.x + g.y + g.z) / 3 * (1 - .22 * w), o = w * .92; g.set(lerp(g.x, k * 1.66, o), lerp(g.y, k * .92, o), lerp(g.z, k * .44, o)); }
    { const o = smooth(.25, 1, this.over), w = (v, k) => { const l = (v.x + v.y + v.z) / 3; v.set(lerp(v.x, l * .96 * k, o), lerp(v.y, l * k, o), lerp(v.z, l * 1.06 * k, o)); }; w(ENV.uAmb.value, lerp(1, .82, day)); w(ENV.uHz.value, lerp(1, .74, day)); w(ENV.uHg.value, lerp(1, .52, day)); if (this.mist > 0) ENV.uHz.value.multiplyScalar(1 + this.mist * .16 * day); ENV.uMist.value = this.mist; }
    this.hemi.intensity = .26 * (1 + .25 * smooth(.3, 1, this.over) * day) + (1 - day) * (ENV.uSub.value.x === 1 ? 1.5 : ENV.uSub.value.x === 2 ? 2.2 : (this.room || 0) * 2); this.hemi.color.setRGB(...(day > .5 ? [.4, .58, .92] : [.30, .38, .75])); this.scene.environmentIntensity = 1.05; this.exposure = 1; this.scene.fog.density = lerp(.00046, .0010, night) * (1 + this.over * .5 + this.mist * 7);
  }
  update(dt, frame) { ENV.uClock.value += dt; this.u.uDrift.value = ENV.uClock.value * (.00024+.00036*this.over); /* the sky is redrawn a strip at a time; while the weather turns it is redrawn quickly, and a sudden change redraws all of it, so no edge shows between old and new cloud */ const wd = Math.abs(this.over - (this.wo ??= this.over)) + Math.abs(this.mist - (this.wm ??= this.mist)); if (wd > .12) { this.wo = this.over; this.wm = this.mist; this.apply(); this.full(); this.lo = this.over; this.wk = 0; return; } if (wd > .002) { this.wo = this.over; this.wm = this.mist; this.wk = 24; } if (this.speed || this.wk > 0) { this.hour = (this.hour + dt * this.speed) % 24; this.apply(); { const fast = this.speed > .5 || this.wk > 0, n = 8; if (this.wk > 0) this.wk--; for (let k = 0; k < (fast ? this.slim ? 4 : 6 : frame % 3 ? 0 : 1); k++) { this.draw(this.sky, this.face / n | 0, 0, this.face % n, n); this.face = (this.face + 1) % (6 * n); } } let d = Math.abs(this.hour - this.last); if (d > 12) d = 24 - d; if (d > (this.speed > .5 ? .5 : .16) || Math.abs(this.over - (this.lo ?? 0)) > .13) { this.lo = this.over; this.bakeEnv(); } } }
}
