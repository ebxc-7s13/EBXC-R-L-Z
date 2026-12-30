// Clouds. The low ones are real volumes: a ray is sent through the layer for every direction of the sky and collects light on its way.
// That picture is worked out tile by tile in the background, with the sun held still, and only shown when all of it is ready. Then the whole sky changes over at once.
// The high ones, feathers of ice and small round banks, are thin enough to be two pictures of their thickness, lit when they are drawn.
import * as THREE from 'three';
const RE = 1500; /* the ground bends a little faster than it does in reality, so clouds sink behind the horizon sooner */
export const CLOUD = `
#define PI 3.14159265
#define CRE ${RE.toFixed(1)}
/* how far away is a layer h kilometers up, in a direction that climbs by y */ float layer(float y,float h){float b=CRE*y;return sqrt(max(b*b+2.*CRE*h+h*h,0.))-b;}
/* where a direction lies in the picture of the clouds */ vec2 toMap(vec3 d){return vec2(atan(d.z,d.x)/(2.*PI)+.5,pow(clamp((asin(clamp(d.y,-1.,1.))+.02)/(PI*.5+.02),0.,1.),.62));}
vec3 ofMap(vec2 u){float e=pow(u.y,1./.62)*(PI*.5+.02)-.02,a=(u.x-.5)*2.*PI;return vec3(cos(a)*cos(e),sin(e),sin(a)*cos(e));}
float hg(float m,float g){return (1.-g*g)/pow(1.+g*g-2.*g*m,1.5);}
`;
const VERT = 'varying vec2 u;void main(){u=position.xy*.5+.5;gl_Position=vec4(position.xy,0.,1.);}';
const HASH = `
uvec3 pcg(uvec3 v){v=v*1664525u+1013904223u;v.x+=v.y*v.z;v.y+=v.z*v.x;v.z+=v.x*v.y;v^=v>>16u;v.x+=v.y*v.z;v.y+=v.z*v.x;v.z+=v.x*v.y;return v;}
vec3 hs(vec3 p){return vec3(pcg(uvec3(ivec3(p)+ivec3(64))))/4294967295.;}
float wor(vec3 w,float f){vec3 p=w*f,i=floor(p),q=p-i;float m=9.;for(int x=-1;x<=1;x++)for(int y=-1;y<=1;y++)for(int z=-1;z<=1;z++){vec3 o=vec3(x,y,z),d=o+hs(mod(i+o,f)+f*7.)-q;m=min(m,dot(d,d));}return clamp(1.-sqrt(m),0.,1.);}
float per(vec3 w,float f){vec3 p=w*f,i=floor(p),q=p-i,s=q*q*q*(q*(q*6.-15.)+10.);float v[8];for(int k=0;k<8;k++){vec3 o=vec3(k&1,(k>>1)&1,(k>>2)&1);vec3 g=hs(mod(i+o,f)+f*3.)*2.-1.;v[k]=dot(normalize(g+1e-5),q-o);}return mix(mix(mix(v[0],v[1],s.x),mix(v[2],v[3],s.x),s.y),mix(mix(v[4],v[5],s.x),mix(v[6],v[7],s.x),s.y),s.z);}
`;
// r: heaps of cloud, spread evenly from 0 to 1 so that a cover of .3 fills three tenths of the sky; g: the fine curls on their skin
const NOISE = `varying vec2 u;uniform float z;${HASH}
void main(){vec3 p=vec3(u,z);float a=per(p,4.)+.5*per(p+.31,8.)+.25*per(p+.67,16.),w=wor(p,5.)*.62+wor(p,10.)*.26+wor(p,20.)*.12,r=a*.62+(w-.46)*1.05;
float g=wor(p,9.)*.55+wor(p,18.)*.30+wor(p,30.)*.15;gl_FragColor=vec4(smoothstep(-.52,.62,r),smoothstep(.12,.82,g),0.,1.);}`;
// r: feathers of ice, drawn out by the wind and hooked at the end; g: rows of small round clouds; b: where there are none at all
const HIGH = `varying vec2 u;${HASH}
float P(vec2 p,float f,float z){return per(vec3(p,z),f);}
float fb(vec2 p,float f,float z){return P(p,f,z)+.5*P(p+.17,f*2.,z)+.25*P(p+.43,f*4.,z)+.125*P(p+.71,f*8.,z);}
void main(){vec2 p=u;
/* every thread starts at a small knot and falls behind the wind, first steeply, then along it: long feathers with a hook at the end */ float s=0.,W=0.,f2=0.;float bend=P(p,3.,.8)*.8;vec2 q=p+vec2(P(p,6.,.21),P(p,6.,.57))*.012;for(int i=0;i<56;i++){float t=float(i)/56.;vec2 dir=normalize(vec2(1.,1.5*(1.-t)*(1.-t)*(1.-t)-.16+bend*.5));q-=dir*.0062*(.35+.9*t);float w=(1.-t)*(1.-t*.3),k=smoothstep(.10,.55,P(q,38.,.13)*.75+P(q,76.,.77)*.55+P(q,9.,.35)*.75+.12);s+=k*w;f2+=smoothstep(-.1,.5,P(q,120.,.4)+P(q,11.,.9)*.6)*w;W+=w;}s/=W;f2/=W;
float patch_=smoothstep(-.22,.34,fb(p,3.,.42)),veil=smoothstep(-.35,.65,fb(p+.3,5.,.9));float ci=(clamp(s*2.6,0.,1.)*.78+f2*.34)*mix(.10,1.,patch_)+veil*.16*patch_;
/* rows of little banks, each rounded, with blue lanes between them */ vec2 w=p+vec2(P(p,5.,.2),P(p,5.,.6))*.030;float c=wor(vec3(w*vec2(1.,1.35),.5),34.)*.62+wor(vec3(w*vec2(1.,1.35)+.013,.2),62.)*.38,rows=.5+.5*sin((w.x*.42+w.y)*2.*3.14159*0.+P(p,9.,.4)*3.);float ac=smoothstep(.30,.80,c+rows*.05)*smoothstep(-.42,.25,fb(p,5.,.15));
gl_FragColor=vec4(clamp(ci,0.,1.),clamp(ac,0.,1.),smoothstep(-.5,.5,fb(p,3.,.66)),1.);}`;
const FIELD = `precision highp sampler3D;uniform sampler3D tN;uniform vec4 uB,uF;uniform vec4 uW;uniform vec3 uL;
/* uB: foot of the layer, its depth, cover, thickness of the mist; uF: heaps (1) or sheets (0), size of one heap, how frayed, how much they gather in groups; uW: how far the wind has carried them, how far they have changed */
float shape(vec3 p,float h){vec2 g=p.xz+uW.xy;float big=textureLod(tN,vec3(g*.0235+.37,.31+uW.z*.05),0.).r,cov=uB.z+(big-.5)*uF.w;if(cov<=.01)return 0.;
float s=textureLod(tN,vec3(g.x,p.y*mix(1.9,1.05,uF.x)+uW.z*uF.y,g.y)/uF.y,0.).r;float foot=smoothstep(0.,mix(.16,.05,uF.x),h),top=mix(.30*h*h+smoothstep(.70,1.,h),.40*pow(h,1.35)+smoothstep(.86,1.,h)*.5,uF.x);return clamp((s-(1.-cov)-top)*mix(2.6,2.5,uF.x),0.,1.)*foot;}
float dens(vec3 p,float h,float fine){float d=shape(p,h);if(d<=0.)return 0.;vec3 g=vec3(p.x+uW.x,p.y+uW.z*.6,p.z+uW.y);float e=1.-textureLod(tN,g*(1.9/uF.y),0.).g;if(fine>.01)e=mix(e,1.-textureLod(tN,g.zxy*(5.7/uF.y),0.).g,.42*fine);return clamp((d-e*uF.z*(1.-d*.5))/(1.-e*uF.z*.55),0.,1.);}
`;
const MARCH = (big, steps) => `varying vec2 u;${CLOUD}${FIELD}
float ign(vec2 p){return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715))));}
void main(){vec3 d=ofMap(u);float b=uB.x,T=uB.y,t0=layer(d.y,b),t1=layer(d.y,b+T);if(d.y<-.012||uB.z<=0.){gl_FragColor=vec4(0.);return;}
float L=min(t1-t0,T*8.+4.),ds=L/mix(float(${big}),float(${big})*2.,smoothstep(5.,12.,t0)),fs=ds*.22,j=ign(gl_FragCoord.xy),t=t0+ds*j,te=t0+L,tr=1.,S=0.,E=0.,H=0.,sg=uB.w,mu=dot(d,uL),fine=smoothstep(26.,6.,t0);
float p0=mix(hg(mu,.62),hg(mu,-.22),.32),p1=mix(hg(mu,.34),1.,.4),p2=1.;bool in_=false;int gap=0;
/* long steps through clear air; at the first touch of a cloud a step back, and on in short ones */ for(int i=0;i<${steps};i++){if(t>te)break;float y=d.y*t+t*t*(1.-d.y*d.y)/(2.*CRE),h=(y-b)/T;if(h>1.)break;vec3 p=vec3(d.x*t,y,d.z*t);
if(!in_){if(h>=0.&&shape(p,h)>0.){in_=true;gap=0;t=max(t-ds*.88,t0);continue;}t+=ds;continue;}
float k=h<0.?0.:dens(p,h,fine);if(k>.004){gap=0;float o=0.,l=T*.055+.012,a=0.;for(int j=0;j<5;j++){a+=l;vec3 q=p+uL*(a-l*.5);float hh=h+uL.y*(a-l*.5)/T;if(hh>1.||hh<0.)break;o+=shape(q,hh)*l;l*=1.9;}o*=sg*.62;
float lit=exp(-o)*p0*.92+.52*exp(-o*.32)*p1+.30*exp(-o*.085)*p2,up=(.34+.66*sqrt(clamp(h,0.,1.)))*mix(1.,.66,k*(1.-h)*uB.z),st=exp(-k*sg*fs),w=tr*(1.-st);S+=lit*w;E+=up*w;H+=h*w;tr*=st;if(tr<.015){tr=0.;break;}}else if(++gap>5)in_=false;t+=fs;}
float A=1.-tr;if(A<.002){gl_FragColor=vec4(0.);return;}float nz=(ign(gl_FragCoord.yx+17.)-.5)/255.;
/* stored as shares of the light, so sun and sky can go on changing their colours without a new picture */ gl_FragColor=vec4(sqrt(clamp(S/A*.25,0.,1.))*A,E,H,A)+nz;}`;
// The grain of the short cuts above repeats every three points, so the mean of three by three has none
const CALM = `varying vec2 u;uniform sampler2D t;uniform vec2 e;void main(){gl_FragColor=(texture2D(t,u-.5*e)*4.+texture2D(t,u+vec2(1.,-.5)*e)*2.+texture2D(t,u+vec2(-.5,1.)*e)*2.+texture2D(t,u+e))/9.;}`;
// How much sun gets through the clouds to the ground, for the land under them
const SHADE = `varying vec2 u;${CLOUD}${FIELD}uniform vec4 uA;
void main(){vec2 g=(uA.xy+u*uA.zw)*.001;float s=max(uL.y,.10),o=0.;for(int i=0;i<10;i++){float h=(float(i)+.5)/10.,y=uB.x+uB.y*h;vec2 q=g+uL.xz/s*y;o+=shape(vec3(q.x,y,q.y),h);}gl_FragColor=vec4(exp(-o*.1*uB.y/s*uB.w*.42),0.,0.,1.);}`;
export const AREA = [-2600, -3000, 8200, 6000]; // the land and sea that gets the shadows of clouds: x, z, size, in meters
export class Clouds {
  constructor(R, q) {
    this.R = R; const L = q.name === 'low', M = q.name === 'medium', slim = q.slim; [this.w, this.h, this.nx, this.ny] = L || slim ? [1536, 256, 12, 2] : M ? [2048, 352, 16, 4] : [2560, 448, 20, 4]; this.steps = L || slim ? [18, 52] : M ? [22, 66] : [24, 84];
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3)); this.c = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1); this.o = new THREE.Mesh(g); this.o.frustumCulled = false;
    const mk = (f, u = {}) => { const m = new THREE.ShaderMaterial({ uniforms: u, vertexShader: VERT, fragmentShader: f, depthTest: false, depthWrite: false, blending: THREE.NoBlending }); m.onBeforeCompile = () => { }; return m; };
    const n = L || slim ? 64 : 80, N = this.N = new THREE.WebGL3DRenderTarget(n, n, n, { depthBuffer: false, format: THREE.RGFormat, type: THREE.UnsignedByteType, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, generateMipmaps: false }); N.texture.wrapS = N.texture.wrapT = N.texture.wrapR = THREE.RepeatWrapping;
    const z = L ? 768 : 1024, Hi = this.Hi = new THREE.WebGLRenderTarget(z, z, { depthBuffer: false, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, generateMipmaps: true, anisotropy: 4 }); Hi.texture.wrapS = Hi.texture.wrapT = THREE.RepeatWrapping;
    { const m = mk(NOISE, { z: { value: 0 } }); for (let i = 0; i < n; i++) { m.uniforms.z.value = (i + .5) / n; this.pass(m, N, i); } m.dispose(); const k = mk(HIGH); this.pass(k, Hi); k.dispose(); }
    this.u = { tN: { value: N.texture }, uB: { value: new THREE.Vector4(1.1, .6, .3, 26) }, uF: { value: new THREE.Vector4(1, 3.2, .4, .5) }, uW: { value: new THREE.Vector4() }, uL: { value: new THREE.Vector3(0, 1, 0) }, uA: { value: new THREE.Vector4(...AREA) } };
    this.m = mk(MARCH(...this.steps), this.u); this.sm = mk(SHADE, this.u); this.bm = mk(CALM, { t: { value: null }, e: { value: new THREE.Vector2(1 / this.w, 1 / this.h) } });
    const rt = () => { const t = new THREE.WebGLRenderTarget(this.w, this.h, { depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, generateMipmaps: false }); t.texture.wrapS = THREE.RepeatWrapping; return t; };
    /* three pictures: the one that is shown, the one that comes in over it, and the one being worked on. Their shadows lie side by side in one small picture */ this.p = [0, 1, 2].map(i => ({ a: rt(), i, w: new THREE.Vector4() })); this.t = rt(); this.bm.uniforms.t.value = this.t.texture; this.sh = new THREE.WebGLRenderTarget(576, 192, { depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, generateMipmaps: false }); this.k = 1; this.i = -1;
  }
  pass(m, rt, l = 0) { const R = this.R, t = R.getRenderTarget(), f = R.getActiveCubeFace(), tm = R.toneMapping, ac = R.autoClear; this.o.material = m; R.toneMapping = 0; R.autoClear = false; R.setRenderTarget(rt, l); R.render(this.o, this.c); R.setRenderTarget(t, f); R.toneMapping = tm; R.autoClear = ac; }
  /* begin a new picture with the weather, the wind and the sun of this moment. w: carried by the wind, eye: where the player is, both in kilometers */
  start(W, sun, w, eye) { const u = this.u, p = this.p[2]; u.uB.value.set(W.base, W.deep, W.cov, W.thick); u.uF.value.set(W.heap, W.size, W.fray, W.group); u.uL.value.copy(sun); p.w.set(w.x + eye.x, w.y + eye.y, w.x, w.y); this.z = w.z; this.i = 0; this.none = W.cov <= .005; }
  tile(i) { const { nx, ny, w, h } = this, a = this.t, x = i % nx, y = i / nx | 0; a.scissorTest = true; a.scissor.set(Math.floor(w * x / nx), Math.floor(h * y / ny), Math.ceil(w / nx) + 1, Math.ceil(h / ny) + 1); this.pass(this.m, a); }
  /* some more tiles; true when a picture has been finished and takes its place */
  step(n) {
    if (this.i < 0) return false; const N = this.nx * this.ny, p = this.p[2], u = this.u; u.uW.value.set(p.w.x, p.w.y, this.z, 0); if (this.none && !this.i) { this.t.scissorTest = false; this.pass(this.m, this.t); this.i = N; }
    while (n-- > 0 && this.i <= N) { if (this.i < N) this.tile(this.i); else { const s = this.sh; s.viewport.set(p.i * 192, 0, 192, 192); s.scissor.set(p.i * 192, 0, 192, 192); s.scissorTest = true; u.uW.value.set(p.w.z, p.w.w, this.z, 0); this.pass(this.sm, s); this.pass(this.bm, p.a); } this.i++; }
    if (this.i <= N) return false; this.i = -1; const [a, b, c] = this.p; this.p = [b, c, a]; this.k = 0; return true;
  }
  all(...a) { this.start(...a); this.step(999); this.k = 1; }
}
