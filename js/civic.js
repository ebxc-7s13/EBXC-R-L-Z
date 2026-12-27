import * as T from 'three';
import {CY,ENV} from './env.js';
import {AV,ST} from './citygen.js';
import {merge,box,cyl,sph} from './kits.js';
import {lettering} from './response.js';

const dist=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
const pt=(x,z,name)=>({x,z,name});
const dayMS=86400000;
export class Civic {
  constructor(o){
    Object.assign(this,o);
    this.offset=0;this.clock=0;this.next=0;this.sync=0;this.crowd=[];this.signs=[];
    this.low=this.q.name==='low';
    this.bank=this.front(1470,-220,'NORTHSTAR BANK',false);
    this.hall=this.front(1760,240,'CITY HALL',true);
    this.fringe();
    const B=this.bank,H=this.hall,P=pt(2140,360,'Beach patrol'),D=pt(1235,480,'Freight office'),
      M=pt(1880,-480,'North clinic'),T0=pt(1360,120,'Transit control'),L=pt(2005,0,'Light rail depot'),
      A=pt(1110,-360,'West substation'),F=pt(1620,-600,'Flood gauge'),K=pt(1880,480,'South clinic'),
      I=pt(2140,-240,'Coast lookout');
    // [destination, action, dwell time or minimum checkpoint speed (m/s)]
    this.routes=[
      [B,'The missing ledger',820,210,'quiet',[[D,'Inspect the seal',4],[L,'Collect the ledger',3],[H,'File the evidence',4]]],
      [H,'Open council',690,205,'quiet',[[T0,'Record testimony',5],[P,'Interview the lifeguard',5],[H,'Submit the petition',3]]],
      [M,'Cold chain',1050,148,'fragile',[[F,'Load the cooler',3],[K,'Deliver the samples',4]]],
      [D,'Last train out',850,122,'speed',[[T0,'Pass the gate',10],[L,'Catch the express',13],[I,'Cross the finish',11]]],
      [P,'Storm watch',760,185,'survey',[[I,'Survey the coast',5],[F,'Read the flood gauge',5],[H,'Report the risk',3]]],
      [A,'Grid failure',980,230,'repair',[[F,'Reset breaker',6],[L,'Restore power',6],[T0,'Restart signals',4]]],
      [T0,'Midnight transfer',990,170,'evade',[[B,'Take the case',3],[D,'Switch the case',2],[P,'Lose pursuit and stop',3]]],
      [K,'The last shift',880,195,'fragile',[[P,'Pick up supplies',3],[M,'Unload at the clinic',4],[K,'Return the ambulance kit',3]]]
    ].map(([start,name,pay,time,type,steps],i)=>({start,name,pay,time,type,steps,id:'civic'+i}));
    this.save.cityJobs??={};
    this.date();
  }
  date(){
    const now=Date.now();
    if(now>=this.sync){
      this.sync=now+1800000;
      fetch('./index.html',{method:'HEAD',cache:'no-store'}).then(r=>{
        const t=Date.parse(r.headers.get('Date'));
        if(r.ok&&Number.isFinite(t)&&Math.abs(t-Date.now())<dayMS)this.offset=t-Date.now();
      }).catch(()=>{});
    }
    const local=new Date(now+this.offset),stamp=Math.floor((local.getTime()-local.getTimezoneOffset()*60000)/dayMS);
    this.day=stamp;this.label=local.toLocaleDateString('en-GB',{weekday:'short',day:'numeric',month:'short'});
    const h=this.sky.hour;
    this.rally=stamp%3===0&&h>=16&&h<18;
    this.event=this.rally?'Transit rally at City Hall':stamp%3===0?'Transit rally 16:00–18:00':h>=9&&h<17?'Public hearings 09:00–17:00':'Offices closed · night desk open';
  }
  front(tx,tz,name,hall){
    // Fit the portico to an existing solid street frontage without replacing the lot.
    let best=null,score=Infinity;
    for(const [x,z,hx,hz,height,,special] of this.city.D.boxes){
      if(hx<8||hz<5||height<8||hx>48)continue;
      const edge=z-hz,road=ST.find(s=>edge-s.c>s.h+2.6&&edge-s.c<s.h+24);
      if(!road||AV.some(a=>Math.abs(a.c-x)<a.h+9))continue;
      const cost=Math.hypot(x-tx,z-tz)+(edge-road.c)*2;
      if(cost>=score||this.city.D.boxes.some(([X,Z,W,D])=>W>.6&&D>.6&&Math.abs(X-x)<7+W&&Math.abs(Z-edge+2.6)<D+2.45))continue;
      best={x,edge,road};score=cost;
    }
    if(!best){
      const x=hall?1760:1485,z=hall?240:-240;
      return pt(x,z,name);
    }
    const {x,edge,road}=best,g=new T.Group(),parts=[],stone=hall?'#d4c7ab':'#465159',trim=hall?'#afa18b':'#b29358';
    g.position.set(x,CY+.15,edge);this.scene.add(g);
    const block=(w,h,d,X,Y,Z,col)=>parts.push([box(w,h,d),col,X,Y,Z]);
    block(15,6,.24,0,3,-.14,stone);block(14.8,.26,2.4,0,5.7,-1.2,trim);
    block(14.4,.62,2.15,0,5.2,-1.1,stone);
    for(let i=-3;i<=3;i++){
      block(1.98,3.95,.1,i*2,2.05,-.33,'#172c39');
      block(1.98,.065,.12,i*2,3.35,-.41,trim);
      block(.06,4,.12,i*2,2,-.41,trim);
    }
    for(const side of [-1,1])for(let j=0;j<3;j++){
      const X=side*(2.55+2*j);
      parts.push([cyl(.22,.29,4.52,hall?16:8),stone,X,2.45,-1.58]);
      for(const y of [.21,4.69])block(.8,.34,.8,X,y,-1.58,trim);
      for(const y of [.45,4.45])parts.push([cyl(.34,.34,.1,16),trim,X,y,-1.58]);
      this.phys.createCollider(this.RP.ColliderDesc.cuboid(.28,2.45,.28).setTranslation(x+X,CY+2.45,edge-1.58));
    }
    if(hall)for(let i=0;i<8;i++)block(14-i*1.65,.19,1.75,0,5.95+i*.19,-1,stone);
    const mesh=new T.Mesh(merge(parts),new T.MeshStandardMaterial({vertexColors:true,roughness:.62}));
    mesh.castShadow=!this.low;mesh.receiveShadow=true;g.add(mesh);
    const label=new T.Mesh(new T.PlaneGeometry(7.8,1.12),lettering(name,hall?'#233935':'#121b26'));
    label.position.set(0,5.18,-2.46);label.rotation.y=Math.PI;g.add(label);
    const result=pt(x,edge-3.5,name);result.go=[x,road.c];result.group=g;return result;
  }
  fringe(){
    // Low relief at the ends of the grid and distant ridges, beyond the playable streets.
    const parts=[];
    for(const side of [-1,1])for(let i=0;i<77;i++){
      const x=1060+i*14.2,z=side*(674+17*Math.sin(i*.22)+9*Math.cos(i*.68));
      const h=3+4*(1+Math.sin(i*.43));
      parts.push([sph(1,8,5).scale(23,h,28),'#556648',x,CY-2,z]);
      if(i%3===0)parts.push([sph(1,9,6).scale(90,36+h*4,110),'#465b54',x,CY-14,side*(872+50*Math.sin(i*.18))]);
    }
    const mesh=new T.Mesh(merge(parts),new T.MeshStandardMaterial({vertexColors:true,roughness:.96}));
    this.scene.add(mesh);this.hills=mesh; this.roofs();
  }
  roofs(){
    // Rooftop equipment in spatial batches, using the roof elevations from the occlusion boxes.
    this.blocks=[];const bins=new Map();
    for(const [x,z,X,Z,y] of this.city.D.occ||[]){
      if(X-x<12||Z-z<12||y<CY+10||y>CY+165)continue;
      const cx=(x+X)/2,cz=(z+Z)/2,key=Math.floor(cx/140)+':'+Math.floor(cz/140);
      if(!bins.has(key))bins.set(key,[]);
      const a=bins.get(key);if(a.length>60)continue;
      const steel='#687279',dark='#2c3336';
      a.push([box(3.6,1.3,2.2),steel,cx,y+.63,cz],[box(6,.4,.75),steel,cx+2,y+.22,cz+1.5]);
      for(const dx of [-.82,.82])a.push([cyl(.68,.69,.13,10),dark,cx+dx,y+1.34,cz]);
      for(let i=0;i<4;i++)a.push([box(3.3,.064,.07),dark,cx,y+.31+i*.21,cz-1.1]);
      if(!this.low)a.push([cyl(.04,.09,4,6),steel,cx-3,y+2,cz],[box(.11,.15,.11),'#982d1a',cx-3,y+4,cz]);
    }
    const material=new T.MeshStandardMaterial({vertexColors:true,metalness:.28,roughness:.54});
    for(const a of bins.values()){
      const m=new T.Mesh(merge(a),material);m.geometry.computeBoundingSphere();m.visible=false;
      this.blocks.push(m);this.scene.add(m);
    }
  }
  list(){
    return this.routes.map(r=>({id:r.id,layer:'job',icon:'flag',name:r.start.name+' · '+r.name,pay:'$'+this.pay(r),
      what:this.label+' · '+(r.start===this.hall?this.event+' · ':'')+this.rule(r)+' · '+r.time+' s',
      x:r.start.x,z:r.start.z,go:r.start.go||[r.start.x,r.start.z]}));
  }
  rule(r){return {quiet:'Stay clear of the police',fragile:'Protect cargo from crashes',speed:'Drive through gates at speed',survey:'Survey each site on foot',repair:'Stop on foot to repair equipment',evade:'Collect a case and escape pursuit'}[r.type];}
  pay(r){return Math.round(r.pay*(this.save.cityJobs[r.id]===this.day?.6:1)*(this.routes[this.day%this.routes.length]===r?1.25:1));}
  offer(me){
    const r=this.routes.find(r=>dist(me,r.start)<5.5);
    if(!r||this.jobs.job||this.jobs.snipe?.on||this.S.rush)return null;
    return {text:r.name+' · $'+this.pay(r)+' · '+this.rule(r),tag:'Start job',do:()=>this.start(r)};
  }
  start(r){
    const j=this.jobs.job={kind:'civic',r,step:0,hold:0,left:r.time,pay:this.pay(r),cargo:100};
    this.mark(j);this.jobs.pop(r.name,this.rule(r));
  }
  mark(j){const p=j.r.steps[j.step][0];this.jobs.ex.setMark(p.x,p.z);if(this.jobs.ex.mark)this.jobs.ex.mark.name=p.name;}
  status(j){
    const [p,action,n]=j.r.steps[j.step],speed=j.r.type==='speed';
    return [j.r.name+' · '+Math.ceil(j.left)+'s',action+' · '+p.name+(speed?' ≥ '+Math.ceil(n*3.6)+' km/h':j.r.type==='fragile'?' · '+Math.ceil(j.cargo)+'%':''),speed?j.step/j.r.steps.length:j.hold/n];
  }
  process(j,dt,me){
    const r=j.r,[p,,n]=r.steps[j.step],v=this.who().vel.length();
    if((j.left-=dt)<=0||j.cargo<=0||r.type==='quiet'&&this.cops.lvl)return this.jobs.fail(j.left<=0?'Out of time':j.cargo<=0?'Cargo damaged':'Police alerted');
    if(r.type==='speed'){if(this.S.foot||dist(me,p)>17||v<n)return;}
    else {
      const onFoot=r.type==='survey'||r.type==='repair';
      const ready=dist(me,p)<(p.group?5:10)&&v<1.5&&(!onFoot||this.S.foot)&&!(r.type==='evade'&&j.step===2&&this.cops.lvl);
      j.hold=ready?j.hold+dt:0;if(j.hold<n)return;
    }
    if(r.type==='evade'&&!j.step)this.cops.add(2);
    j.hold=0;j.step++;
    if(j.step===r.steps.length){
      this.save.cityJobs[r.id]=this.day;this.jobs.ex.setMark(null);this.jobs.finish(j.pay,r.name,'Shift complete');return;
    }
    this.mark(j);this.jobs.snd.chime(1);
  }
  pins(put,c){
    const j=this.jobs.job;if(j?.kind==='civic'){const p=j.r.steps[j.step][0];put(p.x,CY+2.9,p.z,c,1.5);}
    else if(!j)for(const r of this.routes)put(r.start.x,CY+2.7,r.start.z,c,1.1);
  }
  disperse(){
    for(const w of this.crowd){if(w.p.rag||!this.cits.walk.includes(w))continue;w.keep=0;w.mode='flee';w.busy=3;w.fa=Math.random()*6.28;}
    this.crowd.length=0;for(const s of this.signs)if(s)s.visible=false;
  }
  update(dt,me){
    this.clock+=dt;if(this.clock<this.next)return;this.next=this.clock+.5;this.date();
    this.hills.visible=me.x>800;
    for(const m of this.blocks)m.visible=dist(m.geometry.boundingSphere.center,me)<(this.low?150:290);
    for(const p of [this.bank,this.hall])if(p.group)p.group.visible=dist(p,me)<(this.low?135:245);
    if(!this.rally||dist(me,this.hall)>82||this.cops.lvl||this.combat.loud){if(this.crowd.length)this.disperse();return;}
    if(!this.crowd.length){
      const names=this.people.names.filter(n=>this.people.av[n]&&!/Child|Police|Chef|Cast|Construction/.test(n));
      if(!names.length)return;
      for(let i=0;i<(this.low?6:12);i++){
        const x=this.hall.x+(i%6-2.5)*1.65,z=this.hall.z-1.25-Math.floor(i/6)*1.25;
        if(!this.cits.free(x,z))continue;
        const p=this.people.add(names[i%names.length],x,this.world.height(x,z),z,Math.PI+(Math.random()-.5)*.7,{clip:i%2?'talk':'idle'});
        const w={p,mode:'stand',busy:0,keep:1,nerve:.9,sp:3,rate:1,clip:'idle'};this.cits.walk.push(w);this.crowd.push(w);
      }
    }
    for(let i=0;i<this.crowd.length;i+=3){
      const w=this.crowd[i];let m=this.signs[i];
      if(!m){m=new T.Mesh(new T.PlaneGeometry(1.38,.48),lettering(i%2?'FAIR FARES':'MORE BUSES','#eadabd','#233635'));m.rotation.y=Math.PI;this.scene.add(m);this.signs[i]=m;}
      m.visible=w.mode==='stand'&&!w.p.rag&&this.cits.walk.includes(w);m.position.set(w.p.x,w.p.y+1.22,w.p.z-.32);
    }
  }
}
