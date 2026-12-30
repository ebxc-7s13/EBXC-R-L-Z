# branch.py : branches put together from single photographed leaves and twigs, for the cards that make up the crowns of the trees
import cv2,numpy as np,sys
rng=np.random.default_rng(11);S=1024;K=2 # drawn at twice the size
def sprites(n,minA=9000,rot=0):
    a=cv2.imread(f'leaf/{n}_Color.jpg').astype(np.float32);o=cv2.imread(f'leaf/{n}_Opacity.jpg',0)
    k,l,st,_=cv2.connectedComponentsWithStats((cv2.dilate(o,np.ones((9,9)))>60).astype(np.uint8));R=[]
    for i in range(1,k):
        x,y,w,h,A=st[i]
        if A<minA: continue
        m=(l[y:y+h,x:x+w]==i);q=o[y:y+h,x:x+w].astype(np.float32)/255*m;c=a[y:y+h,x:x+w].copy();
        # no light rim: colours are pulled in from the inside of the leaf
        inner=cv2.erode((q>.9).astype(np.uint8),np.ones((5,5)));w1=inner.astype(np.float32);b=cv2.GaussianBlur(c*w1[...,None],(0,0),7);bw=cv2.GaussianBlur(w1,(0,0),7);c=np.where(inner[...,None]>0,c,b/np.maximum(bw,1e-3)[...,None]);R.append((c,q))
    return R
def put(C,A,sp,base,p,ang,L,wf,br,tint,axis,shade=.45):
    # sprite with its foot at p, pointing to ang (0 = up, clockwise), L long, squeezed sideways by wf. axis: 'v' foot at the bottom, 'h' foot at the right
    c,q=sp;h,w=q.shape
    if axis=='h': c=np.rot90(c,1).copy();q=np.rot90(q,1).copy();c=c[::-1].copy();q=q[::-1].copy();h,w=q.shape  # foot now at the bottom
    s=L/h;sx=s*wf;cs,sn=np.cos(ang),np.sin(ang);fx=w*base;fy=h*.985
    M=np.array([[cs*sx,-sn*s,0],[sn*sx,cs*s,0]],np.float32);M[0,2]=p[0]-(M[0,0]*fx+M[0,1]*fy);M[1,2]=p[1]-(M[1,0]*fx+M[1,1]*fy)
    N=C.shape[0];qq=cv2.warpAffine(q,M,(N,N),flags=cv2.INTER_AREA);
    ys,xs=np.where(qq>.02)
    if len(ys)<20: return
    y0,y1,x0,x1=max(ys.min()-20,0),min(ys.max()+21,N),max(xs.min()-20,0),min(xs.max()+21,N);cc=cv2.warpAffine(c,M,(N,N),flags=cv2.INTER_LINEAR,borderMode=cv2.BORDER_REPLICATE)[y0:y1,x0:x1];qq=qq[y0:y1,x0:x1]
    sh=np.roll(cv2.GaussianBlur(qq,(0,0),9),(10,5),(0,1));C[y0:y1,x0:x1]*=(1-shade*sh)[...,None]
    C[y0:y1,x0:x1]=C[y0:y1,x0:x1]*(1-qq[...,None])+cc*br*np.array(tint,np.float32)*qq[...,None];A[y0:y1,x0:x1]=np.maximum(A[y0:y1,x0:x1],qq)
def twig(C,A,pts,w0,w1,col):
    for i in range(len(pts)-1):
        w=w0+(w1-w0)*i/len(pts);m=np.zeros(A.shape,np.uint8);cv2.line(m,tuple(int(v) for v in pts[i]),tuple(int(v) for v in pts[i+1]),255,max(2,int(w)),cv2.LINE_AA);k=m.astype(np.float32)/255;ys,xs=np.where(m>0);y0,y1,x0,x1=ys.min(),ys.max()+1,xs.min(),xs.max()+1;k=k[y0:y1,x0:x1];C[y0:y1,x0:x1]=C[y0:y1,x0:x1]*(1-k[...,None])+np.array(col,np.float32)*(.8+.4*rng.random())*k[...,None];A[y0:y1,x0:x1]=np.maximum(A[y0:y1,x0:x1],k)
def stem(p,ang,L,n=12,bend=.5,up=.25):
    P=[np.array(p,np.float32)];a=ang
    for i in range(n): a+=(rng.random()-.5)*bend*.35-up*np.sin(a)/n;P.append(P[-1]+np.array([np.sin(a),-np.cos(a)])*L/n)
    return P
def broad(name,sets,leafL,nside,tint,step,vary=.22,wood=(38,62,78),lay=2):
    N=S*K;C=np.zeros((N,N,3),np.float32);A=np.zeros((N,N),np.float32);sp=[s for n in sets for s in sprites(n)]
    for lyr in range(lay):
        dark=.60+.40*(lyr+1)/lay;main=stem((N/2,N-2),(rng.random()-.5)*.12,N*(.80+.06*lyr),14,.45,.1);twig(C,A,main,17*(1 if lyr==lay-1 else .6),6,wood);T=[]
        for i in range(nside):
            t=.16+.80*(i+.5*rng.random())/nside;p=main[min(int(t*14),13)];sd=1 if i%2 else -1;T.append((p,sd*(.72+.45*rng.random()-.28*t),N*(.44-.24*t)*(.85+.3*rng.random())))
        T.append((main[-1],(rng.random()-.5)*.3,N*.07));L=[]
        for p,a,l in T:
            w=stem(p,a,l,9,.7,.35);twig(C,A,w,8,4,wood);n=max(3,int(l/(step*K)));sd=1
            for j in range(n):
                f=(j+.7)/n*8.99;q=w[int(f)]*(1-f%1)+w[min(int(f)+1,9)]*(f%1);d=w[min(int(f)+1,9)]-w[int(f)];b=np.arctan2(d[0],-d[1]);sd=-sd;L.append((q,b+sd*(.75+.55*rng.random()),1))
            d=w[-1]-w[-2];L.append((w[-1],np.arctan2(d[0],-d[1]),1.12))
        rng.shuffle(L)
        for q,b,s in L: put(C,A,sp[rng.integers(len(sp))],.5,q,b,leafL*K*s*(.72+.5*rng.random()),.55+.45*rng.random(),dark*(1-vary+2*vary*rng.random()),np.array(tint)*(1+(rng.random(3)-.5)*.14),'v')
    save(name,C,A)
def fir(name,tint):
    # a flat spray: a stem, slender side twigs with air between them, and smaller ones on those
    N=S*K;C=np.zeros((N,N,3),np.float32);A=np.zeros((N,N),np.float32);sp=sprites('LeafSet019',20000)
    main=stem((N/2,N-2),0,N*.86,14,.20,.1);twig(C,A,main,17,6,(40,58,74));n=12;J=[]
    for i in range(n):
        t=.05+.88*i/n
        for sd in (1,-1):
            f=min((t+.03*sd)*14,12.99);p=main[int(f)]*(1-f%1)+main[int(f)+1]*(f%1);L=N*(.43*(1-t)**.75+.06)*(.86+.28*rng.random());a=sd*(1.18-.50*t+.16*(rng.random()-.5));J.append((p,a,L,.7+.45*rng.random()))
    rng.shuffle(J)
    for p,a,L,b in J:
        w=stem(p,a,L*.86,7,.25,.12);twig(C,A,w,7,3,(44,66,80));d0=1
        for j in range(5):
            f=.9+j*1.12;q=w[int(f)]*(1-f%1)+w[int(f)+1]*(f%1)
            for sd in (1,-1): put(C,A,sp[rng.integers(3)],.5,q,a+sd*(.86+.2*rng.random()),L*(.36-.055*j)*(.8+.4*rng.random()),(.52+.2*rng.random())*(1 if rng.random()<.5 else -1),b*(.78+.4*rng.random()),np.array(tint)*(1+(rng.random(3)-.5)*.14),'h',.30)
        put(C,A,sp[rng.integers(3)],.5,w[5],a,L*.36,.6,b,tint,'h',.25)
    put(C,A,sp[0],.5,main[-3],0,N*.20,.6,1.,tint,'h',.2)
    save(name,C,A)
def save(name,C,A):
    a=cv2.resize(A,(S,S),interpolation=cv2.INTER_AREA);c=cv2.resize(C*1.,(S,S),interpolation=cv2.INTER_AREA);w=np.maximum(cv2.resize(A,(S,S),interpolation=cv2.INTER_AREA),1e-3)[...,None];c=np.where(a[...,None]>.004,c/w,0)
    # colour runs on under the clear parts, so that smaller copies of the picture have no dark rims
    m=(a>.5).astype(np.float32);acc=c*m[...,None];wt=m.copy();f=c.copy();done=m>0
    for r in (3,7,17,45,130):
        b=cv2.GaussianBlur(acc,(0,0),r);bw=cv2.GaussianBlur(wt,(0,0),r);g=b/np.maximum(bw,1e-4)[...,None];n=(~done)&(bw>.004);f[n]=g[n];done|=n
    f[~done]=(acc.sum((0,1))/wt.sum());o=np.dstack([np.clip(f,0,255),a*255]).astype(np.uint8)
    lin=lambda c:np.where(c<=.04045,c/12.92,((c+.055)/1.055)**2.4);print(name,'cover %.2f'%(a>.42).mean(),'mean linear rgb',lin(f[a>.5][:,::-1]/255.).mean(0).round(3))
    O='assets/';cv2.imwrite(O+name+'.webp',o,[cv2.IMWRITE_WEBP_QUALITY,72]);s=cv2.resize(o,(512,512),interpolation=cv2.INTER_AREA);cv2.imwrite(O+name+'_s.webp',s,[cv2.IMWRITE_WEBP_QUALITY,74])
W=sys.argv[1:] or ['ash','oak','pine','aspen']
if 'ash' in W: broad('leaf_ash',['LeafSet014','LeafSet024'],68,12,(.86,.90,.88),31)
if 'oak' in W: broad('leaf_oak',['LeafSet016'],74,12,(.92,.92,.94),33)
if 'aspen' in W: broad('leaf_aspen',['LeafSet009'],50,12,(.62,1.02,1.62),27)
if 'pine' in W: fir('leaf_pine',(.92,1.0,1.12))
import os
for n in W: print(n,os.path.getsize(f'assets/leaf_{n}.webp')//1024,'KB',os.path.getsize(f'assets/leaf_{n}_s.webp')//1024,'KB')
