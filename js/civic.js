import * as T from 'three';
import {CY,ENV} from './env.js';
import {merge,box,cyl,kitMaterial} from './kits.js';
import {northstar,cityHall,placard,stone} from './fronts.js';

const dist=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
const pt=(x,z,name)=>({x,z,name});
const dayMS=86400000;
export class Civic {
  constructor(o){
    Object.assign(this,o);
    this.offset=0;this.clock=0;this.next=0;this.sync=0;this.crowd=[];
    this.low=this.q.name==='low';
    this.bank=this.front(this.city.D.civic.bank,'NORTHSTAR BANK',northstar);
    this.hall=this.front(this.city.D.civic.hall,'CITY HALL',cityHall);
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
  front(lot,name,build){
    if(!lot)return pt(name==='CITY HALL'?1760:1485,name==='CITY HALL'?240:-240,name);
    const g=build(lot.half,this.low,this.stone??=stone());
    g.position.set(lot.x,CY+.15,lot.edge);this.scene.add(g);g.updateMatrixWorld(true);g.traverse(o=>{o.matrixAutoUpdate=false;});
    if(g.userData.hands)for(const h of g.userData.hands)h.matrixAutoUpdate=true;
    const p=pt(lot.x,lot.edge-3.5,name);p.go=[lot.x,lot.road];p.group=g;p.edge=lot.edge;return p;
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
    this.crowd.length=0;if(this.stage)this.stage.visible=false;for(const s of this.cards||[])s.visible=false;
  }
  /* one speaker on the porch, two rows in the parking lane behind a barrier, a few signs held up */
  gather(){
    const H=this.hall,e=H.edge,names=this.people.names.filter(n=>this.people.av[n]&&!/Child|Police|Chef|Cast|Construction/.test(n));
    if(!names.length||!e)return;
    if(!this.stage){
      const dark='#22272c',P=[[box(.62,.06,.5),'#6b4a2c',0,1.12,-.02,.28],[box(.5,1.05,.36),'#5a3d24',0,.55],[box(.7,.06,.5),'#4a321d',0,.03],[cyl(.008,.008,.42,6),dark,.1,1.32,-.12,.35],[cyl(.028,.022,.07,8),dark,.1,1.50,-.05,1.2]];
      for(const x of [-2.6,2.6])P.push([box(.44,.72,.4),dark,x,1.72,-.3],[cyl(.17,.17,.02,14),'#3a4046',x,1.62,-.51,1.571],[cyl(.07,.07,.02,12),'#3a4046',x,1.92,-.51,1.571],[cyl(.025,.025,1.36,6),dark,x,.68,-.3],...[0,1,2].map(k=>[box(.5,.03,.03),dark,x+Math.cos(k*2.09)*.2,.06,-.3+Math.sin(k*2.09)*.2,0,-k*2.09]));
      for(let i=-2;i<=2;i++){const x=i*2.35,z=-4.05;for(const y of [.36,1.02])P.push([box(2.15,.045,.045),'#9aa1a6',x,y,z,0,0,0,0,.4,.8]);for(let k=0;k<12;k++)P.push([box(.022,.66,.022),'#9aa1a6',x-1.02+k*.185,.69,z,0,0,0,0,.4,.8]);for(const o of [-1.05,1.05])P.push([box(.05,1.1,.05),'#9aa1a6',x+o,.55,z,0,0,0,0,.4,.8],[box(.05,.04,.6),'#9aa1a6',x+o,.02,z,0,0,0,0,.4,.8]);}
      this.stage=new T.Mesh(merge(P),kitMaterial());this.stage.castShadow=!this.low;this.stage.receiveShadow=true;this.stage.position.set(H.x,CY+.15,e-3.35);this.scene.add(this.stage);
      this.cards=[['FAIR\nFARES','#efe3c4','#23343a'],['MORE\nBUSES','#e8b93e','#1b1b1d'],['NIGHT\nTRAINS','#f3f1ea','#b1301f'],['KEEP IT\nMOVING','#cfe3e2','#17393c']].slice(0,this.low?2:4).map(a=>{const m=placard(...a);this.scene.add(m);return m;});
    }
    this.stage.visible=true;
    const put=(x,z,yaw,clip)=>{
      const p=this.people.add(names[(this.crowd.length*5+this.day)%names.length],x,this.world.height(x,z),z,yaw,{clip});
      const w={p,mode:'stand',busy:0,keep:1,drop:1,nerve:.9,sp:3,rate:1,clip};this.cits.walk.push(w);this.crowd.push(w);return w;
    };
    put(H.x,e-2.95,Math.PI,'talk');
    for(let i=0;i<(this.low?6:12);i++){const x=H.x+(i%6-2.5)*1.55+(i>5?.7:0),z=e-5.35-(i>5?1.15:0)-((i*7)%5)*.09;put(x,z,(((i*13)%7)-3)*.09,['idle','clap','look','cheer','idle','listen'][(i*5+2)%6]);}
  }
  wave(){
    if(!this.cards)return;
    this.cards.forEach((m,i)=>{
      const w=this.crowd[1+i*3+(i>1?1:0)];m.visible=!!w&&w.mode==='stand'&&!w.p.rag&&this.cits.walk.includes(w);if(!m.visible)return;
      const p=w.p,s=Math.sin(p.yaw),c=Math.cos(p.yaw),t=this.clock*1.7+i*2.1,x=-.27,z=.13;
      m.position.set(p.x+x*c+z*s,p.y+.72+.035*Math.sin(t*1.9),p.z-x*s+z*c);m.rotation.set(.04*Math.sin(t*.8),p.yaw+Math.PI*(i%2),.07*Math.sin(t));
    });
  }
  update(dt,me){
    this.clock+=dt;if(this.crowd.length)this.wave();if(this.clock<this.next)return;this.next=this.clock+.5;this.date();
    for(const p of [this.bank,this.hall])if(p.group){
      const on=p.group.visible=dist(p,me)<(this.low?150:260);if(!on)continue;
      const g=p.group.userData,h=this.sky.hour;for(const m of g.glow)m.emissiveIntensity=ENV.uNight.value*1.5;
      if(g.hands){g.hands[0].rotation.z=h/12*Math.PI*2;g.hands[1].rotation.z=h%1*Math.PI*2;}
    }
    if(!this.rally||dist(me,this.hall)>(this.crowd.length?110:95)||this.cops.lvl||this.combat.loud){if(this.crowd.length)this.disperse();return;}
    if(!this.crowd.length)this.gather();
  }
}
