import * as T from 'three';
import { WATER } from './dims.js';
import { Snake, SNAKES } from './snakes.js';
import { Remains } from './remains.js';

// Ibis Reach: snakes, birds, scavengers, and what becomes of the dead.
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
    SNAKES.forEach((_,i)=>{
      const sites=i===1||i===3 ? shore : jungle;
      const home=sites.find(h=>!this.nests.some(n=>dist(h,n.home)<62)) || sites[i%sites.length] || this.bank;
      this.nests.push(new Snake(i,home,i===1||i===3));
    });
    this.body=new Remains(this.scene,this.low);
    this.reset();
  }
  reset(){
    this.cells=new Map(); this.time=0; this.near=[]; this.next=0;
    for(const a of this.nests) a.reset();
    for(const school of this.sea.shoals){
      const b=school.g[0].attributes.iB;
      if(school.original){b.array.set(school.original);b.needsUpdate=true;delete school.original;}
    }
    for(const H of Object.values(this.sea.big)) for(const a of H.list) {a.dead=false; delete a.health;}
  }
  human(p){this.keep(p,'human',1.76,p.yaw,Math.min(p.rag?.t||0,68),'human');}
  keep(p,sort,length,yaw,age=0,type='land'){
    const {x,z}=p, key=cell(x,z);
    let list=this.cells.get(key); if(!list) this.cells.set(key,list=[]);
    const ground=this.world.height(x,z);
    const y=type==='water'?ground:type==='bird'?this.wings.ground(x,z):p.y>ground+1.4?p.y-.3:ground; /* on a roof or a bridge it stays up there */
    const b=this.last={x,y,z,sort,type,length,yaw:yaw||0,born:this.time-age,consumed:0};
    /* it lies along the slope */ if(type!=='water'){const h=(a,c)=>this.world.height(x+a,z+c),e=.6,s=Math.sin(b.yaw),k=Math.cos(b.yaw);b.rx=-Math.atan2(h(s*e,k*e)-h(-s*e,-k*e),2*e);b.rz=Math.atan2(h(k*e,-s*e)-h(-k*e,s*e),2*e);if(Math.abs(b.rx)+Math.abs(b.rz)>1.1||y>ground+.25)b.rx=b.rz=0;}
    list.push(b);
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
  /* a body changes only while nobody is looking at it, unless it is long overdue */
  remains(b,me,d){
    const t=this.age(b),want=t<70?0:t<165?1:2;
    b.stage??=want;
    if(want>b.stage&&(d>30||t>[0,150,260][b.stage+1]||!this.seen(b,me)))b.stage++;
    if(b.type==='snake'&&b.stage<2)return; /* its own skin lies there until only bones are left */
    this.body.add(b,b.stage,Math.min(1,Math.max(0,t-400)/200));
  }
  seen(b,me){const f=this.look;return !f||(b.x-me.x)*f.x+(b.z-me.z)*f.z>-2;}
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
    for(const a of this.nests) if(a.live&&!a.dead&&dist(a.pos,o)<100) for(let i=0;i<a.chain.length;i+=2)test(a,a.chain[i],a.r+.07);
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
    if(!a.chain)a.dead=true;
    if(a.chain){a.die(this.world);this.keep(a.pos,a.sort,a.length,a.yaw,0,'snake');a.corpse=this.last;}
    else this.keep(a.p,a.n,(sizes[a.n]||1)*a.s,a.yaw,0,'water');
  }
  update(dt,me){
    this.time+=dt;
    if(this.time>=this.next){
      this.next=this.time+.45;this.near.length=0;
      for(let i=-3;i<=3;i++)for(let j=-3;j<=3;j++){
        const L=this.cells.get(cell(me.x+i*48,me.z+j*48));
        if(L)for(let k=L.length-1;k>=0;k--){const b=L[k];if(this.age(b)>620)L.splice(k,1);else if(dist(me,b)<125)this.near.push(b);}
      }
      this.near.sort((a,b)=>dist(me,a)-dist(me,b));
    }
    for(const a of this.nests) if(a.dead){if(a.mesh)a.mesh.visible=a.corpse?.stage!==2&&dist(a.pos,me)<(this.low?48:80);}else {
      if(dist(a.pos,me)<(this.low?48:80))a.update(dt,me,this);else if(a.live)a.hide();
    }
    this.body.begin();
    for(const b of this.near){
      const d=dist(me,b);if(d>(this.low?57:90))break;
      this.remains(b,me,d);
    }
    this.body.end();
  }
}
