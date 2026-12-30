// The sky: one dome, drawn as one piece in every frame. Clear air is worked out from physics (build/air.py), low clouds come from clouds.js,
// high clouds, moon, stars, halo and rainbow are added here. The weather of the day comes from calendar.js.
import * as THREE from 'three';
import { get, bin, lerp, clamp, smooth, GLSL_NOISE } from './lib.js';
import { CLOUD } from './clouds.js';
const DEG = 180 / Math.PI;
export async function loadSky() {
  const [j, b] = await Promise.all([get('air.json', 'json'), bin('air.txt')]), [ns, nu, na] = j.n, t = new THREE.Data3DTexture(new Uint16Array(b), na, nu, ns); t.format = THREE.RGBAFormat; t.type = THREE.HalfFloatType; t.minFilter = t.magFilter = THREE.LinearFilter; t.wrapS = t.wrapT = t.wrapR = THREE.ClampToEdgeWrapping; t.unpackAlignment = 1; t.needsUpdate = true;
  return { j, air: t };
}
// Light for a height of the sun: e = sine of its height. sun: straight from the sun, amb: from the whole sky, hz and hs: the air low down, away from the sun and towards it
export function light(j, e, o = {}) {
  const n = j.tab.length, h = Math.asin(clamp(e, -1, 1)) * DEG, k = clamp(Math.pow(clamp((h - j.a) / j.b), 1 / j.p), 0, 1) * (n - 1), i = Math.min(n - 2, Math.floor(k)), f = k - i, a = j.tab[i], b = j.tab[i + 1]; for (const q of ['sun', 'amb', 'hz', 'hs']) { const v = o[q] ??= [0, 0, 0]; for (let c = 0; c < 3; c++) v[c] = lerp(a[q][c], b[q][c], f); } o.k = (k + .5) / n; return o;
}
/* the sky is a little brighter than the sums say: real air holds more dust than the model. After sunset the eye opens up. */
export const lift = e => 1.45 * lerp(2.5, 1, smooth(-.10, .10, e)) * smooth(-.26, -.07, e);
/* Sunlight as it reaches a cloud h kilometers up. From there one looks over the edge of the world, so the sun sets later, and its last light is the reddest */
export function sunAt(j, e, h, o) { const a = Math.asin(clamp(e, -1, 1)) * DEG + 1.5 * Math.sqrt(h) + .25; const l = light(j, Math.sin(a / DEG), o); return l.sun; }
export const SKY = `varying vec3 p;uniform float uKs,uGain,uMix,uPh,uBow,uFl,uDkK;uniform vec3 uTrue,uMoon,uSunN,uGr,uS0,uS1,uS2,uS3,uE0,uE1,uD0,uD1,uD2,uDz;uniform vec4 uWA,uWB,uWH,uHi,uLy;uniform highp sampler3D tAir;uniform sampler2D tA,tB,tHi;${GLSL_NOISE}${CLOUD}
float h31(vec3 p){p=fract(p*.3183099+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
/* a look into one of the two cloud pictures, after the wind has carried it on */ vec4 low(sampler2D t,vec2 P,float H){float r=length(P);return textureLod(t,toMap(normalize(vec3(P.x,H-r*r/(2.*CRE),P.y))),0.);}
void main(){vec3 d=normalize(p),L=uTrue;float mu=dot(d,L),mp=max(mu,0.),y=max(d.y,0.),e=L.y,day=smoothstep(-.14,.16,e),up=asin(clamp(d.y,-1.,1.)),az=atan(d.z,d.x),sa=atan(L.z,L.x),da=abs(mod(az-sa+PI,2.*PI)-PI);
/* clear air */ vec4 a=texture(tAir,vec3((da/PI*19.+.5)/20.,(sqrt(max(up,0.)/(PI*.5))*39.+.5)/40.,uKs));vec3 c=(a.rgb+a.a*hg(mu,.78)/(4.*PI)*uSunN)*uGain;{ /* light that was scattered many times is whiter than the sums for once */ float Y=dot(c,vec3(.2126,.7152,.0722));c=mix(c,vec3(Y)*vec3(.93,1.,1.10),.20*day)*(1.+.62*day);}
c+=mix(vec3(.012,.018,.042),vec3(.004,.007,.020),pow(y,.52))*(1.-day);
/* the evening: fire at the edge of the sea, then the colour of the day, then violet overhead; opposite the sun the shadow of the earth climbs, with a rosy belt above it */ float w=uDkK*smoothstep(.30,.07,e)*smoothstep(-.20,-.06,e);
if(w>.004){float lum=dot(c,vec3(.30,.55,.15)),f=.5+.5*cos(da);vec3 G=mix(uD0,uD1,smoothstep(.0,.20,y));G=mix(G,uD2,smoothstep(.16,.75,y));float Gl=dot(G,vec3(.30,.55,.15));G/=max(Gl,.2);vec3 v=lum*G*mix(.92,1.12,f);float belt=smoothstep(.02,.13,y)*smoothstep(.42,.17,y)*smoothstep(.55,.05,f)*smoothstep(-.10,-.01,e);v=mix(v,lum*vec3(1.42,.86,1.0)*1.12,belt*.7);v*=mix(vec3(1.),vec3(.80,.90,1.18),smoothstep(.09,.0,y)*smoothstep(.45,.0,f)*smoothstep(.04,-.05,e)*.8);c=mix(c,v,w*mix(.42,1.,f*f)*mix(1.,.45,smoothstep(.22,.85,y)));c+=uD0*vec3(1.,.82,.72)*exp(-y*8.5)*pow(f,3.)*smoothstep(-.27,-.09,e)*smoothstep(.0,-.09,e)*.085;c+=uD2*vec3(.5,.62,1.)*exp(-y*2.2)*smoothstep(-.27,-.09,e)*smoothstep(.0,-.10,e)*.020;}
{ /* when the sun has gone the glow must not blind: the brightest part gives way first */ float q=smoothstep(.13,-.03,e),l=dot(c,vec3(.30,.55,.15));c/=1.+l*q*2.6;}
/* thin milk of ice before the sun, with its ring */ float over=uOver;{float v=uHi.z*(1.-.35*y);vec3 m=uS3*(.050+.030*hg(mu,.55))+uE1*.62;c=mix(c,m,v*.62);if(day>.2){float an=acos(clamp(mu,-1.,1.))*57.2958;float r=smoothstep(20.9,21.9,an)*smoothstep(26.,22.4,an);c+=uS3*vec3(1.05,1.,.94)*r*uHi.z*.050*(1.-smoothstep(.3,.8,over));}}
float cv=0.; /* what stands before the stars */
/* feathers of ice, nine kilometers up */ if(uHi.x>.004&&d.y>.004){float t=layer(d.y,9.);vec2 P=d.xz*t+uWH.xy;vec4 h=texture2D(tHi,P/41.);float f=texture2D(tHi,P.yx/13.7+.31).r;float q=h.r*(.72+.62*f)*mix(1.,h.b*1.7,.55),A=smoothstep(.10,1.05-.35*uHi.x,q)*uHi.x*smoothstep(.004,.06,d.y);A=1.-exp(-A*2.5);float S=.34+.26*hg(mu,.62)+.34*(1.-A);vec3 k=uS3*S*.34+uE1*(.40+.2*A);k=mix(k,c,1.-exp(-t/210.));c=mix(c,k,A*.78);cv=max(cv,A*.5);}
/* rows of small banks, four kilometers up, brighter where they are thin and dark underneath */ if(uHi.y>.004&&d.y>.006){float t=layer(d.y,4.2);vec2 P=d.xz*t+uWH.zw;vec4 h=texture2D(tHi,P/15.);float g=texture2D(tHi,P/41.+.37).b,q=h.g*smoothstep(1.02-uHi.y*1.15,1.30-uHi.y*.75,g+.30);vec2 sd=normalize(L.xz+1e-4)*.0045;float t1=texture2D(tHi,P/15.+sd).g*q/max(h.g,.02);float A=1.-exp(-q*3.4);A*=smoothstep(.006,.07,d.y);float rel=clamp(.5+(q-t1)*1.7,0.,1.);float S=mix(.30,1.,exp(-q*1.5))*(.55+.75*rel)*(.62+.30*hg(mu,.50));vec3 k=uS2*S*.42+mix(uE0,uE1,.45)*(.62-.20*q);k=mix(k,c,1.-exp(-t/110.));c=mix(c,k,A);cv=max(cv,A);}
/* the heaps and sheets near the ground */ float lt=0.;if(uLy.z>.004){float H=uLy.x+uLy.y*.30,t=layer(d.y,H);vec2 P=d.xz*t;vec4 A=low(tA,P+uWA.xy,H),B=low(tB,P+uWB.xy,H);float al=mix(A.a,B.a,uMix);if(al>.003){vec3 k=mix(A.rgb,B.rgb,uMix)/al;float bl=1.;
#ifndef ENVP
/* seen from so close, their skin is made of curls */ vec2 Q=P+uWB.xy;vec3 g=vec3(Q.x,H,Q.y)*min(7.,42./max(t,.5));float n=n3(g*1.3)*.55+n3(g*3.1+7.)*.30+n3(g*7.3+3.)*.15-.5;/* heaps of a fair day have hard edges like cauliflower; the thicker the cover, the softer */float cr=(1.-smoothstep(.45,.95,uOver))*smoothstep(.20,.75,uLy.y);n+=(n3(g*15.1+5.)-.5)*.16*cr;if(cr>.01){/* every curl has a bright side and a shaded one */vec3 gr=vec3(d.x,d.y*1.15,d.z)*16.+vec3(uWB.x,0.,uWB.y)*.5,ts=L-d*mu;ts*=.9/max(length(ts),.25);float r0=n3(gr)*.55+n3(gr*2.3+3.)*.28+n3(gr*5.1+1.)*.17,r1=n3(gr+ts)*.55+n3(gr*2.3+3.+ts*1.6)*.28+n3(gr*5.1+1.+ts*2.2)*.17,dr=(r0-r1)*1.7;bl=mix(1.,1.+max(dr,-.55)*.8+min(dr,0.)*.2,cr);}al=clamp(al+n*al*(1.-al)*mix(2.6,5.2,cr),0.,1.);al=smoothstep(mix(.02,.24,cr),mix(.97,.66,cr),al);k.r=clamp(k.r+n*mix(.10,.34,cr)*(1.-al*.25),0.,1.);
#endif
float S=k.r*k.r*4.*bl;vec3 C=uS1*S*.34+mix(uE0,uE1,smoothstep(.0,.55,k.b))*k.g*.92*mix(1.,bl,.4)+uFl*vec3(.75,.85,1.25)*(.5+S);
#ifndef ENVP
/* shade is lit by blue sky. White, but never whiter than paper in the sun, so that the folds stay visible */ C*=mix(mix(vec3(1.),vec3(.86,.96,1.10),day),vec3(1.),clamp(bl,0.,1.));C/=1.+dot(C,vec3(.2126,.7152,.0722))*.42*day;
#endif
C=mix(C,c,(1.-exp(-t/uLy.w))*.92);al*=smoothstep(-.012,.004,d.y);c=mix(c,C,al);cv=max(cv,al);lt=al;}}
{ /* lamps of the city on the clouds and in the air */ float cg=smoothstep(.2,1.,dot(normalize(vec3(d.x,0.,d.z)+1e-4),vec3(1.,0.,0.))*.5+.5)*exp(-y*5.);c+=vec3(.10,.060,.11)*cg*(1.-day)*(.55+.9*lt);}
#ifndef ENVP
if(e<-.03&&d.y>0.){float nt=smoothstep(-.05,-.15,e);vec3 g=d*210.;vec3 i=floor(g);float h=h31(i);if(h>.9885){vec3 o=fract(g)-.5;float q=(h-.9885)/.0115,s=smoothstep(.30+.12*q*q,.0,length(o)),tw=.82+.18*sin(uClock*(2.+h*900.-floor(h*900.)*1.)+h*4e4);vec3 tint=mix(vec3(1.,.82,.66),vec3(.78,.88,1.15),fract(h*977.));c+=tint*s*q*q*q*2.6*tw*nt*nt*(1.-cv)*smoothstep(0.,.22,d.y);}
/* the milky way */ {vec3 ax=normalize(vec3(.42,.36,.83));float b=dot(d,ax),r=exp(-b*b*22.),n=n3(d*7.+2.)*.6+n3(d*17.)*.4,k=n3(d*11.+9.);c+=vec3(.022,.024,.036)*r*smoothstep(.22,.85,n)*(1.-.75*smoothstep(.45,.75,k)*exp(-b*b*160.))*nt*nt*nt*(1.-cv)*smoothstep(.02,.3,d.y);}
/* the moon, lit from where the sun stands under the horizon */ vec3 mx=normalize(cross(vec3(0.,1.,0.),uMoon)),my=cross(uMoon,mx);vec2 q=vec2(dot(d,mx),dot(d,my))/.0155;float r2=dot(q,q),mm=dot(d,uMoon);if(mm>.9&&r2<1.){vec3 n=vec3(q,sqrt(1.-r2));float an=uPh*2.*PI,lit=dot(n,vec3(sin(an),.10,-cos(an))),sea=n3(vec3(q*2.3+5.,1.))*.6+n3(vec3(q*5.+1.,3.))*.4;c=mix(c,vec3(2.3,2.35,2.45)*(.55+.45*smoothstep(.36,.62,sea))*smoothstep(-.03,.16,lit)+vec3(.012,.016,.028),smoothstep(1.,.93,r2)*nt*(1.-cv*.96));}
float mk=.12+.88*(.5-.5*cos(uPh*2.*PI));c+=(pow(max(mm,0.),700.)*vec3(.10,.12,.17)+pow(max(mm,0.),24.)*vec3(.012,.015,.026))*nt*(1.-cv*.55)*mk;}
/* the disc of the sun and its glow: clouds dim it, thin ones light up around it */ {float cc=1.-cv,so=(1.-smoothstep(.55,.95,over)),q=smoothstep(-.03,.012,e)*so;c+=uS0*(vec3(26.)*smoothstep(.999925,.999965,mu)*cc*cc+(.60*pow(mp,2600.)+.080*pow(mp,300.)+.020*pow(mp,60.))*(.22+.78*cc))*q;}
/* a rainbow stands opposite the sun when it shines into the rain */ if(uBow>.01&&e>0.){float an=acos(clamp(-mu,-1.,1.))*57.2958,t=(an-40.4)/1.9,u2=(52.8-an)/3.;vec3 b=t<0.||t>1.?vec3(0.):clamp(vec3(1.4-abs(t-.92)*3.4,1.25-abs(t-.52)*3.6,1.35-abs(t-.12)*3.4),0.,1.);vec3 b2=u2<0.||u2>1.?vec3(0.):clamp(vec3(1.4-abs(u2-.92)*3.4,1.25-abs(u2-.52)*3.6,1.35-abs(u2-.12)*3.4),0.,1.)*.28;c+=(b+b2+smoothstep(40.6,30.,an)*.10)*uS1*.030*uBow*smoothstep(-.03,.05,d.y);}
#else
c+=uS0*4.6*pow(mp,900.)*smoothstep(-.02,.03,e)*(1.-over);
#endif
{float s=max(dot(d,uSun),0.);vec3 hz=mix(uHz,uHg,(.18+.82*pow(s,5.))*(1.-uNight*.7));float f=clamp(uMist*1.25,0.,1.)*exp(-y*3.6);f=max(f,exp(-y*26.)*.34*smoothstep(-.02,.03,d.y+.02));c=mix(c,hz,f);if(d.y<0.)c=mix(c,
#ifdef ENVP
uGr
#else
hz
#endif
,smoothstep(0.,-.05,d.y));}
#ifdef ENVP
{float t=.05+.13*n3(vec3(az*9.,1.,2.))+.07*n3(vec3(az*40.,5.,2.));c=mix(uGr*vec3(.42,.52,.40)*(.6+1.2*pow(mp,2.)),c,smoothstep(t-.012,t+.012,d.y));}
#endif

#ifdef ENVP
/* what lights the shade is not only blue sky but also walls, dust and everything else that throws light back */ c=mix(c,vec3(dot(c,vec3(.30,.55,.15)))*vec3(1.03,1.,.95),mix(.44,.13,uGIc.w)*day);
#endif
#ifndef ENVP
/* seen from under the water there is no horizon: far away there is only more water */ if(uSub.x>.5&&uSub.x<1.5&&d.y<.2)c=mix(uSub.w>.5?ocCol(d,min(26.4,cameraPosition.y)):seaCol(d,min(23.,cameraPosition.y)),c,smoothstep(.06,.2,d.y));
#endif
#ifndef ENVP
/* the blue of a clear day the way a camera renders it, clouds stay white */ {float L=dot(c,vec3(.2126,.7152,.0722));vec3 k=mix(max(mix(vec3(L),c,1.18)*mix(vec3(.97,1.02,1.03),vec3(.93,1.09,1.03),smoothstep(.03,.40,d.y)),vec3(0.)),c*vec3(.97,1.,1.02),cv);c=mix(c,k,day*smoothstep(-.02,.05,d.y));}
#endif
c=min(c,vec3(90.));if(any(isnan(c)))c=uHz;gl_FragColor=vec4(c,1.);}`;
