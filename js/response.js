import * as T from 'three';
import {buildCar} from './carmodel.js';
import {merge,box,sph} from './kits.js';
import {CY} from './env.js';
const V=()=>new T.Vector3(), up=new T.Vector3(0,1,0);
export function lettering(title,bg='#101921',fg='#f8ecd1'){
  const canvas=document.createElement('canvas');canvas.width=512;canvas.height=96;
  const c=canvas.getContext('2d');c.fillStyle=bg;c.fillRect(0,0,512,96);c.fillStyle=fg;
  c.textAlign='center';c.textBaseline='middle';c.font='bold 63px Arial';c.fillText(title,256,51,478);
  const map=new T.CanvasTexture(canvas);map.colorSpace=T.SRGBColorSpace;
  return new T.MeshBasicMaterial({map});
}
export class Response {
  constructor(o){
    Object.assign(this,o);this.air=[];this.time=0;this.wait=0;this.skins={};
    this.ray=new this.RP.Ray({x:0,y:0,z:0},{x:0,y:1,z:0});
    this.v=V();this.aim=V();this.dir=V();this.goal=V();
    const parts=[[box(.47,.46,.29),'#333e30',0,1.26,0],[sph(.166,9,6).scale(1,.77,1.12),'#3f4931',0,1.77,0]];
    for(let i=-1;i<=1;i++)parts.push([box(.128,.158,.066),'#5c6144',i*.14,1.19,.161]);
    this.kit=new T.InstancedMesh(merge(parts),new T.MeshStandardMaterial({vertexColors:true}),16);
    this.kit.count=0;this.kit.frustumCulled=false;this.kit.visible=false;this.mat=new T.Matrix4();this.scene.add(this.kit);
  }
  equip(m){
    const army=m.role==='army',h=m.info.H||2.5,w=m.info.W||2;
    const tag=this.skins[m.role]??=lettering(army?'ARMY':'F B I',army?'#363e29':'#0a0e12');
    for(const side of [-1,1]){
      const panel=new T.Mesh(new T.PlaneGeometry(1.75,.39),tag);
      panel.position.set(side*(w*.5+.018),h*.58,-.75);panel.rotation.y=side*Math.PI/2;m.root.add(panel);
      const lamp=new T.Mesh(new T.BoxGeometry(.65,.13,.26),side>0?m.M.barB:m.M.barR);
      lamp.position.set(side*.35,h+.055,.68);m.root.add(lamp);
    }
    const cage=new T.Mesh(merge([[box(w*.92,.16,.16),'#23282a',0,.61,m.info.L/2+.05],
      ...[-1,1].map(i=>[box(.08,.68,.14),'#23282a',i*.57,.73,m.info.L/2+.06])]),new T.MeshStandardMaterial({vertexColors:true,metalness:.65,roughness:.36}));
    m.root.add(cage);
  }
  clear(){for(const a of this.air)a.m.root.visible=false;this.kit.visible=false;this.wait=0;this.fireAt=0;}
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
  update(dt,f,city){
    this.time+=dt;const level=this.cops.lvl,t=this.time;
    let n=0;
    for(const w of this.combat.men)if(w.role==='army'&&!w.p.rag&&n<16){
      const p=w.p;this.kit.setMatrixAt(n++,this.mat.makeRotationY(p.yaw).setPosition(p.x,p.y,p.z));
    }
    this.kit.count=n;this.kit.visible=!!n;if(n)this.kit.instanceMatrix.needsUpdate=true;
    if(city&&level>=4)for(const u of this.cops.units)if(u.role!=='patrol'&&u.d<46&&u.v.vel.length()>4&&t>(u.fireAt||0)){
      u.fireAt=t+((u.round=(u.round||0)+1)%3?.19:2.4);
      this.fire(this.v.copy(u.v.pos).addScaledVector(up,1.68),f,false);
    }
    const count=city&&level>=5?level-4:0;
    if(count>this.air.length&&t>=this.wait){
      const asset=this.pack.kestrel;this.wait=t+1.5;
      if(!asset.have)asset.need().catch(()=>{this.wait=t+12;});
      else {const m=buildCar('kestrel',this.pack,'#222c31');m.root.visible=false;this.scene.add(m.root);
        const light=new T.Mesh(new T.SphereGeometry(.155,8,5),new T.MeshBasicMaterial({color:0xffefc6}));light.position.set(0,-.25,1.7);m.root.add(light);
        this.air.push({m,until:0,next:0,velocity:V(),scan:0,alt:55});}
    }
    for(let i=0;i<this.air.length;i++){
      const a=this.air[i],o=a.m.root;
      if(i>=count||a.until>t){o.visible=false;continue;}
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
      a.m.rotor.rotation.y+=step*31;
      if(t>a.next){a.next=t+((a.volley=(a.volley||0)+1)%5?.16:2.8);this.fire(o.position,f,true);}
    }
  }
}
