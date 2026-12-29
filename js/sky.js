// The sky. Clear air is worked out from physics (build/air.py), clouds come from photographs of real skies (Poly Haven, CC0; build/clouds.py).
import * as THREE from 'three';
import { get, bin, A, lerp, clamp, smooth, GLSL_NOISE } from './lib.js';
const DEG = 180 / Math.PI;
const photo = async (u, mip = true) => { const r = await fetch(A + u), b = await createImageBitmap(await r.blob(), { premultiplyAlpha: 'none', colorSpaceConversion: 'none' }), t = new THREE.Texture(b); t.flipY = false; t.wrapS = THREE.RepeatWrapping; t.minFilter = mip ? THREE.LinearMipmapLinearFilter : THREE.LinearFilter; t.generateMipmaps = mip; t.needsUpdate = true; t.onUpdate = () => { b.close?.(); t.onUpdate = null; }; return t; };
export async function loadSky() {
  const [j, b, day, low, grey] = await Promise.all([get('air.json', 'json'), bin('air.txt'), photo('sky_day.webp'), photo('sky_low.webp'), photo('sky_grey.webp')]), [ns, nu, na] = j.n, t = new THREE.Data3DTexture(new Uint16Array(b), na, nu, ns); t.format = THREE.RGBAFormat; t.type = THREE.HalfFloatType; t.minFilter = t.magFilter = THREE.LinearFilter; t.wrapS = t.wrapT = t.wrapR = THREE.ClampToEdgeWrapping; t.unpackAlignment = 1; t.needsUpdate = true;
  return { j, air: t, day, low, grey };
}
// Light for a height of the sun: e = sine of its height. sun: straight from the sun, amb: from the whole sky, hz and hs: the air low down, away from the sun and towards it
export function light(j, e, o = {}) {
  const n = j.tab.length, h = Math.asin(clamp(e, -1, 1)) * DEG, k = clamp(Math.pow(clamp((h - j.a) / j.b), 1 / j.p), 0, 1) * (n - 1), i = Math.min(n - 2, Math.floor(k)), f = k - i, a = j.tab[i], b = j.tab[i + 1]; for (const q of ['sun', 'amb', 'hz', 'hs']) { const v = o[q] ??= [0, 0, 0]; for (let c = 0; c < 3; c++) v[c] = lerp(a[q][c], b[q][c], f); } o.k = (k + .5) / n; return o;
}
/* the sky is a little brighter than the sums say: real air holds more dust than the model. After sunset the eye opens up. */
export const lift = e => 1.45 * lerp(5.5, 1, smooth(-.10, .10, e)) * smooth(-.24, -.06, e);
export const SKY = `varying vec3 p;uniform float envp,uKs,uGain,uDrift;uniform vec3 uTrue,uMoon,uSunT,uSunN,uSkyA,uGr;uniform highp sampler3D tAir;uniform sampler2D tDay,tLow,tGrey;${GLSL_NOISE}
#define PI 3.14159265
float h31(vec3 p){p=fract(p*.3183099+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
vec2 dome(float az,float up){return vec2(az/(2.*PI)+.5,clamp((PI*.5-up)/PI*1024./516.,.001,.999));}
vec3 photo(sampler2D t,vec2 q,float l){vec3 v=textureLod(t,q,l).rgb;v=min(v*v,vec3(.965));return v/(1.-v)/.7;}
void main(){vec3 d=normalize(p),L=uTrue;float mu=dot(d,L),mp=max(mu,0.),y=max(d.y,0.),e=L.y,day=smoothstep(-.14,.16,e),up=asin(clamp(d.y,-1.,1.)),az=atan(d.z,d.x),sa=atan(L.z,L.x),da=abs(mod(az-sa+PI,2.*PI)-PI),lod=envp>.5?4.:0.;
/* clear air */ vec4 a=texture(tAir,vec3((da/PI*19.+.5)/20.,(sqrt(max(up,0.)/(PI*.5))*39.+.5)/40.,uKs));float g=.78,hg=(1.-g*g)/(4.*PI*pow(1.+g*g-2.*g*mu,1.5));vec3 c=(a.rgb+a.a*hg*uSunN)*uGain;{ /* light that was scattered many times is whiter than the sums for once */ float Y=dot(c,vec3(.2126,.7152,.0722));c=mix(c,vec3(Y)*vec3(.94,1.,1.08),.16*day)*(1.+.14*day);}
c+=mix(vec3(.012,.018,.042),vec3(.004,.007,.020),pow(y,.52))*(1.-day);
float cg=smoothstep(.2,1.,dot(normalize(vec3(d.x,0.,d.z)+1e-4),vec3(1.,0.,0.))*.5+.5)*exp(-y*5.);
/* clouds of a summer day, lit by this sun and this sky */ vec2 dq=dome(az+uDrift,up);
float shear=sin(az*4.+uDrift*48.+up*3.)*.0025;
dq.y+=shear*smoothstep(.03,.38,y)*(1.-smoothstep(.85,1.,y));vec4 k=vec4(textureLod(tDay,dq,lod).rgb,0.);if(envp<.5){ /* clouds are mist: their rims dissolve */ vec2 w=textureLod(tDay,dq,2.4).rg;k.g=mix(k.g,w.y,.27);k.r=mix(k.r,w.x,.14);
  vec3 advect=vec3(d.x*21.+uDrift*49.,d.y*26.,d.z*21.-uDrift*29.);
  float curl=n3(advect)-.5;
  float puff=n3(advect*2.8+curl*.8)-.5;
  float edge=smoothstep(.05,.34,y)*(1.-smoothstep(.7,1.,y));
  k.g=clamp(k.g+edge*(curl*.16+puff*.076),0.,1.);
  vec2 sunward=vec2(sin(sa-az),-L.y+y)*.004;
  float across=textureLod(tDay,dq+sunward,1.).g;
  k.r=clamp(k.r+edge*((k.g-across)*.16+puff*.046),0.,1.);}float th=mix(.34,-.35,smoothstep(.02,.45,uOver)),cov=smoothstep(th,1.+min(th,0.)*.9,k.g)*smoothstep(-.005,.035,d.y),lit=k.r*1.6;
vec3 cd=uSunT*(.46*lit*sqrt(lit)*(1.-.75*uOver)+.02)*smoothstep(-.03,.12,e)*(1.+1.2*pow(mp,8.)*(1.-uOver))+uSkyA*uGain*(.16+.20*lit),cn=vec3(.010,.013,.022)*(.4+lit*1.1)+vec3(.05,.03,.06)*cg*lit;vec3 cl=mix(cn,cd,smoothstep(-.10,.02,e));
/* a photographed evening takes over while the sun is low; its glow always sits where the sun is */ float w=smoothstep(.27,.09,e)*smoothstep(-.17,-.05,e)*(1.-smoothstep(.2,.6,uOver));
float rim=4.*cov*(1.-cov)*day*(1.-uOver);
float halo=pow(mp,18.)*.75+pow(mp,95.)*1.25;
cl+=rim*halo*uSunT*.39;
cl*=mix(vec3(.84,.89,.97),vec3(1.04,1.02,1.),smoothstep(.18,1.14,lit));
float cirrus=smoothstep(.53,.79,n3(vec3(d.x*5.+uDrift*21.,d.y*37.,d.z*8.)));
c=mix(c,uHz*1.12,.105*cirrus*smoothstep(.08,.39,y)*day*(1.-uOver));
cl*=mix(.88,1.06,smoothstep(.05,.8,lit));
float veil=exp(-y*7.)*day*(1.-uOver)*smoothstep(0.,.04,y);
c=mix(c,cl,cov*(1.-w));
c=mix(c,uHz+uSunT*.038*pow(mp,6.),veil*.16);if(w>0.){vec3 v=photo(tLow,dome(mod(az-sa+PI,2.*PI)-PI,up),lod);v*=mix(vec3(1.),vec3(.62,.44,.60),smoothstep(.02,-.10,e))*mix(.055,.30,smoothstep(-.12,.10,e));{ /* the colours of the last light: fire at the edge of the sea, then rose, then violet overhead */ float g0=smoothstep(.21,.05,e)*smoothstep(-.17,-.04,e),lum=dot(v,vec3(.3,.55,.15));vec3 G=mix(vec3(1.62,.80,.38),vec3(1.24,.74,.74),smoothstep(.0,.24,y));G=mix(G,vec3(.80,.74,1.12),smoothstep(.20,.80,y));G=mix(G,vec3(1.75,.88,.36),pow(mp,5.)*.65);v=mix(v,lum*G*1.05,g0*.62)*mix(vec3(1.),G,g0*.42);v*=1.-.74*smoothstep(.045,-.02,e)*exp(-y*5.);v*=mix(vec3(1.),vec3(1.12,.86,.62),smoothstep(.05,-.02,e)*exp(-y*8.));}c=mix(c,v+c*.10,w);}
/* and a grey one when it rains */ float gr=smoothstep(.30,.85,uOver);if(gr>0.){vec3 v=photo(tGrey,dome(az+uDrift*2.,up),lod);v=mix(vec3(dot(v,vec3(.33))),v,.5)*mix(vec3(.011,.014,.022)+vec3(.05,.03,.06)*cg,vec3(.40,.43,.47)*mix(.55,1.,smoothstep(0.,.4,e)),smoothstep(-.12,.10,e));c=mix(c,v,gr);cov=max(cov,gr);}
c+=vec3(.10,.055,.13)*cg*(1.-day)*(1.-gr*.5);
if(day<.9&&d.y>0.){vec3 g=d*190.;vec3 i=floor(g);float h=h31(i);if(h>.9915){vec3 o=fract(g)-.5;float s=smoothstep(.34,.0,length(o));c+=vec3(.8+.4*fract(h*77.),.9,1.1)*s*(h-.9915)*170.*(1.-day)*(1.-cov)*(1.-w)*smoothstep(0.,.2,d.y);}
float mm=dot(d,uMoon);c+=(smoothstep(.99982,.99990,mm)*vec3(2.4,2.5,2.7)*(.7+.3*n3(d*300.))+pow(max(mm,0.),700.)*vec3(.10,.12,.17)+pow(max(mm,0.),24.)*vec3(.012,.015,.026))*(1.-day)*(1.-cov*.8);}
if(envp<.5){float so=(1.-gr)*(1.-uOver*.6),cc=1.-cov;c+=uSunT*(vec3(22.)*smoothstep(.99994,.99998,mu)*(.06+.94*cc*cc)+(.62*pow(mp,2600.)+.085*pow(mp,300.)+.022*pow(mp,60.))*(.35+.65*cc))*smoothstep(-.02,.02,e)*so;}else c+=uSunT*4.6*pow(mp,900.)*smoothstep(-.02,.03,e)*(1.-uOver);
{float s=max(dot(d,uSun),0.);vec3 hz=mix(uHz,uHg,(.18+.82*pow(s,5.))*(1.-uNight*.7));c=mix(c,hz,clamp(uMist*1.25,0.,1.)*exp(-max(d.y,0.)*3.6));}if(d.y<0.)c=mix(c,envp>.5?uGr:uHz,smoothstep(0.,-.06,d.y));
if(envp>.5){float a=atan(d.z,d.x);float t=.05+.13*n3(vec3(a*9.,1.,2.))+.07*n3(vec3(a*40.,5.,2.));c=mix(uGr*vec3(.42,.52,.40)*(.6+1.2*pow(mp,2.)),c,smoothstep(t-.012,t+.012,d.y));}
gl_FragColor=vec4(min(c,vec3(90.)),1.);}`;
