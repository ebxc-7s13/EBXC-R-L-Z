import * as T from 'three';
import { WATER } from './dims.js';

// Horizontal lengths in metres. One articulated chain per animal, shared geometry.
const snakes = [
  ['Reticulated python',6.6,.17,0xb5894e,0x37231d,1.1],
  ['Green anaconda',7.4,.22,0x666934,0x20261b,.78],
  ['Indian rock python',4.6,.14,0xb69a69,0x4a3021,.9],
  ['Yellow anaconda',3.9,.13,0xc0a044,0x342b19,.96],
  ['King cobra',3.8,.073,0x594d35,0xd6b770,1.6],
  ['Burmese python',5.4,.165,0xc1ab72,0x53351e,.88],
  ['Boa constrictor',3.3,.11,0x997457,0x532923,1.05],
  ['Emerald tree boa',2.1,.068,0x388242,0xddd7ad,1.2],
  ['Black mamba',2.8,.059,0x655e52,0x393930,2.35],
  ['Russell’s viper',1.5,.065,0xc1a577,0x5b3926,.52]
];
const sizes={shark:2.8,dolphin:2.6,manta:2.3,turtle:1.1,whale:12,octopus:1,seal:1.6,penguin:.75,flamingo:1.1};
const dist=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
const cell=(x,z)=>Math.floor(x/48)+','+Math.floor(z/48);
export class Reserve {
  constructor(o) {
    Object.assign(this,o);
    this.low=this.q.name==='low';
    const w=this.world;
    const shore=this.wild.sites.filter(s=>s.hab==='shore').sort((a,b)=>b.h-a.h);
    this.bank=shore[0] || this.wild.sites.find(s=>s.hab==='meadow') || {x:60,z:5};
    this.ex.places.push({id:'ibis',name:'Ibis Reach Bird Sanctuary',x:this.bank.x,z:this.bank.z,R:55,sub:'Waders, waterfowl and forest birds'});
    this.nests=[];
    const jungle=this.wild.sites.filter(s=>s.hab==='jungle');
    snakes.forEach(([sort,length,r,color,band,speed],i)=>{
      const sites=i===1||i===3 ? shore : jungle;
      const home=sites.find(h=>!this.nests.some(n=>dist(h,n.home)<62)) || sites[i%sites.length] || this.bank;
      this.nests.push({sort,K:{label:sort},length,r,color,band,speed,home,wet:i===1||i===3,index:i});
    });
    const m=this.batch=new T.InstancedMesh(new T.SphereGeometry(1,10,7),new T.MeshStandardMaterial({roughness:.74}),this.low?1200:2600);
    m.count=0; m.frustumCulled=false; m.visible=false; m.instanceMatrix.setUsage(T.DynamicDrawUsage);
    this.obj=new T.Object3D(); this.color=new T.Color(); this.scene.add(m);
    this.reset();
  }
  reset(){
    this.cells=new Map(); this.time=0; this.near=[]; this.next=0; this.batch.visible=false;
    for(const a of this.nests) Object.assign(a,{pos:new T.Vector3(a.home.x,a.home.h||0,a.home.z),yaw:a.index*2.4,dead:false,hp:a.length*13,chain:[],cool:0,scan:0,target:null});
    for(const school of this.sea.shoals){
      const b=school.g[0].attributes.iB;
      if(school.original){b.array.set(school.original);b.needsUpdate=true;delete school.original;}
    }
    for(const H of Object.values(this.sea.big)) for(const a of H.list) {a.dead=false; delete a.health;}
  }
  human(p){this.keep(p,'human',1.76,p.yaw,Math.min(p.rag?.t||0,18),'human');}
  keep(p,sort,length,yaw,age=0,type='land'){
    const {x,z}=p, key=cell(x,z);
    let list=this.cells.get(key); if(!list) this.cells.set(key,list=[]);
    const ground=this.world.height(x,z);
    const y=type==='water'?ground:type==='bird'?this.wings.ground(x,z):Math.max(ground,p.y-Math.min(.6,length*.28));
    list.push({x,y,z,sort,type,length,yaw:yaw||0,born:this.time-age,consumed:0});
    this.next=0;
  }
  age(b){return this.time-b.born+b.consumed;}
  edible(b){return this.age(b)<165 && b.type!=='water' && b.y>WATER-.3;}
  meal(p,r){
    let best=null;
    for(const b of this.near) if(this.edible(b)){ const d=dist(b,p); if(d<r){best=b;r=d;} }
    return best;
  }
  forage(a,dt){
    if(!(a.findFood>this.time)){a.findFood=this.time+.8; a.food=this.meal(a.pos,65);}
    const b=a.food; if(!b||!this.edible(b)) return false;
    const d=dist(a.pos,b); a.foodYaw=Math.atan2(b.x-a.pos.x,b.z-a.pos.z);
    a.foodSpeed=d>1.25 ? Math.min(5,d*1.4):0;
    a.laze=false;a.down=d<1.5?1:0;a.sits=0;
    if(d<1.5){b.consumed+=dt*5;a.eat=.6;}
    return true;
  }
  birds(me,night){
    const W=this.wings,F=W.flocks,have=k=>F.some(f=>f.k===k);
    const b=this.meal(me,95);
    if(b && F.length<8 && !F.some(f=>f.food) && this.time>(this.scared||0)){
      const k=me.x>1000?'crow':'vulture';
      W.flock(k,b.x+34,b.z+20,{st:'fly',y:b.y+19,h:-2.1,land:[b.x,b.z],food:b,t:25});
    }
    if(dist(me,this.bank)>145||F.length>=(this.low?7:10))return;
    const bank=this.bank;
    if(night>.8){if(!have('owl')) W.flock('owl',bank.x,bank.z,{st:'fly',y:W.ground(bank.x,bank.z)+19,soar:1,a:0,R:22});return;}
    const ids=['ibis','egret','teal','crane','swan','mallard','parakeet','kite','macaw'];
    for(const k of ids) if(!have(k)){
      if(k==='kite') W.flock(k,bank.x,bank.z,{st:'fly',y:W.ground(bank.x,bank.z)+24,soar:1,a:0,R:38});
      else {
        const water=['swan','teal','mallard'].includes(k), land=['parakeet','macaw'].includes(k);
        let x=bank.x,z=bank.z;
        for(let i=0;i<40;i++){
          const X=bank.x+Math.random()*84-42,Z=bank.z+Math.random()*84-42,h=this.world.height(X,Z)-WATER;
          if(water?h<-.35:land?h>1:Math.abs(h)<1.2){x=X;z=Z;break;}
        }
        W.flock(k,x,z,{t:32});
      }
      break;
    }
  }
  part(x,y,z,w,h,l,yaw,color,pitch=0){
    const o=this.obj,m=this.batch;
    if(m.count>=m.instanceMatrix.count)return;
    o.position.set(x,y,z);o.rotation.set(pitch,yaw,0,'YXZ');o.scale.set(w,h,l);o.updateMatrix();
    m.setMatrixAt(m.count,o.matrix);m.setColorAt(m.count++,this.color.setHex(color));
  }
  remains(b,far){
    const L=b.length,a=b.yaw,s=Math.sin(a),c=Math.cos(a),t=this.age(b),bone=0xd2c6ab;
    const piece=(x,z,w,h,l,k=bone,r=0)=>this.part(b.x+L*(x*c+z*s),b.y+L*h*.8+.025,b.z+L*(z*c-x*s),L*w,L*h,L*l,a+r,k);
    if(b.type==='snake'){
      for(let i=0;i<16;i++)piece(.04*Math.sin(i*.53),-i*.058,t<165?.028:.012,.014,.041,t<165?0x574331:bone);
      return;
    }
    const human=b.type==='human',bird=b.type==='bird',bulk=human?.115:bird?.16:.21;
    const flesh=t<165,k=t<55?0x755343:t<110?0x504633:0x383329;
    if(flesh) piece(0,.03,bulk,bulk*Math.max(.18,1-t/185),human?.25:.34,k);
    if(t>90||far) piece(0,0,.021,.031,.38);
    piece(0,.39,.076,.069,.092,t<85?k:bone);
    if(far)return;
    if(t>100){
      if(!human)piece(0,.466,bird?.018:.043,.031,bird?.092:.069);
      for(const side of [-1,1])this.part(b.x+L*(side*.036*c+.419*s),b.y+L*.11+.025,b.z+L*(.419*c-side*.036*s),L*.019,L*.018,L*.024,a,0x473b2b);
      if(!bird)piece(0,-.116,.105,.032,.043);
    }
    if(t>85) for(let i=0;i<6;i++)piece(0,.24-i*.06,bulk*(.75+.17*Math.sin(i*.8)),.022,.014);
    for(const side of [-1,1]){
      const shade=t<105?k:bone,r=t<105?.039:.017;
      piece(side*.085,-.275,r,r,.21,shade,-side*.21);
      piece(side*(bird?.31:human?.18:.25),.08,r,r,bird?.26:.19,shade,side*(bird?1.36:human?.42:1.1));
      if(!human&&!bird)piece(side*.24,-.25,r,r,.17,shade,side*1.28);
    }
  }
  snake(a,dt,me){
    const p=a.pos,w=this.world,d=dist(p,me),near=d<45,threat=this.wild.me.foot && d<2.1 && Math.abs(me.y-p.y)<1.6;
    if(a.scan<=this.time){
      a.scan=this.time+.55;a.target=null;
      let best=a.wet?9:6;
      for(const u of this.wild.live){
        if(!u.active||u.dead||u.K.hunter||u.ranch||u.K.dog||u.K.mass*u.size**3>a.length*6)continue;
        const q=dist(u.pos,p); if(q<best){a.target=u;best=q;}
      }
    }
    const u=a.target,prey=u?.active&&!u.dead&&dist(p,u.pos)<12;
    const aim=threat?me:prey?u.pos:dist(p,a.home)>23?a.home:null;
    const dir=aim?Math.atan2(aim.x-p.x,aim.z-p.z):a.yaw+Math.sin(this.time*.54+a.index)*.43;
    a.yaw+=Math.atan2(Math.sin(dir-a.yaw),Math.cos(dir-a.yaw))*Math.min(1,dt*(aim?4:1.3));
    const speed=a.speed*(threat||prey?1.85:.48),s=Math.sin(a.yaw),c=Math.cos(a.yaw);
    const x=p.x+s*dt*speed,z=p.z+c*dt*speed,h=w.height(x,z);
    if((a.wet||h>WATER)&&!w.fenced?.(x,z)&&w.grid(w.D,x,z)>8){p.x=x;p.z=z;}
    else a.yaw+=dt*3;
    p.y=Math.max(w.height(p.x,p.z),WATER-.14)+a.r;
    if(this.time>a.cool){
      if(threat&&d<1.12){this.wild.hooks.bite(a,a.index===4||a.index>=8?19:11);a.cool=this.time+3;}
      else if(prey&&dist(p,u.pos)<.75&&Math.abs(p.y-u.pos.y)<1.3){this.wild.fell(u,{x:s,z:c});a.cool=this.time+65;a.target=null;}
    }
    const n=near?32:15,step=a.length/n;
    a.chain.length=Math.min(n,a.chain.length);
    let last=p;
    for(let i=0;i<n;i++){
      const v=a.chain[i]??=new T.Vector3(),t=i/n,r=a.r*(i===0?1.23:Math.min(1,(1-t)*2.4)*(.68+.32*Math.sin(Math.PI*t)));
      const b=a.yaw+.57*Math.sin(t*9-this.time*speed*2+a.index);
      if(i===0)v.copy(p);
      else{
        const dx=last.x-Math.sin(b)*step,dz=last.z-Math.cos(b)*step;
        v.set(dx,Math.max(w.height(dx,dz),WATER-.14)+r*.85,dz);
      }
      this.part(v.x,v.y,v.z,r,r*.84,Math.max(r*1.4,step*.87),b,i%4===2?a.band:a.color);
      if(near&&i%4===1)this.part(v.x,v.y+r*.65,v.z,r*.69,r*.22,step*.57,b,a.band);
      last=v;
    }
    if(near)for(const side of [-1,1])this.part(p.x+a.r*(side*c+.55*s),p.y+a.r*.48,p.z+a.r*(.55*c-side*s),a.r*.17,a.r*.18,a.r*.2,a.yaw,0x201909);
  }
  trace(combat,hit,o,d,wide){
    const test=(a,p,r)=>{
      const t=combat.ball(o,d,p,r+wide);
      if(t!==null&&t>=0&&t<hit.t){hit.t=t;hit.kind='reserve';hit.o=a;hit.n.copy(d).negate();}
    };
    // Reconstruct the shader centre only for visible schools intersected by the ray.
    if(this.sea.on)for(const school of this.sea.shoals){
      if(!school.o.visible || combat.ball(o,d,school.c,school.R+5)===null && school.c.distanceTo(o)>school.R+5)continue;
      const A=school.g[0].attributes.iA,B=school.g[0].attributes.iB,U=school.u;
      const t=U.uT.value,C=U.uC.value,R=U.uRd.value,arc=U.uArc.value;
      const path=(v,q)=>{
        if(arc.y>0){const theta=arc.x+arc.y*Math.sin(q),r=R.x+R.z*Math.cos(q);
          return v.set(Math.sin(theta)*r,R.y*Math.sin(2*q+C.x),Math.cos(theta)*r).add(C);}
        const z=R.z*Math.sin(q);
        return v.set(R.x*(Math.cos(q)+.18*Math.sin(2*q+1.3)),U.uSl.value*z+R.y*Math.sin(1.7*q+C.x),z+.18*R.z*Math.cos(3*q)).add(C);
      };
      const at=new T.Vector3(),f=at.clone(),sd=at.clone(),up=at.clone(),dm=at.clone();
      for(let i=0;i<B.count;i++){
        const scale=B.getX(i);if(!scale)continue;
        const seed=A.getW(i),q=t*U.uSp.value*B.getY(i)+seed*U.uSpr.value;
        path(at,q);path(f,q+.03).sub(at);f.y+=.0001;f.normalize();
        sd.set(f.z,0,-f.x).normalize();up.crossVectors(f,sd);
        at.addScaledVector(sd,A.getX(i)+.5*Math.sin(t*.7+seed*17)).addScaledVector(up,A.getY(i)+.35*Math.sin(t*.9+seed*31)).addScaledVector(f,A.getZ(i));
        dm.subVectors(at,U.uMe.value);const dd=dm.lengthSq();at.addScaledVector(dm,2.6*Math.exp(-dd*.1)/Math.sqrt(dd+.01));
        const length=scale*U.uLen.value,range=combat.ball(o,d,at,length*.31+wide);
        if(range!==null&&range>=0&&range<hit.t){
          hit.o={school,i,length,p:at.clone(),yaw:Math.atan2(f.x,f.z)};hit.kind='reserve';hit.t=range;hit.n.copy(d).negate();
        }
      }
    }
    for(const a of this.nests) if(!a.dead&&dist(a.pos,o)<100) for(const p of a.chain)test(a,p,a.r+.07);
    if(this.sea.on) for(const H of Object.values(this.sea.big)) for(const a of H.list){
      if(a.dead||dist(a.p,o)>hit.t+12)continue;
      const length=(sizes[a.n]||1)*a.s, r=length*.21;
      for(let j=-1;j<=1;j++)test(a,{x:a.p.x+Math.sin(a.yaw)*j*length*.26,y:a.p.y+(a.n==='flamingo'?.72:a.n==='penguin'?.32:0),z:a.p.z+Math.cos(a.yaw)*j*length*.26},r);
    }
  }
  hit(a,dmg,p,d){
    if(a.dead)return;
    this.fx.burst(p,d,5,.18,0,.4);
    this.wings.scare(p.x,p.z,65);
    if(a.school){
      const b=a.school.g[0].attributes.iB;
      if(!b.getX(a.i))return;
      a.school.original??=b.array.slice();b.setX(a.i,0);b.needsUpdate=true;
      this.keep(a.p,'fish',a.length,a.yaw,0,'water');return;
    }
    if(a.chain){a.hp-=dmg;if(a.hp>0){a.yaw+=Math.PI;return;}}
    else {a.health=(a.health??(sizes[a.n]||1)*32)-dmg;if(a.health>0){a.t=0;return;}}
    a.dead=true;
    if(a.chain)this.keep(a.pos,a.sort,a.length,a.yaw,0,'snake');
    else this.keep(a.p,a.n,(sizes[a.n]||1)*a.s,a.yaw,0,'water');
  }
  update(dt,me){
    this.time+=dt;
    if(this.time>=this.next){
      this.next=this.time+.45;this.near.length=0;
      for(let i=-3;i<=3;i++)for(let j=-3;j<=3;j++){
        const L=this.cells.get(cell(me.x+i*48,me.z+j*48));
        if(L)for(const b of L)if(dist(me,b)<125)this.near.push(b);
      }
      this.near.sort((a,b)=>dist(me,a)-dist(me,b));
    }
    const m=this.batch;m.count=0;
    for(const a of this.nests) if(!a.dead){
      if(dist(a.pos,me)<(this.low?64:95))this.snake(a,dt,me);else a.chain.length=0;
    }
    for(const b of this.near){
      const d=dist(me,b);if(d>(this.low?57:90)||m.count+24>=m.instanceMatrix.count)break;
      this.remains(b,d>32);
    }
    m.visible=m.count>0;
    if(m.visible)for(const attr of [m.instanceMatrix,m.instanceColor]){
      attr.clearUpdateRanges();attr.addUpdateRange(0,m.count*attr.itemSize);attr.needsUpdate=true;
    }
  }
}
