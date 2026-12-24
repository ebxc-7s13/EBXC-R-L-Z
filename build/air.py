# The colour of a clear sky for every height of the sun, worked out from how air, dust and ozone scatter light
# (single scattering plus the many-bounce approximation of S. Hillaire, 2020). Output: assets/air.txt, float16 [sun][up][side][rgb+dust],
# and assets/air.json, for every sun height: direct sunlight, light from the whole sky, horizon colours
import numpy as np,json,sys
Rg,Rt=6360.,6460.;RS=np.array([5.802,13.558,33.1])*1e-3;MS_,MA=3.996e-3*1.5,4.4e-3*1.5;OZ=np.array([.650,1.881,.085])*1e-3;ALB=.22
def dens(h): return np.exp(-h/8.),np.exp(-h/1.2),np.maximum(0,1-np.abs(h-25)/15)
def coef(h):
    r,m,o=dens(h);sr=r[...,None]*RS;sm=(m*MS_)[...,None];return sr,sm,sr+(m*(MS_+MA))[...,None]+o[...,None]*OZ
def dist(r,mu,R,far): d=r*r*(mu*mu-1)+R*R;return np.where(d<0,-1,-r*mu+(np.sqrt(np.maximum(d,0)) if far else -np.sqrt(np.maximum(d,0))))
def edge(r,mu): g=dist(r,mu,Rg,False);t=dist(r,mu,Rt,True);return np.where(g>0,g,t),g>0
def trans(r,mu,n=60):
    d,g=edge(r,mu);s=0
    for i in range(n):
        t=d*(i+.5)/n;h=np.sqrt(r*r+t*t+2*r*t*mu)-Rg;s=s+coef(np.maximum(h,0))[2]*(d/n)[...,None]
    return np.exp(-s)*(~g)[...,None]
# transmittance table over (height, mu)
NH,NM=64,256;hh=(np.linspace(0,1,NH)**2)*100;mm=np.linspace(-.35,1,NM);TT=trans((Rg+hh+.001)[:,None]*np.ones((1,NM)),np.ones((NH,1))*mm[None])
def look(h,mu):
    a=np.sqrt(np.clip(h/100,0,1))*(NH-1);b=np.clip((mu+.35)/1.35,0,1)*(NM-1);i=np.minimum(a.astype(int),NH-2);j=np.minimum(b.astype(int),NM-2);f=(a-i)[...,None];g=(b-j)[...,None]
    return (TT[i,j]*(1-g)+TT[i,j+1]*g)*(1-f)+(TT[i+1,j]*(1-g)+TT[i+1,j+1]*g)*f
# many bounces: table over (height, sun mu)
def multi(h,ms,n=20):
    r=Rg+h+.01;L=0;F=0;K=8
    for a in range(K):
        for b in range(K):
            c=1-2*(a+.5)/K;s=np.sqrt(1-c*c);p=(b+.5)/K*np.pi;cm=np.full_like(r,c);d,g=edge(r,cm);T=1
            for i in range(n):
                t=d*(i+.5)/n;rr=np.sqrt(r*r+t*t+2*r*t*c);hh2=np.maximum(rr-Rg,0);mus=(r*ms+t*(c*ms+s*np.sqrt(np.maximum(0,1-ms*ms))*np.cos(p)))/rr;sr,sm,ex=coef(hh2);st=np.exp(-ex*(d/n)[...,None]);sc=sr+sm;I=(1-st)/np.maximum(ex,1e-9);L=L+T*sc*I*look(hh2,mus)/(4*np.pi);F=F+T*sc*I;T=T*st
            mus=(r*ms+d*(c*ms+s*np.sqrt(np.maximum(0,1-ms*ms))*np.cos(p)))/Rg;L=L+g[...,None]*T*look(np.zeros_like(r),mus)*np.maximum(mus,0)[...,None]*ALB/np.pi
    N=K*K;return (L/N)/(1-F/N)
HM,SM=24,64;hm=(np.linspace(0,1,HM)**2)*99;sm_=np.linspace(-.35,1,SM);MT=multi(hm[:,None]*np.ones((1,SM)),np.ones((HM,1))*sm_[None])
def lookM(h,ms):
    a=np.sqrt(np.clip(h/99,0,1))*(HM-1);b=np.clip((ms+.35)/1.35,0,1)*(SM-1);i=np.minimum(a.astype(int),HM-2);j=np.minimum(b.astype(int),SM-2);f=(a-i)[...,None];g=(b-j)[...,None]
    return (MT[i,j]*(1-g)+MT[i,j+1]*g)*(1-f)+(MT[i+1,j]*(1-g)+MT[i+1,j+1]*g)*f
def ray(el,az,se,n=48,h0=.5):
    # el, az (from the sun) and sun height se in radians. Returns air colour (with its own spread) and dust light without its spread
    r=np.full_like(el,Rg+h0);mu=np.sin(el);ms=np.sin(se)*np.ones_like(el);nu=mu*ms+np.cos(el)*np.cos(se)*np.cos(az);d,g=edge(r,mu);T=1;A=0;D=0;pr=(3/(16*np.pi)*(1+nu*nu))[...,None];pt=0
    for i in range(n):
        t1=d*((i+1)/n)**2;t=(pt+t1)/2;dt=t1-pt;pt=t1;rr=np.sqrt(r*r+t*t+2*r*t*mu);h=np.maximum(rr-Rg,0);mus=(r*ms+t*nu)/rr;sr,sm,ex=coef(h);st=np.exp(-ex*dt[...,None]);I=(1-st)/np.maximum(ex,1e-9);V=look(h,mus);M=lookM(h,mus);A=A+T*I*(sr*pr*V+(sr+sm)*M);D=D+T*I*sm*V;T=T*st
    return A,D
NS,NU,NA=30,40,20;E0=5.9
def sunh(k): t=k/(NS-1);return np.radians(-14+77*t**1.35)   # sun heights, denser near the horizon
ups=(np.linspace(0,1,NU)**2)*np.pi/2;az=np.linspace(0,1,NA)*np.pi;out=np.zeros((NS,NU,NA,4));tab=[]
for k in range(NS):
    se=sunh(k);a,d=ray(ups[:,None]*np.ones((1,NA)),np.ones((NU,1))*az[None],se);out[k,...,:3]=a*E0;s=np.array(look(np.array([.5]),np.array([np.sin(se)]))[0]);sc=s/max(s.max(),1e-6);out[k,...,3]=(d*E0).mean(-1)/max(sc.mean(),1e-6) if 1 else 0
    # light from the whole sky on flat ground
    w=np.gradient(ups)[:,None]*(np.cos(ups)*np.sin(ups))[:,None]*np.ones((1,NA));w[:,0]*=.5;w[:,-1]*=.5;w=w/(NA-1)*2*np.pi;g=.76;nu=np.sin(ups)[:,None]*np.sin(se)+np.cos(ups)[:,None]*np.cos(se)*np.cos(az)[None];hg=(1-g*g)/(4*np.pi*(1+g*g-2*g*nu)**1.5);tot=(a+d*hg[...,None])*E0
    amb=(tot*w[...,None]).sum((0,1));el=4
    tab.append(dict(e=round(float(np.sin(se)),5),sun=[round(float(x),5) for x in s*E0],amb=[round(float(x),5) for x in amb],hz=[round(float(x),5) for x in tot[el,NA*3//4]],hs=[round(float(x),5) for x in tot[el,1]],zen=[round(float(x),5) for x in tot[-1,0]]))
if __name__=='__main__':
    import base64
    json.dump(dict(n=[NS,NU,NA],a=-14,b=77,p=1.35,tab=tab),open('assets/air.json','w'),separators=(',',':'));o=np.concatenate([out,np.zeros_like(out[...,:0])],-1).astype('<f2');open('assets/air.txt','wb').write(base64.b64encode(o.tobytes()));print(o.nbytes)
