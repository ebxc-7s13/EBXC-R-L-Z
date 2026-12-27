import * as T from 'three';
import { shade } from './shadows.js';
import { G } from './vehicle.js';

// All approach distances use the actual eastward displacement, including during flight.
export class Passage {
  constructor(scene,hero,RP,phys,low,hint,textures){
    Object.assign(this,{scene,hero,RP,phys,low,hint,textures});
    const box=this.box=document.createElement('div');
    box.style.cssText='position:fixed;top:15%;left:50%;transform:translateX(-50%);width:min(72vw,370px);padding:12px 18px;background:#092125e8;border-radius:10px;color:#fff;font:600 13px system-ui;z-index:20;pointer-events:none';
    this.label=document.createElement('div');
    this.bar=document.createElement('progress');
    this.bar.style.cssText='width:100%;height:8px;accent-color:#ffbc51';
    box.append(this.label,this.bar);box.hidden=true;document.body.append(box);
    hero.eastLimit=3410;
  }
  load(){
    if(this.pending)return this.pending;
    this.pending=import('./delta.js?v=3dafe4bc').then(async m=>{
      const land=await m.build(this.low,this.textures);
      const colliders=[];
      try{
        for(const [x,y,z,w,h,d] of land.walls)
          colliders.push(this.phys.createCollider(this.RP.ColliderDesc.cuboid(w/2,h/2,d/2).setTranslation(x,y,z).setCollisionGroups(G.world)));
      }catch(err){for(const c of colliders)this.phys.removeCollider(c,true);throw err}
      this.land=land;this.scene.add(land.root,land.scenery);this.hero.w.coast=m.height;this.hero.eastLimit=4460;
      return land;
    }).catch(err=>{
      console.error(err);this.failed=true;this.pending=null;
      this.hint('Coast unavailable. Head west to shore and retry.',5);
    });
    return this.pending;
  }
  gear(kind){
    if(this.kind===kind)return;
    this.kind=kind;this.hero.rolling=kind==='BOARD'?11:kind==='SCOOT'?14:kind==='CART'?5:kind==='RICKSHAW'?7:kind==='CYCLE'?9:0;
    if(this.gears)this.gears.visible=false;
    if(!kind)return;
    this.models??={};
    if(!this.models[kind]){
      const group=new T.Group(), scooter=kind==='SCOOT';
      const part=(geo,c,x,y,z,rot=0)=>{
        const m=new T.Mesh(geo,new T.MeshStandardMaterial({color:c}));
        m.position.set(x,y,z);m.rotation.z=rot;group.add(m);
      };
      if(this.land && ['CART','CYCLE','RICKSHAW'].includes(kind)) group.add(this.land.vehicle(kind));
      else{
        part(new T.BoxGeometry(.25,.055,.92),scooter?0xe6bc49:0xcf4934,0,.105,0);
        for(const z of [-.36,.36])for(const side of scooter?[0]:[-.105,.105])
          part(new T.CylinderGeometry(.062,.062,.055,14),0x202027,side,.062,z,Math.PI/2);
        if(scooter){
          part(new T.CylinderGeometry(.025,.025,1.08),0x888e91,0,.62,.36);
          part(new T.BoxGeometry(.55,.05,.05),0x222732,0,1.16,.36);
        }
      }
      group.traverse(m=>{if(m.isMesh)m.castShadow=m.receiveShadow=true});this.models[kind]=group;this.scene.add(group);
    }
    this.gears=this.models[kind];this.gears.visible=true;
  }
  update(S,codes,dt,inside,night){
    const h=this.hero,p=h.pos, live=S.foot&&!inside&&!S.ride&&!S.downT&&S.mode==='play', x=live?p.x:0;
    if(x<2300)this.failed=false;
    if(x>2320&&!this.failed&&!this.pending)this.load();
    if(x>2300&&!this.arrived){
      const f=Math.max(0,Math.min(.99,(x-2300)/1180));
      this.bar.value=f;
      this.label.textContent=this.failed?'Route closed · return west':(x>=3400&&!this.land?'Preparing coast':x>3450&&Math.abs(p.z)>35?(p.z>0?'Steer north':'Steer south'):'Open sea · eastward passage')+'  '+Math.floor(f*100)+'%';
      this.box.hidden=false;
    }else this.box.hidden=true;
    if(this.land){
      const visible=x>2950;
      if(this.land.scenery.visible!==visible)shade.dirty=true;
      this.land.root.visible=this.land.scenery.visible=visible;
      if(x>2950)this.land.update(dt,p,night);
      if(x>3470&&this.hero.w.height(x,p.z)>27&&!this.arrived){this.arrived=true;this.hint('INDIA  •  Kadalapuram     /     Return west across the sea',6)}
      if(x<2300)this.arrived=false;
      if(this.arrived && x<3470&&x>2300){
        this.box.hidden=false;this.bar.value=(3470-x)/1170;
        this.label.textContent='Westbound · '+Math.round(this.bar.value*100)+'%';
      }
    }
    if(x<3500||!live||h.swim||h.jet&&h.held)this.local=null;
    if(this.land)this.land.kit.ride=this.local;
    const town=x>1030&&x<2230&&Math.abs(p.z)<665;
    this.gear(live&&!h.mount&&!h.climb&&!h.swim?(this.local || (town && !(h.jet&&h.held) ? codes.on.BOARD?'BOARD':codes.on.SCOOT?'SCOOT':null:null)):null);
  }
  draw(){
    const h=this.hero,p=h.pos;
    if(this.kind){
      this.gears.position.copy(p);this.gears.rotation.y=h.yaw;
      h.p.y=p.y+(this.local ? .19 : .13);
    }
  }
  offer(){
    const p=this.hero.pos;
    if(!this.land||p.x<3500)return null;
    if(this.local)return {text:'Dismount',do:()=>{this.local=null}};
    const ring=this.land.kit.offer(p);if(ring)return ring;
    for(const [x,z,k] of this.land.stands)if(Math.hypot(x-p.x,z-p.z)<5&&p.y<31)
      return {text:k==='CART'?'Drive a bullock cart':k==='RICKSHAW'?'Ride a pedal rickshaw':'Borrow a bicycle',do:()=>{this.local=k}};
    return null;
  }
}