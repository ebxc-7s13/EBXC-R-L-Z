// Animal skin: fur or wrinkled hide, plus blood that spreads from wounds.
import * as THREE from 'three';
import { env } from './env.js';
import { GLSL_NOISE_EXACT } from './lib.js';
export const HERD = `attribute vec4 si,sw;attribute float aRow;uniform highp sampler2D aT;
mat4 bm(int b){int r=int(aRow+.5);return transpose(mat4(texelFetch(aT,ivec2(b*3,r),0),texelFetch(aT,ivec2(b*3+1,r),0),texelFetch(aT,ivec2(b*3+2,r),0),vec4(0.,0.,0.,1.)));}
mat4 pose(){ivec4 k=ivec4(si+.5);mat4 m=bm(k.x)*sw.x;if(sw.y>0.)m+=bm(k.y)*sw.y;if(sw.z>0.)m+=bm(k.z)*sw.z;if(sw.w>0.)m+=bm(k.w)*sw.w;return m;}`;
export function hideMaterial(kind, tex, nb) {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: kind === 'elephant' ? .88 : .8, metalness: 0, envMapIntensity: .8 });
  const u = { aT: { value: tex } };
  m.onBeforeCompile = s => { env(s);
    Object.assign(s.uniforms, u);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float hard;varying vec3 vR;varying float vH;flat varying float vRw;' + HERD).replace('#include <beginnormal_vertex>', 'mat4 pm=pose();vec3 objectNormal=normalize(mat3(pm)*normal);').replace('#include <begin_vertex>', 'vec3 transformed=(pm*vec4(position,1.)).xyz;vR=position;vH=hard;vRw=aRow;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      varying vec3 vR;varying float vH;flat varying float vRw;uniform highp sampler2D aT;float vBl;${GLSL_NOISE_EXACT}
      float hd(vec3 p){${kind === 'elephant'
        ? 'float w=n3(p*vec3(5.,16.,5.))*.5+n3(p*vec3(13.,38.,13.)+3.)*.3+n3(p*70.)*.2;return w;'
        : 'return n3(p*vec3(70.,42.,16.))*.6+n3(p*vec3(170.,110.,38.))*.4;'}}`)
      .replace('#include <color_fragment>', `#include <color_fragment>
      int rw=int(vRw+.5);vec3 tint=texelFetch(aT,ivec2(${nb * 3 + 4},rw),0).rgb;float fd=length(vViewPosition),fk=1.-smoothstep(10.,38.,fd);float hn=mix(.5,hd(vR),fk);diffuseColor.rgb*=mix(tint,vec3(1.),vH);diffuseColor.rgb*=mix(${kind === 'elephant' ? '.62+.76*hn' : '.58+.84*hn'},1.,vH*.6);
      vBl=0.;float bn=n3(vR*9.)*.6+n3(vR*31.)*.4;for(int i=0;i<4;i++){vec4 wo=texelFetch(aT,ivec2(${nb * 3}+i,rw),0);float r=wo.w;if(r>0.){vec3 d=vR-wo.xyz;d.y*=d.y<0.?.55:1.;vBl=max(vBl,smoothstep(1.,.45,length(d)/r+(bn-.5)*1.1));}}
      diffuseColor.rgb=mix(diffuseColor.rgb,mix(vec3(.20,.004,.003),vec3(.055,.001,.001),bn),vBl*.94);`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor=mix(mix(roughnessFactor,.42,vH),.22,vBl);')
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
      if(fk>0.){vec3 dx=dFdx(vViewPosition),dy=dFdy(vViewPosition);float b=${kind === 'elephant' ? '.030' : '.007'}*fk*(1.-vH);float hx=dFdx(hn),hy=dFdy(hn);vec3 r1=cross(dy,normal),r2=cross(normal,dx);float dt=dot(dx,r1);vec3 gr=sign(dt)*(hx*r1+hy*r2);vec3 q=abs(dt)*normal+b*gr;float ql=length(q);if(ql>1e-12)normal=q/ql;}`);
  };
  m.customProgramCacheKey = () => 'hide' + kind; return m;
}
