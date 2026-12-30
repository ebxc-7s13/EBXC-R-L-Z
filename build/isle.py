# Kalani, the green island in the east: python3 isle.py 1 300 .05 .012 .5 2.4 (needs the program made from isle.c beside it)
import numpy as np,subprocess,sys,cv2
N=385;DX=4.;c=(np.arange(N)-192)*DX;U,V=np.meshgrid(c,c)
def noise(f,seed):
    r=np.random.default_rng(seed);n=int(N/f)+3;g=r.random((n,n));x=np.arange(N)/f;i=x.astype(int);t=x-i;t=t*t*(3-2*t);a=g[i][:,i]*(1-t)+g[i][:,i+1]*t;b=g[i+1][:,i]*(1-t)+g[i+1][:,i+1]*t;return a*(1-t[:,None])+b*t[:,None]
def fbm(f,s,o=5): return sum(noise(max(f/2**k,1.01),s+k)*.5**k for k in range(o))/sum(.5**k for k in range(o))-.5
th=np.arctan2(V,U);w=lambda a,s:np.exp(-(np.arctan2(np.sin(th-a),np.cos(th-a))/s)**2)
scale,it,K,kd,mm,tl=[float(x) for x in sys.argv[1:7]]
R=560+150*fbm(150,11)+70*w(2.35,.5)+60*w(-2.2,.45)-215*w(np.pi,.40)+30*w(.6,.5)
r=np.hypot(U*.96,V*1.10);d=R-r
rho=np.hypot(U-50,(V+10)*1.08)+190*fbm(95,31);ring=np.exp(-((rho-240)/115)**2)*(1-.95*w(np.pi,.60))
up=(.14+1.5*ring+.4*np.exp(-(rho/420)**2)*(rho>240))*np.clip(d/(26+118*np.clip(w(np.pi,1.25)*1.25,0,1)),0,1)**1.5
up*=np.clip(1+1.6*fbm(70,77)+1.0*fbm(26,99),.15,3)*scale
h=np.where(d>0,2+up*18,-10.)
np.concatenate([h.ravel(),up.ravel()]).astype('<f4').tofile('in.f32')
subprocess.check_call(['./isle','in.f32','out.f32',str(int(it)),str(K),str(kd),str(mm),str(tl)])
o=np.fromfile('out.f32','<f4');H=o[:N*N].reshape(N,N);A=o[N*N:].reshape(N,N);np.savez('raw.npz',H=H,A=A,d=d)
gy,gx=np.gradient(H,DX);n=np.dstack([-gx,-gy,np.ones_like(H)]);n/=np.linalg.norm(n,axis=2,keepdims=True);L=np.array([-.6,-.35,.6]);L/=np.linalg.norm(L);s=np.clip((n*L).sum(2),0,1)
im=np.dstack([(s*255).astype(np.uint8)]*3);im[d<=0]=(120,60,20);im[(A>6000)&(d>0)]=(255,160,60)
cv2.imwrite('hs.png',cv2.resize(im,None,fx=2.2,fy=2.2,interpolation=cv2.INTER_CUBIC));sl=np.degrees(np.arctan(np.hypot(gx,gy)))[d>0];print('max',round(float(H.max())),'slope pct',np.round(np.percentile(sl,[10,50,90,99])))

# ---- finish: a level place for the village by the bay, then the sea bed around it
def sm(a,b,x): t=np.clip((x-a)/(b-a),0,1);return t*t*(3-2*t)
E=np.where(d>0,H,0);k=1-sm(.55,1.0,np.hypot((U+345)/150,(V-30)/165));E=E*(1-k)+k*(2.6+np.clip(d-20,0,200)*.018)
# beaches: the outermost strip rises gently where the coast is low, steeply where it is a cliff
low=np.clip(w(np.pi,1.15)*1.3,0,1);bch=sm(0,34,d);E=np.where(d>0,np.minimum(E,np.where(low>.3,.055*d+E*sm(10,48,d),E+.4)),E)
E=np.where(d>0,np.maximum(E,np.minimum(2.5+.9*fbm(16,5)+.006*np.maximum(d-30,0),.095*np.maximum(d,0))),E);k=sm(150,300,E)*.85;E=E*(1-k)+cv2.GaussianBlur(E,(0,0),2.4)*k;E=np.where(E>225,225+(E-225)*.80,E)+sm(30,120,E)*(7*fbm(9,15)+16*fbm(30,16));cl=(1-low)*sm(2,15,d)*np.clip(20+70*fbm(34,909)+26*fbm(12,77),5,60);E=np.where(d>0,np.maximum(E,cl),E);rf=noise(18,404);D=-d+14*fbm(24,55);lag=-(.05*D+.0)*(D<40)-(2.0+.35*np.sin(U*.05)*np.cos(V*.06))*(D>=40);lag=-np.minimum(.055*np.maximum(D,0),2.2+1.2*fbm(20,8));reef=.9*np.exp(-((D-168)/26)**2)*(.6+rf);drop=np.clip(D-190,0,None)*.42
W=lag+reef*1.6-drop;S=-np.maximum(D,0)*.42;sea=low*W+(1-low)*S;F=np.where(d>0,np.maximum(E,.02),np.minimum(sea,-.02));F=np.clip(F,-34,None)
# waterfalls: the steepest stretches of the largest streams
import heapq
ex=[];gx2=np.gradient(F,DX,axis=1);gy2=np.gradient(F,DX,axis=0);sl=np.hypot(gx2,gy2)
for y in range(8,N-8):
    for x in range(8,N-8):
        if A[y,x]>1500 and F[y,x]>26 and sl[y,x]>1.05: ex.append((A[y,x]**.5*sl[y,x],x,y))
ex.sort(reverse=True);pick=[]
for s,x,y in ex:
    if all((x-a)**2+(y-b)**2>26**2 for a,b in pick): pick.append((x,y))
    if len(pick)>=7:break
falls=[]
for x,y in pick:
    # up to the lip, down to the foot, along the steepest way
    p=[x,y];top=F[y,x];path=[(x,y)]
    for _ in range(30):
        b=max(((F[p[1]+j,p[0]+i],p[0]+i,p[1]+j) for i in (-1,0,1) for j in (-1,0,1) if (i or j) and A[p[1]+j,p[0]+i]>700),default=None)
        if not b or (b[0]-F[p[1],p[0]])/DX<.75:break
        p=[b[1],b[2]];path.insert(0,tuple(p))
    p=[x,y]
    for _ in range(40):
        b=min((F[p[1]+j,p[0]+i],p[0]+i,p[1]+j) for i in (-1,0,1) for j in (-1,0,1) if i or j)
        if (F[p[1],p[0]]-b[0])/DX<.5:break
        p=[b[1],b[2]];path.append(tuple(p))
    a,b=path[0],path[-1];falls.append([int((a[0]-192)*4),int((a[1]-192)*4),round(float(F[a[1],a[0]]),1),int((b[0]-192)*4),int((b[1]-192)*4),round(float(F[b[1],b[0]]),1)])
falls=[f for f in falls if f[2]-f[5]>28];print('falls',falls)
np.savez('isle.npz',F=F,A=A,d=d);import json;json.dump(falls,open('falls.json','w'))
n=np.dstack([-gx2,-gy2,np.ones_like(H)]);n/=np.linalg.norm(n,axis=2,keepdims=True);s=np.clip((n*L).sum(2),0,1)
im=np.dstack([(s*255)]*3)*np.array([.55,.95,.6]);im[F<0]=(np.dstack([150+3*F,140+7*F,20+20*F]).clip(0,255))[F<0]
im=im.astype(np.uint8).copy();im=cv2.resize(im,None,fx=2.4,fy=2.4,interpolation=cv2.INTER_CUBIC)
for f in falls: cv2.line(im,(int((f[0]/4+192)*2.4),int((f[1]/4+192)*2.4)),(int((f[3]/4+192)*2.4),int((f[4]/4+192)*2.4)),(255,255,255),2)
cv2.imwrite('hs.png',im)

# ---- the great fall: a hanging valley, a wall, a pool below it, and the brook from there to the bay
def g2(u,v): return u/4+192,v/4+192
foot=np.array([-20.,-148.]);lip=np.array([-68.,-200.]);up_=(lip-foot)/np.hypot(*(lip-foot));side=np.array([-up_[1],up_[0]])
S_=(U-foot[0])*up_[0]+(V-foot[1])*up_[1];Lt=(U-foot[0])*side[0]+(V-foot[1])*side[1]
P0=10.6;wall=np.where(S_<0,-99,np.where(S_<8,P0+S_/8*54,P0+54+np.maximum(0,S_-8)*.30))-np.maximum(0,np.abs(Lt)-15)*1.25-9*np.abs(np.sin(Lt*.23))*(S_<9)*(np.abs(Lt)>5)
F=np.where((S_>=0)&(S_<62)&(np.abs(Lt)<70),np.maximum(F,wall),F);groove=(np.abs(Lt)<5)&(S_>=8);F=np.where(groove,np.minimum(F,np.maximum(P0+53.2+np.maximum(0,S_-8)*.30,F-2.2)),F)
pc=foot-up_*13;pr=np.hypot(U-pc[0],V-pc[1]);F=np.where(pr<17,P0-.75,np.where((pr<30)&(S_<1),np.minimum(F,P0+.3+(pr-17)*.55),F));F=np.where((pr<17)&(S_>-1),np.maximum(F,wall),F)
def dij(a,b,cost):
    a=tuple(int(round(q)) for q in g2(*a));b=tuple(int(round(q)) for q in g2(*b));P={a:0};Q=[(0,a)];C={}
    while Q:
        dd,p=heapq.heappop(Q)
        if p==b:break
        if dd>P[p]:continue
        for i in(-1,0,1):
            for j in(-1,0,1):
                if not(i or j):continue
                q=(p[0]+i,p[1]+j)
                if not(0<=q[0]<N and 0<=q[1]<N):continue
                e=dd+cost(p,q,np.hypot(i,j)*4)
                if e<P.get(q,1e18):P[q]=e;C[q]=p;heapq.heappush(Q,(e,q))
    r=[b]
    while r[-1]!=a:r.append(C[r[-1]])
    return r[::-1]
rnd=fbm(9,4242)
br=dij(pc-up_*6,(-372,-52),lambda p,q,l:l*(1+max(0,F[q[1],q[0]]-F[p[1],p[0]])*6+F[q[1],q[0]]*.05+2.2*(rnd[q[1],q[0]]+.5)))
bx=np.array([((x-192)*4,(y-192)*4) for x,y in br],float);ker=np.array([1,2,3,2,1])/9.
for _ in range(3): bx[2:-2]=np.stack([np.convolve(bx[:,k],ker,'valid') for k in (0,1)],1)
hb=[P0-.35]
def hF(u,v): x,y=g2(u,v);i,j=int(x),int(y);a,b=x-i,y-j;return (F[j,i]*(1-a)+F[j,i+1]*a)*(1-b)+(F[j+1,i]*(1-a)+F[j+1,i+1]*a)*b
for k in range(1,len(bx)): hb.append(min(hb[-1]-.004,hF(*bx[k])-.55))
hb=np.maximum(np.array(hb),-.3);dist=np.full((N,N),1e9);hh=np.zeros((N,N))
for (u,v),h in zip(bx,hb):
    dd=np.hypot(U-u,V-v);m=dd<dist;dist=np.where(m,dd,dist);hh=np.where(m,h,hh)
F=np.where((dist<26)&(pr>16),np.minimum(F,hh-.45+np.maximum(0,dist-2.4)*.36+np.maximum(0,dist-12)*.8),F)
pa=dij((-352,12),tuple(pc-up_*20+side*-9),lambda p,q,l:l*(1+(abs(F[q[1],q[0]]-F[p[1],p[0]])/l/.13)**2+(60 if dist[q[1],q[0]]<9 else 0)+(40 if F[q[1],q[0]]<1.6 else 0)+1.2*(rnd[q[1],q[0]]+.5)))
px=np.array([((x-192)*4,(y-192)*4) for x,y in pa],float)
for _ in range(4): px[2:-2]=np.stack([np.convolve(px[:,k],ker,'valid') for k in (0,1)],1)
out={'brook':[[round(3900+u),round(-700+v),round(float(h),2)] for (u,v),h in list(zip(bx,hb))[::3]]+[[round(3900+bx[-1][0]),round(-700+bx[-1][1]),round(float(hb[-1]),2)]],'trail':[[round(3900+u),round(-700+v)] for u,v in px[::3]],'pool':[round(3900+pc[0],1),round(-700+pc[1],1),P0],'foot':[3900+foot[0],-700+foot[1]],'up':[round(float(q),4) for q in up_]}
json.dump(out,open('brook.json','w'));print(json.dumps(out))
gx2=np.gradient(F,DX,axis=1);gy2=np.gradient(F,DX,axis=0);n=np.dstack([-gx2,-gy2,np.ones_like(H)]);n/=np.linalg.norm(n,axis=2,keepdims=True);s=np.clip((n*L).sum(2),0,1);im=np.dstack([(s*255)]*3)*np.array([.55,.95,.6]);im[F<0]=(200,140,40);im=cv2.resize(im.astype(np.uint8),None,fx=2.4,fy=2.4)
for q,c_ in ((bx,(255,200,60)),(px,(60,120,255))): cv2.polylines(im,[np.array([[(u/4+192)*2.4,(v/4+192)*2.4] for u,v in q],np.int32)],False,c_,2)
cv2.imwrite('hs2.png',im)

# ---- pack: guess every value from its neighbours, keep the difference, high and low bytes apart
import base64,zlib
q=np.round((F+40)*100).astype(np.int64);p=np.zeros_like(q);p[1:,1:]=q[1:,:-1]+q[:-1,1:]-q[:-1,:-1];r=((q-p+32768)&0xffff)-32768;z=np.where(r<0,-2*r-1,2*r)
wet=np.clip(np.log2(np.maximum(A,16))*16-64,0,255).astype(np.uint8)
# how much of the sky each point sees: the horizon in 16 directions, out to 260 m
Hs=np.maximum(F,0);op=np.zeros_like(Hs)
for k in range(16):
    an=k/16*2*np.pi;ho=np.zeros_like(Hs)
    for r in (1,2,3,5,8,12,18,27,40,64):
        dx,dy=int(round(np.cos(an)*r)),int(round(np.sin(an)*r))
        if not dx and not dy: continue
        sh=np.roll(np.roll(Hs,-dy,0),-dx,1);ho=np.maximum(ho,(sh-Hs)/(4*np.hypot(dx,dy)))
    op+=1/np.sqrt(1+ho*ho)*0+(1-np.sin(np.arctan(ho)))/16
op=np.clip(op*255,0,255).astype(np.uint8);print('open',op.min(),op.mean())
b=(z>>8).astype(np.uint8).tobytes()+(z&255).astype(np.uint8).tobytes()+wet.tobytes()+op.tobytes();t=base64.b64encode(b);open('/home/claude/repo/assets/isle.txt','wb').write(t);print('bytes',len(t),len(zlib.compress(t,9)),'max',F.max())
