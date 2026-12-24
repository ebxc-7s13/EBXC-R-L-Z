// Final picture. The world is drawn small, then rebuilt at full size from the last frames:
// every frame samples slightly different points, and older points are carried along with the camera (and with the player's car).
// That one step replaces multisampling, sharpens textures, and smooths the noise of the contact shadows and sun shafts.
import * as THREE from 'three';
// Packed HDR colour: 4 bytes a pixel instead of 8
export const HDR = R => R.getContext().getExtension('EXT_color_buffer_float') ? { type: THREE.UnsignedInt101111Type, format: THREE.RGBFormat, internalFormat: 'R11F_G11F_B10F' } : { type: THREE.HalfFloatType };
const tri = new THREE.BufferGeometry(); tri.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3)); tri.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 2, 0, 0, 2], 2));
const U = v => ({ value: v }), V2 = () => new THREE.Vector2(), V3 = () => new THREE.Vector3(), M4 = () => new THREE.Matrix4();
const pass = (uniforms, fragmentShader, defines = {}) => { const m = new THREE.ShaderMaterial({ uniforms, defines, depthTest: false, depthWrite: false, blending: THREE.NoBlending, vertexShader: 'varying vec2 u;void main(){u=uv;gl_Position=vec4(position.xy,0.,1.);}', fragmentShader }); m.onBeforeCompile = () => { }; const o = new THREE.Mesh(tri, m); o.frustumCulled = false; o.u = uniforms; return o; };
const halton = (i, b) => { let f = 1, r = 0; while (i > 0) { f /= b; r += f * (i % b); i = Math.floor(i / b); } return r; };
const TM = 'vec3 tm(vec3 c){return c/(1.+max(c.r,max(c.g,c.b)));}vec3 it(vec3 c){return c/max(1.-max(c.r,max(c.g,c.b)),.004);}';
// Half-size pass: r = how open the surface is to the sky (contact shading), g = light shafts from the sun
const GI = `varying vec2 u;uniform highp sampler2D tD;uniform vec4 P,Q;uniform vec2 rs;uniform vec3 sun;uniform float fr;
float ld(float z){return P.w/(z*2.-1.+P.z);}
vec3 at(ivec2 p){p=clamp(p,ivec2(0),ivec2(rs)-1);float d=ld(texelFetch(tD,p,0).r);vec2 n=(vec2(p)+.5)/rs*2.-1.;return vec3((n+Q.xy)*d/P.xy,-d);}
float ign(vec2 p){return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715))));}
void main(){ivec2 c=ivec2(gl_FragCoord.xy)*2;float z0=texelFetch(tD,min(c,ivec2(rs)-1),0).r,ao=1.,sh=0.,nz=ign(gl_FragCoord.xy+5.588238*fr);
if(z0<.99999){vec3 p=at(c);float d=-p.z;if(d<130.){vec3 a=at(c+ivec2(2,0))-p,b=p-at(c-ivec2(2,0)),e=at(c+ivec2(0,2))-p,f=p-at(c-ivec2(0,2));vec3 n=normalize(cross(abs(a.z)<abs(b.z)?a:b,abs(e.z)<abs(f.z)?e:f));float R=.75+d*.018,rp=min(R*P.x*.5*rs.x/d,70.),s=0.;
if(rp>2.){for(int i=0;i<AON;i++){float k=(float(i)+nz)/float(AON),t=(float(i)+nz)*2.399963+nz*6.2832;vec3 v=at(c+ivec2(vec2(cos(t),sin(t))*rp*(k*.9+.1)))-p;float vv=dot(v,v),q=max(1.-vv/(R*R),0.);s+=q*q*max(dot(v,n)-.012*d*.35-.02,0.)/(sqrt(vv)+.06);}ao=clamp(1.-s*2.1/float(AON),0.,1.);ao=mix(ao,1.,smoothstep(70.,130.,d));}}}
if(sun.z>0.){vec2 dl=sun.xy-u;float L=length(dl*vec2(rs.x/rs.y,1.));if(L<1.15){dl*=min(1.,.55/max(L,.001))/float(SHN);for(int i=0;i<SHN;i++){vec2 q=u+dl*(float(i)+nz);if(q.x<0.||q.y<0.||q.x>1.||q.y>1.)break;sh+=step(.99999,texture2D(tD,q).r)*(1.-float(i)/float(SHN)*.6);}sh=sh/float(SHN)*pow(clamp(1.-L/1.15,0.,1.),1.6)*sun.z;}}
gl_FragColor=vec4(ao,sh,0.,1.);}`;
const TAA = `varying vec2 u;uniform sampler2D tC,tH,tG;uniform highp sampler2D tD,tM;uniform mat4 M,Mc,Lc;uniform vec2 rs,os,jit;uniform vec3 bc,bh,shc;uniform float cut,gain;${TM}
vec3 yc(vec3 c){return vec3(dot(c,vec3(.25,.5,.25)),c.r*.5-c.b*.5,dot(c,vec3(-.25,.5,-.25)));}vec3 rg(vec3 y){float t=y.x-y.z;return vec3(t+y.y,y.x+y.z,t-y.y);}
vec3 hist(vec2 q){
#ifdef LITE
return texture2D(tH,q).rgb;
#else
vec2 p=q*os,c=floor(p-.5)+.5,f=p-c,w0=f*(-.5+f*(1.-.5*f)),w1=1.+f*f*(-2.5+1.5*f),w2=f*(.5+f*(2.-1.5*f)),w3=f*f*(-.5+.5*f),w=w1+w2,a=(c-1.)/os,b=(c+2.)/os,m=(c+w2/w)/os;vec4 s=vec4(texture2D(tH,vec2(m.x,a.y)).rgb,1.)*w.x*w0.y+vec4(texture2D(tH,vec2(a.x,m.y)).rgb,1.)*w0.x*w.y+vec4(texture2D(tH,m).rgb,1.)*w.x*w.y+vec4(texture2D(tH,vec2(b.x,m.y)).rgb,1.)*w3.x*w.y+vec4(texture2D(tH,vec2(m.x,b.y)).rgb,1.)*w.x*w3.y;return clamp(s.rgb/s.a,0.,1.);
#endif
}
void main(){vec2 q=u*rs;ivec2 b=ivec2(floor(q+jit)),hi=ivec2(rs)-1;vec2 gi=texture2D(tG,(q+jit)/rs).rg;vec3 m2=vec3(0.);vec4 s=vec4(0.),s2=vec4(0.);float z=1.;ivec2 zp=b;float sc=os.x/rs.x,G=1.9*sc*sc;
for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){
#if defined(LITE)||defined(CROSS)
if(x!=0&&y!=0)continue;
#endif
ivec2 p=clamp(b+ivec2(x,y),ivec2(0),hi);vec3 c=texelFetch(tC,p,0).rgb;if(!(c.r+c.g+c.b<1e5))c=vec3(0.);float l=max(c.r,max(c.g,c.b));c*=mix(1.,gi.r,gain*(1.-smoothstep(1.2,4.,l)));c+=shc*gi.g;c=yc(tm(c));vec2 d=vec2(b+ivec2(x,y))+.5-jit-q;float w=exp(-dot(d,d)*G);s+=vec4(c,1.)*w;float w2=exp(-dot(d,d)*1.15);s2+=vec4(c,1.)*w2;m2+=c*c*w2;if(x==0||y==0){float zz=texelFetch(tD,p,0).r;if(zz<z){z=zz;zp=p;}}}
vec3 cur=s.rgb/max(s.a,1e-5);vec2 zu=(vec2(zp)+.5-jit)/rs;vec4 nd=vec4(zu*2.-1.,z*2.-1.,1.),lp=Lc*nd;lp/=lp.w;vec3 lb=abs(lp.xyz-bc);bool on=lb.x<bh.x&&lb.y<bh.y&&lb.z<bh.z;vec4 pv=(on?Mc:M)*nd;vec4 mm=texelFetch(tM,zp,0);vec2 mv=pv.xy/pv.w*.5+.5-zu;if(mm.b>.5&&mm.b<1.5&&!on){mv=mm.rg;on=true;}vec2 h=u+mv;float px=length(mv*os);
vec3 wide=s2.rgb/s2.a;if(cut>.5||h.x<0.||h.y<0.||h.x>1.||h.y>1.||pv.w<=0.){gl_FragColor=vec4(rg(wide),1.);return;}
/* bounds are weighted by distance, so they change smoothly between samples */ vec3 ce=wide,he=sqrt(max(m2/s2.a-ce*ce,0.))*mix(1.7,1.15,smoothstep(1.,14.,px))+1e-4,H=yc(hist(h)),dv=H-ce,ad=abs(dv/he);float mxd=max(ad.x,max(ad.y,ad.z));if(mxd>1.)H=ce+dv/mxd;
float a=mix(.075,.16,smoothstep(3.,40.,px))*clamp(s.a*1.25,.12,1.);if(on)a=max(a,.10*clamp(s.a*1.25,.3,1.));if(mm.b>1.5)a=max(a,.8);float cl=smoothstep(1.3,3.6,mxd);cur=mix(cur,wide,cl);a=mix(a,.34,cl);/* fresh ground or something moving: trust the new frame, softly */gl_FragColor=vec4(max(rg(mix(H,cur,a)),0.),1.);}`;
// Where was the thing under this pixel one frame ago? Every moving car, person and animal lays an unseen box over itself;
// pixels whose depth falls inside the box get that thing's own motion. Everything else uses the camera's.
class Movers {
  constructor(max = 260) {
    this.max = max; this.n = 0; const b = new THREE.BoxGeometry(2, 2, 2), g = this.g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', b.attributes.position); g.setIndex(b.index); this.A = ['iP', 'iQ', 'iH'].map(k => { const a = new THREE.InstancedBufferAttribute(new Float32Array(max * 4), 4); a.setUsage(THREE.DynamicDrawUsage); g.setAttribute(k, a); return a; }); g.instanceCount = 0;
    const m = new THREE.ShaderMaterial({ side: THREE.BackSide, depthTest: false, depthWrite: false, blending: THREE.NoBlending, uniforms: this.u = { tD: U(null), V: U(M4()), I: U(M4()), W: U(M4()), rs: U(V2()), jit: U(V2()) }, vertexShader: 'attribute vec4 iP,iQ,iH;uniform mat4 V;flat varying vec4 p,q,h;void main(){p=iP;q=iQ;h=iH;float c=cos(iP.w),s=sin(iP.w);vec3 o=position*(iH.xyz+.04)+vec3(0.,iH.w,0.);gl_Position=V*vec4(vec3(c*o.x+s*o.z,o.y,c*o.z-s*o.x)+iP.xyz,1.);}', fragmentShader: 'flat varying vec4 p,q,h;uniform highp sampler2D tD;uniform mat4 I,W;uniform vec2 rs,jit;void main(){float z=texelFetch(tD,ivec2(gl_FragCoord.xy),0).r;vec2 uv=(gl_FragCoord.xy-jit)/rs;vec4 r=I*vec4(uv*2.-1.,z*2.-1.,1.);vec3 d=r.xyz/r.w-p.xyz;float c=cos(p.w),s=sin(p.w);vec3 l=vec3(c*d.x-s*d.z,d.y,s*d.x+c*d.z),a=abs(l-vec3(0.,h.w,0.));if(a.x>h.x||a.y>h.y||a.z>h.z)discard;c=cos(q.w);s=sin(q.w);vec4 v=W*vec4(vec3(c*l.x+s*l.z,l.y,c*l.z-s*l.x)+q.xyz,1.);gl_FragColor=vec4(v.xy/v.w*.5+.5-uv,1.,1.);}' }); m.onBeforeCompile = () => { };
    this.m = new THREE.Mesh(g, m); this.m.frustumCulled = false; this.t = M4();
  }
  begin(cam) { this.n = 0; this.c = cam.position; }
  // o keeps its own last position; (x, y, z) is its foot point, hx/hy/hz half its size, yo the middle's height
  add(o, x, y, z, yaw, hx, hy, hz, yo) { const l = o._mv, c = this.c; if (!l) { o._mv = [x, y, z, yaw]; return; } const dx = x - l[0], dy = y - l[1], dz = z - l[2], dq = yaw - l[3], d = dx * dx + dy * dy + dz * dz; if ((d > 1e-6 || Math.abs(dq) > 1e-4) && d < 30 && this.n < this.max) { const i = this.n++, [P, Q, H] = this.A; P.setXYZW(i, x - c.x, y - c.y, z - c.z, yaw); Q.setXYZW(i, l[0] - c.x, l[1] - c.y, l[2] - c.z, l[3]); H.setXYZW(i, hx, hy, hz, yo); } l[0] = x; l[1] = y; l[2] = z; l[3] = yaw; }
}
const FINAL = `varying vec2 u;uniform sampler2D tDiffuse,tB;uniform vec2 px;uniform float sharp,expo,blur,blood,seed,hurt,asp,time,wetl,bloom,flash,sub;${TM}
float h(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}
float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
vec3 aces(vec3 c){c*=expo/.6;c=mat3(.59719,.07600,.02840,.35458,.90834,.13383,.04823,.01566,.83777)*c;c=(c*(c+.0245786)-.000090537)/(c*(.983729*c+.4329510)+.238081);return clamp(mat3(1.60475,-.10208,-.00327,-.53108,1.10813,-.07276,-.07367,-.00605,1.07602)*c,0.,1.);}
float drops(vec2 p,float k){vec2 g=p*k,i=floor(g);float m=0.,ws=n(g*4.7+seed)*.6+n(g*11.+seed)*.4;for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){vec2 c=i+vec2(x,y);float r=h(c+seed);if(r<.72)continue;vec2 o=vec2(h(c+3.1+seed),h(c+7.7+seed));vec2 d=g-c-o;float R=(r-.68)*.95;float l=length(d*vec2(1.,d.y>0.?.8:1.))+(ws-.5)*R*1.1;m=max(m,smoothstep(R,R*.86,l));float t=h(c+11.);if(t>.55){float w=R*.20*(1.+.5*sin(d.y*9.+r*30.));float L=R*(1.5+3.*t);m=max(m,smoothstep(w,w*.5,abs(d.x+(ws-.5)*.05))*step(-L,d.y)*step(d.y,0.));m=max(m,smoothstep(w*1.5,w,length(d+vec2(0.,L))));}}return m;}
vec3 bead(vec2 p,float k,float t){vec2 g=p*k;float col=floor(g.x);g.y+=t*(.25+.5*h(vec2(col,3.)))*step(.6,h(vec2(col,9.)));vec2 i=vec2(col,floor(g.y)),f=fract(g);float r=h(i),life=fract(r*7.+t*.13);vec2 d=f-vec2(.3+.4*h(i+2.),.3+.4*h(i+5.));float R=.19*step(.45,r)*(1.-smoothstep(.6,1.,life))*smoothstep(0.,.05,life),l=length(d*vec2(1.,.82));return vec3(d*smoothstep(R,R*.2,l)*step(l,R),smoothstep(R,R*.7,l));}
void main(){vec2 d=u-vec2(.5,.52);vec2 uv=u;float r=dot(d,d);float bl=0.;if(blood>.01){vec2 p=vec2(u.x*asp,u.y);bl=max(drops(p,2.6),max(drops(p+5.,6.5),drops(p+9.,15.)));bl*=smoothstep(.0,.30,blood*1.5-.25-.75*n(p*2.2+seed)+smoothstep(.05,.4,r)*.35);uv+=bl*.012;}
float gl=0.;if(wetl>.01){vec2 p=vec2(u.x*asp,u.y);vec3 a=bead(p,7.,time)+bead(p+3.7,15.,time*1.2);float e=wetl*smoothstep(.02,.22,r);uv-=a.xy*.30*e;gl=a.z*e;}
if(sub>.01)uv+=vec2(sin(u.y*19.+time*1.6),cos(u.x*16.+time*1.25))*.0016*sub;vec3 a=texture2D(tDiffuse,uv).rgb;if(sharp>0.){vec3 n1=texture2D(tDiffuse,uv+vec2(0.,px.y)).rgb,s1=texture2D(tDiffuse,uv-vec2(0.,px.y)).rgb,e1=texture2D(tDiffuse,uv+vec2(px.x,0.)).rgb,w1=texture2D(tDiffuse,uv-vec2(px.x,0.)).rgb,mn=min(a,min(min(n1,s1),min(e1,w1))),mx=max(a,max(max(n1,s1),max(e1,w1))),k=sqrt(clamp(min(mn,1.-mx)/max(mx,1e-4),0.,1.))*(-.09-.11*sharp);a=clamp((a+(n1+s1+e1+w1)*k)/(1.+4.*k),mn*.8,min(mx*1.1,vec3(.996)));}
vec3 c=it(a);if(blur>.01){float w=1.;float j=h(gl_FragCoord.xy*.013+time);for(int i=1;i<7;i++){float k=(float(i)-j)/7.*blur*smoothstep(.03,.34,r)*.13;c+=it(texture2D(tDiffuse,uv-d*k).rgb);w+=1.;}c/=w;}
c+=texture2D(tB,uv).rgb*bloom;c*=1.+flash;c+=gl*.05*c;
c=aces(max(c,0.));c=mix(c,c*c*(3.-2.*c),.32);c=pow(c,vec3(.98,1.,1.03));float l=dot(c,vec3(.3,.59,.11));c=mix(vec3(l),c,1.10);
c=mix(c,vec3(.22,.004,.004)*(.55+.9*l),bl*.90);c*=1.-.62*pow(r*1.55,1.25);c=mix(c,vec3(.42,.0,.0),hurt*smoothstep(.12,.62,r)*.75);
c=mix(c*12.92,1.055*pow(max(c,0.),vec3(1./2.4))-.055,step(.0031308,c));c+=(h(gl_FragCoord.xy+time)-.5)/200.;gl_FragColor=vec4(c,1.);}`;
export class Post {
  constructor(R, scene, cam, q) {
    this.R = R; this.scene = scene; this.cam = cam; this.q = q; this.scale = q.k; this.n = 0; this.cut = 1; const L = q.name === 'low', hdr = HDR(R), rt = (o, f = THREE.LinearFilter) => new THREE.WebGLRenderTarget(4, 4, { depthBuffer: false, minFilter: f, magFilter: f, generateMipmaps: false, ...o });
    this.sc = new THREE.WebGLRenderTarget(4, 4, { ...hdr, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, generateMipmaps: false }); const dt = this.sc.depthTexture = new THREE.DepthTexture(4, 4, THREE.UnsignedIntType); dt.minFilter = dt.magFilter = THREE.NearestFilter;
    this.g = rt({ format: THREE.RGFormat }); this.mo = rt({ type: THREE.HalfFloatType }, THREE.NearestFilter); this.mv = new Movers(L ? 120 : 260); this.mv.u.tD.value = dt; this.H = [rt({ type: THREE.HalfFloatType }), rt({ type: THREE.HalfFloatType })]; this.B = Array.from({ length: L ? 4 : 5 }, () => rt(hdr));
    this.gi = pass({ tD: U(dt), P: U(new THREE.Vector4()), Q: U(new THREE.Vector4()), rs: U(V2()), sun: U(V3()), fr: U(0) }, GI, { AON: L ? 4 : 7, SHN: L ? 8 : 14 });
    this.ta = pass({ tC: U(this.sc.texture), tD: U(dt), tG: U(this.g.texture), tM: U(this.mo.texture), tH: U(null), M: U(M4()), Mc: U(M4()), Lc: U(M4()), rs: U(V2()), os: U(V2()), jit: U(V2()), bc: U(V3()), bh: U(V3()), shc: U(V3()), cut: U(1), gain: U(.9) }, TAA, L ? { LITE: 1 } : q.slim ? { CROSS: 1 } : {});
    this.b0 = pass({ t: U(null), p: U(V2()) }, `varying vec2 u;uniform sampler2D t;uniform vec2 p;${TM}vec3 k(vec2 o){vec3 c=min(it(texture2D(t,u+o*p).rgb),vec3(14.));float l=max(c.r,max(c.g,c.b));return c*max(l-1.35,0.)/max(l,1e-3);}void main(){gl_FragColor=vec4((k(vec2(-1.,-1.))+k(vec2(1.,-1.))+k(vec2(-1.,1.))+k(vec2(1.,1.)))*.25,1.);}`);
    this.bd = pass({ t: U(null), p: U(V2()) }, 'varying vec2 u;uniform sampler2D t;uniform vec2 p;void main(){vec3 c=texture2D(t,u).rgb*4.;c+=texture2D(t,u+p).rgb+texture2D(t,u-p).rgb+texture2D(t,u+vec2(p.x,-p.y)).rgb+texture2D(t,u-vec2(p.x,-p.y)).rgb;gl_FragColor=vec4(c*.125,1.);}');
    this.bu = pass({ t: U(null), b: U(null), p: U(V2()), k: U(1) }, 'varying vec2 u;uniform sampler2D t,b;uniform vec2 p;uniform float k;void main(){vec3 c=texture2D(t,u+vec2(-p.x*2.,0.)).rgb+texture2D(t,u+vec2(p.x*2.,0.)).rgb+texture2D(t,u+vec2(0.,p.y*2.)).rgb+texture2D(t,u-vec2(0.,p.y*2.)).rgb+(texture2D(t,u+p).rgb+texture2D(t,u-p).rgb+texture2D(t,u+vec2(p.x,-p.y)).rgb+texture2D(t,u-vec2(p.x,-p.y)).rgb)*2.;gl_FragColor=vec4(c/12.*k+texture2D(b,u).rgb,1.);}');
    this.U = this.B.slice(0, -1).map(() => rt(hdr));
    this.f = pass({ tDiffuse: U(null), tB: U(null), blur: U(0), blood: U(0), seed: U(0), hurt: U(0), asp: U(1), expo: U(.8), time: U(0), px: U(V2()), sharp: U(.5), wetl: U(0), bloom: U(.34), flash: U(0), sub: U(0) }, FINAL); this.f.uniforms = this.f.u;
    this.oc = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1); this.pv = M4(); this.vp = M4(); this.iv = M4(); this.cm = M4(); this.cp = M4(); this.t = M4(); this.pp = V3(); this.sun = V3(); this.shaft = 0; this.d = [innerWidth, innerHeight, R.getPixelRatio()];
  }
  size(w, h, pr) { this.d = [w, h, pr]; this.apply(); }
  apply() { // internal picture follows the scale; the rebuilt one always has full size
    const [w, h, pr] = this.d, W = Math.max(8, Math.floor(w * pr)), H = Math.max(8, Math.floor(h * pr)), k = this.scale, a = Math.max(8, Math.round(W * k)), b = Math.max(8, Math.round(H * k)); this.sc.setSize(a, b); this.g.setSize(a >> 1, b >> 1); this.mo.setSize(a, b); this.mv.u.rs.value.set(a, b); if (this.W !== W || this.Hh !== H) { this.W = W; this.Hh = H; this.H.forEach(t => t.setSize(W, H)); this.B.forEach((t, i) => t.setSize(Math.max(2, W >> i + 2), Math.max(2, H >> i + 2))); this.U.forEach((t, i) => t.setSize(Math.max(2, W >> i + 2), Math.max(2, H >> i + 2))); this.cut = 1; }
    this.gi.u.rs.value.set(a, b); this.ta.u.rs.value.set(a, b); this.ta.u.os.value.set(W, H); const f = this.f.u; f.asp.value = w / h; f.px.value.set(1 / W, 1 / H); f.sharp.value = .55 + (1 - k) * .9;
  }
  setScale(s) { s = Math.round(s * 50) / 50; if (Math.abs(s - this.scale) < .01) return; this.scale = s; this.apply(); }
  // The thing the camera follows moves with the screen, so its older samples are looked up by its own motion.
  track(m, x, y, z, hx, hy, hz) { this.cm.copy(m); this.ta.u.bc.value.set(x, y, z); this.ta.u.bh.value.set(hx, hy, hz); }
  quad(o, rt) { this.R.setRenderTarget(rt); this.R.render(o, this.oc); }
  render(t) {
    const { R, cam, sc } = this, P = cam.projectionMatrix.elements, a = sc.width, b = sc.height, n = ++this.n, N = Math.ceil(8 / (this.scale * this.scale)), i = n % N + 1, jx = halton(i, 2) - .5, jy = halton(i, 3) - .5, T = this.ta.u;
    this.vp.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse); this.iv.copy(this.vp).invert(); if (this.pp.distanceToSquared(cam.position) > 90) this.cut = 1; this.pp.copy(cam.position); T.M.value.multiplyMatrices(this.pv, this.iv); this.t.copy(this.cm).invert(); T.Lc.value.multiplyMatrices(this.t, this.iv); T.Mc.value.copy(this.pv).multiply(this.cp).multiply(T.Lc.value);
    const e8 = P[8], e9 = P[9]; P[8] -= 2 * jx / a; P[9] -= 2 * jy / b; T.jit.value.set(jx, jy); const G = this.gi.u; G.P.value.set(P[0], P[5], P[10], P[14]); G.Q.value.set(P[8], P[9], 0, 0); G.fr.value = n % 64;
    R.setRenderTarget(sc); R.render(this.scene, cam); P[8] = e8; P[9] = e9;
    const s = this._s ??= new THREE.Vector4(); s.set(this.sun.x, this.sun.y, this.sun.z, 0).applyMatrix4(this.vp); const K = s.w > 0 ? this.shaft : 0; G.sun.value.set(s.x / s.w * .5 + .5, s.y / s.w * .5 + .5, K); this.quad(this.gi, this.g);
    { /* boxes are placed relative to the camera, which keeps full precision this far from the map's centre */ const v = this.mv, t = v.t.makeTranslation(cam.position.x, cam.position.y, cam.position.z); v.u.V.value.multiplyMatrices(this.vp, t); v.u.I.value.copy(v.u.V.value).invert(); v.u.W.value.multiplyMatrices(this.pv, t); v.u.jit.value.set(jx, jy); v.g.instanceCount = v.n; if (v.n) for (const a of v.A) { a.clearUpdateRanges(); a.addUpdateRange(0, v.n * 4); a.needsUpdate = true; } R.setRenderTarget(this.mo); const cc = R.getClearColor(this._cc ??= new THREE.Color()), ca = R.getClearAlpha(); R.setClearColor(0, 0); if (v.n) R.render(v.m, cam); else R.clear(true, false, false); if (this.still) { /* anything in front of the screen keeps its own motion, because depth is compared */ const q = this.sq ??= (() => { const m = new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, blending: THREE.NoBlending, uniforms: { tD: { value: null }, W: { value: M4() } }, vertexShader: 'uniform mat4 W;void main(){gl_Position=projectionMatrix*viewMatrix*W*vec4(position,1.);}', fragmentShader: 'uniform highp sampler2D tD;void main(){if(texelFetch(tD,ivec2(gl_FragCoord.xy),0).r<gl_FragCoord.z-.00004)discard;gl_FragColor=vec4(0.,0.,2.,1.);}' }); m.onBeforeCompile = () => { }; const o = new THREE.Mesh(this.still.geometry, m); o.frustumCulled = false; return o; })(); q.material.uniforms.tD.value = this.sc.depthTexture; q.material.uniforms.W.value.copy(this.still.matrixWorld); const ac = R.autoClear, l = cam.layers.mask; R.autoClear = false; cam.layers.set(0); R.render(q, cam); cam.layers.mask = l; R.autoClear = ac; } R.setClearColor(cc, ca); }
    const h = this.H[n & 1], o = this.H[n + 1 & 1]; T.tH.value = o.texture; T.cut.value = this.cut; this.cut = 0; this.quad(this.ta, h); this.pv.copy(this.vp); this.cp.copy(this.cm);
    const { b0, bd, bu, B, U } = this; b0.u.t.value = h.texture; b0.u.p.value.set(1 / this.W, 1 / this.Hh); this.quad(b0, B[0]); for (let i = 1; i < B.length; i++) { bd.u.t.value = B[i - 1].texture; bd.u.p.value.set(1 / B[i - 1].width, 1 / B[i - 1].height); this.quad(bd, B[i]); } let l = B[B.length - 1]; for (let i = B.length - 2; i >= 0; i--) { bu.u.t.value = l.texture; bu.u.b.value = B[i].texture; bu.u.p.value.set(.5 / l.width, .5 / l.height); bu.u.k.value = .9; this.quad(bu, U[i]); l = U[i]; }
    const f = this.f.u; f.tDiffuse.value = h.texture; f.tB.value = l.texture; f.time.value = t % 97; this.quad(this.f, null);
  }
}
