// World-space surfaces reuse the same decoded textures as the main island.
import * as T from 'three';
import {env} from './env.js';

export function surfaces(tex,low){
  const m=new T.MeshStandardMaterial({vertexColors:true,roughness:.85});
  m.customProgramCacheKey=()=>low?'clay-mobile':'clay';
  m.onBeforeCompile=s=>{
    env(s);
    for(const name of ['conc','concN','gravel','grass'])s.uniforms['coast_'+name]={value:tex[name]};
    s.vertexShader=s.vertexShader.replace('#include <common>',`#include <common>
      varying vec3 bankP,bankN;`).replace('#include <begin_vertex>',`#include <begin_vertex>
      bankP=(modelMatrix*vec4(position,1.)).xyz-vec3(3500.,28.4,0.);
      bankN=normal;`);
    s.fragmentShader=s.fragmentShader.replace('#include <common>',`#include <common>
      uniform sampler2D coast_conc,coast_concN,coast_gravel,coast_grass;
      varying vec3 bankP,bankN;
    `).replace('#include <color_fragment>',`#include <color_fragment>
      vec3 bp=bankP,bn=normalize(bankN);
      vec2 st=abs(bn.y)>.58?bp.xz:vec2(abs(bn.x)>.62?bp.z:bp.x,bp.y);
      float closeBy=1.-smoothstep(18.,75.,length(vViewPosition));
      float topFace=max(bn.y,0.);
      vec3 plaster=texture2D(coast_conc,st*.29).rgb;
      vec3 grit=texture2D(coast_gravel,st*.26).rgb;
      vec2 bump=texture2D(coast_concN,st*.29).xy*2.-1.;
      float wetArea=uWet*(.5+.45*topFace);
      float mR=.85;
      if(bp.y<.17 && topFace>.48){
        float vegetation=smoothstep(.01,.12,diffuseColor.g-diffuseColor.r);
        vec3 turf=texture2D(coast_grass,st*.19).rgb;
        float broad=texture2D(coast_gravel,st*.037+vec2(.32,.5)).r;
        float drift=.26*sin(bp.x*.19)+.12*sin(bp.x*.53)+.14*(grit.g-.25);
        float trench=abs(abs(bp.z+drift)-2.18-.08*sin(bp.x*.23));
        float track=(1.-smoothstep(.025,.26+.20*broad,trench))*smoothstep(-1.,2.,bp.x);
        float soil=clamp(.35+grit.r*2.8+broad*.75,.32,1.48);
        diffuseColor.rgb*=mix(vec3(soil),clamp(turf*4.1+.31,.31,1.55),vegetation);
        diffuseColor.rgb*=1.-clamp(.56-grit.r*.77,.05,.52)*track;
        wetArea=clamp(wetArea*(.8+track+.32*soil),0.,1.);
        bump*=1.7;
        ${low?'':`vec3 pebble=texture2D(coast_gravel,st*.94).rgb;
        diffuseColor.rgb*=mix(1.,clamp(.61+pebble.g*2.,.5,1.5),closeBy*.67);`}
      }else{
        float baseDirt=(1.-smoothstep(.15,.95+grit.r*1.7,bp.y))*(1.-abs(bn.y));
        diffuseColor.rgb*=clamp(.57+plaster.r*1.52,.54,1.35)*(1.-baseDirt*.39);
        if(bp.y>2.9&&bn.y>.92&&bn.y<.986){
          vec2 tile=fract(st*vec2(4.,2.7));
          float seam=smoothstep(.015,.11,tile.x)*smoothstep(.02,.10,tile.y);
          diffuseColor.rgb*=mix(1.,(.58+.42*seam)*(.87+.13*sin(tile.x*6.283)),closeBy);
          bump.x+=cos(tile.x*6.283)*.32*closeBy;
        }
        if(bp.y>.6&&abs(bp.z)>14.&&abs(bn.z)>.97&&diffuseColor.b>diffuseColor.r*2.1){
          mR=.18;bump*=.09;
          float lit=step(.41,fract(sin(dot(floor(bp.xy/vec2(3.5,3.28)),vec2(5.7,37.9)))*438.9));
          totalEmissiveRadiance+=vec3(1.,.49,.19)*uNight*lit*.53;
        }
      }
      diffuseColor.rgb*=1.-.24*wetArea;
      if(uNight>.001&&abs(bp.z)<21.){
        float lampX=mod(bp.x+3500.+8.,16.)-8.;
        vec3 lampD=vec3(lampX,bp.y-3.1,abs(bp.z)-8.);
        totalEmissiveRadiance+=diffuseColor.rgb*vec3(1.,.53,.19)*uNight*3.4/(1.+dot(lampD,lampD)*.34);
      }
    `).replace('#include <roughnessmap_fragment>','float roughnessFactor=mix(mR,.15,wetArea);')
      .replace('#include <normal_fragment_maps>',`vec3 bankB=abs(bn.y)>.58?vec3(bump.x,0.,bump.y):abs(bn.x)>.62?vec3(0.,bump.y,bump.x):vec3(bump,0.);
        normal=normalize(normal+mat3(viewMatrix)*bankB*(.33-.15*wetArea)*closeBy);`);
  };
  return m;
}

// Use alpha-cutout branch clusters only near the living parts of the coast.
export function canopy(group,tex,points,low){
  const mat=new T.MeshLambertMaterial({map:tex.leaf_oak,side:T.DoubleSide,alphaTest:.45,color:0xabc685});
  const quad=new T.PlaneGeometry(1,1),o=new T.Object3D();
  const byCell=new Map();
  for(const p of points){
    const key=Math.floor(p[0]/105)+','+Math.floor(p[2]/105);
    if(!byCell.has(key))byCell.set(key,[]);
    byCell.get(key).push(p);
  }
  for(const row of byCell.values()){
    const n=low?6:11,m=new T.InstancedMesh(quad,mat,n*row.length);
    let i=0;
    for(const [x,y,z,r] of row)for(let j=0;j<n;j++){
      const a=j*2.4+x;
      o.position.set(x+r*.68*Math.sin(a),28.4+y+.6*Math.sin(a*7),z+r*.68*Math.cos(a));
      o.rotation.set(-.4+.45*Math.cos(a*5),a,.35*Math.sin(a*3),'YXZ');
      o.scale.set(r*1.8,r*1.5,1);o.updateMatrix();m.setMatrixAt(i++,o.matrix);
    }
    m.castShadow=m.receiveShadow=true;m.computeBoundingSphere();group.add(m);
  }
}

export function cutMetal(){
  const m=new T.MeshStandardMaterial({vertexColors:true});
  m.onBeforeCompile=s=>{
    env(s);
    s.fragmentShader=s.fragmentShader.replace('#include <roughnessmap_fragment>',
      'float alloy=step(.41,diffuseColor.g)*step(.38,diffuseColor.r);float roughnessFactor=mix(.74,.24,alloy);')
    .replace('#include <metalnessmap_fragment>','float metalnessFactor=.83*alloy;');
  };
  m.customProgramCacheKey=()=>'hand-forged';
  return m;
}
