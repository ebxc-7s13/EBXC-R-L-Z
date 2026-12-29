import * as T from 'three';
import {buildCar} from './carmodel.js';
import {CY,ENV} from './env.js';
import {dressTruck,turnWheels,beam,heliWords} from './forces.js';
const V=()=>new T.Vector3(), up=new T.Vector3(0,1,0), down=new T.Vector3(0,-1,0);
export class Response {
  constructor(o){
    Object.assign(this,o);this.air=[];this.time=0;this.wait=0;
    this.ray=new this.RP.Ray({x:0,y:0,z:0},{x:0,y:1,z:0});
    this.v=V();this.aim=V();this.dir=V();this.goal=V();
  }
  equip(m){dressTruck(m);}
  clear(){for(const a of this.air)a.m.root.visible=false;for(const a of this.air)a.beam.visible=false;this.wait=0;this.fireAt=0;}
  trace(c,h,o,d,wide){
    for(const a of this.air)if(a.m.root.visible){
      const t=c.ball(o,d,a.m.root.position,1.95+wide);
      if(t!==null&&t>0&&t<h.t){h.o=a;h.kind='airUnit';h.t=t;h.n.copy(d).negate();}
    }
  }
  hit(a,dmg,p){
    if(!a.m.root.visible)return;
    a.hp-=dmg;this.combat.sparks(p,up,5);
    if(a.hp<=0){a.m.root.visible=false;a.until=this.time+24;this.combat.boom(a.m.root.position.clone(),5,.6);this.cops.add(.8);}
  }
  fire(origin,f,air){
    const c=this.combat;
    if(this.time<this.fireAt||this.S.downT||this.S.scene||this.S.fd||c.calm)return;
    const target=this.aim.copy(f.pos);target.y+=this.S.foot?1.23:.86;
    const D=this.dir.subVectors(target,origin).length();if(D<3||D>(air?155:48))return;
    this.dir.normalize();this.ray.origin=origin;this.ray.dir=this.dir;
    if(c.phys.castRay(this.ray,D-1.2,true,undefined,0x00010001))return;
    this.fireAt=this.time+.12;
    const hit=Math.random()<(air?.22:.29)*Math.max(.36,1-f.vel.length()/60);
    if(!hit){target.x+=Math.random()*6-3;target.z+=Math.random()*6-3;target.y-=1;}
    c.lines.shot(origin.clone(),target.clone(),.023,[6,3.7,1.1],.09,340);
    c.snd.shot([1600,135,.24,.6],air?.25:.42);
    if(hit&&!c.god){if(this.S.foot)c.wound(air?6:4,origin);else c.damage(air?5:3,true);}
  }
  /* the search light follows with a little lag, and loses who runs faster than it can turn */
  search(a,f,step){
    const k=Math.max(0,ENV.uNight.value-.15)/.85,b=a.beam,p=a.pool,o=a.m.root;a.aim.lerp(f.pos,1-Math.exp(-step*2.2));b.visible=p.visible=k>.02;if(!b.visible)return;
    this.v.set(0,-.25,1.7).applyEuler(o.rotation).add(o.position);const g=this.combat.world.height(a.aim.x,a.aim.z);this.dir.set(a.aim.x,g+.05,a.aim.z).sub(this.v);const L=this.dir.length();
    b.position.copy(this.v);b.quaternion.setFromUnitVectors(down,this.dir.multiplyScalar(1/L));b.scale.set(L*.075,L,L*.075);
    /* seen from inside, the beam is only a faint haze */ let q=1;{const e=this.cam?.position;if(e){const h=(this.v.y-e.y)/Math.max(1,this.v.y-g),cx=this.v.x+(a.aim.x-this.v.x)*h,cz=this.v.z+(a.aim.z-this.v.z)*h,R=L*.075*h;if(h>0&&h<1.2)q=Math.min(1,Math.max(.06,(Math.hypot(e.x-cx,e.z-cz)-R*.8)/(R*1.6+1.5)));}}
    a.dim=(a.dim??1)+(q-(a.dim??1))*Math.min(1,step*5);b.material.uniforms.k.value=k*a.dim;
    p.position.set(a.aim.x,g+.07,a.aim.z);p.scale.setScalar(L*.082);p.material.opacity=.11*k;this.combat.street.glow?.add?.(a.aim.x,g+.6,a.aim.z,L*.035,.10*k,.115*k,.14*k);
  }
  update(dt,f,city){
    this.time+=dt;const level=this.cops.lvl,t=this.time;
    for(const u of this.cops.units)turnWheels(u.m);
    if(city&&level>=4)for(const u of this.cops.units)if(u.role!=='patrol'&&u.d<46&&u.v.vel.length()>4&&t>(u.fireAt||0)){
      u.fireAt=t+((u.round=(u.round||0)+1)%3?.19:2.4);
      this.fire(this.v.copy(u.v.pos).addScaledVector(up,1.68),f,false);
    }
    const count=city&&level>=5?level-4:0;
    if(count>this.air.length&&t>=this.wait){
      const asset=this.pack.kestrel;this.wait=t+1.5;
      if(!asset.have)asset.need().catch(()=>{this.wait=t+12;});
      else {const m=buildCar('kestrel',this.pack,'#222c31');m.root.visible=false;this.scene.add(m.root);
        const light=new T.Mesh(new T.SphereGeometry(.155,12,8),new T.MeshBasicMaterial({color:0xffefc6}));light.position.set(0,-.25,1.7);m.root.add(light);
        m.M.neon.emissiveIntensity=0;m.M.neon.color.set('#0c0f11');for(const s of [-1,1]){const w=new T.Mesh(new T.PlaneGeometry(1.3,.41),heliWords());w.position.set(s*.99,.86,.12);w.rotation.y=s*Math.PI/2;m.root.add(w);}
        const b=beam();b.visible=false;this.scene.add(b);
        const pool=new T.Mesh(new T.CircleGeometry(1,28).rotateX(-Math.PI/2),new T.MeshBasicMaterial({color:'#dfeaff',transparent:true,opacity:.16,depthWrite:false,blending:T.AdditiveBlending,polygonOffset:true,polygonOffsetFactor:-4}));pool.visible=false;this.scene.add(pool);
        this.air.push({m,until:0,next:0,velocity:V(),scan:0,alt:55,beam:b,pool,aim:V().copy(f.pos)});}
    }
    for(let i=0;i<this.air.length;i++){
      const a=this.air[i],o=a.m.root;
      if(i>=count||a.until>t){o.visible=a.beam.visible=a.pool.visible=false;continue;}
      const phase=t*.29+Math.PI*i,R=36+8*i;
      this.goal.copy(f.pos).addScaledVector(f.vel,.85);this.goal.x+=R*Math.cos(phase);this.goal.z+=R*Math.sin(phase);
      if(t>=a.scan){
        a.scan=t+.35;const ray=this.ray;
        ray.origin={x:this.goal.x,y:CY+320,z:this.goal.z};ray.dir={x:0,y:-1,z:0};
        const roof=this.combat.phys.castRay(ray,320,true,undefined,0x00010001);
        a.alt=Math.max(CY+42+14*i,f.pos.y+30,roof?CY+334-roof.timeOfImpact:0);
      }
      this.goal.y=a.alt;
      if(!o.visible){o.visible=true;o.position.copy(this.goal);o.position.y+=24;a.velocity.set(0,0,0);a.hp=240;a.next=t+3;}
      const step=Math.min(dt,.08);
      this.v.subVectors(this.goal,o.position).multiplyScalar(1.5).clampLength(0,54);
      a.velocity.lerp(this.v,1-Math.exp(-step*2.4));o.position.addScaledVector(a.velocity,step);
      o.rotation.set(.085,Math.atan2(f.pos.x-o.position.x,f.pos.z-o.position.z),-.115,'YXZ');
      {const ro=a.m.rotor,u=ro.userData;ro.rotation.y+=step*31;if(!u.fast){u.fast=1;u.blur.material.opacity=.3;ro.children.forEach(b=>{if(b!==u.blur)b.visible=false;});}}
      this.search(a,f,step);
      if(t>a.next){a.next=t+((a.volley=(a.volley||0)+1)%5?.16:2.8);this.fire(o.position,f,true);}
    }
  }
}
