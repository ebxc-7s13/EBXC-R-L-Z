// Time of day: sun, moon, sky, haze and the shared light values every material reads.
import * as THREE from 'three';
import { HDR } from './post.js';
import { clamp, lerp, smooth, GLSL_NOISE, noiseVolume } from './lib.js';
const v3 = (x, y, z) => new THREE.Vector3(x, y, z), black = new THREE.DataTexture(new Uint8Array(4), 1, 1); black.needsUpdate = true;
export const ENV = { uSun: { value: v3(-.62, .4, .66).normalize() }, uSunC: { value: v3(4.6, 3.3, 1.95) }, uAmb: { value: v3(.46, .5, .56) }, uHz: { value: v3(.5, .62, .78) }, uHg: { value: v3(1.25, .92, .62) }, uNight: { value: 0 }, uCity: { value: black }, uCityR: { value: new THREE.Vector4(0, 0, 0, 0) }, uWet: { value: 0 }, uClock: { value: 0 }, uRain: { value: 0 }, uFr: { value: 0 }, uPud: { value: 0 }, uOver: { value: 0 }, uMist: { value: 0 }, uSub: { value: new THREE.Vector4(0, 0, 0, 0) }, uN3: { value: noiseVolume() } };
/* The picture is drawn smaller than it is shown, so textures are read a little sharper than usual */
export const env = s => { s.fragmentShader = '#undef texture2D\n#define texture2D(a,b) texture(a,b,-.55)\n' + s.fragmentShader; return Object.assign(s.uniforms, ENV); };
export const CY = 30; // city ground level
/* Looking through the lake. Light loses its red first, and the water itself glows a little: turquoise near the top, deep blue below.
   uSub.x: 0 the eye is above the water, 1 it is under, 2 it is under but behind the glass of the dome; uSub.y: clear meters in front of the eye */
export const SEA = `
vec3 seaCol(vec3 wd,float y){float L=dot(uSunC,vec3(.3,.5,.2))*max(uSun.y,.12)*.20+dot(uAmb,vec3(.33))*.62+uNight*.10,d=max(23.4-y,0.);vec3 a=mix(vec3(.085,.46,.47),vec3(.010,.125,.235),smoothstep(-1.,17.,d));return a*L*(.62+.55*smoothstep(-.6,.9,wd.y));}
vec3 sea(vec3 c,float l,float y,vec3 wd){float d=max(23.4-y,0.);return c*exp(-l*vec3(.078,.030,.024)-d*vec3(.040,.012,.008))+seaCol(wd,y)*(1.-exp(-l*.036));}
`;
const DECL = `
#ifndef ENVU
#define ENVU
vec3 nmZ(vec4 t){vec2 n=t.xy*2.-1.;return vec3(n,sqrt(max(0.,1.-dot(n,n))));}vec3 nm01(vec4 t){return nmZ(t)*.5+.5;}
uniform vec3 uSun,uSunC,uAmb,uHz,uHg;uniform float uNight,uWet,uClock,uRain,uPud,uOver,uMist;uniform sampler2D uCity;uniform vec4 uCityR,uSub;
${SEA}
vec3 cityLight(vec3 p,vec3 n){vec2 c=(p.xz-uCityR.xy)*uCityR.z;if(uCityR.w<=0.||c.x<0.||c.y<0.||c.x>1.||c.y>1.)return vec3(0.);vec3 l=texture2D(uCity,c+n.xz*.0016).rgb;l=l*l*uCityR.w+vec3(.34,.35,.50)*uNight;float h=p.y-${CY.toFixed(1)};return l*mix(.45,1.,n.y*.5+.5)*exp(-max(h-4.,0.)*.12);}
#endif
`;
const C = THREE.ShaderChunk;
/* headlights are the only lamps with a range: whatever stands closer than 9 m gets no more light than at 9 m, so people and walls at the bumper keep their colours */
C.lights_pars_begin = C.lights_pars_begin.replace('pow( lightDistance, decayExponent )', 'pow( max( lightDistance, 9. ), decayExponent )');
C.common = C.common + DECL;
C.normal_fragment_maps = C.normal_fragment_maps.replaceAll('texture2D( normalMap, vNormalMapUv ).xyz * 2.0 - 1.0', 'nmZ( texture2D( normalMap, vNormalMapUv ) )');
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
if(uCityR.w>0.){vec3 wp=cameraPosition+(vec4(vFogP,0.)*viewMatrix).xyz;vec3 wn=(vec4(geometryNormal,0.)*viewMatrix).xyz;vec3 cl=cityLight(wp,wn);reflectedLight.indirectDiffuse+=cl*diffuseColor.rgb*.318;
#ifdef STANDARD
vec3 rv=reflect(-geometryViewDir,geometryNormal);reflectedLight.indirectSpecular+=cl*(1.-material.roughness)*(.03+.35*pow(1.-clamp(dot(geometryNormal,geometryViewDir),0.,1.),4.));
#endif
}
#endif
`;
THREE.Material.prototype.onBeforeCompile = function (s) { env(s); };

const SKY = `varying vec3 p;uniform float envp;uniform vec3 uTrue,uMoon;${GLSL_NOISE}
float h31(vec3 p){p=fract(p*.3183099+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
float f(vec2 q){float a=.5,s=0.;for(int i=0;i<7;i++){s+=a*n3(vec3(q,float(i)*3.7));q=mat2(1.6,1.2,-1.2,1.6)*q+4.1;a*=.52;}return s;}
void main(){vec3 d=normalize(p),L=uTrue;float mu=max(dot(d,L),0.),y=max(d.y,0.),e=L.y,day=smoothstep(-.14,.16,e),low=smoothstep(.42,.02,e)*smoothstep(-.2,.0,e);
vec3 zen=mix(vec3(.004,.007,.020),mix(vec3(.10,.26,.62),vec3(.13,.20,.46),low),day),hor=mix(vec3(.012,.018,.042),mix(vec3(.62,.74,.90),vec3(.82,.56,.42),low),day);
vec3 c=mix(hor,zen,pow(y,.52));vec3 warm=mix(vec3(1.25,.95,.70),vec3(1.7,.62,.22),low);c=mix(c,warm,exp(-y*7.)*(.16+.84*pow(mu,3.))*day*mix(.55,1.,low));c+=warm*day*(pow(mu,12.)*.25+pow(mu,90.)*.7);
{float g=dot(c,vec3(.33));c=mix(c,vec3(g*.95,g,g*1.06)*mix(1.,.55,uOver*day),smoothstep(.3,1.,uOver)*.85);}float cg=smoothstep(.2,1.,dot(normalize(vec3(d.x,0.,d.z)+1e-4),vec3(1.,0.,0.))*.5+.5)*exp(-y*5.);c+=vec3(.10,.055,.13)*cg*(1.-day);
float cov=0.;if(d.y>.005){vec2 q=d.xz/(d.y+.10);vec2 dr=vec2(uClock*.0011,0.);float sh=f(q*.9+3.);float w=f(q*1.35+sh*1.3+vec2(8.,2.)+dr);cov=smoothstep(.50-.36*uOver,.76-.30*uOver,w)*smoothstep(.0,.13-.08*uOver,d.y);vec3 K=e>-.05?L:uMoon;float w2=f((q+K.xz*.16)*1.35+sh*1.3+vec2(8.,2.)+dr);float lit=clamp(.55+(w-w2)*4.2,0.,1.);
vec3 cl=mix(mix(vec3(.010,.013,.024),vec3(.045,.052,.075),lit),mix(mix(vec3(.50,.55,.68),vec3(.42,.34,.42),low),mix(vec3(1.55,1.36,1.16),vec3(1.9,.86,.48),low),lit),day);cl*=1.+pow(mu,6.)*.9*day*(1.-uOver);{float g=dot(cl,vec3(.33));cl=mix(cl,vec3(g*.92,g*.98,g*1.08)*mix(1.,.36,uOver*day),smoothstep(.35,1.,uOver));}cl+=vec3(.05,.03,.06)*cg*(1.-day);float ci=smoothstep(.45,.95,f(q*vec2(.5,2.1)+20.))*.35*smoothstep(.05,.3,d.y)*(1.-uOver);c=mix(c,mix(vec3(.02,.024,.04),mix(vec3(1.25,1.15,1.08),vec3(1.6,.75,.5),low),day),ci);c=mix(c,cl,cov*.92);}
if(day<.9&&d.y>0.){vec3 g=d*190.;vec3 i=floor(g);float h=h31(i);if(h>.9915){vec3 o=fract(g)-.5;float s=smoothstep(.34,.0,length(o));c+=vec3(.8+.4*fract(h*77.),.9,1.1)*s*(h-.9915)*170.*(1.-day)*(1.-cov)*smoothstep(0.,.2,d.y);}
float mm=dot(d,uMoon);c+=(smoothstep(.99982,.99990,mm)*vec3(2.4,2.5,2.7)*(.7+.3*n3(d*300.))+pow(max(mm,0.),700.)*vec3(.10,.12,.17)+pow(max(mm,0.),24.)*vec3(.012,.015,.026))*(1.-day)*(1.-cov*.8);}
if(envp<.5)c+=vec3(60.,46.,30.)*smoothstep(.99985,.99993,mu)*smoothstep(-.02,.03,e)*(1.-cov*.9)*(1.-uOver);else c+=vec3(26.,19.,12.)*pow(mu,900.)*day*(1.-uOver);
{float s=max(dot(d,uSun),0.);vec3 hz=mix(uHz,uHg,(.18+.82*pow(s,5.))*(1.-uNight*.7));c=mix(c,hz,clamp(uMist*1.25,0.,1.)*exp(-max(d.y,0.)*3.6));}if(d.y<0.)c=mix(hor*.8,envp>.5?mix(vec3(.006,.007,.009),vec3(.11,.12,.055),day):uHz,smoothstep(0.,-.08,d.y));
if(envp>.5){float a=atan(d.z,d.x);float t=.05+.13*n3(vec3(a*9.,1.,2.))+.07*n3(vec3(a*40.,5.,2.));c=mix(mix(vec3(.003,.004,.004),vec3(.05,.065,.028),day)*(.6+1.2*pow(mu,2.)),c,smoothstep(t-.012,t+.012,d.y));}
gl_FragColor=vec4(c,1.);}`;
// The filters that turn the sky into soft light take a graphics driver seconds to translate. Asked for at the very start, that time is spent while files download.
let early = null; export const primeSky = R => { const pm = new THREE.PMREMGenerator(R), rt = new THREE.WebGLCubeRenderTarget(128, { type: THREE.HalfFloatType, generateMipmaps: false, minFilter: THREE.LinearFilter }); early = { pm, pr: pm.fromCubemap(rt.texture) }; rt.dispose(); };
export class Env {
  constructor(R, scene, q, sun) { this.slim = q.slim;
    this.R = R; this.scene = scene; this.sun = sun; this.hour = 16.2; this.speed = 0; this.over = 0; this.mist = 0; this.exposure = .8; const u = this.u = { envp: { value: 0 }, uTrue: { value: v3(0, 1, 0) }, uMoon: { value: v3(.42, .55, -.72).normalize() }, ...ENV };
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
    const a = (this.hour - 6) / 12 * Math.PI, t = this.u.uTrue.value.set(Math.cos(a) * .86, Math.sin(a) * .88, .46).normalize(), e = t.y, day = this.day = smooth(-.14, .16, e), low = smooth(.42, .02, e) * smooth(-.2, 0, e) * (1 - smooth(.3, .9, this.over) * .8), dim = 1 - .86 * smooth(.25, 1, this.over), up = smooth(-.02, .14, e), night = ENV.uNight.value = 1 - smooth(-.10, .10, e);
    const moon = e < .0, k = (moon ? smooth(0, -.12, e) * .75 : up * 4.9) * dim; ENV.uSun.value.copy(moon ? this.u.uMoon.value : t); if (!moon && e < .05) { ENV.uSun.value.y = Math.max(.05, e); ENV.uSun.value.normalize(); }
    const w = smooth(0, .45, e), col = moon ? [.55, .70, 1] : [1, lerp(.42, .84, w), lerp(.14, .66, w)]; this.sun.color.setRGB(...col); this.sun.intensity = k; ENV.uSunC.value.set(col[0] * k, col[1] * k, col[2] * k); const mix = (a, b, c, o) => o.set(...a.map((x, i) => lerp(lerp(c[i], x, day), b[i], low * .75 * day)));
    mix([.46, .50, .56], [.40, .34, .36], [.050, .062, .098], ENV.uAmb.value); mix([.50, .62, .78], [.66, .47, .42], [.022, .026, .050], ENV.uHz.value); mix([1.15, .95, .74], [1.5, .66, .30], [.05, .055, .09], ENV.uHg.value); { const o = smooth(.25, 1, this.over), g = (v, k) => { const l = (v.x + v.y + v.z) / 3; v.set(lerp(v.x, l * .96 * k, o), lerp(v.y, l * k, o), lerp(v.z, l * 1.06 * k, o)); }; g(ENV.uAmb.value, lerp(1, .82, day)); g(ENV.uHz.value, lerp(1, .74, day)); g(ENV.uHg.value, lerp(1, .52, day)); if (this.mist > 0) ENV.uHz.value.multiplyScalar(1 + this.mist * .16 * day); ENV.uMist.value = this.mist; }
    this.hemi.intensity = lerp(.26, .8, day) * (1 + .25 * smooth(.3, 1, this.over) * day) + (1 - day) * (ENV.uSub.value.x === 1 ? 1.5 : ENV.uSub.value.x === 2 ? 2.2 : (this.room || 0) * 2); this.hemi.color.setRGB(...(day > .5 ? [.4, .58, .92] : [.30, .38, .75])); this.scene.environmentIntensity = 1.05; this.exposure = lerp(1.0, .8, day) * lerp(1, 1.55, low * day * (1 - night * .8)); this.scene.fog.density = lerp(.00074, .0011, night) * (1 + this.over * .5 + this.mist * 7);
  }
  update(dt, frame) { ENV.uClock.value += dt; if (this.speed) { this.hour = (this.hour + dt * this.speed) % 24; this.apply(); { const fast = this.speed > .5, n = 8; for (let k = 0; k < (fast ? 8 : frame % 3 ? 0 : 1); k++) { this.draw(this.sky, this.face / n | 0, 0, this.face % n, n); this.face = (this.face + 1) % (6 * n); } } let d = Math.abs(this.hour - this.last); if (d > 12) d = 24 - d; if (d > (this.speed > .5 ? .5 : .16) || Math.abs(this.over - (this.lo ?? 0)) > .13) { this.lo = this.over; this.bakeEnv(); } } }
}
