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
        : 'if(texelFetch(aT,ivec2(' + (nb * 3 + 4) + ',int(vRw+.5)),0).w>3.5&&texelFetch(aT,ivec2(' + (nb * 3 + 4) + ',int(vRw+.5)),0).w<4.5){vec2 q=p.xz*vec2(24.,17.);q.x+=.5*mod(floor(q.y),2.);vec2 f=fract(q)-.5;float e=max(abs(f.x),abs(f.y));return smoothstep(.50,.34,e)*(.75+.25*n3(p*60.));}return n3(p*vec3(70.,42.,16.))*.6+n3(p*vec3(170.,110.,38.))*.4;'}}`)
      .replace('#include <color_fragment>', `#include <color_fragment>
      int rw=int(vRw+.5);float fd=length(vViewPosition),fk=1.-smoothstep(10.,38.,fd);float hn=mix(.5,hd(vR),fk);vec4 tn=texelFetch(aT,ivec2(${nb * 3 + 4},rw),0);diffuseColor.rgb*=mix(tn.rgb,vec3(1.),vH);${kind === 'elephant' ? '' : `
      /* stripes, patches and scales are worked out per pixel, so they stay sharp up close */
      if(tn.w>1.5){float wb=n3(vR*3.)*1.6;if(tn.w<2.5){float leg=smoothstep(1.02,.84,vR.y),nk=smoothstep(.42,.72,vR.z)*step(1.2,vR.y),rm=smoothstep(-.42,-.78,vR.z)*(1.-leg);float a=vR.z*31.+wb*2.6,b=vR.y*44.+wb*2.,c=(vR.z*.78+vR.y*.62)*34.+wb*1.6,d=(vR.y*1.1-vR.z*.35)*32.+wb*2.;float s=mix(mix(mix(sin(a),sin(c),nk),sin(d),rm),sin(b),leg);float k=smoothstep(-.10,.16,s);float dk=smoothstep(.16,.05,dot(diffuseColor.rgb,vec3(.33)));diffuseColor.rgb=mix(mix(vec3(.022,.019,.017),vec3(.72,.68,.61),k),diffuseColor.rgb,max(vH,dk*(1.-leg)));}
      else if(tn.w<3.5){vec3 q=vR*vec3(4.6,3.7,4.6)+n3(vR*4.)*.35,i=floor(q),f=fract(q);float d1=9.,d2=9.;for(int x=-1;x<=1;x++)for(int y=-1;y<=1;y++)for(int z=-1;z<=1;z++){vec3 g=vec3(x,y,z),h=fract(sin(vec3(dot(i+g,vec3(127.1,311.7,74.7)),dot(i+g,vec3(269.5,183.3,246.1)),dot(i+g,vec3(113.5,271.9,124.6))))*43758.5453);vec3 r=g+h*.86-f;float d=dot(r,r);if(d<d1){d2=d1;d1=d;}else if(d<d2)d2=d;}float e=smoothstep(.05,.15,sqrt(d2)-sqrt(d1));float lo=smoothstep(.55,1.35,vR.y);diffuseColor.rgb=mix(mix(vec3(.62,.50,.31),mix(vec3(.33,.13,.035),vec3(.20,.075,.02),n3(vR*9.)),e*lo),diffuseColor.rgb,vH);}
      /* dogs: spots, a dark saddle, a sheepdog's white collar and socks, a pale bib */else if(tn.w>4.5){float f=n3(vR*14.)*.5+n3(vR*37.)*.5-.5,ax=abs(vR.x);vec3 k=vec3(1.);if(tn.w<5.5){float s=n3(vR*vec3(23.,21.,19.)+4.);k=mix(vec3(1.18,1.16,1.10),vec3(.03),smoothstep(.60,.66,s));}else if(tn.w<6.5){float s=smoothstep(.60,.68,vR.y+f*.16)*smoothstep(-.62,-.50,vR.z)*smoothstep(.34,.22,vR.z+f*.1);s=max(s,smoothstep(.66,.72,vR.z+f*.03));s=max(s,smoothstep(1.0,1.04,vR.y+f*.04)*step(vR.z,.56));s=max(s,smoothstep(-.46,-.52,vR.z)*.75*step(.7,vR.y));k=mix(vec3(.78,.42,.17),vec3(.035,.03,.028),s);}else if(tn.w<7.5){float s=smoothstep(.024,.014,ax+f*.01)*step(.50,vR.z)*step(.93,vR.y);s=max(s,smoothstep(.655,.69,vR.z+f*.04));s=max(s,smoothstep(.20,.26,vR.z+f*.08)*smoothstep(.44,.38,vR.z)*smoothstep(.92,.84,vR.y));s=max(s,smoothstep(.20,.15,vR.y+f*.04));s=max(s,step(vR.z,-.70)*smoothstep(.93,.98,vR.y));k=mix(vec3(.034,.031,.03),vec3(1.15,1.13,1.08),s);}else if(tn.w<8.5){float s=smoothstep(.19,.24,vR.z+f*.05)*smoothstep(.45,.38,vR.y);s=max(s,smoothstep(.13,.09,vR.y+f*.03));s=max(s,smoothstep(.41,.44,vR.z+f*.02));s=max(s,smoothstep(.013,.007,ax)*step(.30,vR.z)*step(.52,vR.y));k=mix(vec3(.88,.42,.13),vec3(1.16,1.13,1.08),s);}diffuseColor.rgb*=mix(k,vec3(1.),vH);}}`}diffuseColor.rgb*=mix(${kind === 'elephant' ? '.62+.76*hn' : 'mix(.58,.80,step(4.5,tn.w))+mix(.84,.40,step(4.5,tn.w))*hn'},1.,vH*.6);
      vBl=0.;float bn=n3(vR*9.)*.6+n3(vR*31.)*.4;for(int i=0;i<4;i++){vec4 wo=texelFetch(aT,ivec2(${nb * 3}+i,rw),0);float r=wo.w;if(r>0.){vec3 d=vR-wo.xyz;d.y*=d.y<0.?.55:1.;vBl=max(vBl,smoothstep(1.,.45,length(d)/r+(bn-.5)*1.1));}}
      diffuseColor.rgb=mix(diffuseColor.rgb,mix(vec3(.20,.004,.003),vec3(.055,.001,.001),bn),vBl*.94);`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor=mix(mix(roughnessFactor,.42,vH),.22,vBl);')
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
      if(fk>0.){vec3 dx=dFdx(vViewPosition),dy=dFdy(vViewPosition);float b=${kind === 'elephant' ? '.030' : '(tn.w>3.5&&tn.w<4.5?.020:tn.w>4.5?.004:.007)'}*fk*(1.-vH);float hx=dFdx(hn),hy=dFdy(hn);vec3 r1=cross(dy,normal),r2=cross(normal,dx);float dt=dot(dx,r1);vec3 gr=sign(dt)*(hx*r1+hy*r2);vec3 q=abs(dt)*normal+b*gr;float ql=length(q);if(ql>1e-12)normal=q/ql;}`);
  };
  m.customProgramCacheKey = () => 'hide' + kind; return m;
}
