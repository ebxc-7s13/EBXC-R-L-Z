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
cl=(1-low)*sm(2,15,d)*np.clip(20+70*fbm(34,909)+26*fbm(12,77),5,60);E=np.where(d>0,np.maximum(E,cl),E);rf=noise(18,404);D=-d+14*fbm(24,55);lag=-(.05*D+.0)*(D<40)-(2.0+.35*np.sin(U*.05)*np.cos(V*.06))*(D>=40);lag=-np.minimum(.055*np.maximum(D,0),2.2+1.2*fbm(20,8));reef=.9*np.exp(-((D-168)/26)**2)*(.6+rf);drop=np.clip(D-190,0,None)*.42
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

# ---- pack: guess every value from its neighbours, keep the difference, high and low bytes apart
import base64,zlib
q=np.round((F+40)*100).astype(np.int64);p=np.zeros_like(q);p[1:,1:]=q[1:,:-1]+q[:-1,1:]-q[:-1,:-1];r=((q-p+32768)&0xffff)-32768;z=np.where(r<0,-2*r-1,2*r)
wet=np.clip(np.log2(np.maximum(A,16))*16-64,0,255).astype(np.uint8)
b=(z>>8).astype(np.uint8).tobytes()+(z&255).astype(np.uint8).tobytes()+wet.tobytes();t=base64.b64encode(b);open('/home/claude/repo/assets/isle.txt','wb').write(t);print('bytes',len(t),len(zlib.compress(t,9)),'max',F.max())
