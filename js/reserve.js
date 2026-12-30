import * as T from 'three';
import { WATER } from './dims.js';
import { Snake, SNAKES } from './snakes.js';
import { Remains } from './remains.js';
import { half, full } from './people.js';

// Ibis Reach: snakes, birds, scavengers, and what becomes of the dead: whoever falls lies there for three days, exactly as he fell, and then only bones are left.
const DAYS=3, GONE=16, MOST=700, LSD='blackpine1d';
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
    this.body=new Remains(this.scene,this.low); this.cells=new Map(); this.count=0; this.shown=new Set();
    this.reset(); this.load();
  }
  reset(){
    this.time=0; this.near=[]; this.next=0;
    for(const a of this.nests) a.reset();
    for(const school of this.sea.shoals){
      const b=school.g[0].attributes.iB;
      if(school.original){b.array.set(school.original);b.needsUpdate=true;delete school.original;}
    }
    for(const H of Object.values(this.sea.big)) for(const a of H.list) {a.dead=false; delete a.health;}
  }
  /* the calendar's clock, in days */ now(){return this.sky.date+this.sky.hour/24;}
  human(p){ const o=this.people.snap(p); this.keep(p,'human',1.76*(o.s||1),o.hd!==undefined?o.hd-Math.PI:p.yaw,0,'human',o); }
  /* an animal: its pose is one row of numbers, kept relative to where it lies */ beast(a){
    const H=a.herds,n=H.W*4,o=a.row*n,d=Float32Array.from(H.d.subarray(o,o+n)),c=a.center,P=a.P,p=P[a.id.pelvis],q=P[a.id.chest];
    for(let i=0;i<H.nb;i++){d[i*12+3]-=c.x;d[i*12+7]-=c.y;d[i*12+11]-=c.z;}
    const m=a.K.mass*a.size**3; this.keep(c,a.sort,a.K.L*1.65*a.size,Math.atan2(q.x-p.x,q.z-p.z),0,'land',{pose:half(d),k:a.K.mesh,H:Object.keys(HERDS).find(k=>this.wild[HERDS[k]]===H),r:Math.max(a.K.L,a.K.H*.5)*a.size,meat:a.K.dog?0:Math.max(1,Math.min(24,Math.round(m**.5*.55)))});
  }
  keep(p,sort,length,yaw,age=0,type='land',o){
    const {x,z}=p, key=cell(x,z);
    let list=this.cells.get(key); if(!list) this.cells.set(key,list=[]);
    const ground=this.world.height(x,z);
    const y=o?.pose?p.y:type==='water'?ground:type==='bird'?this.wings.ground(x,z):p.y>ground+1.4?p.y-.3:ground; /* on a roof or a bridge it stays up there */
    const b=this.last={x,y,z,gy:p.y>ground+1.8?p.y-.3:ground,sort,type,length,yaw:yaw||0,born:this.now()-age,...o};
    if(type==='bird')b.meat=1; if(type==='human'&&!o?.pose)b.y=p.y;
    /* it lies along the slope */ if(type!=='water'){const h=(a,c)=>this.world.height(x+a,z+c),e=.6,s=Math.sin(b.yaw),k=Math.cos(b.yaw);b.rx=-Math.atan2(h(s*e,k*e)-h(-s*e,-k*e),2*e);b.rz=Math.atan2(h(k*e,-s*e)-h(-k*e,s*e),2*e);if(Math.abs(b.rx)+Math.abs(b.rz)>1.1||b.gy>ground+.25)b.rx=b.rz=0;}
    list.push(b); this.count++; this.dirty=1; this.look3(b);
    this.next=0; if(this.count>MOST)this.thin();
  }
  /* seen at once, in the same frame in which the jointed body goes */ look3(b){ if((b.type==='human'||b.pose)&&!this.shown.has(b))this.up(b); }
  thin(){ let o=null,l=null; for(const L of this.cells.values())for(const b of L)if(!this.shown.has(b)&&(!o||b.born<o.born)){o=b;l=L;} if(o){l.splice(l.indexOf(o),1);this.count--;} }
  /* no place left? The one furthest away gives up its own */ spare(b){ const m=this.sky.eye,X=m.x*1e3,Z=m.y*1e3; let o=null,q=Math.hypot(b.x-X,b.z-Z); for(const c of this.shown)if(c.type===b.type&&c.H===b.H&&(b.type!=='human'||c.pose)){const d=Math.hypot(c.x-X,c.z-Z);if(d>q){q=d;o=c;}} if(o)this.down(o); return !!o; }
  up(b){ if(b.type==='human'){if(b.pose&&!this.people.still.length&&!this.spare(b))return false;b.p=this.people.lay(b);if(!b.p)return false;}
    else if(b.pose){const H=this.wild[HERDS[b.H]];if(!H||!H.k[b.k]||!H.still.length&&!this.spare(b))return false;b.row=H.still.pop();this.fill(b,H);}
    this.shown.add(b); return true; }
  fill(b,H=this.wild[HERDS[b.H]]){const o=b.row*H.W*4,d=H.d;full(b.pose,d,o);for(let i=0;i<H.nb;i++){d[o+i*12+3]+=b.x;d[o+i*12+7]+=b.y;d[o+i*12+11]+=b.z;}}
  down(b){ if(!this.shown.delete(b))return; if(b.p){this.people.lift(b.p);b.p=null;} if(b.row!==undefined){this.wild[HERDS[b.H]].still.push(b.row);b.row=undefined;} }
  /* the animals among them, drawn together with the living ones */ lay(cam,fwd){ for(const b of this.shown)if(b.row!==undefined){const x=b.x-cam.x,z=b.z-cam.z,d=Math.hypot(x,z);if(d<(this.low?130:220)&&(d<14||x*fwd.x+z*fwd.z>d*.35))this.wild[HERDS[b.H]].add(b.k,b.row,d);} }
  /* meat is cut out: the wound grows, and the body stays */ cut(b){ const n=b.meat||0; b.meat=0; this.dirty=1; if(b.pose&&b.type==='land'){const H=this.wild[HERDS[b.H]],o=H.nb*12;for(let i=0;i<4;i++){const w=full1(b.pose[o+i*4+3]);b.pose.set(half([Math.max(w*1.25,i<2?b.r*.42:0)]),o+i*4+3);if(i<2&&full1(b.pose[o+i*4+1])<-50){const h=H.k[b.k];b.pose.set(half([0,b.r*.55,(i?-.3:.25)*b.r]),o+i*4);}}if(b.row!==undefined)this.fill(b,H);} return n; }
  age(b){return this.now()-b.born;}
  edible(b){return this.age(b)<DAYS && b.type!=='water' && b.y>WATER-.3;}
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
    if(d<1.5){a.eat=.6;if(b.meat>1&&(b.bite=(b.bite||0)+dt)>40){b.bite=0;b.meat--;}}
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
  /* three days as they fell, then bones; much later the ground takes those too */
  remains(b,me,d){
    const t=this.age(b); b.stage=t<DAYS?0:2;
    if(b.stage===0){ if(b.type==='human'||b.pose){if(!this.shown.has(b))this.up(b);return;} if(b.type==='snake')return; this.body.add(b,0,0);return; }
    if(this.shown.has(b))this.down(b); if(b.gy!==undefined&&b.type!=='bird')b.y=b.gy;
    this.body.add(b,2,Math.min(1,Math.max(0,t-GONE+3)/3));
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
        if(L)for(let k=L.length-1;k>=0;k--){const b=L[k];if(this.age(b)>GONE){this.down(b);L.splice(k,1);this.count--;}else if(dist(me,b)<140)this.near.push(b);}
      }
      this.near.sort((a,b)=>dist(me,a)-dist(me,b)); /* far away they are only a note in a list */ for(const b of this.shown)if(dist(me,b)>150)this.down(b);
    }
    if(this.dirty&&(this.sv=(this.sv||0)+dt)>20)this.store();
    for(const a of this.nests) if(a.dead){if(a.mesh)a.mesh.visible=a.corpse?.stage!==2&&dist(a.pos,me)<(this.low?48:80);}else {
      if(dist(a.pos,me)<(this.low?48:80))a.update(dt,me,this);else if(a.live)a.hide();
    }
    this.body.begin();
    for(const b of this.near){
      const d=dist(me,b);if(d>(this.low?90:130))break;
      this.remains(b,me,d);
    }
    this.body.end();
  }
  /* and they are still there when the game is opened again */
  store(){ this.sv=0; this.dirty=0; if(this.dry)return; try{ const all=[]; for(const L of this.cells.values())for(const b of L)if(b.type==='human'||b.pose||b.type==='bird')all.push(b); all.sort((a,b)=>b.born-a.born); const q=x=>Math.round(x*1e3)/1e3; localStorage.setItem(LSD,JSON.stringify(all.slice(0,this.low?40:70).map(b=>({x:q(b.x),y:q(b.y),z:q(b.z),g:q(b.gy??b.y),s:b.sort,t:b.type,l:q(b.length),a:q(b.yaw),b:q(b.born),rx:q(b.rx||0),rz:q(b.rz||0),m:b.meat,k:b.k,H:b.H,r:b.r&&q(b.r),A:b.A,S:b.s,B:b.bl&&q(b.bl),e:b.lean&&q(b.lean),f:b.fell&&q(b.fell),c:b.clip,T:b.t&&q(b.t),p:b.pose&&b64(b.pose)})))); }catch{} }
  load(){ if(this.dry)return; try{ for(const o of JSON.parse(localStorage.getItem(LSD)||'[]')){ if(!isFinite(o.x+o.y+o.z+o.b)||this.now()-o.b>GONE)continue; const b={x:o.x,y:o.y,z:o.z,gy:o.g,sort:o.s,type:o.t,length:o.l,yaw:o.a,born:Math.min(o.b,this.now()+.3),rx:o.rx,rz:o.rz,meat:o.m,k:o.k,H:o.H,r:o.r,A:o.A,s:o.S||1,bl:o.B||0,lean:o.e||0,fell:o.f||0,clip:o.c,t:o.T||0,pose:o.p?un64(o.p):undefined}; const key=cell(b.x,b.z); let L=this.cells.get(key); if(!L)this.cells.set(key,L=[]); L.push(b); this.count++; } }catch{} }
}
const HERDS={a:'herds',b:'extra',c:'wilds',d:'pack'}, tmp=new Float32Array(1), full1=h=>{full([h],tmp);return tmp[0];};
const b64=u=>{const b=new Uint8Array(u.buffer,u.byteOffset,u.byteLength);let s='';for(let i=0;i<b.length;i+=4096)s+=String.fromCharCode(...b.subarray(i,i+4096));return btoa(s);}, un64=s=>{const t=atob(s),b=new Uint8Array(t.length);for(let i=0;i<b.length;i++)b[i]=t.charCodeAt(i);return new Uint16Array(b.buffer);};
