// What broad leaves of warm countries look like from close by: a rib, side veins, fringes and slits, old ends, and light that comes through.
// lf: how far along the leaf, how far across (-1 to 1), and the length in meters plus 10 for a leaf slit by the wind, plus 20 for one made of leaflets.
import * as THREE from 'three';
import { kitMaterial, WEAR } from './kits.js';
import { GLSL_NOISE } from './lib.js';
import { BUMP } from './reef.js';
const LEAF = `{float gd=length(vViewPosition),nr=1.-smoothstep(10.,30.,gd);vec3 wp=cameraPosition+(vec4(vFogP,0.)*viewMatrix).xyz,c=diffuseColor.rgb;
if(vLf.z>0.){float ty=floor(vLf.z*.1),L=vLf.z-ty*10.,t=vLf.x,e=vLf.y,ae=abs(e),n1=n3(wp*2.1),n2=n3(vec3(t*L*23.,e*6.,floor(wp.x*.7)*3.));
if(ty>1.5){/* leaflets on both sides of the rib */float u=(t*L-ae*.05)*30.,w=abs(fract(u)-.5)*2.;if(ae>.12&&w>mix(.94,.22,smoothstep(.1,1.,ae)))discard;c*=mix(1.,.72+.42*(1.-w),nr)*(.78+.44*n1);rfH=(1.-w)*.004*nr;}
else{float u=(t*L-ae*.055)*(ty>.5?30.:44.),w=abs(fract(u)-.5)*2.;if(ty>.5){/* the wind tears a large leaf along its veins */float k=floor(u*.2),h=fract(sin(k*12.9+step(0.,e)*41.+floor(wp.z*.4)*7.7)*4375.5);if(h>.55&&ae>.30+.5*fract(h*17.)&&fract(u*.2)>.93-.13*ae)discard;}
c*=mix(1.,.78+.30*w,nr*.9)*(.80+.40*n1)*mix(1.,.84+.32*n2,nr);c=mix(c,vec3(.27,.32,.12),smoothstep(.09,.02,ae)*.6);c=mix(c,vec3(.33,.25,.10)*(.6+.6*n2),smoothstep(.70,1.02,t*.52+ae*.24+n1*.40)*.85);rfH=(w*.0030+smoothstep(.10,.0,ae)*.008)*nr;}
}else if(vFx.y>.94&&vFx.y<.96){/* the trunk of a palm: rings of old leaf bases, fibres, lichen */float r=fract(vL.y*96.+.35*n3(vL*vec3(90.,40.,90.))),f=n3(vL*vec3(560.,26.,560.));c*=mix(1.,(.62+.55*smoothstep(.0,.35,r)*smoothstep(1.,.8,r))*(.62+.76*f),nr);c=mix(c,vec3(.34,.35,.29),smoothstep(.60,.78,n3(wp*3.1))*.45);rfH=(smoothstep(.0,.3,r)*.012+f*.006)*nr;}
diffuseColor.rgb=c;lfT=vFx.y>.9&&vLf.z<=0.?vec3(0.):c;}`;
export function frond() {
  const m = kitMaterial({ double: 1 }), f = m.onBeforeCompile; m.onBeforeCompile = s => {
    f(s); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 lf;varying vec3 vLf;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvLf=lf;');
    s.fragmentShader = s.fragmentShader.replace(WEAR, '').replace('float wearR=0.;', 'float wearR=0.,rfH=0.;varying vec3 vLf;vec3 lfT=vec3(0.);' + GLSL_NOISE).replace('#include <color_fragment>', '#include <color_fragment>\n' + LEAF).replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n' + BUMP)
      /* sun on the far side comes through, warmer and greener */.replace('#include <lights_physical_pars_fragment>', THREE.ShaderChunk.lights_physical_pars_fragment.replace('vec3 irradiance = dotNL * directLight.color;', 'vec3 irradiance = dotNL * directLight.color;reflectedLight.directDiffuse+=saturate(-dot(geometryNormal,directLight.direction))*directLight.color*lfT*vec3(.56,.66,.20)*RECIPROCAL_PI;'))
      .replace('#include <lights_fragment_end>', `
#ifdef USE_FOG
if(lfT.g>0.){float k2;vec3 wp=cameraPosition+(vec4(vFogP,0.)*viewMatrix).xyz,wn=(vec4(geometryNormal,0.)*viewMatrix).xyz;vec4 g2=giAt(wp,-wn,.5,k2);giV.rgb=mix(giV.rgb,giV.rgb*.86+g2.rgb*vec3(.50,.60,.26),k2);}
#endif
#include <lights_fragment_end>`);
  }; m.customProgramCacheKey = () => 'frond'; return m;
}
