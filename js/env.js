// Time of day: sun, moon, sky, haze and the shared light values every material reads.
import * as THREE from 'three';
import { clamp, lerp, smooth, noiseVolume } from './lib.js';
import { SKY, light, lift, sunAt } from './sky.js';
import { Clouds, AREA } from './clouds.js';
import { weather, moon, season } from './calendar.js';
/* the names of the photographed surfaces, in the order of surfaces.js */ const SF = 'asph asph2 pave conc conc2 brickA brickB brickC brickD brickE ashlar brown plaster peel setts slabs granite sand grass litter rock gravel leaves cliff moss leaves2 leak graf'.split(' '), bare = new THREE.DataArrayTexture(new Uint8Array([128, 128, 128, 255]), 1, 1, 1); bare.needsUpdate = true;
const hollow = new THREE.Data3DTexture(new Uint8Array(4), 1, 1, 1); hollow.needsUpdate = true;
const v3 = (x, y, z) => new THREE.Vector3(x, y, z), black = new THREE.DataTexture(new Uint8Array(4), 1, 1); black.needsUpdate = true;
export const RISE = 5.5, SET = 20;
export const ENV = { uSun: { value: v3(-.62, .4, .66).normalize() }, uSunC: { value: v3(4.6, 3.3, 1.95) }, uAmb: { value: v3(.46, .5, .56) }, uHz: { value: v3(.5, .62, .78) }, uHg: { value: v3(1.25, .92, .62) }, uNight: { value: 0 }, uLate: { value: v3(1, 1, 0) }, uCity: { value: black }, uCityR: { value: new THREE.Vector4(0, 0, 0, 0) }, uWet: { value: 0 }, uClock: { value: 0 }, uRain: { value: 0 }, uFr: { value: 0 }, uPud: { value: 0 }, uOver: { value: 0 }, uMist: { value: 0 }, uSub: { value: new THREE.Vector4(0, 0, 0, 0) }, uN3: { value: noiseVolume() }, uShM: { value: black }, uShP: { value: new THREE.Vector4(0, 0, 0, 0) }, uShC: { value: new THREE.Vector4(0, 0, 80, 1) }, uBnc: { value: v3(.2, .17, .1) }, uCs: { value: black }, uCsA: { value: new THREE.Vector4(0, 0, 1, 0) }, uCsW: { value: new THREE.Vector4() }, uRm: { value: [0, 0, 0].map(() => new THREE.Vector4()) }, uRmS: { value: new THREE.Vector4(0, 0, 0, 0) }, uRmC: { value: v3(1.46, 1.40, 1.28) }, uFall: { value: 0 }, /* light from all around: see bounce.js */ uSfC: { value: bare }, uSfN: { value: bare }, uGI: { value: hollow }, uGIc: { value: new THREE.Vector4(0, 0, 0, 0) }, uGIr: { value: new THREE.Vector2(112, 470) }, /* the room around the player: corner and floor, turn, size; see indoor.js */ uIa: { value: new THREE.Vector4(0, 0, 0, 0) }, uIb: { value: new THREE.Vector4(1, 0, 0, 0) }, uIc: { value: new THREE.Vector4(1, 1, 1, 0) } };
export const GI_LAYERS = 216; // 120 for the street, 96 for a room
/* The picture is drawn smaller than it is shown, so textures are read a little sharper than usual */
/* f: S for things that shine (paint, glass, chrome) and show the street on themselves, G for whatever the glass towers throw their patches of sun on. Asking for only what is needed keeps the shaders small: a graphics driver needs up to a second for each */
let softSun = false; export const env = (s, f = '') => { s.fragmentShader = (softSun ? '#define SOFTSUN\n' : '') + (f.includes('S') ? '#define SHINY\n' : '') + (f.includes('G') ? '#define GLINT\n' : '') + '#define PIXEL\n#undef texture2D\n#define texture2D(a,b) texture(a,b,-.55)\n' + s.fragmentShader; return Object.assign(s.uniforms, ENV); };
export const CY = 30; // city ground level
/* for what falls from the sky: 1 where a lit room has a roof */ export const UNDER = 'uniform vec4 uIa,uIb,uIc;float under(vec3 p){if(uIa.w<=0.)return 0.;vec2 h=p.xz-uIa.xz;vec3 e=vec3(uIb.x*h.x-uIb.y*h.y-uIb.z,p.y-uIa.y,uIb.y*h.x+uIb.x*h.y)*uIc.xyz;return all(greaterThan(e,vec3(-.01)))&&all(lessThan(e,vec3(1.01)))?1.:0.;}';
/* skin: light goes a little way in and comes out again red, but only where the sun just grazes it. In the shade there is nothing of the kind */
export const FLESH = k => `{vec3 Ls=(viewMatrix*vec4(uSun,0.)).xyz;float nl=dot(geometryNormal,Ls),sv=clamp(dot(reflectedLight.directDiffuse,vec3(.333))/max(dot(diffuseColor.rgb*uSunC,vec3(.333))*.3183*max(nl,.03),1e-4),0.,1.);reflectedLight.directDiffuse+=diffuseColor.rgb*uSunC*.3183*${k}*sv*vec3(.32,.09,.045)*smoothstep(-.02,.12,nl)*(1.-smoothstep(.10,.65,nl));}`;
/* leaves know the month: birch and aspen are green until the autumn, then they turn gold, and oak and ash go orange and red */ export const LEAVES = 'uniform float uFall;vec3 leafy(vec3 c,float t,float k){float L=dot(c,vec3(.3,.6,.1)),y=smoothstep(.96,1.22,c.r/max(c.g,.002)),f=clamp(uFall*1.9-t*.75,0.,1.)*k;vec3 g=mix(vec3(.20,.33,.115),vec3(.26,.385,.13),t)*L;c=mix(c,g,y*(1.-clamp(uFall*1.6-t*.4,0.,1.)));return mix(c,mix(vec3(1.55,.80,.20),vec3(1.60,.44,.16),t)*L*1.25,(1.-y)*f);}';
/* Looking through the lake. Light loses its red first, and the water itself glows a little: turquoise near the top, deep blue below.
   uSub.x: 0 the eye is above the water, 1 it is under, 2 it is under but behind the glass of the dome; uSub.y: clear meters in front of the eye */
export const SEA = `
vec3 seaCol(vec3 wd,float y){float L=dot(uSunC,vec3(.3,.5,.2))*max(uSun.y,.12)*.20+dot(uAmb,vec3(.33))*.62+uNight*.10,d=max(23.4-y,0.);vec3 a=mix(vec3(.062,.300,.300),vec3(.009,.085,.130),smoothstep(-1.,15.,d));return a*L*(.62+.55*smoothstep(-.6,.9,wd.y));}
vec3 sea(vec3 c,float l,float y,vec3 wd){float d=max(23.4-y,0.);return c*exp(-l*vec3(.078,.030,.024)-d*vec3(.040,.012,.008))+seaCol(wd,y)*(1.-exp(-l*.036));}
/* the ocean is clearer and bluer: over white sand only the red is lost, and what is left is turquoise */
vec3 ocCol(vec3 wd,float y){float L=dot(uSunC,vec3(.3,.5,.2))*max(uSun.y,.10)*.22+dot(uAmb,vec3(.33))*.66+uNight*.07,d=max(26.8-y,0.);vec3 a=mix(vec3(.035,.40,.45),vec3(.004,.10,.23),smoothstep(0.,20.,d));return a*L*(.66+.55*smoothstep(-.6,.9,wd.y));}
vec3 ocean(vec3 c,float l,float y,vec3 wd){float d=max(26.8-y,0.);return c*exp(-(l+d*.9)*vec3(.270,.036,.026))+ocCol(wd,y)*(1.-exp(-l*.034));}
`;
const DECL = `
#ifndef ENVU
#define ENVU
#ifdef PIXEL
${SF.map((n, i) => `#define SF_${n} ${i}.`).join('\n')}
/* photographed surfaces: colour and relief of number i. sf2: the same picture at two sizes at once, so that the eye finds no repeats; k is the share of the larger one */
uniform highp sampler2DArray uSfC,uSfN;const vec3 SFM=vec3(1./.42);vec3 sf(float i,vec2 u){return texture(uSfC,vec3(u,i),-.55).rgb;}vec3 sfn(float i,vec2 u){vec2 n=texture(uSfN,vec3(u,i),-.55).xy*2.-1.;return vec3(n,sqrt(max(0.,1.-dot(n,n))));}
vec3 sf2(float i,vec2 u,float k){return mix(sf(i,u),sf(i,u.yx*.23+.37),k);}
/* relief t laid onto a surface that has no directions of its own: N its normal and p its place, both as the eye sees them */ vec3 reliefN(vec3 N,vec3 p,vec2 u,vec3 t){vec3 a=dFdx(p),b=dFdy(p);vec2 c=dFdx(u),d=dFdy(u);vec3 b2=cross(b,N),a2=cross(N,a),T=b2*c.x+a2*d.x,B=b2*c.y+a2*d.y;float m=max(dot(T,T),dot(B,B));return m>0.?normalize(mat3(T*inversesqrt(m),B*inversesqrt(m),N)*t):N;}
#endif
vec3 nmZ(vec4 t){vec2 n=t.xy*2.-1.;return vec3(n,sqrt(max(0.,1.-dot(n,n))));}vec3 nm01(vec4 t){return nmZ(t)*.5+.5;}
uniform vec3 uSun,uSunC,uAmb,uHz,uHg;uniform float uNight,uWet,uClock,uRain,uPud,uOver,uMist;uniform sampler2D uCity;uniform vec4 uCityR,uSub;uniform highp sampler2D uShM;uniform vec4 uShP,uShC;uniform vec3 uBnc;uniform sampler2D uCs;uniform vec4 uCsA,uCsW;uniform vec4 uRm[3],uRmS;uniform vec3 uRmC;uniform highp sampler3D uGI;uniform vec4 uGIc;uniform vec2 uGIr;uniform vec4 uIa,uIb,uIc;float inR=0.;
#ifdef PIXEL
/* how high the water stands here: the ocean, the lake, or none */ float wLevel(vec3 p){return p.x>2166.?26.8:p.x<1008.?23.36:-1e4;}
/* sunlight under waves. The surface is a sum of eight waves; the spot where a ray came in is found by walking back along their slope, and how closely the rays are pressed together there is the brightness. d: meters under the surface */
float causF(vec2 p,float d,float fp){float D=.25*clamp(d*.6+1.7,1.7,4.6);vec2 g=vec2(0.);vec3 H=vec3(0.);for(int j=0;j<2;j++){vec2 q=p+g*D;g=vec2(0.);H=vec3(0.);for(int i=0;i<8;i++){float f=float(i),a=f*2.4+.7*sin(f*1.7),w=1.9+f*1.25,A=.075/pow(w,1.35)*exp(-w*w*fp*fp*.2);vec2 k=w*vec2(cos(a),sin(a));float s=dot(k,q)+uClock*sqrt(9.8*w)*.42+f*1.3,c=A*cos(s);s=A*sin(s);g+=c*k;H-=s*vec3(k.x*k.x,k.x*k.y,k.y*k.y);}}return 1./(abs((1.-D*H.x)*(1.-D*H.z)-D*D*H.y*H.y)+.10);}
float caus(vec2 p,float d){return causF(p,d,0.);}
#endif

${SEA}
/* the lamps of the city at night, all of them in one picture seen from above. Where the picture gets brighter, there stands the lamp: so a face, a car or a wall is lit on the side that looks at it. L: the way to the light */ vec3 cityLight(vec3 p,vec3 n,out vec3 L){L=vec3(0.,1.,0.);vec2 c=(p.xz-uCityR.xy)*uCityR.z;if(uCityR.w<=0.||c.x<0.||c.y<0.||c.x>1.||c.y>1.)return vec3(0.);const vec3 Y=vec3(.3,.6,.1);const float E=.0022;vec3 l=textureLod(uCity,c,0.).rgb,a=textureLod(uCity,c+vec2(E,0.),0.).rgb,b=textureLod(uCity,c+vec2(0.,E),0.).rgb;l*=l;float s=dot(l,Y)+.002,h=p.y-${CY.toFixed(1)};vec2 g=clamp((vec2(dot(a*a,Y),dot(b*b,Y))+.002-s)/s*2.6,-2.2,2.2);L=normalize(vec3(g.x,clamp((8.5-h)*.16,-.55,1.),g.y));return (l*uCityR.w*(.20+1.02*max(dot(n,L),0.)+.10*(n.y*.5+.5))+vec3(.34,.35,.50)*uNight*mix(1.,.34,uGIc.w)*mix(.45,1.,n.y*.5+.5))*exp(-max(h-4.,0.)*.12);}
/* rooms that move: the three railway cars around the player, each a box with lamps along its ceiling. uRm: center and heading, uRmS: half sizes and how many */ float roomLamp(vec3 p,vec3 n){float r=0.;for(int i=0;i<3;i++){if(float(i)>=uRmS.w)break;vec3 d=p-uRm[i].xyz;float s=sin(uRm[i].w),c=cos(uRm[i].w);vec2 l=vec2(d.x*c-d.z*s,d.x*s+d.z*c);if(abs(l.x)<uRmS.x&&abs(l.y)<uRmS.z&&abs(d.y)<uRmS.y)r=mix(.42,1.,n.y*.5+.5)*mix(1.1,.8,clamp(.5-d.y/uRmS.y*.5,0.,1.));}return r;}
/* the clouds that can be seen are the clouds that throw these shadows: two pictures again, one fading into the other, carried on by the wind */ float cloudShade(vec2 p){if(uCsA.w<=0.)return 1.;const vec2 o=vec2(${AREA[0].toFixed(1)},${AREA[1].toFixed(1)}),z=vec2(${AREA[2].toFixed(1)},${AREA[3].toFixed(1)});vec2 a=clamp((p+uCsW.xy-o)/z,.004,.996),b=clamp((p+uCsW.zw-o)/z,.004,.996);float s=mix(texture2D(uCs,vec2((a.x+uCsA.x)/3.,a.y)).r,texture2D(uCs,vec2((b.x+uCsA.y)/3.,b.y)).r,uCsA.z);return 1.-uCsA.w*(1.-s);}
/* x: does the sun get here past every hill, wood and tower? y: how much of the sky can be seen */ vec2 sunSky(vec3 p,vec3 n){vec2 q=(p.xz+n.xz*5.-uShP.xy)*uShP.zw;if(uShP.z<=0.||q.x<0.||q.y<0.||q.x>1.||q.y>1.)return vec2(1.);vec2 h=texture(uShM,q).rg;return vec2(smoothstep(h.r-6.,h.r+1.2,p.y+max(n.y,0.)*1.2),mix(.30,1.,exp(-max(0.,h.g-p.y-1.5)*.040)));}
/* inside a house: l in meters from the corner of the room, n in the room's own directions. What is stored for a box full of furniture does not count */ vec3 inL(vec3 p){vec2 d=p.xz-uIa.xz;return vec3(uIb.x*d.x-uIb.y*d.y-uIb.z,p.y-uIa.y,uIb.y*d.x+uIb.x*d.y);}vec3 inN(vec3 n){return vec3(uIb.x*n.x-uIb.y*n.z,n.y,uIb.y*n.x+uIb.x*n.z);}
vec4 inAt(vec3 l,vec3 n){const vec3 h=vec3(.5/64.,.5/16.,.5/64.);vec3 e=clamp(l*uIc.xyz+n*h*1.15,h,1.-h),w=n*n;float y=e.y*16.+${GI_LAYERS - 96}.;vec4 r=textureLod(uGI,vec3(e.xz,(y+(n.x>0.?0.:16.))/${GI_LAYERS}.),0.)*w.x+textureLod(uGI,vec3(e.xz,(y+(n.y>0.?32.:48.))/${GI_LAYERS}.),0.)*w.y+textureLod(uGI,vec3(e.xz,(y+(n.z>0.?64.:80.))/${GI_LAYERS}.),0.)*w.z;return vec4(r.rgb/max(r.a,.02),1.);}
/* the light that comes from everywhere but the sun and the lamps themselves: from the sky as far as it can be seen from here, and from every wall, road and leaf around. a: how open the place is. k: how far the answer can be trusted, j: a random number that hides the seam between the fine box and the coarse one */ vec4 giAt(vec3 p,vec3 n,float j,out float k){k=0.;if(uGIc.w<=0.)return vec4(0.);
#ifndef OUTDOOR
if(uIa.w>0.){vec3 l=inL(p),e=l*uIc.xyz;if(all(greaterThan(e,vec3(-uIc.w)))&&all(lessThan(e,vec3(1.+uIc.w)))){k=1.;inR=1.;vec3 N=inN(n);
#ifdef PIXEL
/* a little to and fro along the surface, different in every frame, so that the boxes do not show */float j2=fract(uGIc.z*1.618+52.98291*fract(dot(gl_FragCoord.yx+vec2(47.,17.),vec2(.06711056,.00583715))));vec3 J=(vec3(j,j2,fract(j+j2))-.5)*vec3(1./64.,1./16.,1./64.)*.44/uIc.xyz;l+=J-N*dot(J,N);
#endif
return inAt(l,N);}}
#endif
vec2 d=abs(p.xz-uGIc.xy);float m=max(d.x,d.y);k=1.-smoothstep(uGIr.y-80.,uGIr.y,m);if(k<=0.)return vec4(0.);float far=step(j,smoothstep(uGIr.x-24.,uGIr.x,m)),C=mix(4.,16.,far);vec3 q=p+n*vec3(C*.62,.3+.12*C,C*.62),w=n*n;float g=textureLod(uShM,(q.xz-uShP.xy)*uShP.zw,0.).b,z=clamp(log(max(q.y-g-.6,0.)/2.2+1.)*2.07289,0.,9.)+.5+far*60.;vec2 u=q.xz/(C*64.);return textureLod(uGI,vec3(u,(z+(n.x>0.?0.:10.))/${GI_LAYERS}.),0.)*w.x+textureLod(uGI,vec3(u,(z+(n.y>0.?20.:30.))/${GI_LAYERS}.),0.)*w.y+textureLod(uGI,vec3(u,(z+(n.z>0.?40.:50.))/${GI_LAYERS}.),0.)*w.z;}
#endif
`;
const C = THREE.ShaderChunk;
/* headlights are the only lamps with a range: whatever stands closer than 9 m gets no more light than at 9 m, so people and walls at the bumper keep their colours */
C.lights_pars_begin = C.lights_pars_begin.replace('pow( lightDistance, decayExponent )', 'pow( max( lightDistance, 9. ), decayExponent )');
C.common = C.common + DECL;
C.normal_fragment_maps = C.normal_fragment_maps.replaceAll('texture2D( normalMap, vNormalMapUv ).xyz * 2.0 - 1.0', 'nmZ( texture2D( normalMap, vNormalMapUv ) )');
/* every lamp-lit and sunlit material asks the same two questions before the sun is added */
C.lights_fragment_begin = C.lights_fragment_begin.replace('vec3 geometryClearcoatNormal = vec3( 0.0 );', `vec3 geometryClearcoatNormal = vec3( 0.0 );
float sunS=1.,skyS=1.,giK=0.;vec4 giV=vec4(0.);
#ifdef USE_FOG
{vec3 wp=cameraPosition+(vec4(vFogP,0.)*viewMatrix).xyz,wn=(vec4(geometryNormal,0.)*viewMatrix).xyz;/* what lies under water gets the light that reaches the surface above it */vec2 k=sunSky(vec3(wp.x,max(wp.y,wLevel(wp)),wp.z),wn);float far=smoothstep(uShC.z*.72,uShC.z*.95,distance(wp.xz,uShC.xy));skyS=mix(1.,k.y,uShC.w);sunS=mix(1.,k.x,far*uShC.w)*cloudShade(wp.xz);giV=giAt(wp,wn,fract(uGIc.z+52.98291*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715)))),giK);giK*=uShC.w;/* no night is quite black: stars, moonlit haze, eyes wide open */giV.rgb+=uNight*vec3(.040,.054,.092)*(1.-inR);if(inR>.5){if(uIb.w<.5)sunS=0.;skyS=1.;}
/* under water: the sun comes in steeper and in dancing lines; everything else comes from the bright water above, and a little from the pale bed below */
{float dw=wLevel(wp)-wp.y;if(dw>.03&&inR<.5){float in_=smoothstep(.03,.35,dw),ds=distance(wp,cameraPosition),near=1.-smoothstep(45.,110.,ds);vec2 sl=uSun.xz/max(.35,sqrt(.77+uSun.y*uSun.y));if(near>0.&&uNight<.9&&sunS>.01)sunS*=mix(1.,mix(.62,causF(wp.xz+sl*dw,dw,/* what is finer than a point of the picture melts together, instead of weaving a pattern */ds*ds*.0017/max(abs(cameraPosition.y-wp.y),ds*.08))*.92,exp(-dw*.055)),in_*near*(1.-uOver*.8));
float dp=smoothstep(0.,9.,dw);vec3 S=uSunC*max(uSun.y,.05)*(1.-uOver*.3),A=uAmb*3.1,E=mix((S*.52+A*.5)*vec3(.46,.64,.62)*mix(1.,.6,dp),A*vec3(.85,1.,1.)+S*mix(.24,.55,dp)*vec3(.62,.95,1.),smoothstep(-1.,1.,wn.y))*mix(1.,.65,smoothstep(2.,24.,dw));giV.rgb=mix(mix(giV.rgb,E,1.-giK),E,in_);giK=max(giK,in_);skyS=mix(skyS,1.,in_);}}
#ifdef INROOM
if(uIa.w>0.)sunS=inSun(vL-vec3(uIb.z,0.,0.));
#endif
}
#endif`).replace('getDirectionalLightInfo( directionalLight, directLight );', 'getDirectionalLightInfo( directionalLight, directLight );directLight.color*=sunS;');
/* The sun is not a point but a disc half a degree wide. A shadow is sharp where it starts, at the foot of a post, and gets softer the further away the thing is that throws it: by a hand's breadth under a tree, by a big step under a tower.
   Five looks around decide whether this is the edge of a shadow at all; four more, each asking for something that stands higher (4, 12, 36 and 100 m), tell how far away it is; the last six are spread as wide as the edge is soft */
{ const key = 'vec2 texelSize = vec2( 1.0 ) / shadowMapSize;', S = C.shadowmap_pars_fragment, i = S.indexOf(key), e = '* 0.2;', j = S.indexOf(e, i) + e.length; if (i < 0 || j < i) console.warn('sun shadows: engine changed'); else C.shadowmap_pars_fragment = S.slice(0, i) + `
#ifdef SOFTSUN
{vec2 tx=1./shadowMapSize;float ph=fract(interleavedGradientNoise(gl_FragCoord.xy)+uGIc.z)*PI2;vec2 r=vec2(cos(ph),sin(ph)),s=vec2(-r.y,r.x);vec3 q=shadowCoord.xyz;vec2 lim=vec2(.0035);
#define SHD(o,h) texture(shadowMap,vec3(q.xy+(o)*tx,q.z+clamp(dot(sunSl,(o)*tx),-.010,.010)-(h)))
float a=SHD(r*.4,0.)+SHD(r*3.2,0.)+SHD(s*-4.6,0.)+SHD(r*-6.4,0.)+SHD(s*8.2,0.);if(a>4.985)shadow=1.;else if(a<.015)shadow=0.;else{float f=(1.-SHD(s*1.3,.0078))*6.+(1.-SHD(r*-2.1,.0235))*16.+(1.-SHD(r*2.9,.0706))*46.+(1.-SHD(s*-3.7,.1961))*80.,w=clamp(.75+f*.13,.75,9.5);a=0.;for(int i=0;i<6;i++)a+=SHD(vogelDiskSample(i,6,ph)*w,0.);shadow=a/6.;}}
#else
` + S.slice(i, j) + `
#endif
` + S.slice(j); C.shadowmap_pars_fragment = C.shadowmap_pars_fragment.replace('float shadow = 1.0;\n\t\t\tshadowCoord.xyz /= shadowCoord.w;', `float shadow = 1.0;
			shadowCoord.xyz /= shadowCoord.w;
#ifdef SOFTSUN
/* how the ground slopes, seen from the sun: without this every look to the side would hit the ground itself */vec3 sdx=dFdx(shadowCoord.xyz),sdy=dFdy(shadowCoord.xyz);float sdt=sdx.x*sdy.y-sdx.y*sdy.x;vec2 sunSl=abs(sdt)>1e-14?vec2(sdy.y*sdx.z-sdx.y*sdy.z,sdx.x*sdy.z-sdy.x*sdx.z)/sdt:vec2(0.);
#endif`); if (!C.shadowmap_pars_fragment.includes('sunSl=abs')) console.warn('sun shadows: slope missing'); }
C.fog_pars_vertex = '#ifdef USE_FOG\nvarying vec3 vFogP;\n#endif';
C.fog_vertex = '#ifdef USE_FOG\nvFogP=mvPosition.xyz;\n#endif';
C.fog_pars_fragment = `#ifdef USE_FOG
${DECL}varying vec3 vFogP;uniform vec3 fogColor;uniform float fogDensity;
vec3 hazeColor(vec3 wd){float s=max(dot(wd,uSun),0.);return mix(uHz,uHg,(.18+.82*pow(s,5.))*(1.-uNight*.7))+uHg*pow(s,40.)*.3*(1.-uNight);}
#endif`;
C.fog_fragment = `#ifdef USE_FOG
{float fd=length(vFogP);vec3 wd=(vec4(vFogP/fd,0.)*viewMatrix).xyz;float hy=max(cameraPosition.y+wd.y*fd*.5-24.,0.);float f=1.-exp(-fd*fogDensity*exp(-hy*.0042)),wy=cameraPosition.y+wd.y*fd;if(uSub.x>.5){if(uSub.w>.5){float l=max(0.,fd-uSub.y);gl_FragColor.rgb=gl_FragColor.rgb*exp(-l*vec3(.150,.030,.022)-max(26.8-wy,0.)*vec3(.200,.024,.016))+ocCol(wd,min(26.4,cameraPosition.y+wd.y*22.))*(1.-exp(-l*.026));}else{float l=max(0.,fd-uSub.y);gl_FragColor.rgb=gl_FragColor.rgb*exp(-l*vec3(.078,.030,.024)-max(23.4-wy,0.)*vec3(.040,.012,.008))+seaCol(wd,min(23.,cameraPosition.y+wd.y*22.))*(1.-exp(-l*.036));}f=0.;}else if(wy<23.36&&cameraPosition.x+wd.x*fd<1008.)gl_FragColor.rgb=sea(gl_FragColor.rgb*(1.-.6*uNight),min((23.4-wy)/max(.16,-wd.y),fd),wy,wd);else if(wy<26.8&&cameraPosition.x+wd.x*fd>2166.)gl_FragColor.rgb=ocean(gl_FragColor.rgb*(1.-.5*uNight),min((26.8-wy)/max(.16,-wd.y),fd),wy,wd);gl_FragColor.rgb=mix(gl_FragColor.rgb,hazeColor(wd),clamp(f,0.,.97));if(any(isnan(gl_FragColor))||any(isinf(gl_FragColor)))gl_FragColor=vec4(0.,0.,0.,1.);gl_FragColor.rgb=clamp(gl_FragColor.rgb,0.,120.);}
#endif`;
C.lights_fragment_end = `
#if defined(USE_FOG)&&defined(RE_IndirectDiffuse)
#if defined(LAMBERT)
{float up=(vec4(geometryNormal,0.)*viewMatrix).y*.5+.5;irradiance=mix((irradiance+iblIrradiance+PI*mix(uBnc,uAmb*.64,up))*skyS,giV.rgb,giK);iblIrradiance=vec3(0.);}
#else
irradiance*=(1.-giK)*skyS;iblIrradiance=mix(iblIrradiance*skyS,giV.rgb,giK);
#endif
#ifdef GLINT
/* patches of sun that the windows of a tower throw back into the street: every pane hangs a little differently, so the patches are bent and broken */
if(uGIc.w>0.&&inR<.5&&uSun.y>.07&&uNight<.5){vec3 gp=cameraPosition+(vec4(vFogP,0.)*viewMatrix).xyz;if(gp.x>1030.&&gp.x<2160.&&gp.y<37.){vec2 gq=(gp.xz-uShP.xy)*uShP.zw;vec4 gm=texture(uShM,gq);if(gm.a>.004){vec2 a=gp.xz*vec2(.33,.29)+gp.y*.21,i=floor(a),f=fract(a);float ss=0.;for(int y=0;y<=1;y++)for(int x=0;x<=1;x++){vec2 c=i+vec2(float(x),float(y)),h=fract(sin(vec2(dot(c,vec2(127.1,311.7)),dot(c,vec2(269.5,183.3))))*43758.5453);vec2 d=(f-vec2(float(x),float(y))-(h-.5)*.55);d=mat2(.92,.39,-.39,.92)*d;vec2 e=abs(d+.10*sin(d.yx*7.+h*6.))/vec2(.30+.14*h.x,.40+.12*h.y);ss+=(1.-smoothstep(.62,1.05,max(e.x,e.y)))*(.35+1.1*h.y);}
float gn=(vec4(geometryNormal,0.)*viewMatrix).y;irradiance+=uSunC*gm.a*uSun.y*ss*mix(.45,1.,clamp(gn,0.,1.))*cloudShade(gp.xz)*(1.-smoothstep(34.,37.,gp.y))*(1.-uOver)*uShC.w;}}}
#endif
#endif
` + C.lights_fragment_end + `
#ifdef USE_FOG
#ifdef STANDARD
/* what a shiny surface mirrors is not only sky: look along the mirrored ray and see whether houses or trees stand in the way */
if(inR>.5){vec3 Rw=(vec4(reflect(-geometryViewDir,geometryNormal),0.)*viewMatrix).xyz;float NV=clamp(dot(geometryNormal,geometryViewDir),0.,1.);vec3 Fr=material.specularColorBlended+(max(vec3(1.-material.roughness),material.specularColorBlended)-material.specularColorBlended)*pow(1.-NV,5.);
#ifdef INROOM
reflectedLight.indirectSpecular=inMirror(vL-vec3(uIb.z,0.,0.),inN(Rw),material.roughness)*Fr;
#else
{float k2;reflectedLight.indirectSpecular=giAt(cameraPosition+(vec4(vFogP,0.)*viewMatrix).xyz,Rw,.5,k2).rgb*.3183*Fr;}
#endif
}else
{vec3 wp0=cameraPosition+(vec4(vFogP,0.)*viewMatrix).xyz,Rw=(vec4(reflect(-geometryViewDir,geometryNormal),0.)*viewMatrix).xyz;float hl=max(length(Rw.xz),.05);vec2 hp=wp0.xz+Rw.xz/hl*24.,hq=(hp-uShP.xy)*uShP.zw;if(uShP.z>0.&&uShC.w>.5&&hq.x>0.&&hq.y>0.&&hq.x<1.&&hq.y<1.){vec2 cl=floor(hp/17.);float top=texture(uShM,hq).g+(fract(sin(dot(cl,vec2(12.9898,78.233)))*43758.5453)-.45)*16.*step(1008.,wp0.x),sf=3.+26.*material.roughness,hid=smoothstep(-sf,sf,top-(wp0.y+24.*Rw.y/hl))*(1.-smoothstep(.75,.98,Rw.y));reflectedLight.indirectSpecular*=mix(vec3(1.),clamp(mix(vec3(dot(uBnc,vec3(.3333))),uBnc,.35)*1.7/max(uHz,vec3(.02)),vec3(.12),vec3(1.)),hid);
#ifdef SHINY
/* paint, glass and polished stone in town mirror the street itself: walls with windows, the road, and between them the sky */
if(material.roughness<.45&&wp0.x>1030.&&wp0.x<2170.){float ky=smoothstep(.45,.20,material.roughness),yy=wp0.y+24.*Rw.y/hl-30.,aa=abs(Rw.x)>abs(Rw.z)?hp.y:hp.x,hb=fract(sin(floor(aa/21.)*91.7)*43758.5453);vec2 fq=vec2(aa/3.2,yy/3.5),ff=fract(fq)-.5,fw=fwidth(fq);float wn=mix(smoothstep(.30,.24,abs(ff.x))*smoothstep(.33,.27,abs(ff.y)),.36,smoothstep(.25,.7,max(fw.x,fw.y)))*step(4.4,yy);vec3 al=mix(vec3(.41,.35,.30),vec3(.42,.42,.43),step(.45,hb))*(.72+.5*fract(hb*7.));al=mix(al,vec3(.05,.065,.08),wn*(1.-smoothstep(.10,.40,material.roughness)));al=mix(al,vec3(.12,.11,.10),smoothstep(4.7,4.1,yy)*.8);
float NV=clamp(dot(geometryNormal,geometryViewDir),0.,1.);vec3 Fr=material.specularColorBlended+(max(vec3(1.-material.roughness),material.specularColorBlended)-material.specularColorBlended)*pow(1.-NV,5.),wl=al*(uSunC*.30*max(0.,dot(uSun.xz,-Rw.xz)/hl)+uAmb*.80)*mix(1.,.45,uNight)+vec3(1.,.70,.40)*wn*uNight*.10*step(.5,fract(hb*13.+floor(aa/3.2)*.37+floor(yy/3.5)*.61)),rd=vec3(.105)*(uSunC*.30*max(uSun.y,0.)*max(sunS,.35)+uAmb*.75);reflectedLight.indirectSpecular=mix(reflectedLight.indirectSpecular,mix(rd,wl,smoothstep(-.7,.5,yy))*Fr,max(hid,smoothstep(.2,-.9,yy))*ky);}
#endif
}else reflectedLight.indirectSpecular*=mix(1.,skyS,.7);}
#endif
if(uRmS.w>0.){float rl=roomLamp(cameraPosition+(vec4(vFogP,0.)*viewMatrix).xyz,(vec4(geometryNormal,0.)*viewMatrix).xyz);if(rl>0.){reflectedLight.indirectDiffuse=reflectedLight.indirectDiffuse*.45+rl*uRmC*diffuseColor.rgb*.318;reflectedLight.indirectSpecular*=.5;}}
if(uCityR.w>0.&&inR<.5){vec3 wp=cameraPosition+(vec4(vFogP,0.)*viewMatrix).xyz;vec3 wn=(vec4(geometryNormal,0.)*viewMatrix).xyz;vec3 cL,cl=cityLight(wp,wn,cL);reflectedLight.indirectDiffuse+=cl*diffuseColor.rgb*.318;
#ifdef STANDARD
vec3 rv=reflect(-geometryViewDir,geometryNormal);vec3 cF=material.specularColorBlended*.75+.35*pow(1.-clamp(dot(geometryNormal,geometryViewDir),0.,1.),4.);reflectedLight.indirectSpecular+=cl*((1.-material.roughness)*cF+cF*pow(max(dot((vec4(rv,0.)*viewMatrix).xyz,cL),0.),mix(260.,5.,material.roughness))*mix(9.,.3,sqrt(material.roughness)));
#endif
}
#endif
`;
const shiny = m => m?.isMeshStandardMaterial && (m.roughness < .42 || m.clearcoat > 0) ? 'S' : ''; THREE.Material.prototype.onBeforeCompile = function (s) { env(s, shiny(this)); }; THREE.Material.prototype.customProgramCacheKey = function () { return (this?.onBeforeCompile || '').toString() + shiny(this); };

// The filters that turn the sky into soft light take a graphics driver seconds to translate. Asked for at the very start, that time is spent while files download.
let early = null; export const primeSky = R => { const pm = new THREE.PMREMGenerator(R), rt = new THREE.WebGLCubeRenderTarget(128, { type: THREE.HalfFloatType, generateMipmaps: false, minFilter: THREE.LinearFilter }); early = { pm, pr: pm.fromCubemap(rt.texture) }; rt.dispose(); };
export class Env {
  constructor(R, scene, q, sun, air) { softSun = q.name !== 'low'; this.slim = q.slim; this.low = q.name === 'low'; this.A = air;
    this.R = R; this.scene = scene; this.sun = sun; this.hour = 16.2; this.speed = 0; this.exposure = .8; this.date = 0; this.W = weather(0, 16.2); this.over = this.W.over; this.mist = 0; this.wind = v3(R.id || 3.1, 1.7, .2); this.hi = new THREE.Vector4(); this.eye = new THREE.Vector2(); this.flash = 0;
    const V = () => ({ value: v3() }), F = (x = 0) => ({ value: x }), Q = () => ({ value: new THREE.Vector4() }), u = this.u = { uKs: F(), uGain: F(1), uMix: F(1), uPh: F(.3), uBow: F(), uFl: F(), uDkK: F(.6), uTrue: { value: v3(0, 1, 0) }, uMoon: { value: v3(.42, .55, -.72).normalize() }, uSunN: V(), uGr: V(), uS0: V(), uS1: V(), uS2: V(), uS3: V(), uE0: V(), uE1: V(), uD0: V(), uD1: V(), uD2: V(), uDz: V(), uWA: Q(), uWB: Q(), uWH: Q(), uHi: Q(), uLy: Q(), tAir: { value: air.air }, tA: { value: black }, tB: { value: black }, tHi: { value: black }, ...ENV };
    /* one box around the eye, always at the far end of the picture: the sky is drawn in one piece, straight onto the screen */
    const mat = (def, vs) => { const m = new THREE.ShaderMaterial({ side: 1, depthWrite: false, fog: false, defines: def, uniforms: u, vertexShader: vs, fragmentShader: DECL + SKY }); m.onBeforeCompile = () => { }; return m; }, box = new THREE.BoxGeometry(10, 10, 10);
    const d = this.dome = new THREE.Mesh(box, mat({}, 'varying vec3 p;void main(){p=position;vec4 q=projectionMatrix*vec4(mat3(viewMatrix)*position,1.);gl_Position=q.xyww;}')); d.frustumCulled = false; d.renderOrder = 1e4; d.layers.enable(1); d.layers.enable(2); d.castShadow = d.receiveShadow = false; d.matrixAutoUpdate = false; d.name = 'sky'; scene.add(d); scene.background = null;
    const s = this.s = new THREE.Scene(); s.add(new THREE.Mesh(box, mat({ ENVP: 1 }, 'varying vec3 p;void main(){p=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}')));
    { const rt = new THREE.WebGLCubeRenderTarget(128, { type: THREE.HalfFloatType, generateMipmaps: false, minFilter: THREE.LinearFilter }), c = new THREE.CubeCamera(.1, 50, rt); c.coordinateSystem = R.coordinateSystem; c.updateCoordinateSystem(); c.updateMatrixWorld(true); this.em = { rt, c }; }
    this.cl = new Clouds(R, q); u.tHi.value = this.cl.Hi.texture; ENV.uCs.value = this.cl.sh.texture; this.pm = early?.pm ?? new THREE.PMREMGenerator(R); this.pr = early?.pr; this.hemi = new THREE.HemisphereLight('#a9c8f5', '#6a6038', .8); scene.add(this.hemi); this.last = -99; this.lamp = v3(0, 1, 0); this.apply(); this.full();
  }
  bakeEnv() { const R = this.R, sh = R.shadowMap.enabled, t = R.getRenderTarget(), tm = R.toneMapping, o = this.em; R.shadowMap.enabled = false; R.toneMapping = 0; for (let f = 0; f < 6; f++) { R.setRenderTarget(o.rt, f); R.render(this.s, o.c.children[f]); } R.setRenderTarget(t); R.toneMapping = tm; this.pr = this.pm.fromCubemap(o.rt.texture, this.pr); this.scene.environment = this.pr.texture; this.last = this.hour; this.lo = this.over; this.lm = this.mist; R.shadowMap.enabled = sh; }
  full() { this.cl.all(this.W, this.lamp, this.wind, this.eye); this.show(); this.bakeEnv(); }
  /* which two cloud pictures are on, and how far the wind has carried each since it was made */
  show() { const [a, b] = this.cl.p, u = this.u, w = this.wind, e = this.eye, k = smooth(0, 1, this.cl.k); u.tA.value = a.a.texture; u.tB.value = b.a.texture; u.uMix.value = k; u.uWA.value.set(w.x + e.x - a.w.x, w.y + e.y - a.w.y, 0, 0); u.uWB.value.set(w.x + e.x - b.w.x, w.y + e.y - b.w.y, 0, 0); ENV.uCsA.value.set(a.i, b.i, k, this.shade); ENV.uCsW.value.set((w.x - a.w.z) * 1e3, (w.y - a.w.w) * 1e3, (w.x - b.w.z) * 1e3, (w.y - b.w.w) * 1e3); }
  // A small reflection probe that follows the player, so paint and glass pick up nearby neon
  probe(pos, mats, on) {
    const R = this.R; if (!this.pb) { const rt = new THREE.WebGLCubeRenderTarget(128, { type: THREE.HalfFloatType, generateMipmaps: false }), c = new THREE.CubeCamera(.6, 900, rt); c.coordinateSystem = R.coordinateSystem; c.updateCoordinateSystem(); c.children.forEach(k => k.layers.set(1)); this.pb = { rt, c, f: 0, w: 0 }; }
    const b = this.pb; if (!on) { if (b.on) { b.on = false; for (const m of mats) m.envMap = null; } return; } b.k = (b.k || 0) + 1; if (b.f === 0 && b.on && b.k < (this.slim ? 300 : 150) && Math.hypot(pos.x - b.c.position.x, pos.z - b.c.position.z) < (this.slim ? 22 : 7)) return; if (b.on && b.k % (this.slim ? 6 : 2)) return; if (b.f === 0) { b.k = 0; b.c.position.copy(pos); b.c.position.y += 1.3; b.c.updateMatrixWorld(true); }
    if (b.f < 6) { const t = R.getRenderTarget(), sh = R.shadowMap.autoUpdate, tm = R.toneMapping; R.toneMapping = 0; R.shadowMap.autoUpdate = false; const k = b.c.children[b.f]; k.matrixWorldInverse.copy(k.matrixWorld).invert(); R.setRenderTarget(b.rt, b.f); R.clear(); R.render(this.scene, k); R.setRenderTarget(t); R.shadowMap.autoUpdate = sh; R.toneMapping = tm; b.f++; return; }
    const sh = R.shadowMap.enabled; b.pr = this.pm.fromCubemap(b.rt.texture, b.pr); b.f = 0; b.on = true; for (const m of mats) m.envMap = b.pr.texture;
  }
  set(h) { this.hour = (h % 24 + 24) % 24; this.onset?.(); this.apply(); this.full(); }
  /* some hours later, all at once */ jump(n) { let t = this.hour + n; while (t >= 24) { t -= 24; this.date++; this.ondate?.(this.date); } this.set(t); }
  apply() {
    /* up over the mountains at half past five, down into the sea at eight in the evening */ const W = this.W, H = this.hour, a = H >= RISE && H < SET ? (H - RISE) / (SET - RISE) * Math.PI : Math.PI * (1 + ((H - SET + 24) % 24) / (24 - SET + RISE)), sa = Math.sin(a), t = this.u.uTrue.value.set(-Math.cos(a) * .86, sa * .88, .09 + .40 * Math.max(0, sa)).normalize() /* low sun shines straight down the streets */, e = t.y, day = this.day = smooth(-.14, .16, e), dim = 1 - .88 * smooth(.25, 1, this.over), dusk = .13 * smooth(.55, .95, this.over) /* under heavy clouds the lamps come on earlier */, night = ENV.uNight.value = 1 - smooth(-.10 + dusk, .10 + dusk, e);
    const moonUp = e < .0, full = .35 + .65 * (.5 - .5 * Math.cos(moon(this.date) * 6.2832)), k = moonUp ? smooth(0, -.12, e) * .75 * dim * full : 1, q = this._l = light(this.A.j, e, this._l), g = lift(e), rise = smooth(-.035, .02, e), u = this.u; ENV.uSun.value.copy(moonUp ? u.uMoon.value : t); if (!moonUp && e < .05) { ENV.uSun.value.y = Math.max(.05, e); ENV.uSun.value.normalize(); }
    /* sunlight as it is after its way through the air: white-hot at noon, deep orange when it has to cross forty times as much of it */
    const gold = smooth(.36, .14, e) * smooth(-.01, .05, e) * (1 - this.over * .8), S = moonUp ? [.80 * k, .98 * k, 1.32 * k] : q.sun.map((v, i) => v * dim * rise * (1 - .22 * W.veil) * (1 + gold * [1.15, .70, .26][i])), m = Math.max(...S, 1e-5), sr = Math.max(e, 0); this.sun.color.setRGB(S[0] / m, S[1] / m, S[2] / m); this.sun.intensity = m; ENV.uSunC.value.set(...S); const T = this._n = light(this.A.j, Math.max(e, .03), this._n), tm = Math.max(...T.sun);
    u.uKs.value = q.k; u.uGain.value = g; u.uS0.value.set(...q.sun); u.uSunN.value.set(T.sun[0] / tm, T.sun[1] / tm, T.sun[2] / tm);
    /* light from the sky itself: blue air, white cloud, and what the ground throws back */ const nd = 1 - day, cl = smooth(0, .4, e) * .135, sky = c => q.amb[c] * g * .65 + q.sun[c] * cl, N = [.050, .062, .098], G = [.14, .125, .085]; { const s = [0, 1, 2].map(sky), l = s[0] * .3 + s[1] * .55 + s[2] * .15; ENV.uAmb.value.set(...[0, 1, 2].map(c => lerp(s[c], l, .34 * day) * .5 + N[c] * nd)); } u.uGr.value.set(...[0, 1, 2].map(c => G[c] * (q.sun[c] * sr * dim * rise + sky(c)) / Math.PI + .006 * nd)); ENV.uBnc.value.copy(u.uGr.value);
    { /* the light that falls on clouds. High ones see the sun longer, and their last colour is the reddest. When it has gone for all of them the moon takes over */ const up = e > -.055, M = smooth(-.055, -.13, e) * full, L = (h, n) => { const s = sunAt(this.A.j, e, h, this['_s' + n] ??= {}), kk = smooth(-.075 - h * .004, -.02 - h * .004, e); const y = (s[0] + s[1] + s[2]) / 3, dz = .72 * smooth(.12, .5, e); const dk = smooth(.17, -.01, e) * (.35 + .09 * h), D = W.dusk, C = [0, 1, 2].map(c => lerp(D[0][c], D[1][c], clamp(.25 + h * .07))), cl = C[0] * .3 + C[1] * .55 + C[2] * .15, yl = s[0] * .3 + s[1] * .55 + s[2] * .15; return [0, 1, 2].map(c => lerp(lerp(s[c], y, dz), yl * C[c] / cl * 1.12, clamp(dk)) * kk * (1 + gold * [.5, .3, .1][c]) + [.10, .125, .17][c] * M); }; this.lamp.copy(up ? t : u.uMoon.value); if (up && t.y < .012) { this.lamp.y = .012; this.lamp.normalize(); } u.uS1.value.set(...L(W.base + W.deep * .4, 1)); u.uS2.value.set(...L(4.2, 2)); u.uS3.value.set(...L(9, 3));
      const o = 1 - .45 * smooth(.4, 1, this.over), E = [0, 1, 2].map(c => (q.amb[c] * g * .40 + q.sun[c] * cl * .10) * o + [.010, .013, .022][c] * nd), l = (E[0] + E[1] + E[2]) / 3; u.uE1.value.set(...E.map(v => lerp(v, l, .42))); u.uE0.value.set(...E.map((v, c) => lerp(v, l, .40) * .46 + u.uGr.value.getComponent(c) * .42 * (1 - .6 * this.over))); }
    { const D = W.dusk, n = ['uD0', 'uD1', 'uD2']; for (let i = 0; i < 3; i++) u[n[i]].value.set(...D[i]); u.uDkK.value = D[3] * (1 - smooth(.45, .9, this.over)); }
    u.uHi.value.set(W.ci, W.ac, W.veil, 0); u.uLy.value.set(W.base, W.deep, W.cov, lerp(62, 26, clamp(W.veil + this.mist))); u.uPh.value = moon(this.date); u.uWH.value.copy(this.hi); u.uFl.value = this.flash; u.uBow.value = this.bow || 0;
    this.shade = (moonUp ? .5 : 1) * smooth(.02, .12, moonUp ? .2 : e) * (1 - smooth(.55, .9, this.over)) * .86; ENV.uCsA.value.w = this.shade;
    ENV.uHz.value.set(...[.022, .026, .050].map((n, c) => q.hz[c] * g + n * nd)); ENV.uHg.value.set(...[.05, .055, .09].map((n, c) => q.hs[c] * g * 1.2 + n * nd));
    { /* in the evening the far air takes the colours of the day's sunset */ const w = smooth(.30, .08, e) * smooth(-.14, -.03, e) * .86, D = W.dusk, v = ENV.uHz.value, l = (v.x + v.y + v.z) / 3, n = d => d.map(x => x / (d[0] * .3 + d[1] * .55 + d[2] * .15)), A = n(D[1]), B = n(D[0]); v.set(lerp(v.x, l * lerp(1.08, A[0], .45), w), lerp(v.y, l * lerp(.94, A[1], .45), w), lerp(v.z, l * lerp(1.0, A[2], .45), w)); /* and towards the sun it glows orange, never brick red */ const g = ENV.uHg.value, k = (g.x + g.y + g.z) / 3 * (1 - .22 * w), o = w * .92; g.set(lerp(g.x, k * lerp(1.66, B[0], .4), o), lerp(g.y, k * lerp(.92, B[1], .4), o), lerp(g.z, k * lerp(.44, B[2], .4), o)); }
    { const o = smooth(.25, 1, this.over), w = (v, k) => { const l = (v.x + v.y + v.z) / 3; v.set(lerp(v.x, l * .96 * k, o), lerp(v.y, l * k, o), lerp(v.z, l * 1.06 * k, o)); }; w(ENV.uAmb.value, lerp(1, .82, day)); w(ENV.uHz.value, lerp(1, .74, day)); w(ENV.uHg.value, lerp(1, .52, day)); if (this.mist > 0) ENV.uHz.value.multiplyScalar(1 + this.mist * .16 * day); ENV.uMist.value = this.mist; }
    this.hemi.intensity = .26 * (1 + .25 * smooth(.3, 1, this.over) * day) + (1 - day) * (ENV.uSub.value.x === 1 ? 1.5 : ENV.uSub.value.x === 2 ? 2.2 : (this.room || 0) * 2); this.hemi.color.setRGB(...(day > .5 ? [.56, .66, .84] : [.30, .38, .75])); this.scene.environmentIntensity = lerp(1.05, .93, day); this.exposure = 1; this.scene.fog.density = lerp(.00031, .0010, night) * (1 + this.over * .5 + this.mist * 7);
  }
  update(dt) {
    if (this.fd !== this.date) { this.fd = this.date; ENV.uFall.value = season(this.date)[2]; } ENV.uClock.value += dt; { /* who still has the light on: homes, offices, and how many shops have closed */ const h = this.hour, q = (a, b) => smooth(a, b, h); ENV.uLate.value.set(h < 12 ? lerp(.26, 1, q(5, 7)) : lerp(1.2, .55, q(22.6, 24)) , h < 12 ? lerp(.42, 1.1, q(5.5, 8.5)) : lerp(1.15, .5, q(18.4, 23)), h < 12 ? 1 - q(6.5, 8.6) : q(20.5, 22.6)); } const W = this.W, w = W.wind * dt * .0017, a = W.dir || 0, c = Math.cos(a), s = Math.sin(a), C = this.cl; this.wind.x += c * w; this.wind.y += s * w; this.wind.z += dt * .00045; { const h = this.hi, f = dt * .019, g = dt * .012; h.x += c * f; h.y += s * f; h.z += c * g; h.w += s * g; const e = this.eye; h.x += e.x - (this._ex ?? e.x); h.y += e.y - (this._ez ?? e.y); h.z += e.x - (this._ex ?? e.x); h.w += e.y - (this._ez ?? e.y); this._ex = e.x; this._ez = e.y; }
    if (this.speed) { const h = this.hour + dt * this.speed; if (h >= 24) { this.date++; this.ondate?.(this.date); } this.hour = h % 24; } this.apply();
    { /* somewhere else all of a sudden: a new sky at once */ const b = C.p[1].w, e = this.eye; if (Math.hypot(e.x + b.z - b.x, e.y + b.w - b.y) > .7) { this.lamp && C.all(W, this.lamp, this.wind, e); } } /* the next picture of the clouds is made a piece at a time while this one is shown, and comes in as a whole */ const fast = this.speed > .5; if (C.k < 1) C.k = Math.min(1, C.k + dt / (fast ? .5 : 5)); else if (C.i < 0) { if (this.speed || this.w0 !== W.cov) C.start(W, this.lamp, this.wind, this.eye); this.w0 = W.cov; } if (C.i >= 0) { this.fr = (this.fr || 0) + 1; if (fast || this.fr % 2 === 0) C.step(fast ? 12 : 1); } this.show();
    { let d = Math.abs(this.hour - this.last); if (d > 12) d = 24 - d; const lowSun = this.u.uTrue.value.y < .3 && this.u.uTrue.value.y > -.16; if (d > (fast ? .4 : lowSun ? .035 : .12) || Math.abs(this.over - this.lo) > .06 || Math.abs(this.mist - this.lm) > .1) this.bakeEnv(); }
  }
}
