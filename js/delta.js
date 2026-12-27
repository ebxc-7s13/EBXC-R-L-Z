// A fictional Telugu coast. Geometry is assembled once, away from startup.
import * as T from 'three';
const Y=28.4, TAU=Math.PI*2, sin=Math.sin, cos=Math.cos;
const width=x=>Math.min(425,45+(x-3480)*.62)+12*sin(x*.039)+8*sin(x*.105);
export function height(x,z){
  const edge=Math.min(x-3480-12*sin(z*.08),width(x)-Math.abs(z));
  return Y+Math.max(-3.1,Math.min(0,edge*.13));
}
const cube=new T.BoxGeometry(), ball=new T.SphereGeometry(.5,8,5),
  drum=new T.CylinderGeometry(.5,.5,1,9), skirt=new T.CylinderGeometry(.32,.5,1,10),
  tire=new T.TorusGeometry(.43,.07,5,14);
const paint=new T.MeshStandardMaterial({vertexColors:true,roughness:.84});
const tmp=new T.Object3D(),ink=new T.Color();
class Batch {
  constructor(){this.p=[];this.n=[];this.c=[];this.i=[]}
  put(g,x,y,z,w,h,d,c,rx=0,ry=0,rz=0){
    tmp.position.set(x,y,z);tmp.scale.set(w,h,d);tmp.rotation.set(rx,ry,rz);tmp.updateMatrix();
    const a=g.attributes.position,b=g.attributes.normal,v=new T.Vector3(),base=this.p.length/3;
    const normal=new T.Matrix3().getNormalMatrix(tmp.matrix);ink.set(c);
    for(let j=0;j<a.count;j++){
      v.fromBufferAttribute(a,j).applyMatrix4(tmp.matrix);this.p.push(v.x,v.y,v.z);
      v.fromBufferAttribute(b,j).applyMatrix3(normal).normalize();this.n.push(v.x,v.y,v.z);
      this.c.push(ink.r,ink.g,ink.b);
    }
    for(const j of g.index.array)this.i.push(base+j);
  }
  box(...a){this.put(cube,...a)}
  orb(...a){this.put(ball,...a)}
  cyl(...a){this.put(drum,...a)}
  mesh(mat=paint){
    const g=new T.BufferGeometry();
    for(const [k,a] of [['position',this.p],['normal',this.n],['color',this.c]])g.setAttribute(k,new T.Float32BufferAttribute(a,3));
    g.setIndex(this.i);g.computeBoundingSphere();
    const m=new T.Mesh(g,mat);m.receiveShadow=true;return m;
  }
}
const dark=0x262528,cream=0xffefd1,red=0xad4231,gold=0xffb321,leaf=0x497936,blue=0x286476;
const cloth=[0x124e6e,0xc02266,0xe4891f,0x318980,0xe9e2cd,0x54448b,0x889c48,0x9b343e];
function person(i,legs=true){
  const b=new Batch(),skin=[0x884c33,0xa96340,0x603723,0xbe8055,0x77432e][i%5],
    style=i%10,sari=style===1||style===4||style===7,veil=style===2,cap=style===3,
    shirt=veil?0x201f28:cap?cream:style===5?skin:cloth[i%8];
  b.orb(0,1.55,0,.31,.39,.32,veil?dark:skin);
  b.orb(0,1.68,-.028,.32,.19,.33,cap?cream:dark);
  if(veil)b.box(0,1.57,.15,.19,.048,.025,skin);
  b.orb(0,1.14,0,.45,.72,.31,shirt);
  for(const s of [-1,1]){
    b.cyl(.246*s,1.04,0,.117,.6,.12,veil||cap?shirt:skin,0,0,s*.12);
    b.orb(.216*s,1.27,0,.155,.23,.19,shirt);
    if(legs)b.box(s*.107,.42,0,.154,.84,.19,0x353945);
  }
  if(sari||veil||cap||style===5)b.put(skirt,0,.58,0,.55,cap?.61:1,.43,style===5?cream:shirt);
  if(sari){
    b.box(0,1.15,.156,.155,.7,.039,cloth[(i+3)%8],0,0,-.55);
    b.cyl(0,.118,0,.545,.04,.43,gold);b.orb(.12,1.55,-.16,.18,.18,.2,dark);
  }
  return b;
}
function vehicle(kind,rider=false){
  const b=new Batch(),auto=kind==='AUTO',car=kind==='CAR',cycle=kind==='CYCLE';
  for(const z of [-.79,.79])for(const x of car||auto&&z<0?[-.62,.62]:[0]){
    b.put(tire,x,.31,z,.62,.62,.9,dark,0,Math.PI/2);
    b.cyl(x,.31,z,.15,.18,.15,0xaaaaa5,0,0,Math.PI/2);
    for(let i=0;i<3;i++)b.box(x,.31,z,.019,.535,.022,0x999999,i*Math.PI/3);
  }
  if(auto||car){
    b.box(0,.49,-.11,1.34,.39,2.13,auto?gold:cream);
    b.box(0,.91,-.69,1.36,.65,.97,auto?dark:blue);
    b.box(0,1.04,.74,1.31,.43,.1,blue,-.18);
    b.box(0,.72,.8,1.32,.32,.16,auto?gold:cream);
    for(const s of [-1,1]){
      b.box(.61*s,1.24,.63,.065,1.16,.07,dark,-.15);
      b.box(.49*s,.7,.894,.18,.105,.04,cream);
      b.box(.54*s,.56,-1.19,.16,.13,.04,red);
    }
    b.box(0,1.79,-.25,1.41,.18,1.98,auto?dark:cream);
    b.box(0,1.63,-1.12,1.3,.3,.09,auto?dark:cream);
    b.box(0,.53,.989,.38,.11,.025,0xffd42d);
  }else{
    for(const s of [-1,1])b.box(0,.56,.38*s,.065,.067,.96,cycle?blue:red,-s*.55);
    b.box(0,.82,.06,.083,.07,1.05,dark);
    b.box(0,.76,.64,.069,1,.065,dark,-.3);
    b.box(0,1.21,.49,.65,.047,.055,dark);
    b.box(0,.91,-.25,.24,.09,.43,dark);
    if(!cycle){b.orb(0,.72,.19,.43,.44,1.02,red);b.box(0,.48,0,.35,.38,.45,dark)}
  }
  if(rider&&!car){
    b.orb(0,1.2,0,.46,.6,.32,cream);b.orb(0,1.58,0,.32,.34,.33,auto?0x7f4526:dark);
    for(const s of [-1,1]){
      b.box(.21*s,1.23,.23,.1,.105,.55,0x904b32,.24);
      b.box(.17*s,.88,.06,.17,.17,.5,0x30374a,.36);
      b.box(.18*s,.58,.24,.135,.49,.15,0x30374a,-.13);
      b.box(.18*s,.34,.31,.16,.11,.28,dark);
    }
  }
  return b.mesh();
}
function animal(k){
  const b=new Batch(),cow=k===0,rat=k===2,c=rat?0x605354:cow?0xead5ad:0xa66939;
  if(k===3){
    for(let j=0;j<15;j++)b.orb(.15*sin(j*.68),.046,j*.113-.75,.116,.09,.22,j%3?0x4a3924:0x957c49);
  }else{
    b.orb(0,.83,0,.68,.76,1.57,c);
    b.orb(0,1.01,.59,.47,.72,.55,c);
    if(cow){
      for(const s of [-1,1]){
        b.orb(.27*s,.85,-.23,.19,.42,.58,0x855034);
        b.orb(.23*s,.91,.31,.22,.47,.31,0x916146);
      }
      b.orb(0,.49,-.48,.42,.31,.39,0xd59e80);
    }b.orb(0,1.1,.83,.48,.57,.59,c);
    b.orb(0,1,1.08,.35,.28,.31,dark);
    b.box(0,.77,-.94,.052,.054,.73,c,-.52);
    for(const s of [-1,1]){
      for(const z of [-.5,.5]){
        b.orb(.21*s,.57,z,.24,.45,.26,c);
        b.cyl(.21*s,.295,z,.116,.51,.125,c);
        b.orb(.21*s,.071,z+.025,.16,.14,.21,dark);
      }
      b.orb(.25*s,1.26,.81,.22,.15,.15,c);
      if(cow)b.cyl(.16*s,1.42,.82,.07,.29,.07,dark,0,0,-s*.4);
      b.orb(.17*s,1.18,1,.057,.057,.057,dark);
    }
    if(cow)b.orb(0,1.14,.45,.5,.45,.56,c);
  }
  return b.mesh();
}
export async function build(low){
  let seed=721;
  const rand=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296),pick=a=>a[Math.floor(rand()*a.length)];
  const root=new T.Group(),walls=[],stands=[],pools=[],signs=[],wet=new Batch();
  root.name='INDIA';root.visible=false;
  const chunks=new Map();
  function chunk(x,z){
    const id=Math.floor(x/75)+','+Math.floor(z/75);
    if(!chunks.has(id))chunks.set(id,new Batch());
    return chunks.get(id);
  }
  function block(x,z,w,h,d){walls.push([x,Y+h/2,z,w,h,d])}
  const ground=new T.PlaneGeometry(1100,1160,220,232);ground.rotateX(-Math.PI/2);ground.translate(3950,0,0);
  const a=ground.attributes.position,colors=[];
  for(let i=0;i<a.count;i++){
    const x=a.getX(i),z=a.getZ(i),y=height(x,z);a.setY(i,y);
    ink.set(y<Y||Math.abs(z)>width(x)-17?0xd2b37d:x>3970?0x819244:0xae885c).multiplyScalar(.84+.19*rand());
    colors.push(ink.r,ink.g,ink.b);
  }
  ground.setAttribute('color',new T.Float32BufferAttribute(colors,3));ground.computeVertexNormals();
  const land=new T.Mesh(ground,paint);land.receiveShadow=true;root.add(land);
  const pause=()=>new Promise(r=>setTimeout(r,0));
  const names=['కూరగాయలు • VEGETABLES','పూల మార్కెట్ • FLOWERS','చాయ్ • TEA','మెడికల్స్ • PHARMACY','వస్త్రాలు • TEXTILES','కిరాణా • STORES','సినిమా • TONIGHT','ఆటో • AUTO STAND','కడలిపురం • KADALAPURAM','రేవు • REVU','పల్లె • PALLE','సైకిల్ • CYCLES'];
  function board(x,y,z,id,w=5,h=.85,side=1){
    signs.push([x,y,z,id,w,h,side]);
  }
  const towns=[[3610,6,7],[3860,5,5],[4140,4,2],[4330,3,1]];
  for(const [cx,count,levels] of towns){
    const rural=levels<3;
    for(const side of [-1,1])for(let j=-count;j<=count;j++){
      if(j===0)continue;
      const x=cx+j*13,z=side*(rural?21:23),b=chunk(x,z);
      const floors=1+Math.floor(rand()*levels),h=3.28*floors,w=10+rand()*2;
      block(x,z,w,h,11);
      b.box(x,h/2,z,w,h,11,pick([0xe3c282,0xe5ae9b,0xece0bc,0x82bbae,0xaeb4cf,0xd9b6c0]));
      b.box(x,h+.12,z,w+.55,.24,11.6,rural?red:cream);
      if(rural){
        for(const s of [-1,1])b.box(x,h+.89,z+2.9*s,w+.85,.21,6.34,red,.26*s);
      }else{
        b.cyl(x+2,h+1.04,z,1.7,1.9,1.7,dark);
        for(let i=0;i<3;i++)b.cyl(x+2,h+.52+i*.5,z,1.77,.06,1.77,0x505155);
      }
      // Awnings and window hoods cast narrow bands of shade on the plaster.
      const front=z-side*5.54;
      b.box(x,.22,front,w,.44,.11,0x665848);
      for(let j=0;j<6;j++)b.box(x,2.17+j*.11,front-side*.029,w,.11,.063,ink.set(0x725d4b).multiplyScalar(1.32-j*.14).getHex());
      for(let f=0;f<floors;f++){
        b.box(x,f*3.28+2.94,front-side*.42,w+.2,.17,1.35,cream);
        for(const dx of [-3.5,0,3.5]){
          b.box(x+dx,1.44+f*3.28,front,2.29,f?1.51:2.66,.16,f?blue:0x53585b);
          for(let n=-1;n<2;n++)b.box(x+dx,1.45+f*3.28+n*.47,front-side*.11,2.31,.049,.05,0xb0a891);
        }
        if(f){
          b.box(x,3.28*f+.79,front-side*.94,w,.07,.07,dark);
          for(let n=-5;n<=5;n++)b.box(x+n*.94,3.28*f+.41,front-side*.94,.048,.86,.048,dark);
        }
      }
      board(x,2.94,front-side*1.15,Math.floor(rand()*6),7,.86,-side);
      board(x+1.69,1.49,front-side*.14,6,1,1.7,-side);
    }
    for(const s of [-1,1]){
      const z=s*(rural?57:58);
      for(let j=-count;j<=count;j++){
        const x=cx+j*13;if(Math.abs(z)+9>width(x))continue;
        const b=chunk(x,z),h=3+Math.floor(rand()*levels)*3;
        b.box(x,h/2,z,10,h,12,pick([cream,0xa6b7af,0xe0a47f]));block(x,z,10,h,12);
        b.box(x,h+.1,z,11,.25,13,red);
        for(let f=0;f<h;f+=3)for(const dx of [-3,0,3])b.box(x+dx,f+1.45,z-s*6,1.36,1.6,.1,blue);
      }
    }
    const row=chunk(cx,0);
    row.box(cx,.033,0,8,.045,145,rural?0x92683f:0x70675e);
    board(cx-14,3.8,-7.4,cx===3610?8:cx===3860?9:10,8,1.1);
    for(const dx of [-17,-11])row.cyl(cx+dx,1.9,-7.4,.11,3.8,.11,dark);
    for(const [k,s] of [['AUTO',1],['CYCLE',-1]]){
      const x=cx+3*s,z=9*s,m=vehicle(k);
      m.position.set(x,Y,z);m.rotation.y=Math.PI/2;root.add(m);stands.push([x,z,k]);
      row.box(x,1.34,z+s,.09,2.68,.09,dark);board(x,2.55,z+s,k==='AUTO'?7:11,3.2,.72,-s);
    }
    await pause();
  }
  // Trunk road, broken shoulders, open drains, cables and palms.
  for(let x=3504;x<4450;x+=16){
    const b=chunk(x,0),mud=x>3980;
    b.box(x,.018,0,16,.04,13,mud?0x987045:0x504f4c);
    for(const s of [-1,1]){
      b.box(x,.009,s*7.45,16,.04,1.9,0x896544);
      if(!mud)b.box(x,.046,s*5.75,15.9,.012,.09,0xdbcda6);
      if(x%32===0){
        b.cyl(x,3.7,s*15,.19,7.4,.19,0x77716a);
        b.box(x,6.91,s*15,.13,.14,1.95,dark);
        for(const dz of [-.6,.6])for(const dir of [-1,1])b.box(x+8*dir,6.5,s*15+dz,16.1,.038,.038,dark,0,0,-dir*.052);
      }
      for(let j=0;j<6;j++){
        const xx=x+rand()*15-8,z=s*(4.4+rand()*3);
        b.orb(xx,.041,z,.6+rand()*2,.016,.3+rand(),mud?0x704828:0x665c50);
        if(j===0)wet.orb(xx,.058,z,1+rand()*3,.022,.62+rand(),0x686a60);
      }
    }
    if(!mud)for(const dx of [-4,4])b.box(x+dx,.044,0,3,.01,.097,cream);
    if(x%64===0){
      const z=rand()>.5?14:-14;
      for(let i=0;i<65;i++){
        const r=rand(),dx=sin(i)*r*2.1,dz=cos(i)*r*1.14;
        if(i%3)b.orb(x+dx,.08+(1-r)*rand()*.72,z+dz,.25+rand()*.44,.26,.38,pick([dark,0x776554,0x635a42,0x415352]));
        else b.box(x+dx*1.8,.077,z+dz*2,.27,.04,.36,pick([cream,blue,red,0x89c4c8]),.2,rand()*3);
      }
    }
  }
  for(let i=0;i<250;i++){
    const x=3510+rand()*930,z=(rand()<.5?-1:1)*(85+rand()*320);
    if(Math.abs(z)>width(x)-9||Math.abs(z)<130&&x<4000)continue;
    const b=chunk(x,z),h=4+rand()*6;
    b.cyl(x,h/2,z,.32,h,.32,0x7f6243);
    for(let j=0;j<8;j++){
      const r=j*TAU/8;
      b.orb(x+sin(r)*1.57,h+rand()*.44,z+cos(r)*1.57,1.26,.54,4.9,pick([leaf,0x687833,0x284f2c]),.22,r);
    }
  }
  for(let x=4010;x<4440;x+=39)for(let z=-240;z<=240;z+=40){
    if(Math.abs(z)<80||Math.abs(z)+26>width(x))continue;
    const b=chunk(x,z);
    b.box(x,.035,z,37,.068,38,pick([0x91a537,0x598531,0x859530]));
    for(let i=-8;i<=8;i++)b.box(x+i*2,.14,z,.62,.18,37,0x9baa46);
    b.box(x+19,.06,z,1.5,.08,40,0x466d64);
  }
  await pause();
  const vendors=[];
  for(const [cx,n] of [[3610,12],[3860,9],[4140,5],[4330,4]])for(const side of [-1,1])for(let j=-n;j<=n;j++){
    if(Math.abs(j)<2)continue;
    const x=cx+j*5.8,z=side*11.5,b=chunk(x,z),flowers=side===1;
    b.box(x,.43,z,4.7,.81,1.94,0x935532);block(x,z,4.7,.84,1.94);
    for(const dx of [-2.21,2.21])b.cyl(x+dx,1.42,z,.083,2.84,.083,dark);
    const c=pick([red,blue,leaf,gold]);
    for(let i=-4;i<=4;i++){
      b.box(x+i*.58,2.76,z,.581,.12,4.7,i%2?cream:c,-side*.105);
      b.box(x+i*.58,2.36,z-side*2.3,.58,.34,.08,i%2?cream:c);
    }
    board(x,2.38,z-side*2.36,flowers?1:0,3.6,.53,-side);
    for(let k=-2;k<=2;k++){
      const col=flowers?pick([gold,0xff6b13,cream,0xe63865]):pick([0x8aa331,0xc53b21,0x42752e,0x984964]);
      b.cyl(x+k*.89,.91,z,.87,.16,.87,0xc89153);
      for(let l=0;l<7;l++)b.orb(x+k*.89+.27*cos(l),l===6?1.21:1.07,z+.27*sin(l),.28,.26,.28,col);
      if(flowers&&k%2===0)for(let l=0;l<6;l++)b.orb(x+k*.87,2.18-l*.13,z-.48,.144,.16,.14,l%3?gold:cream);
    }
    vendors.push([x,z+side*1.39,side>0?Math.PI:0]);
  }
  // Separate silhouettes for the gopuram, prayer hall and bell tower.
  for(const [x,z,k] of [[3654,88,0],[3858,-100,1],[3940,90,2],[4210,-105,0]]){
    const b=chunk(x,z);block(x,z,22,10,18);
    b.box(x,4,z,22,8,18,k===1?0xd5ede0:cream);
    for(let j=-4;j<=4;j++){
      b.cyl(x+j*2.45,3.65,z-9.25,.65,7.3,.65,k===0?red:cream);
      b.box(x+j*2.45,3,z-9.02,1.5,5.8,.1,blue);
      b.orb(x+j*2.45,5.85,z-9.03,1.5,1.6,.12,blue);
    }
    if(k===0){
      for(let i=0;i<8;i++){
        b.box(x,8.5+i*1.3,z-4,13-i*1.18,1.38,8-i*.68,i%2?0xcd713c:0xe4ae55);
        for(let j=i-7;j<=7-i;j++)b.orb(x+j*.72,8.79+i*1.3,z-8+i*.34,.62,.89,.5,cloth[(j+8+i)%8]);
      }
      for(let j=-2;j<=2;j++)b.orb(x+j*.65,18.99,z-4,.53,1.06,.53,gold);
    }else if(k===1){
      b.orb(x,8,z,14,13,14,0x55988c);
      for(const dx of [-9,9]){
        b.cyl(x+dx,9,z-7,2,18,2,cream);b.orb(x+dx,18,z-7,2.65,3,2.65,0x55988c);
        for(const y of [11,16])b.cyl(x+dx,y,z-7,3,.49,3,0x71ac93);
      }
    }else{
      for(const s of [-1,1])b.box(x+s*5.5,10,z,12.55,.49,19,red,0,0,-s*.39);
      b.box(x,12,z-7,5,10,5,cream);b.box(x,14,z-9.6,2.4,4,.16,blue);
      b.box(x,19,z-7,.36,4.25,.38,dark);b.box(x,19.6,z-7,2.58,.39,.38,dark);
    }
  }
  const plaster=paint.clone();
  plaster.onBeforeCompile=shader=>{
    shader.vertexShader='varying vec3 deltaP;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n deltaP=position;');
    shader.fragmentShader='varying vec3 deltaP;\n'+shader.fragmentShader.replace('#include <color_fragment>',`
      #include <color_fragment>
      vec3 cell=floor(deltaP*24.);
      float grit=fract(52.982*fract(dot(cell,vec3(.06711,.00583,.04612))));
      float stain=sin(deltaP.x*2.+deltaP.z+sin(deltaP.z*4.1))*sin(deltaP.z*3.+deltaP.y*2.2);
      diffuseColor.rgb*=.97+(.16*(grit-.5)+.055*stain)*(1.-smoothstep(12.,64.,length(vViewPosition)));
    `);
  };
  for(const b of chunks.values()){
    const m=b.mesh(plaster);m.position.y=Y;root.add(m);
  }
  chunks.clear();
  const puddles=wet.mesh(new T.MeshStandardMaterial({vertexColors:true,roughness:.076,metalness:.3}));
  puddles.position.y=Y;root.add(puddles);
  // One bilingual sign atlas. White border stays inside its own row.
  const cv=document.createElement('canvas');cv.width=1024;cv.height=1536;
  const ctx=cv.getContext('2d'),signBatch=new Batch(),uv=[];
  for(let i=0;i<names.length;i++){
    ctx.fillStyle=['#146249','#a93b4f','#174883','#8b311c'][i%4];ctx.fillRect(0,i*128,1024,128);
    ctx.strokeStyle='#ffde89';ctx.lineWidth=5;ctx.strokeRect(5,i*128+5,1014,118);
    ctx.fillStyle='#fffada';ctx.font='bold 68px "Nirmala UI", sans-serif';ctx.textAlign='center';ctx.fillText(names[i],512,i*128+86,965);
  }
  const plane=new T.PlaneGeometry();
  for(const [x,y,z,id,w,h,s] of signs){
    signBatch.put(plane,x,y,z,w,h,1,0xffffff,0,s<0?Math.PI:0);
    for(let i=0;i<4;i++)uv.push(plane.attributes.uv.getX(i),1-(id+.015+.97*(1-plane.attributes.uv.getY(i)))/12);
  }
  const tex=new T.CanvasTexture(cv);tex.colorSpace=T.SRGBColorSpace;
  const labels=signBatch.mesh(new T.MeshBasicMaterial({map:tex}));
  labels.geometry.setAttribute('uv',new T.Float32BufferAttribute(uv,2));labels.position.y=Y;root.add(labels);
  await pause();
  function pool(m,n){
    const obj=new T.InstancedMesh(m.geometry,m.material,n);
    obj.frustumCulled=false;obj.instanceMatrix.setUsage(T.DynamicDrawUsage);
    root.add(obj);pools.push(obj);return obj;
  }
  function put(o,x,y,z,r,s=1,rx=0,w=s,h=s,d=s){
    if(o.count>=o.instanceMatrix.count)return;
    tmp.position.set(x,Y+y,z);tmp.rotation.set(rx,r,0,'YXZ');tmp.scale.set(w,h,d);
    tmp.updateMatrix();o.setMatrixAt(o.count++,tmp.matrix);
  }
  const people=Array.from({length:20},(_,i)=>pool(person(i,false).mesh(),80));
  const pants=new Batch();pants.box(0,-.34,0,.145,.68,.17,0x32333c);pants.box(0,-.69,.047,.16,.11,.26,dark);
  const legs=pool(pants.mesh(),680);
  const walkers=[],critters=[],traffic=[];
  const animals=[0,1,2,3].map(k=>pool(animal(k),30));
  const types=['AUTO','BIKE','CYCLE','AUTO','BIKE','CAR','CYCLE','BIKE'];
  const rides=Object.fromEntries([...new Set(types)].map(k=>[k,pool(vehicle(k,true),60)]));
  const shadow=pool(new T.Mesh(new T.CircleGeometry(1,12),new T.MeshBasicMaterial({color:0x291d19,transparent:true,opacity:.32,depthWrite:false})),520);
  for(const [cx,n] of towns){
    for(let i=0;i<n*(low?17:31);i++){
      const kid=i%6===0;
      walkers.push({cx,r:n*10,phase:rand()*TAU,v:kid?3+rand()*2:.7+rand(),s:kid?.56+rand()*.18:.9+rand()*.18,
        id:kid?pick([0,6,8,9,16,18]):Math.floor(rand()*20),z:(i%2?-1:1)*(kid?5.1+rand()*2:6.5+rand()*3)});
    }
    for(let i=0;i<22;i++)critters.push({cx:cx+rand()*100-50,k:i%4,phase:rand()*TAU,z:rand()*16-8});
  }
  for(let i=0;i<72;i++){
    const dir=i%2?1:-1,k=types[(i+Math.floor(i/8))%8];
    traffic.push({x:3510+i*12.8,dir,k,v:k==='CYCLE'?4:k==='BIKE'?11:8,z:-dir*(k==='CYCLE'?4.7:k==='BIKE'?3.4:1.65)});
  }
  const stream=new Batch();stream.cyl(0,.42,.17,.012,.78,.012,0xc5aa61,-.46);
  const trickle=stream.mesh();trickle.position.set(3631,Y,-17.28);trickle.rotation.y=Math.PI;root.add(trickle);
  let t=0;
  function human(id,x,z,r,s,phase){
    put(people[id],x,.049+.025*Math.abs(phase),z,r,s);
    for(const side of [-1,1])put(legs,x+.104*side*s*cos(r),.795*s+.046,z-.104*side*s*sin(r),r,s,side*phase);
    put(shadow,x,.073,z,0,1,-Math.PI/2,.34*s,.29*s,1);
  }
  function update(dt,p,night){
    t+=dt;
    const range=low?76:133;
    for(const o of pools)o.count=0;
    for(const [x,z,r] of vendors)if(Math.abs(x-p.x)<range)human(Math.floor(x)%20,x,z,r,1,0);
    for(const w of walkers){
      if(Math.abs(w.cx-p.x)>range+w.r||Math.abs(w.z-p.z)>range||night>.7&&w.s<.8)continue;
      const u=w.phase+w.v*t/w.r,x=w.cx+w.r*sin(u);
      if(Math.abs(x-p.x)>range)continue;
      const z=w.z+.26*sin(t+w.phase);
      human(w.id,x,z,cos(u)>0?TAU/4:-TAU/4,w.s,.54*sin(w.v*t*3.5+w.phase)*cos(u));
    }
    // Brief, fully clothed adult facing a side wall, away from the play lanes.
    trickle.visible=t%154>81&&t%154<89&&Math.abs(p.x-3631)<65;
    if(trickle.visible)human(8,3631,-17.28,Math.PI,1,0);
    for(const a of traffic){
      const yielding=Math.abs(p.z-a.z)<1.5&&Math.abs(p.x-a.x)<5&&p.y<31;
      let stop=yielding;
      for(const b of traffic)if(a!==b&&a.z===b.z&&(b.x-a.x)*a.dir>0&&(b.x-a.x)*a.dir<5){stop=true;break}
      if(!stop)a.x+=dt*a.dir*a.v;
      if(a.x>4435)a.x=3505;if(a.x<3505)a.x=4435;
      if(Math.abs(a.x-p.x)>range+40||Math.abs(p.z)>range)continue;
      put(rides[a.k],a.x,.055,a.z,a.dir*TAU/4);
      put(shadow,a.x,.074,a.z,0,1,-Math.PI/2,1.28,.68,1);
    }
    for(const {cx,k,phase,z} of critters){
      if(Math.abs(cx-p.x)>range||Math.abs(z-p.z)>range)continue;
      const f=t*[.16,.57,1.7,.72][k]+phase;
      const x=cx+3*sin(f),az=z+1.7*cos(f)+.16*sin(f*6);
      put(shadow,x,.073,az,Math.atan2(3*cos(f),-1.7*sin(f)),1,-Math.PI/2,[.48,.24,.08,.12][k],[.91,.5,.15,.62][k],1);
      put(animals[k],x,.067,az,Math.atan2(3*cos(f),-1.7*sin(f)),[1.17,.54,.145,1][k]);
    }
    for(const o of pools){o.visible=o.count>0;if(o.visible)o.instanceMatrix.needsUpdate=true}
  }
  return {root,update,walls,stands,vehicle,walkers,traffic,critters,vendors};
}
