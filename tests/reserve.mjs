// Run with node tests/reserve.mjs. Use the shipped Three core, isolating the DOM, GPU and physics adapters.
import {readFileSync} from 'node:fs';
import * as T from '../lib/three.core.js';
import { WATER } from '../js/dims.js';
const read=k=>readFileSync(new URL('../js/'+k+'.js',import.meta.url),'utf8');
const source=k=>read(k).replace(/^import .*?;\s*/gm,'').replace(/\bexport /g,'');
const kit=source('kits').split('/* In the mountains')[0];
function get(file,name){
 const shared='const G={},HP={},CY=30,lerp=(x,y,a)=>x+(y-x)*a,clamp=(x,a=0,b=1)=>Math.max(a,Math.min(b,x)),damp=(x,y,k,d)=>x+(y-x)*(1-Math.exp(-k*d));';
 const geometry=file==='wings'?'const {merge,box,sph,cyl}=(()=>{'+kit+';return {merge,box,sph,cyl}})();':'';
 return new Function('THREE','T','WATER',shared+geometry+source(file)+';return '+name)(T,T,WATER);
}
const Reserve=get('reserve','Reserve'),Wings=get('wings','Wings'),Groups=get('groups','Groups'),Combat=get('combat','Combat'),Hero=get('urban','Hero'),Cinema=get('cinema','Cinema');
{
const check=(ok,msg)=>{if(!ok)throw Error(msg)};
const scene=new T.Scene(),world={height:(x,z)=>30,grid:()=>40},ex={places:[]},sea={on:true,big:{},shoals:[]};
const wild={sites:[{x:0,z:0,hab:'shore',h:30},{x:25,z:25,hab:'jungle',h:30}],live:[],me:{foot:true},hooks:{bite(a){check(a.K.label,'snake label')},cry(){}}};
const wings=new Wings({scene,world,wild,snd:{}}),r=new Reserve({scene,wild,wings,sea,ex,world,q:{name:'low'},fx:{burst(){}}});
wings.reserve=r;
const me=new T.Vector3(0,30,0),fwd=new T.Vector3(0,0,1);
check(ex.places.length===1,'sanctuary');check(Object.keys(wings.T).length===20,'birds');
for(let i=0;i<480;i++){r.update(1/30,me);wings.update(1/30,me,me,fwd,0,true);}
check(wings.live.length>0,'birds missing');check(r.batch.count>200,'snake geometry');
check(r.batch.instanceMatrix.array.every(Number.isFinite),'invalid instance');
check(wings.live.every(b=>Number.isFinite(b.p.length())),'bird position');
const a=r.nests[0];r.hit(a,200,a.pos,fwd);check(a.dead,'snake hit');
r.human({x:2,y:30,z:1,yaw:.7});r.update(.5,me);check(r.near.length===2,'archive');
const body=r.meal(me,5);check(body.sort==='human','human');r.forage({pos:body},1);check(body.consumed>0,'scavenging');
r.update(180,new T.Vector3(400,30,0));check(!r.near.length,'far');r.update(1,me);check(r.near.length===2&&!r.edible(body),'skeleton');
const g=new Groups(wild,{}),site={},deer=()=>({active:true,site,state:'graze',sort:'deer',pos:me.clone(),size:1,temper:1,K:{mass:55,see:50}});
const b=deer(),c=deer(),runner={x:1,y:30,z:1,foot:true,fast:true,v:15};
wild.live.push(b,c);check(!g.roused(b,.1,runner,2)&&b.state==='flee','prey charge');
c.pos.x=80;g.alarm(b,runner);check(c.state==='flee','herd alarm');
const tiger=deer();tiger.K.hunter=1;tiger.sort='tiger';check(!g.roused(tiger,1,runner,80),'remote attack');check(g.roused(tiger,1,runner,2),'local attack');
const A=new T.InstancedBufferAttribute(new Float32Array([0,0,0,0]),4),B=new T.InstancedBufferAttribute(new Float32Array([1,1,0,0]),4);
const U={};for(const [k,value] of Object.entries({uT:0,uC:me,uRd:new T.Vector3(0,0,1),uArc:{y:0},uSl:0,uSp:1,uSpr:0,uMe:new T.Vector3(100,0,0),uLen:1}))U[k]={value};
sea.shoals.push({o:{visible:true},c:me,R:4,g:[{attributes:{iA:A,iB:B}}],u:U});
for(const a of r.nests)a.chain.length=0;const hit={t:18,n:new T.Vector3()};r.trace(Combat.prototype,hit,new T.Vector3(0,30,-8),fwd,0);check(hit.o?.school,'fish trace');r.hit(hit.o,10,me,fwd);check(!B.getX(0),'fish death');r.reset();check(B.getX(0)===1,'fish reset');

}
{
const world={height:()=>0,normal:()=>{}},people={names:[],need:async()=>null,play(){}};
const cine=new Cinema({world,people,post:{scale:.63,setScale(x){this.scale=x;},f:{u:{bloom:{}}}}});
Object.assign(cine,{built:true,g:{},seats:[],stop(){}});
const h=Object.create(Hero.prototype);
let position,delta;
Object.assign(h,{calm:true,people,w:world,p:{A:{clips:{run:{speed:4},walk:{speed:2}}}},vel:new T.Vector3(),pos:new T.Vector3(),fwd:new T.Vector3(),body:{setTranslation(p){position=p},translation(){return position},setNextKinematicTranslation(){}},cc:{enableSnapToGround(){},computeColliderMovement(_,d){delta=d},computedMovement(){return delta},computedGrounded(){return true}}});
for(let i=0;i<2;i++){
 cine.enter(h);
 if(cine.offer(h)?.id!=='out')throw Error('door');
 for(let j=0;j<90;j++)h.update(1/60,{side:0,fwd:1},0);
 if(h.pos.x!==3000||h.pos.z<5||h.pos.y!==30)throw Error('foyer '+h.pos.toArray());
 cine.leave();
 if(h.hallBounds||cine.post.scale!==.63)throw Error('bounds not restored');
 h.place(2699.99,0,Math.PI/2);h.update(.05,{side:0,fwd:1},Math.PI/2);
 if(h.pos.x!==2700)throw Error('outdoor clamp');
}
}
console.log('Cinema movement, wildlife, remains and aquatic targeting passed');
