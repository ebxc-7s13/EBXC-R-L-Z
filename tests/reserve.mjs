// In the running game: snakes and what is left of the dead, the board and the scooter, the bank and City Hall, FBI and army. node tests/reserve.mjs [low]
import {open} from './play.mjs';
const low=process.argv[2]==='low',p=await open('?test&where=city&time=day&rain=off&q='+(low?'low':'medium'),low?844:900,low?390:560);p.setDefaultTimeout(400000);
const r=await p.evaluate(async()=>{
  const g=game,out=[],ok=(c,n)=>out.push((c?'ok   ':'FAIL ')+n),nap=t=>new Promise(r=>setTimeout(r,t)),V=g.hero.pos.constructor,h=g.hero,S=g.S,key=(c,d=1)=>dispatchEvent(new KeyboardEvent(d?'keydown':'keyup',{code:c,key:c,bubbles:true}));
  document.getElementById('load')?.remove();g.pace.auto=false;g.play();g.traffic.max=0;g.traffic.clear();g.car().body.setLinvel({x:0,y:0,z:0},true);g.fast(4);g.getOut();g.fast(4);ok(S.foot,'on foot');
  /* ---- riding */
  for(const [code,top] of [['BOARD',11],['SCOOT',14]]){
    g.codes.on.BOARD=code==='BOARD';g.codes.on.SCOOT=code==='SCOOT';h.place(1482,-300,0);S.cy=0;h.go=0;key('KeyW');key('ShiftLeft');let push=0,st=new Set();for(let i=0;i<110;i++){g.traffic.clear();g.fast(1);if(g.roller.pt>0)push++;st.add(g.moves.st)}key('KeyW',0);key('ShiftLeft',0);
    ok(h.speed>top-1.2,code+' reaches '+h.speed.toFixed(1)+' m/s');ok(g.moves.st==='roll','he stands on it, state '+[...st]);ok(push>4,'pushes off with one foot, '+push+' frames');
    const b=g.arms.body,P=b.P,lf=P[17],rf=P[21];ok(b.on&&Math.abs(lf.y-rf.y)<.16&&Math.abs(lf.z-rf.z)<.75,'both feet on the deck '+[lf,rf].map(v=>v.toArray().map(x=>+x.toFixed(2))));for(let i=0;i<170;i++)g.fast(1);ok(h.speed<1,'rolls out, '+h.speed.toFixed(2));
  }
  g.codes.on.SCOOT=false;g.fast(3);ok(!h.rolling&&g.moves.st!=='roll','on his own feet again');
  /* ---- the bank and City Hall */
  const c=g.civic;ok(c.bank.group&&c.hall.group&&c.bank.edge&&c.hall.edge,'both fronts');const clear=g.city.D.signs.filter(s=>[c.bank,c.hall].some(b=>Math.abs(s.x-b.x)<8&&Math.abs(s.z-b.edge)<1.5&&s.y<42)).length;ok(!clear,'no shop signs behind them');
  c.date=function(){this.rally=true;this.day=3};h.place(c.hall.x+4,c.hall.z-8,0);for(let i=0;i<40&&g.people.count<4;i++){g.people.stream(()=>true,4);await nap(150)}g.fast(40);ok(c.crowd.length>5&&c.stage.visible&&c.cards.some(m=>m.visible),'a gathering of '+c.crowd.length);c.disperse();ok(!c.stage.visible,'it goes home');c.date=()=>{};c.rally=false;
  /* ---- FBI and army */
  g.combat.god=true;await Promise.all(['police','van','kestrel'].map(k=>g.D.cars[k].need()));await g.people.need('Cast_Soldier');await g.people.need('Cast_Agent');h.place(1482,-300,0);const k=g.cops;const seen=new Set();for(let i=0;i<130;i++){k.heat=6.4;k.cool=99;k.sp=0;k.response.wait=0;g.traffic.clear();g.fast(5);for(const w of g.combat.men)seen.add(w.p.A.name);if(i%20===0)await nap(30)}
  ok(k.units.some(u=>u.role==='army'&&u.m.twin.length===6),'six-wheeled lorries');ok(k.units.filter(u=>u.role!=='patrol').every(u=>u.m.body.children.some(o=>o.visible&&o.castShadow)),'every heavy unit has its body');ok(seen.has('Cast_Soldier')||seen.has('Cast_Agent'),'they wear their gear: '+[...seen]);ok(k.response.air.filter(a=>a.m.root.visible).length===2,'two helicopters');
  k.clear();g.combat.clear();g.sky.set(23);g.fast(2);ok(!k.units.length&&k.response.air.every(a=>!a.beam.visible),'all gone, lights out');g.sky.set(11);
  /* ---- snakes */
  g.save.pass=true;const R=g.reserve,s=R.nests[4];h.place(s.home.x+14,s.home.z,0);await g.fauna();g.fast(20);ok(s.live&&s.mesh.visible,'the cobra is there');const p0=s.pos.clone();s.rest=-1;g.fast(60);ok(s.pos.distanceTo(p0)>.3,'and moves on, '+s.pos.distanceTo(p0).toFixed(2)+' m');const gap=s.length/39;ok(s.chain.every((q,i)=>!i||Math.abs(q.distanceTo(s.chain[i-1])-gap)<gap*.8),'its body stays in one piece');
  h.place(s.pos.x+4.4,s.pos.z,0);S.foot=true;g.fast(45);ok(s.hood>.8&&s.chain[0].y-s.chain[14].y>.3,'it stands up '+(s.chain[0].y-s.chain[14].y).toFixed(2)+' m and spreads its hood');
  const o=s.chain[14].clone(),d=new V(0,-1,0),ray={t:6,n:d.clone()};o.y+=3;R.trace(g.combat,ray,o,d,0);ok(ray.o===s,'a shot finds it');R.hit(s,999,s.pos,d);g.fast(3);ok(s.dead&&s.mesh.visible&&s.corpse,'it stays where it fell');R.time+=200;h.place(s.pos.x+6,s.pos.z,0);R.look=new V(1,0,0);R.time+=80;g.fast(3);ok(s.corpse.stage===2&&!s.mesh.visible&&R.body.set.snake2.n===1,'bones in the end');
  R.keep({x:s.pos.x+2,y:s.pos.y,z:s.pos.z},'Deer',1.9,0,0);R.human({x:s.pos.x+4,y:s.pos.y,z:s.pos.z,yaw:1});g.fast(2);ok(R.body.set.beast0.n===1&&R.body.set.human0.n===1,'bodies');const m=R.meal(s.pos,9);ok(m,'food for scavengers');R.time+=700;R.next=0;g.fast(2);ok(!R.near.length,'and nothing is left');R.reset();ok(!s.dead,'a new day');
  for(let i=0;i<3;i++)g.frame(performance.now(),.016);return out});
console.log(r.join('\n'));const e=p.logs.filter(l=>!/ERR_FAILED|KHR_par/.test(l));console.log(e.slice(0,6).join('\n')||'no errors');await p.done();if(r.some(x=>x.startsWith('FAIL'))||e.length)process.exit(1);
