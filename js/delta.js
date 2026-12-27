// A fictional Telugu coast. Geometry is assembled once, away from startup.
import * as T from 'three';
import { surfaces,canopy,cutMetal } from './coastlight.js?v=3dafe4bc';
const Y=28.4, TAU=Math.PI*2, sin=Math.sin, cos=Math.cos;
const width=x=>Math.min(425,45+(x-3480)*.62)+12*sin(x*.039)+8*sin(x*.105);
export function height(x,z){
  const edge=Math.min(x-3480-12*sin(z*.08),width(x)-Math.abs(z));
  return Y+Math.max(-3.1,Math.min(0,edge*.13));
}
const cube=new T.BoxGeometry(), ball=new T.SphereGeometry(.5,8,5),
  drum=new T.CylinderGeometry(.5,.5,1,9), skirt=new T.CylinderGeometry(.32,.5,1,10),
  tire=new T.TorusGeometry(.43,.07,5,14);
const steel=cutMetal();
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
  // Horizontal sections, with tapered folds along the warp of the cloth.
  form(rows,color,pleats=0,n=24){
    const first=this.p.length/3;
    ink.set(color);
    for(let i=0;i<rows.length;i++){
      const [y,w,d,z=0]=rows[i],lo=rows[Math.max(0,i-1)],hi=rows[Math.min(rows.length-1,i+1)];
      for(let j=0;j<n;j++){
        const a=j*TAU/n,u=sin(a),v=cos(a),wave=pleats?sin(pleats*a+.85*y):0;
        const scale=1+.046*wave;
        this.p.push(w*u*scale,y,z+d*v*scale);
        const slope=((lo[1]-hi[1])*u*u+(lo[2]-hi[2])*v*v+((lo[3]||0)-(hi[3]||0))*v)/Math.max(.004,hi[0]-lo[0]);
        const r=pleats ? .17*cos(a*pleats+.85*y):0;
        const N=new T.Vector3(u-r*v,slope,v+r*u).normalize();this.n.push(N.x,N.y,N.z);
        const shade=.94+.085*wave;this.c.push(ink.r*shade,ink.g*shade,ink.b*shade);
        if(i){
          const k=first+(i-1)*n+j,l=first+(i-1)*n+(j+1)%n;
          this.i.push(k,l,k+n,l,l+n,k+n);
        }
      }
    }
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
  if(!veil){
    for(const s of [-1,1])b.orb(.065*s,1.56,.141,.032,.026,.026,dark);
    if(sari)b.orb(0,1.615,.155,.022,.025,.024,red);
    if(!sari&&!cap){
      b.put(skirt,0,.62,0,.49,.64,.405,cream);
      b.cyl(0,.34,0,.484,.037,.4,cloth[(i+2)%8]);
      b.box(.119,1.09,-.146,.113,.72,.048,gold,0,0,.08);
      if(style%2===0)b.orb(0,1.71,0,.386,.18,.39,cloth[(i+1)%8]);
    }
  }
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
  const b=new Batch(),cart=kind==='CART',cab=kind==='RICKSHAW',wood=0x92542a;
  function wheel(x,z,r){
    b.put(tire,x,r,z,r*2,r*2,.72,cart?wood:dark,0,Math.PI/2);
    for(let j=0;j<7;j++)b.box(x,r,z,.026,r*1.79,.024,cart?gold:cream,j*Math.PI/7);
    b.cyl(x,r,z,.14,.17,.14,red,0,0,Math.PI/2);
  }
  if(cart){
    for(const s of [-1,1]){
      wheel(.81*s,-.38,.59);
      b.box(.58*s,.8,.94,.09,.11,3.8,wood);
      for(let j=0;j<3;j++)b.box(.69*s,.91+.13*j,-.48,.075,.09,1.97,j===1?gold:red);
    }
    b.box(0,.69,-.46,1.46,.19,2,wood);
    b.box(0,.87,2.39,1.75,.12,.13,wood);
    for(let j=-1;j<=1;j++)b.orb(.4*j,1,-.89,.46,.62,.82,0xcfa768);
    b.orb(0,.91,2.07,.87,.93,1.91,cream);
    b.orb(0,1.29,2.54,.63,.62,.86,cream);
    b.orb(0,1.27,2.97,.56,.73,.65,cream);
    b.orb(0,1.11,3.24,.46,.34,.32,0x544138);
    for(const s of [-1,1]){
      b.cyl(s*.21,1.74,2.88,.089,.64,.099,blue,0,0,-s*.46);
      b.orb(s*.23,1.36,3.13,.071,.076,.076,dark);
      b.orb(s*.36,1.4,2.86,.36,.15,.19,0xb28566);
      for(const z of [1.47,2.54]){
        b.cyl(s*.24,.41,z,.16,.76,.16,cream);
        b.cyl(s*.24,.084,z,.18,.12,.19,dark);
      }
    }
    for(let j=-4;j<=4;j++)b.orb(.089*j,1.28-.42*cos(j*.31),2.75,.125,.133,.139,j%2?gold:red);
  }else{
    wheel(0,.79,.34);
    if(cab){
      for(const s of [-1,1]){
        wheel(.69*s,-.91,.4);
        b.cyl(.57*s,1.17,-1.32,.06,1.52,.06,wood);
        b.box(.57*s,1.46,-.75,.06,1.06,.06,gold,.24);
      }
      b.box(0,.58,-.88,1.24,.14,1.06,blue);
      b.box(0,.86,-1.13,1.2,.53,.17,red);
      for(let i=-3;i<=3;i++)b.box(.2*i,1.97,-1,.21,.1,1.25,i%2?gold:leaf);
    }else wheel(0,-.79,.34);
    for(const s of [-1,1])b.box(0,.56,.38*s,.065,.067,.96,blue,-s*.55);
    b.box(0,.82,.06,.083,.07,1.05,dark);
    b.box(0,.76,.64,.069,1,.065,dark,-.3);
    b.box(0,1.21,.49,.65,.047,.055,dark);
    b.box(0,.91,-.25,.24,.09,.43,wood);
  }
  if(rider){
    b.orb(0,1.2,0,.46,.6,.32,cart?leaf:cream);
    b.orb(0,1.58,0,.32,.34,.33,0x874626);
    b.orb(0,1.71,0,.38,.18,.38,cart?red:gold);
    for(const s of [-1,1]){
      b.box(.21*s,1.23,.23,.1,.105,.55,0x904b32,.24);
      b.box(.17*s,.88,.06,.17,.17,.5,cream,.36);
      b.box(.18*s,.58,.24,.135,.49,.15,cream,-.13);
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
export async function build(low,textures){
  const masonry=surfaces(textures,low),scenery=new T.Group(),branches=[],lamps=new Batch();
  scenery.name='INDIA • buildings and canopy';scenery.userData.still=true;scenery.visible=false;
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
  const land=new T.Mesh(ground,masonry);land.receiveShadow=true;scenery.add(land);
  const pause=()=>new Promise(r=>setTimeout(r,0));
  const names=['కూరగాయలు • VEGETABLES','పూల మార్కెట్ • FLOWERS','చాయ్ • TEA','మెడికల్స్ • PHARMACY','వస్త్రాలు • TEXTILES','కిరాణా • STORES','సినిమా • TONIGHT','బండి • CART STAND','కడలిపురం • KADALAPURAM','రేవు • REVU','పల్లె • PALLE','సైకిల్ • CYCLES','రిక్షా • RICKSHAW'];
  function board(x,y,z,id,w=5,h=.85,side=1){
    signs.push([x,y,z,id,w,h,side]);
  }
  const footprints=[];
  const towns=[[3610,6,3],[3860,5,3],[4140,4,2],[4330,3,1]];
  for(const [cx,count,levels] of towns){
    const rural=levels<3;
    for(const side of [-1,1])for(let j=-count;j<=count;j++){
      if(j===0)continue;
      const x=cx+j*13,z=side*(rural?21:23),b=chunk(x,z);
      const floors=1+Math.floor(rand()*levels),h=3.28*floors,w=10+rand()*2;
      block(x,z,w,h,11);
      footprints.push([x,z,w+4,15]);
      // Narrow louvres, sill and exposed service pipe on the lane-facing walls.
      for(const s of [-1,1]){
        const edge=x+s*w*.5;
        b.cyl(edge+s*.09,h*.5,z+side*2,.105,h,.105,0x564b41);
        for(let f=0;f<floors;f++){
          const y=f*3.28+2;
          b.box(edge,y,z-side*2,.12,1.06,1.66,0x343837);
          b.box(edge,y+.61,z-side*2,.64,.108,1.98,cream);
          for(let k=-1;k<=1;k++)b.box(edge+s*.07,y+k*.29,z-side*2,.105,.09,1.73,0x977656,0,0,s*.35);
        }
      }
      b.box(x,h/2,z,w,h,11,pick([0xe3c282,0xe5ae9b,0xece0bc,0x82bbae,0xaeb4cf,0xd9b6c0]));
      b.box(x,h+.12,z,w+.55,.24,11.6,rural?red:cream);
      if(rural){
        for(const s of [-1,1])b.box(x,h+.89,z+2.9*s,w+.85,.21,6.34,red,.26*s);
      }else{
        for(const s of [-1,1])b.box(x,h+.92,z+2.91*s,w+.77,.22,6.45,0x9d472c,.27*s);
      }
      // A terracotta ridge, stepped render bands and downpipes.
      b.cyl(x,h+1.8,z,.26,w+.92,.26,0x87351f,0,0,Math.PI/2);
      for(const s of [-1,1]){
        b.box(x,h+.1,z+5.82*s,w+.7,.17,.24,0x523323);
        b.cyl(x+s*(w/2-.22),h*.5,z-side*5.81,.119,h,.119,0x634d39);
      }
      // Awnings and window hoods cast narrow bands of shade on the plaster.
      const front=z-side*5.54;
      b.box(x,.22,front,w,.44,.11,0x665848);
      for(let j=0;j<6;j++)b.box(x,2.17+j*.11,front-side*.029,w,.11,.063,ink.set(0x725d4b).multiplyScalar(1.32-j*.14).getHex());
      for(let f=0;f<floors;f++){
        b.box(x,f*3.28+2.94,front-side*.42,w+.2,.17,1.35,cream);
        for(const dx of [-3.5,0,3.5]){
          b.box(x+dx,1.44+f*3.28,front,2.29,f?1.51:2.66,.16,f?blue:0x53585b);
          b.box(x+dx,1.43+f*3.28,front-side*.12,.077,f?1.54:2.68,.091,0x3e2e24);
          b.box(x+dx,.64+f*3.28,front-side*.18,2.52,.12,.41,cream);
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
    for(const [k,s] of [['CART',1],['CYCLE',-1],['RICKSHAW',0]]){
      const x=cx+3*s,z=s?9*s:14,m=vehicle(k);
      m.position.set(x,Y,z);m.rotation.y=Math.PI/2;m.castShadow=true;scenery.add(m);stands.push([x,z,k]);
      row.box(x,1.34,z+s,.09,2.68,.09,dark);board(x,2.55,z+s,k==='CART'?7:s?11:12,3.2,.72,-s||-1);
    }
    await pause();
  }
  // Trunk road, broken shoulders, open drains, cables and palms.
  for(let x=3504;x<4450;x+=16){
    const b=chunk(x,0),mud=x>3980;
    b.box(x,.018,0,16,.04,13,mud?0x987045:0x957454);
    for(const s of [-1,1]){
      b.box(x,.009,s*7.45,16,.04,1.9,0x896544);

      if(x%32===0){
        b.cyl(x,2.2,s*15,.16,4.4,.16,0x825738);
        for(let j=0;j<12;j++){
          const dx=j*1.33;
          b.box(x+dx,4.25-.48*sin(j*.26),s*15,1.38,.043,.043,0x523c1d,0,0,-.1*cos(j*.26));
          b.put(skirt,x+dx,4.07-.48*sin(j*.26),s*15,.24,.32,.24,j%3?gold:leaf);
        }
      }
      for(let j=0;j<6;j++){
        const xx=x+rand()*15-8,z=s*(4.4+rand()*3);
        b.orb(xx,.041,z,.6+rand()*2,.016,.3+rand(),mud?0x704828:0x665c50);
        if(j===0)wet.orb(xx,.058,z,1+rand()*3,.022,.62+rand(),0x686a60);
      }
    }
    
    // Brass oil lanterns, tied to forked timber posts.
    for(const side of [-1,1]){
      const z=8*side;
      b.cyl(x,1.83,z,.095,3.66,.095,0x624126);
      b.box(x,3.52,z-side*.32,.08,.092,.86,0x6c4526);
      b.cyl(x,3.36,z-side*.62,.018,.29,.018,dark);
      b.put(skirt,x,3.23,z-side*.62,.36,.145,.36,0x875027);
      lamps.cyl(x,3.02,z-side*.62,.211,.31,.211,gold);
      b.cyl(x,2.85,z-side*.62,.29,.068,.29,0x603f28);
    }
    if(x%64===0){
      const z=rand()>.5?14:-14;
      for(let i=0;i<65;i++){
        const r=rand(),dx=sin(i)*r*2.1,dz=cos(i)*r*1.14;
        if(i%3)b.orb(x+dx,.08+(1-r)*rand()*.72,z+dz,.25+rand()*.44,.26,.38,pick([dark,0x776554,0x635a42,0x415352]));
        else b.box(x+dx*1.8,.077,z+dz*2,.27,.04,.36,pick([cream,blue,red,0x89c4c8]),.2,rand()*3);
      }
    }
  }
  // Banyan curtains, mango crowns and neem shade alternate with coastal palms.
  for(let i=0;i<99;i++){
    const x=3514+i*9.25,z=(i%2?-1:1)*(i%4<2?38:70+rand()*43);
    if(Math.abs(z)+6>width(x)||towns.some(([cx])=>Math.abs(cx-x)<7)||Math.abs(z)>65&&x<4000)continue;
    const b=chunk(x,z),kind=i%3,h=kind===0?6:4+rand()*2;
    b.cyl(x,h/2,z,kind===0?1.05:.6,h,.73,0x644226);
    for(let j=0;j<7;j++){
      const a=j*TAU/7,r=kind===0?3.6:2.2;
      const xx=x+r*cos(a),zz=z+r*sin(a);
      b.cyl(x+.5*r*cos(a),h-.88,z+.5*r*sin(a),.25,r+1,.25,0x694932,0,-a,-1.05);
      branches.push([xx,h+.53,zz,kind===0?2.6:2.1]);
      b.orb(xx,h+rand(),zz,kind===0?3.7:2.9,kind===2?3:2.4,3.1,pick([0x244b25,0x486a28,0x5f7f33]));
      if(kind===0)b.cyl(xx,h*.47,zz,.119,h,.119,0x806041);
      if(kind===1)for(let k=0;k<4;k++)b.orb(xx+rand(),h-1.12,zz+rand(),.15,.24,.15,k%2?gold:0xa8ba39);
    }
    block(x,z,.68,h,.68);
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
    // Slatted teak fronts and cane basket rims.
    for(let n=0;n<5;n++)b.box(x,.11+n*.145,z-side*.99,4.68,.116,.07,n%2?0x96592f:0x743c21);
    for(const dx of [-2.18,0,2.18])b.box(x+dx,.43,z-side*1.05,.088,.78,.06,0x542f18);
    const c=pick([red,blue,leaf,gold]);
    for(let i=-4;i<=4;i++){
      b.box(x+i*.58,2.76,z,.581,.12,4.7,i%2?cream:c,-side*.105);
      b.box(x+i*.58,2.36,z-side*2.3,.58,.34,.08,i%2?cream:c);
    }
    board(x,2.38,z-side*2.36,flowers?1:0,3.6,.53,-side);
    for(let k=-2;k<=2;k++){
      const col=flowers?pick([gold,0xff6b13,cream,0xe63865]):pick([0x8aa331,0xc53b21,0x42752e,0x984964]);
      b.cyl(x+k*.89,.91,z,.87,.16,.87,0xc89153);
      b.put(tire,x+k*.89,.99,z,.97,.97,.41,0x7b4c2b,Math.PI/2);
      for(let l=0;l<9;l++){
        const angle=l*2.4,rad=.11*Math.sqrt(l);
        const xx=x+k*.89+rad*cos(angle),zz=z+rad*sin(angle);
        b.orb(xx,1.23-rad*.43,zz,.225,flowers?.192:k%2?.32:.21,.223,col,.22*sin(l),0,.4*cos(l));
        if(l%2===0)b.orb(xx+.044,1.33-rad*.43,zz,.116,.044,.076,leaf,0,angle,.36);
      }
      if(flowers&&k%2===0)for(let l=0;l<6;l++)b.orb(x+k*.87,2.18-l*.13,z-.48,.144,.16,.14,l%3?gold:cream);
    }
    footprints.push([x,z,6.1,3.86]);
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
  // Bake sun bleaching and darker wall bases into vertex colours.
  for(const b of chunks.values()){
    for(let i=0;i<b.p.length;i+=3){
      const x=b.p[i],y=b.p[i+1],z=b.p[i+2];
      const k=.93+.055*sin(x*1.71+z*.38)+.054*Math.min(1,y/3);
      b.c[i]*=k;b.c[i+1]*=k;b.c[i+2]*=k;
    }
    const m=b.mesh(masonry);m.position.y=Y;m.castShadow=true;scenery.add(m);
  }
  chunks.clear();
  // One instanced draw for soft contact shade, even without a sun shadow map.
  const mask=new Uint8Array(64*64*4);
  for(let i=0;i<4096;i++){
    const edge=Math.max(Math.abs((i%64)-31.5),Math.abs((i>>6)-31.5))/32;
    mask[i*4+3]=Math.round(255*Math.min(1,(1-edge)*2.7)**2);
  }
  const shade=new T.DataTexture(mask,64,64);
  shade.magFilter=shade.minFilter=T.LinearFilter;shade.needsUpdate=true;
  const pads=new T.InstancedMesh(new T.PlaneGeometry(),new T.MeshBasicMaterial({
    map:shade,transparent:true,depthWrite:false,opacity:low?.59:.4
  }),footprints.length);
  const pad=new T.Object3D();pad.rotation.x=-Math.PI/2;
  footprints.forEach(([x,z,w,d],i)=>{
    pad.position.set(x,Y+.021,z);pad.scale.set(w,d,1);pad.updateMatrix();pads.setMatrixAt(i,pad.matrix);
  });
  scenery.add(pads);
  canopy(scenery,textures,branches,low);
  const lampMat=new T.MeshStandardMaterial({color:0xffcf75,emissive:0xffa244,emissiveIntensity:0});
  const lanterns=lamps.mesh(lampMat);lanterns.position.y=Y;scenery.add(lanterns);
  const puddles=wet.mesh(new T.MeshStandardMaterial({vertexColors:true,roughness:.076,metalness:.3}));
  puddles.position.y=Y;scenery.add(puddles);
  // One bilingual sign atlas. White border stays inside its own row.
  const cv=document.createElement('canvas');cv.width=1024;cv.height=128*names.length;
  const ctx=cv.getContext('2d'),signBatch=new Batch(),uv=[];
  for(let i=0;i<names.length;i++){
    ctx.fillStyle=['#146249','#a93b4f','#174883','#8b311c'][i%4];ctx.fillRect(0,i*128,1024,128);
    ctx.strokeStyle='#ffde89';ctx.lineWidth=5;ctx.strokeRect(5,i*128+5,1014,118);
    ctx.fillStyle='#fffada';ctx.font='bold 68px "Nirmala UI", sans-serif';ctx.textAlign='center';ctx.fillText(names[i],512,i*128+86,965);
  }
  const plane=new T.PlaneGeometry();
  for(const [x,y,z,id,w,h,s] of signs){
    signBatch.put(plane,x,y,z,w,h,1,0xffffff,0,s<0?Math.PI:0);
    for(let i=0;i<4;i++)uv.push(plane.attributes.uv.getX(i),1-(id+.015+.97*(1-plane.attributes.uv.getY(i)))/names.length);
  }
  const tex=new T.CanvasTexture(cv);tex.colorSpace=T.SRGBColorSpace;
  const labels=signBatch.mesh(new T.MeshBasicMaterial({map:tex}));
  labels.geometry.setAttribute('uv',new T.Float32BufferAttribute(uv,2));labels.position.y=Y;scenery.add(labels);
  await pause();
  function pool(m,n){
    const obj=new T.InstancedMesh(m.geometry,m.material,n);
    obj.receiveShadow=true;obj.castShadow=!low && m.material===paint;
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
  const types=['CART','CYCLE','RICKSHAW','CYCLE','CYCLE','CART','CYCLE','RICKSHAW'];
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
    traffic.push({x:3510+i*12.8,dir,k,v:k==='CYCLE'?5:k==='CART'?2.5:4,z:-dir*(k==='CYCLE'?4.8:k==='RICKSHAW'?3.34:1.54)});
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
    lampMat.emissiveIntensity=night*4.2;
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
  const kit=new VillageKit(root);
  kit.figure.traverse(m=>{if(m.isMesh)m.castShadow=true});
  return {root,scenery,update,walls,stands,vehicle,walkers,traffic,critters,vendors,kit};
}

// The local inventory is independent of the garage and saved firearm selection.
const kitData=[
  ['Katti','Utility knife',1.36,.34,1,true],
  ['Talwar','Curved sword',2.21,.69,3,false],
  ['Kodavali','Harvest sickle',1.72,.51,2,true],
  ['Aruval','Billhook cutter',1.95,.61,3,true],
  ['Lathi','Bamboo staff',2.54,.57,2,false],
  ['Gada','Mace',1.94,.95,5,false],
  ['Katar','Punch dagger',1.48,.39,2,false],
  ['Paddy reaper','Hand-pushed crop cutter',2.58,.35,0,true]
];
function implement(i){
  const b=new Batch(),wood=0x794023,iron=0xc6ced1;
  if(i===7){
    for(const s of [-1,1]){
      b.box(.31*s,.61,.71,.055,1.19,.055,wood,-.77);
      b.put(tire,.68*s,.28,1.21,.55,.55,.91,dark,0,Math.PI/2);
    }
    b.box(0,1,.29,.84,.07,.07,wood);
    b.box(0,.21,1.25,1.53,.18,.52,red);
    for(let j=-7;j<=7;j++)b.box(j*.1,.12,1.64,.065,.06,.46,iron);
    const m=b.mesh(steel),r=new Batch();
    for(let j=0;j<5;j++)r.box(0,.24*sin(j*TAU/5),.24*cos(j*TAU/5),1.32,.045,.055,gold);
    r.cyl(0,0,0,.09,1.39,.09,wood,0,0,Math.PI/2);
    m.reel=r.mesh();m.reel.position.set(0,.46,1.35);m.add(m.reel);return m;
  }
  const long=i===4||i===5;
  b.cyl(0,0,long?.29:0,.06,long?(i===4?1.95:1.06):.28,.06,wood,Math.PI/2);
  b.cyl(0,0,.11,.09,.05,.09,gold,Math.PI/2);
  if(i===4)for(let j=-3;j<=6;j++)b.cyl(0,0,j*.19,.069,.024,.069,cream,Math.PI/2);
  else if(i===5){
    b.orb(0,0,.82,.36,.36,.41,0xc38e40);
    b.cyl(0,0,.82,.38,.046,.38,gold,Math.PI/2);
  }else{
    b.box(0,0,.125,.066,.24,.032,gold);
    if(i===6)for(const s of [-1,1])b.box(0,s*.109,-.04,.04,.034,.39,iron);
    let y=0,z=.14;
    for(let j=0;j<12;j++){
      const ang=[0,.55,2.63,1.25,0,0,0][i]*(j/11)**(i===3?4:1.6);
      const len=[.32,1.06,.83,.91,0,0,.46][i]/12;
      const w=(i===6?.185:i===3?.136:.081)*(1-Math.max(0,j-8)*.23);
      b.box(0,y+sin(ang)*len*.5,z+cos(ang)*len*.5,.032,w,len+.012,iron,-ang);
      y+=sin(ang)*len;z+=cos(ang)*len;
    }
  }
  return b.mesh(steel);
}
class VillageKit {
  constructor(root){
    this.items=kitData.map(([name,cls,reach,time,power,cut],id)=>({name,cls,reach,time,power,cut,id,model:implement(id)}));
    this.index=0;this.time=0;this.phase=0;this.bundles=0;this.hits=0;
    const figure=this.figure=new T.Group(),body=new Batch(),skin=0x915338;
    root.add(figure);figure.visible=false;
    const teal=0x146355,cotton=0xede0bb;
    body.form([[.86,.17,.13],[.92,.174,.119],[1,.164,.105],[1.08,.169,.118],[1.23,.205,.139],[1.34,.221,.128],[1.398,.19,.098],[1.45,.077,.077]],teal,7,32);
    body.form([[.555,.225,.167],[.59,.233,.17],[.73,.204,.149],[.83,.211,.151],[.91,.175,.13],[.96,.171,.125]],cotton,12,48);
    for(const y of [.566,.599])body.form([[y,.238,.174],[y+.012,.239,.174]],0xb47723,12,48);
    body.form([[.897,.193,.145],[.93,.19,.14],[.957,.177,.134]],0x942822,5);
    body.cyl(0,1.46,0,.142,.178,.14,skin);
    body.form([[1.395,.12,.093],[1.446,.092,.085],[1.466,.087,.083]],0x0b4944);
    body.form([[1.485,.038,.045,.042],[1.505,.071,.082,.022],[1.55,.088,.102,.012],[1.609,.095,.104],[1.672,.093,.099],[1.71,.072,.083],[1.729,.018,.023]],skin);
    body.orb(0,1.64,-.038,.205,.199,.188,0x251919);
    body.orb(0,1.57,.111,.032,.055,.044,skin);
    for(const s of [-1,1]){
      body.orb(.094*s,1.585,0,.031,.061,.037,skin);
      body.orb(.036*s,1.602,.095,.032,.012,.011,0x38241c);
      body.orb(.039*s,1.619,.093,.05,.008,.014,dark,0,0,s*.11);
      body.orb(.021*s,1.54,.109,.056,.016,.018,dark,0,0,-s*.21);
    }
    for(let j=0;j<6;j++)body.orb(0,1.66+j*.016,-.013,.249-j*.009,.081,.267-j*.011,j===2?0xe5ad43:j%2?0x8b251c:0xb73720,0,0,j%2?.105:-.14);
    body.orb(-.087,1.696,-.086,.077,.066,.081,red);
    // Separate pleats and stitched borders across the shoulder and back.
    for(let j=0;j<12;j++){
      const x=-.189+j*.0103;
      body.cyl(x,1.097,-.148+.005*cos(j*2),.018,.678,.023,j===1||j===10?red:j%2?0xe3a43c:0xd48a26,-.071,0,-.036);
      body.orb(x+.011,1.4,0,.022,.124,.287,0xe1a546);
      body.cyl(x-.013,.741,-.171,.006,.073+.012*cos(j),.007,0xb46824);
    }
    for(let j=0;j<3;j++)body.box(-.151,.78+j*.016,-.188,.125,.006,.008,red);
    figure.add(body.mesh());
    this.limbs=[];
    for(const s of [-1,1]){
      const arm=new Batch(),leg=new Batch(),shin=new Batch(),forearm=new Batch();
      arm.form([[-.314,.045,.046],[-.236,.055,.059],[-.135,.06,.066],[-.09,.043,.046]],skin);
      arm.form([[-.178,.068,.07],[-.146,.07,.075],[-.035,.085,.087],[.027,.061,.066],[.054,.012,.018]],teal,5);
      arm.cyl(0,-.167,0,.141,.012,.15,0x0a4338);
      forearm.form([[-.275,.029,.034],[-.195,.037,.04],[-.076,.052,.054],[-.021,.05,.052],[.023,.034,.037]],skin);
      forearm.cyl(0,-.236,0,.078,.018,.083,0xbe8733);
      forearm.orb(0,-.301,.005,.076,.114,.095,skin);
      for(let i=0;i<4;i++)forearm.orb(-.018*s,-.335,.032-i*.019,.045,.059,.023,skin);
      forearm.orb(-.031*s,-.297,.04,.041,.073,.038,skin);
      leg.form([[-.399,.06,.065],[-.28,.076,.081],[-.1,.096,.109],[0,.078,.08]],cotton,6);
      shin.form([[-.395,.037,.047],[-.302,.039,.046],[-.19,.058,.066,-.016],[-.115,.066,.071,-.009],[0,.057,.06],[.034,.046,.047]],skin);
      shin.orb(0,-.402,.059,.108,.089,.248,skin);
      shin.orb(0,-.437,.065,.128,.038,.281,0x452818);
      shin.orb(0,-.393,.09,.121,.081,.063,0x633a25);
      const a=arm.mesh(),l=leg.mesh(),k=shin.mesh(),f=forearm.mesh();
      a.position.set(.223*s,1.349,0);l.position.set(.102*s,.859,0);
      k.position.y=-.397;f.position.y=-.305;l.add(k);a.add(f);
      this.limbs.push([a,l,s,k,f]);figure.add(a,l);
    }
    for(const item of this.items){figure.add(item.model);item.model.visible=false}
    this.rings=[];
    for(const x of [3610,3860,4140,4330]){
      const line=new T.Mesh(new T.RingGeometry(4.84,5,56),new T.MeshBasicMaterial({color:cream}));
      line.rotation.x=-Math.PI/2;line.position.set(x,Y+.09,-40);root.add(line);
      const m=person(8).mesh(),staff=implement(4);
      staff.position.set(.29,1,.27);m.add(staff);m.position.set(x,Y,-42);root.add(m);
      this.rings.push({x,m,staff});
    }
    this.targets=[];this.grain=[];
    const straw=new Batch();
    straw.cyl(0,.84,0,.14,1.7,.14,0x753b19);
    straw.cyl(0,1.14,0,.51,.82,.51,0xbd8640);
    straw.orb(0,1.72,0,.4,.42,.4,0xd8ac54);
    straw.box(0,1.4,0,1.23,.1,.11,0x87582f);
    for(let j=0;j<3;j++)straw.cyl(0,1+j*.128,0,.54,.058,.54,red);
    const target=straw.mesh();
    for(const cx of [3610,3860,4140,4330])for(let j=-1;j<=1;j++){
      const m=target.clone();m.position.set(cx+j*3,Y,-31);root.add(m);
      this.targets.push({m,hp:5,reset:0});
    }
    const grain=new Batch();
    for(let j=0;j<12;j++){
      const x=(j%4)*.22-.33,z=Math.floor(j/4)*.28-.28;
      grain.box(x,.42,z,.036,.84,.036,0x899036);
      grain.orb(x,.86,z,.098,.31,.089,gold,0,0,.3);
    }
    const tuft=grain.mesh();
    for(const cx of [4140,4330])for(let j=0;j<48;j++){
      const m=tuft.clone();m.position.set(cx-3.5+j%8,Y,80+Math.floor(j/8));root.add(m);
      this.grain.push({m,reset:0});
    }
  }
  get current(){return this.items[this.index]}
  labels(local){
    for(const [k,title] of [['guns','Tools'],['fire','Swing'],['aim','Focus']]){
      const b=document.querySelector('#touch [data-k="'+k+'"]');
      if(!b)continue;
      const s=b.querySelector('span');if(!s)continue;
      if(!b.dataset.original)b.dataset.original=s.textContent;
      s.textContent=local?title:b.dataset.original;b.setAttribute('aria-label',s.textContent);
    }
  }
  enter(a){
    this.owner=a;this.labels(true);this.figure.visible=true;this.phase=0;
    a.hero.p.coastalOutfit=true;
    this.panel??=document.createElement('div');
    this.panel.style.cssText='position:fixed;left:50%;bottom:10%;transform:translateX(-50%);padding:9px 16px;background:#23190eeb;color:#ffe1a1;border:1px solid #cb9952;border-radius:6px;font:600 13px system-ui;text-align:center;pointer-events:none;z-index:6';
    document.body.append(this.panel);
    for(const k of ['arms','scope','cross'])a.el[k].hidden=true;
    this.help(a);
  }
  leave(a){
    this.endDuel();this.labels(false);this.panel.remove();this.figure.visible=false;a.hero.p.coastalOutfit=false;
  }
  help(a){a.hint(a.ui.on?'Tools · Next to switch · hold Swing to use':'Shift + G  ·  Village kit     /     Scroll or 1–8     /     Click to swing',5)}
  select(d,a){
    this.index=(this.index+d+8)%8;this.phase=0;a.cool=.12;a.snd.tick();
  }
  offer(p){
    if(this.ride||this.duel||!this.figure.visible)return null;
    const ring=this.rings.find(r=>Math.hypot(p.x-r.x,p.z+40)<5&&Math.abs(p.y-Y)<1.3);
    if(!ring)return null;
    return {text:'Staff sparring · first to 5',do:()=>{
      this.duel={ring,you:0,rival:0,wait:1.5,stun:0};
      const a=this.owner;
      if(!a.out)a.toggle();
      if(this.index===7)this.select(-3,a);
      a.hint('Face your rival · hold Focus to guard · leave the circle to stop',4);
    }};
  }
  endDuel(message){
    if(!this.duel)return;
    const r=this.duel.ring;
    r.m.position.set(r.x,Y,-42);r.m.rotation.y=0;r.staff.rotation.x=0;
    this.duel=null;
    if(message)this.owner.hint(message,3);
  }
  spar(a,dt,p,drawn){
    const d=this.duel,r=d.ring,m=r.m;
    if(Math.hypot(p.x-r.x,p.z+40)>6||p.y>Y+3||this.ride||a.S.downT)return this.endDuel('Left the practice circle');
    const dx=p.x-m.position.x,dz=p.z-m.position.z,dist=Math.hypot(dx,dz)||.001;
    m.rotation.y=Math.atan2(dx,dz);
    d.stun=Math.max(0,d.stun-dt);
    const step=d.stun>0?-.9:dist>1.56?1.8:dist<1?-.9:0;
    m.position.x+=step*dt*dx/dist;m.position.z+=step*dt*dz/dist;
    if(d.stun<=0)d.wait-=dt;
    r.staff.rotation.x=d.wait<.5?-1.2:d.wait>1.45?.78:0;
    if(d.wait<=0){
      const guard=drawn&&a.aim&&(-dx*sin(a.hero.yaw)-dz*cos(a.hero.yaw))>.25*dist;
      if(dist<2.15&&!guard&&p.y<Y+1.2){d.rival++;a.ui.buzz(30)}
      d.wait=1.7;
    }
    if(d.rival>=5||d.you>=5)this.endDuel(d.you>=5?'Practice won · '+d.you+' to '+d.rival:'Practice lost · '+d.you+' to '+d.rival);
  }
  strike(a){
    const h=a.hero,g=this.current,fx=sin(h.yaw),fz=cos(h.yaw);
    if(this.duel){
      const d=this.duel,p=d.ring.m.position,x=p.x-h.pos.x,z=p.z-h.pos.z;
      if(g.id!==7&&x*fx+z*fz>0&&Math.abs(z*fx-x*fz)<.83&&Math.hypot(x,z)<g.reach+.28&&d.stun<=0){
        d.you++;d.stun=.43;a.snd.tick();a.ui.buzz(12);
      }
      return;
    }
    let hit=false;
    for(const t of g.id===7?this.grain:g.cut?this.targets.concat(this.grain):this.targets){
      if(t.reset>0)continue;
      const p=t.m.position,x=p.x-h.pos.x,z=p.z-h.pos.z;
      const ahead=x*fx+z*fz;
      if(ahead<0||ahead>g.reach||Math.abs(z*fx-x*fz)>(g.id===7?1.18:.74)||Math.abs(h.pos.y-p.y)>1.1)continue;
      hit=true;
      if(t.hp!=null){
        t.hp-=g.power;this.hits++;t.m.rotation.x=.3;
        if(t.hp<=0){t.reset=6;t.m.rotation.x=1.52}
        break;
      }
      t.m.scale.y=.16;t.reset=60;this.bundles++;
      if(g.id!==7)break;
    }
    if(hit){a.snd.tick();a.ui.buzz(16)}
  }
  update(a,dt,live){
    const h=a.hero,p=h.pos,g=this.current,ride=this.ride,drawn=live&&a.out&&!ride&&!h.swim;
    this.figure.position.copy(p);this.figure.rotation.y=h.yaw;
    this.figure.visible=!a.S.downT&&!h.p.rag;
    this.time+=dt;this.step=(this.step||0)+dt*Math.min(14,h.speed*2.38);
    a.cool-=dt;a.face=drawn?1:0;a.S.aim=drawn&&a.aim ? .32 : 0;
    if(drawn&&a.fire&&a.cool<=0){
      this.phase=1;a.cool=g.time;a.snd.click();this.strike(a);
    }
    if(this.duel&&live)this.spar(a,dt,p,drawn);
    this.phase=drawn?Math.max(0,this.phase-dt/g.time):0;
    const swing=sin(this.phase*Math.PI),walk=sin(this.step)*Math.min(.72,h.speed*.22);
    const gait=Math.min(1,h.speed*.29),grip=ride||drawn&&g.id===7;
    this.figure.position.y+=.016+.032*gait*Math.abs(cos(this.step));
    for(const [arm,leg,s,knee,elbow] of this.limbs){
      const reach=drawn&&s>0;
      leg.rotation.x=ride?-1.3:walk*s-.19*gait;
      knee.rotation.x=ride?1.23:.06+gait*(.18+.8*Math.max(0,-cos(this.step)*s));
      arm.rotation.x=grip?-.78:reach?-.68-.64*swing:-walk*s*.79+.08;
      arm.rotation.z=.115*s;
      elbow.rotation.x=grip?-.47:reach?-.88:-.21-.25*gait;
      if(s>0){
        const ax=arm.rotation.x,bx=ax+elbow.rotation.x;
        g.model.position.set(.286,1.349-.305*cos(ax)-.307*cos(bx),-.305*sin(ax)-.307*sin(bx));
      }
    }
    if(ride)this.figure.position.y+=.18;
    for(const item of this.items)item.model.visible=drawn&&item===g;
    if(g.id===7){g.model.position.set(0,0,0);g.model.reel.rotation.x-=dt*(a.fire?13:Math.min(8,h.speed*2));}
    else{

      g.model.rotation.set(-.39+.57*swing,this.phase?1.27*cos(this.phase*Math.PI):.48,.18);
    }
    for(const rows of [this.targets,this.grain])for(const t of rows){
      if(t.reset>0){
        t.reset-=dt;if(t.reset<=0){t.m.scale.y=1;t.m.rotation.x=0;if(t.hp!=null)t.hp=5}
      }else if(t.hp!=null)t.m.rotation.x*=Math.exp(-dt*9);
    }
    this.panel.hidden=!live||!a.out;
    if(!this.panel.hidden){
      const label=this.duel?g.name+'  ·  You '+this.duel.you+' — '+this.duel.rival+' Rival  ·  '+(this.duel.wait<.5?'Guard!':'First to 5'):ride?'Dismount to use tools':(g.id+1)+' / 8   ·   '+g.name+'   ·   '+g.cls+'   /   '+(g.cut?'Grain '+this.bundles:'Hits '+this.hits);
      if(this.panel.textContent!==label)this.panel.textContent=label;
    }
  }
}
