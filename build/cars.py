import numpy as np,json
from scipy.interpolate import PchipInterpolator as PC
class Mesh:
    def __init__(s): s.m={}
    def add(s,mat,v,f,uv=None,ang=35,mirror=False):
        v=np.asarray(v,float);f=np.asarray(f,int).reshape(-1,3);uv=np.zeros((len(v),2)) if uv is None else np.asarray(uv,float)
        t=v[f];n=np.cross(t[:,1]-t[:,0],t[:,2]-t[:,0]);A=np.linalg.norm(n,axis=1);k=A>1e-10;f=f[k];n=n[k]/A[k,None];A=A[k]
        key=np.unique(np.round(v,5),axis=0,return_inverse=True)[1].reshape(-1);adj={}
        for i,t in enumerate(f):
            for c in t: adj.setdefault(key[c],[]).append(i)
        ca=np.cos(np.radians(ang));P=[];N=[];U=[]
        for i,t in enumerate(f):
            for c in t:
                a=np.array(adj[key[c]]);w=n[a]@n[i]>ca;q=(n[a[w]]*A[a[w],None]).sum(0);P.append(v[c]);N.append(q/np.linalg.norm(q));U.append(uv[c])
        P,N,U=map(np.array,(P,N,U));s.m.setdefault(mat,[]).append((P,N,U))
        if mirror:
            M=np.array([-1,1,1]);r=np.arange(len(P)).reshape(-1,3)[:,::-1].reshape(-1);s.m[mat].append((P[r]*M,N[r]*M,U[r]))
    def box(s,mat,c,h,rx=0,ry=0,rz=0,mirror=False,taper=(1,1)):
        if LOW==2 and (sorted(h)[1]<.045 or max(h)<.10) and mat not in('ledF','ledR','barR','barB','lampW'): return
        x=np.array([[a,b,d] for a in(-1,1) for b in(-1,1) for d in(-1,1)],float);x[:,0]*=np.where(x[:,1]>0,taper[0],1);x[:,2]*=np.where(x[:,1]>0,taper[1],1);x*=h
        s.add(mat,rot(x,rx,ry,rz)+c,[0,1,3,0,3,2,4,6,7,4,7,5,0,4,5,0,5,1,2,3,7,2,7,6,0,2,6,0,6,4,1,5,7,1,7,3],mirror=mirror)
    def lathe(s,mat,prof,n=32,axis='x',c=(0,0,0),mirror=False,ang=35,rx=0,ry=0):
        if LOW==2 and max(abs(r) for h,r in prof)<.12: return
        if LOW: n=max(6,int(n*.38)) if LOW<2 else 9 if len(prof)<12 else 8
        if LOW==2 and len(prof)>5: prof=[prof[int(round(k*(len(prof)-1)/4))] for k in range(5)]
        prof=np.array(prof,float);a=np.linspace(0,2*np.pi,n+1);v=[];uv=[]
        for i,t in enumerate(a):
            for j,(h,r) in enumerate(prof): v.append((h,r*np.cos(t),r*np.sin(t)) if axis=='x' else (r*np.cos(t),r*np.sin(t),h) if axis=='z' else (r*np.sin(t),h,r*np.cos(t)));uv.append((i/n,j/max(1,len(prof)-1)))
        k=len(prof);f=[]
        for i in range(n):
            for j in range(k-1): q=i*k+j;f+=[(q,q+k,q+1),(q+1,q+k,q+k+1)]
        s.add(mat,rot(np.array(v),rx,ry)+c,f,uv,ang,mirror)
    def plate(s,mat,poly,y0,y1): # polygon in (x,z) for x>=0, mirrored
        full=poly+[(-x,z) for x,z in reversed(poly)];n=len(full);c=np.mean(full,0);v=[(x,y0,z) for x,z in full]+[(x,y1,z) for x,z in full]+[(c[0],y0,c[1]),(c[0],y1,c[1])];f=[]
        for i in range(n): j=(i+1)%n;f+=[(i,n+i,j),(j,n+i,n+j),(2*n,i,j),(2*n+1,n+j,n+i)]
        s.add(mat,v,f,None,30);s.add(mat,v,[t[::-1] for t in f],None,30)
    def prism(s,mat,poly,x0,x1,mirror=False,ang=35): # polygon in (z,y), extruded along x
        n=len(poly);v=[(x0,y,z) for z,y in poly]+[(x1,y,z) for z,y in poly];f=[]
        for i in range(1,n-1): f+=[(0,i,i+1),(n,n+i+1,n+i)]
        for i in range(n): j=(i+1)%n;f+=[(i,n+i,n+j),(i,n+j,j)]
        a=sum(poly[i][0]*poly[(i+1)%n][1]-poly[(i+1)%n][0]*poly[i][1] for i in range(n))
        if (a>0)!=(x1>x0): f=[t[::-1] for t in f]
        if x1<x0: pass
        s.add(mat,v,[t[::-1] for t in f],None,ang,mirror)
def rot(x,rx=0,ry=0,rz=0):
    for a,(i,j) in ((rx,(1,2)),(ry,(2,0)),(rz,(0,1))):
        if a: c,n=np.cos(a),np.sin(a);x=x.copy();u,w=x[:,i].copy(),x[:,j].copy();x[:,i]=c*u-n*w;x[:,j]=n*u+c*w
    return x
LOW=False;SNAP=[]
def snap(zs): # few stations: move the nearest ones to where windows begin and end
    if not LOW: return zs
    zs=zs.copy();used={0,len(zs)-1}
    for s in SNAP:
        if not zs[0]+.03<s<zs[-1]-.03: continue
        i=min((k for k in range(len(zs)) if k not in used),key=lambda k:abs(zs[k]-s));zs[i]=s;used.add(i)
    return np.sort(zs)
def body(M,K,ns,seg,crease,wheels,mats,capf,capr):
    if LOW: ns,seg=(16,[1,1,1,1,1,1,1]) if LOW==2 else (40,[1,1,2,2,2,2,2]);seg=seg[:5]+([[0,.11,.89],[0,.11]] if LOW==2 else [[0,.11,.5,.89],[0,.11,.5]]) # the pillars stay
    z0=min(K[1]);z1=max(K[1]);zs=np.linspace(z0,z1,ns);zs=snap(zs);I=[]
    for k in K: zk=sorted(k);I.append([PC(zk,[k[z][i] for z in zk])(zs) for i in (0,1)])
    P=np.array(I).transpose(2,0,1) # station,point,(x,y)
    nP=P.shape[1];rows=[];T=[]
    for i in range(nP-1):
        a,b=P[:,i],P[:,i+1];ta=(b-a) if (i==0 or i in crease) else (b-P[:,i-1])*.5*np.minimum(1,2*np.linalg.norm(b-a,axis=1)/(np.linalg.norm(b-P[:,i-1],axis=1)+1e-6))[:,None]
        tb=(b-a) if (i+1==nP-1 or i+1 in crease) else (P[:,i+2]-a)*.5*np.minimum(1,2*np.linalg.norm(b-a,axis=1)/(np.linalg.norm(P[:,i+2]-a,axis=1)+1e-6))[:,None]
        if i+1==nP-1: tb=np.stack([b[:,0]-a[:,0],0*b[:,0]],1)
        for t in (seg[i] if isinstance(seg[i],list) else [s/seg[i] for s in range(seg[i])]):
            h=(2*t**3-3*t*t+1,t**3-2*t*t+t,-2*t**3+3*t*t,t**3-t*t);rows.append(h[0]*a+h[1]*ta+h[2]*b+h[3]*tb);T.append(i+t)
    rows.append(P[:,-1]);T.append(nP-1.);G=np.array(rows).transpose(1,0,2);nt=len(T);T=np.array(T)
    V=np.stack([G[...,0],G[...,1],np.repeat(zs[:,None],nt,1)],-1);V[:,0,0]=0;V[:,-1,0]=0
    U=np.stack([np.repeat(((zs-z0)/(z1-z0))[:,None],nt,1),np.repeat((T/(nP-1))[None],ns,0)],-1)
    v=V.reshape(-1,3).copy();uv=U.reshape(-1,2);ins=np.zeros(len(v),bool)
    for wz,wy,R,xi in wheels: ins|=((v[:,2]-wz)**2+(v[:,1]-wy)**2<R*R)&(v[:,0]>xi)&(np.repeat(T[None],ns,0).reshape(-1)<4.2)
    vo=v.copy()
    for wz,wy,R,xi in wheels:
        d=v[:,[2,1]]-[wz,wy];r=np.linalg.norm(d,axis=1);w=ins&(r<R)&(r>1e-6)&(abs(d[:,0])<R);s=(R/np.maximum(r,1e-6))[:,None];q=d*s+[wz,wy];v[w,2]=q[w,0];v[w,1]=q[w,1]
    F={}
    for i in range(ns-1):
        zc=(zs[i]+zs[i+1])/2
        for j in range(nt-1):
            q=[i*nt+j,i*nt+j+1,(i+1)*nt+j+1,(i+1)*nt+j]
            if ins[q].all(): continue
            F.setdefault(mats(zc,(T[j]+T[j+1])/2),[]).extend([(q[0],q[1],q[2]),(q[0],q[2],q[3])])
    # one smoothing pass for the painted shell, so neighbouring materials share normals
    for m,f in F.items(): M.add(m,v,f,uv,28,True)
    for st,mat,fl in ((ns-1,capf,0),(0,capr,1)):
        ring=V[st];c=len(ring);ct=ring.mean(0);ct[0]=0;vv=np.vstack([ring,ct]);ff=[(j,j+1,c) for j in range(c-1)];ff=[t[::-1] for t in ff] if fl else ff;M.add(mat,vv,ff,None,35,True)
    for wz,wy,R,xi in wheels:
        a=np.linspace(-.35,np.pi+.35,29);xo=np.interp(wz,zs,P[:,3,0])-.012;vv=[];ff=[]
        for t in a: vv+=[(xi,wy+R*np.sin(t),wz+R*np.cos(t)),(xo,wy+R*np.sin(t),wz+R*np.cos(t))]
        for q in range(len(vv)):
            X,Y,Zz=vv[q];i=np.abs(zs-Zz).argmin();top=V[i,T>=4];Y2=np.interp(X,top[::-1,0],top[::-1,1])-.02;vv[q]=(X,min(Y,Y2),Zz)
        for i in range(28): ff+=[(2*i,2*i+2,2*i+1),(2*i+1,2*i+2,2*i+3)]
        vv+= [(xi,wy,wz)];ff+=[(2*i,58,2*i+2) for i in range(28)];M.add('well',vv,ff+[t[::-1] for t in ff],None,35,True)
    return zs,V,T
def on(V,zs,T,z,t): i=np.abs(zs-z).argmin();j=np.abs(T-t).argmin();return V[i,j]
def strip(M,mat,V,zs,T,za,zb,ta,tb,off,mirror=True):
    i0,i1=np.abs(zs-za).argmin(),np.abs(zs-zb).argmin();j0,j1=np.abs(T-ta).argmin(),np.abs(T-tb).argmin();i1=max(i1,i0+1);j1=max(j1,j0+1);S=V[i0:i1+1,j0:j1+1];d=np.gradient(V,axis=0),np.gradient(V,axis=1);N=np.cross(d[1],d[0]);N/=np.linalg.norm(N,axis=-1,keepdims=True)+1e-9;N=N[i0:i1+1,j0:j1+1]
    if N[...,1].mean()<0 and ta>4 : N=-N
    if ta<=4 and N[...,0].mean()<0: N=-N
    a,b=S.shape[:2];v=(S+N*off).reshape(-1,3);f=[]
    for i in range(a-1):
        for j in range(b-1): q=i*b+j;f+=[(q,q+1,q+b+1),(q,q+b+1,q+b)]
    M.add(mat,v,f,None,40,mirror)
def wheel(R,w,rim,spokes,style):
    M=Mesh();h=w/2;r=rim
    M.lathe('rubber',[(-h*.80,r-.004),(-h*.98,r+.02),(-h,(r+R)/2),(-h*.93,R-.022),(-h*.80,R-.004),(-h*.4,R),(h*.4,R),(h*.80,R-.004),(h*.93,R-.022),(h,(r+R)/2),(h*.98,r+.02),(h*.80,r-.004)],56,ang=42)
    M.lathe('rim',[(h*.80,r+.004),(h*.86,r-.004),(h*.80,r-.018),(h*.55,r-.030),(-h*.7,r-.032),(-h*.8,r)],56,ang=30)
    for i in range(spokes):
        a=2*np.pi*i/spokes
        for da in ((-.085,.085) if style=='twin' else (0,)):
            wd=(.017 if style=='twin' else .030);x0,x1=h*.62,h*.74;v=[]
            for rr,ww,xx in ((.045,wd*1.5,h*.66),(r*.55,wd*.9,h*.62),(r-.012,wd*1.1,h*.76)):
                aa=a+da*(rr/(r));t=np.array([np.cos(aa),np.sin(aa)]);n=np.array([-t[1],t[0]])
                for sx,sn in ((-.028,-1),(-.028,1),(0,.7),(0,-.7)): q=t*rr+n*ww*sn;v.append((xx+sx,q[0],q[1]))
            f=[]
            for k in (0,4):
                for j in range(4): j2=(j+1)%4;f+=[(k+j,k+j2,k+4+j2),(k+j,k+4+j2,k+4+j)]
            M.add('rim',v,[t[::-1] for t in f],None,30)
    M.lathe('rim',[(h*.45,.075),(h*.70,.07),(h*.74,.045)],24);M.lathe('accent',[(h*.74,.046),(h*.80,.030),(h*.80,.0)],6 if style=='twin' else 20)
    M.lathe('disc',[(-.012,.0),(-.012,r*.80),(.012,r*.80),(.012,.0)],40);return M
def flat(k): return k
def hyper():
    M=Mesh();W=[(1.36,.345,.395,.56),(-1.36,.36,.42,.54)]
    K=[None]*8
    K[1]={-2.36:(.70,.42),-2.0:(.80,.26),-1.36:(.90,.14),-.7:(.90,.11),0:(.92,.11),.7:(.90,.11),1.36:(.88,.12),1.9:(.82,.13),2.25:(.62,.14),2.40:(.40,.16)}
    K[0]={z:(0,y) for z,(x,y) in K[1].items()}
    K[2]={-2.36:(.80,.50),-2.0:(.92,.40),-1.36:(.985,.30),-.7:(.95,.26),0:(.93,.25),.7:(.90,.26),1.36:(.97,.30),1.9:(.92,.30),2.25:(.72,.27),2.40:(.50,.26)}
    K[3]={-2.36:(.86,.62),-2.0:(.96,.60),-1.36:(1.01,.58),-.7:(.92,.52),0:(.845,.47),.7:(.86,.48),1.36:(.99,.60),1.9:(.93,.49),2.25:(.75,.39),2.40:(.52,.345)}
    K[4]={-2.36:(.84,.78),-2.0:(.92,.83),-1.36:(.93,.86),-.7:(.88,.76),0:(.87,.675),.7:(.85,.67),1.0:(.885,.785),1.36:(.895,.845),1.62:(.875,.77),1.9:(.83,.625),2.25:(.67,.465),2.40:(.48,.40)}
    K[5]={-2.36:(.74,.79),-2.0:(.74,.82),-1.36:(.68,.82),-.7:(.70,.80),0:(.73,.745),.7:(.72,.70),1.36:(.66,.70),1.9:(.58,.545),2.25:(.48,.45),2.40:(.34,.402)}
    K[6]={-2.36:(.42,.79),-2.0:(.38,.84),-1.36:(.34,.94),-.7:(.40,1.055),0:(.47,1.09),.45:(.49,1.035),.7:(.52,.95),1.15:(.50,.72),1.36:(.42,.645),1.9:(.36,.55),2.25:(.30,.462),2.40:(.2,.408)}
    K[7]={-2.36:(0,.80),-2.0:(0,.86),-1.36:(0,.97),-.7:(0,1.085),0:(0,1.125),.45:(0,1.075),.7:(0,.99),1.15:(0,.755),1.36:(0,.675),1.9:(0,.575),2.25:(0,.475),2.40:(0,.412)}
    def mats(z,t):
        if t<2: return 'carbon'
        if 5.12<t<5.88 and -.62<z<.92: return 'glass'
        if t>6.12 and .16<z<1.12: return 'glass'
        if t>6.2 and -1.62<z<-.62: return 'louver'
        if 2<t<3.4 and -.98<z<-.62: return 'carbon'
        if t<3 and z>2.02: return 'carbon'
        return 'paint'
    SNAP[:]=[.16,1.12,-.62,.92,-1.62];zs,V,T=body(M,K,150,[3,3,6,6,5,8,8],{1,2,4,5},W,mats,'carbon','paint')
    strip(M,'ledF',V,zs,T,1.86,2.30,3.92,4.06,.006);strip(M,'lampglass',V,zs,T,1.80,2.27,4.05,4.75,.004);strip(M,'ledF',V,zs,T,1.96,2.20,4.35,4.55,.009)
    strip(M,'accent',V,zs,T,-1.0,.95,1.9,2.08,.004)
    # nose splitter, skirts, diffuser, fins
    M.plate('carbon',[(.45,2.47),(.78,2.30),(.93,1.98),(.93,1.72)],.112,.130);M.plate('accent',[(.455,2.482),(.79,2.31),(.79,2.29),(.45,2.462)],.117,.126);M.prism('carbon',[(2.44,.13),(2.36,.26),(2.2,.26),(2.2,.13)],-.006,.006);M.prism('carbon',[(2.42,.13),(2.33,.25),(2.2,.25),(2.2,.13)],.30,.312,mirror=True)
    M.box('carbon',(.955,.135,-.02),(.035,.018,.86),mirror=True)
    for x in (.12,.34,.56): M.prism('carbon',[(-1.92,.13),(-2.40,.20),(-2.40,.44),(-2.05,.30)],x-.008,x+.008,mirror=True)
    M.box('carbon',(0,.585,-2.372),(.46,.075,.012));M.box('ledR',(0,.715,-2.375),(.80,.012,.010));M.box('ledR',(.80,.64,-2.352),(.012,.085,.012),mirror=True);M.box('carbon',(0,.40,-2.36),(.62,.05,.02))
    M.lathe('chrome',[(-2.36,.053),(-2.44,.053),(-2.44,.066),(-2.30,.066)],24,'z',(.10,.565,0),True);M.lathe('hot',[(-2.41,0),(-2.41,.054)],24,'z',(.10,.565,0),True);M.lathe('hot',[(-2.41,.054),(-2.41,0)],24,'z',(.10,.565,0),True)
    M.prism('paint',[(-1.62,.90),(-2.46,1.10),(-2.52,1.10),(-2.40,.76),(-1.70,.80)],.765,.785,mirror=True) # low twin tail fins
    M.prism('carbon',[(-.45,1.10),(-1.30,1.19),(-1.62,1.17),(-1.70,.88),(-.9,1.02)],-.009,.009) # spine
    M.prism('carbon',[(-2.18,.90),(-2.24,.925),(-2.46,.965),(-2.45,.945)],-.77,.77)
    M.box('carbon',(0,1.135,-.42),(.17,.035,.20),taper=(.8,.7));M.box('well',(0,1.138,-.215),(.13,.022,.01))
    for z in np.linspace(-1.5,-.75,6): y=np.interp(z,zs,V[:,-1,1]);M.box('carbon',(0,y+.004,z),(.31,.006,.035),rx=-.28)
    M.box('paint',(.94,.86,.56),(.075,.035,.05),mirror=True,taper=(.85,.7));M.box('carbon',(.84,.80,.58),(.07,.009,.02),rz=.5,mirror=True);M.box('mirror',(.94,.862,.508),(.062,.026,.004),mirror=True)
    M.prism('well',[(1.62,.62),(1.42,.70),(1.42,.704),(1.62,.625)],.70,.86,mirror=True)
    inside(M,.36,.98,.2,.5);return M,dict(wb=[1.36,-1.36],R=[.345,.36],track=[.845,.84],w=[.25,.32])
def inside(M,x,y,z,dash):
    M.box('inside',(0,.32,-.1),(.70,.03,.95));M.box('inside',(0,.62,dash+.12),(.66,.10,.16))
    for s in (1,-1): M.box('inside',(s*x,.42,z-.35),(.21,.09,.25));M.box('inside',(s*x,.68,z-.66),(.20,.24,.06),rx=-.32);M.box('inside',(s*x,.90,z-.76),(.10,.06,.04),rx=-.32)
    M.lathe('inside',[(-.012,.16),(0,.178),(.012,.16)],20,'z',(-x,.70,dash-.10),rx=.4)
def retro():
    M=Mesh();W=[(1.30,.33,.385,.50),(-1.30,.335,.39,.50)];K=[None]*8
    K[1]={-2.25:(.74,.34),-1.9:(.80,.26),-1.3:(.84,.19),0:(.84,.17),1.3:(.83,.19),1.9:(.80,.22),2.2:(.74,.26),2.28:(.70,.30)};K[0]={z:(0,y) for z,(x,y) in K[1].items()}
    K[2]={-2.25:(.80,.42),-1.9:(.86,.38),-1.3:(.925,.34),-.6:(.88,.31),0:(.87,.30),.6:(.875,.31),1.3:(.915,.34),1.9:(.85,.36),2.2:(.79,.36),2.28:(.75,.37)}
    K[3]={-2.25:(.82,.60),-1.9:(.87,.60),-1.3:(.945,.62),-.6:(.895,.58),0:(.885,.56),.6:(.885,.56),1.3:(.93,.60),1.9:(.86,.55),2.2:(.80,.52),2.28:(.76,.50)}
    K[4]={-2.25:(.78,.80),-1.9:(.83,.85),-1.3:(.875,.885),-.5:(.855,.835),0:(.85,.815),.6:(.845,.805),1.3:(.855,.815),1.9:(.80,.745),2.2:(.75,.675),2.28:(.71,.63)}
    K[5]={-2.25:(.72,.835),-1.9:(.72,.885),-1.3:(.72,.91),-.5:(.74,.88),0:(.755,.86),.75:(.755,.845),1.3:(.70,.83),1.9:(.66,.765),2.2:(.62,.69),2.28:(.58,.638)}
    K[6]={-2.25:(.50,.86),-1.9:(.52,.94),-1.3:(.53,1.10),-.7:(.545,1.215),-.1:(.56,1.245),.22:(.565,1.20),.5:(.58,1.065),.85:(.60,.87),1.3:(.45,.85),1.9:(.42,.785),2.2:(.4,.70),2.28:(.38,.642)}
    K[7]={-2.25:(0,.87),-1.9:(0,.96),-1.3:(0,1.13),-.7:(0,1.25),-.1:(0,1.28),.22:(0,1.24),.5:(0,1.10),.85:(0,.90),1.3:(0,.89),1.9:(0,.815),2.2:(0,.715),2.28:(0,.65)}
    def mats(z,t):
        if t<1: return 'carbon'
        if t<2 and abs(z)<.95: return 'carbon'
        if 5.12<t<5.86 and (-.42<z<.76 or -1.02<z<-.50): return 'glass'
        if t>6.14 and (.20<z<.84 or -1.66<z<-.72): return 'glass'
        return 'paint'
    SNAP[:]=[.20,.84,-1.66,-.72,-.46,.76];zs,V,T=body(M,K,150,[3,3,6,6,5,8,8],{1,2,4,5},W,mats,'carbon','paint');M.box('carbon',(0,.655,-2.252),(.76,.10,.008))
    for x,y,r in ((.60,.515,.092),(.385,.515,.078)):
        M.lathe('chrome',[(2.27,r+.016),(2.325,r+.016),(2.325,r),(2.29,r-.002)],32,'z',(x,y,0),True);M.lathe('lampW',[(2.285,r),(2.315,r*.75),(2.328,r*.4),(2.332,0)],28,'z',(x,y,0),True,ang=60);M.lathe('lampW',[(2.332,0),(2.328,r*.4),(2.315,r*.75),(2.285,r)],28,'z',(x,y,0),True,ang=60);M.lathe('chrome',[(2.325,r),(2.325,r+.016),(2.27,r+.016)],32,'z',(x,y,0),True)
    for y in (.45,.49,.53,.57): M.box('chrome',(0,y,2.292),(.27,.004,.006))
    M.box('chrome',(0,.375,2.335),(.79,.028,.03),taper=(.99,.8));M.box('carbon',(0,.265,2.30),(.70,.055,.05),taper=(1.03,1));M.box('lampO',(.64,.375,2.368),(.075,.016,.006),mirror=True)
    M.plate('carbon',[(.60,2.40),(.76,2.30),(.80,1.8)],.195,.212)
    M.box('chrome',(0,.44,-2.30),(.80,.028,.03));M.box('carbon',(0,.32,-2.27),(.70,.07,.04))
    for x in (.30,.48,.66): M.lathe('chrome',[(-2.29,.062),(-2.29,.075),(-2.265,.075)],28,'z',(x,.655,0),True);M.lathe('ledR',[(-2.262,.063),(-2.285,.045),(-2.292,0)],28,'z',(x,.655,0),True,ang=60);M.lathe('ledR',[(-2.292,0),(-2.285,.045),(-2.262,.063)],28,'z',(x,.655,0),True,ang=60)
    for x in (.40,.52): M.lathe('chrome',[(-2.30,.034),(-2.36,.034),(-2.36,.044),(-2.1,.044)],20,'z',(x,.24,0),True);M.lathe('hot',[(-2.34,.036),(-2.34,0)],16,'z',(x,.24,0),True);M.lathe('hot',[(-2.34,0),(-2.34,.036)],16,'z',(x,.24,0),True)
    M.prism('paint',[(-1.98,.93),(-2.36,1.045),(-2.38,1.03),(-2.25,.84),(-2.05,.88)],-.70,.70) # ducktail
    M.box('paint',(0,.905,1.42),(.20,.034,.30),taper=(.86,.86));M.box('well',(0,.912,1.722),(.16,.018,.012))
    M.lathe('chrome',[(.60,.012),(.60,.052),(.66,.058),(.70,.03),(.705,0)],20,'z',(.905,.93,0),True);M.box('chrome',(.86,.885,.65),(.045,.008,.012),rz=.7,mirror=True);M.lathe('mirror',[(.598,0),(.598,.05)],20,'z',(.905,.93,0),True);M.lathe('mirror',[(.598,.05),(.598,0)],20,'z',(.905,.93,0),True)
    strip(M,'chrome',V,zs,T,-1.02,.78,4.96,5.10,.005);M.box('chrome',(.878,.735,-.32),(.008,.009,.06),mirror=True)
    inside(M,.36,1.0,.1,.45);return M,dict(wb=[1.30,-1.30],R=[.33,.335],track=[.79,.79],w=[.225,.265])

def auto(M,L,W,H,gc,hood,belt,deck,nose,cowl,wst,rfr,rgb,wb,R,ww,side,pill,o={}):
    """A road car from a dozen dimensions. z runs forward; side=(rear,front) of the side glass; pill=pillar centres."""
    z0,z1=-L/2,L/2;wf,wr=wb;h=W/2;K=[None]*8;mid=(gc+belt)/2+.04;rx=o.get('rx',.66);Z=[z0,wr-.42,wr,0,wf,wf+.42,z1]
    mk=lambda xs,ys:{z:(h*x,y) for z,x,y in zip(Z,xs,ys)}
    K[1]=mk([.80,.91,.95,.95,.94,.88,.76],[gc+.16,gc+.05,gc,gc,gc,gc+.03,gc+.10]);K[0]={z:(0,y) for z,(x,y) in K[1].items()}
    K[2]=mk([.88,.955,.99,.97,.985,.94,.82],[gc+.26,gc+.17,gc+.13,gc+.11,gc+.13,gc+.16,gc+.20])
    K[3]=mk([.90,.975,1.0,.975,1.0,.955,.85],[mid]*4+[mid+.01,mid-.02,min(mid,(gc+nose)/2+.08)])
    K[4]=mk([.87,.935,.955,.945,.95,.905,.80],[deck-.05,(deck+belt)/2-.05,belt-.05,belt-.05,hood-.045,hood-.075,nose-.05])
    K[5]=mk([.79,.85,.865,.875,.82,.76,.66],[deck,(deck+belt)/2+.0,belt,belt,hood+.002,hood-.03,nose])
    c=o.get('crown',.045);T={z0:deck+.005,rgb:deck+.02,rfr:H-.05,(rfr+wst)/2:H-.012,wst:H-.055,cowl:hood+.035,wf:hood+.015,z1:nose+.004}
    if rgb<=z0+.06: T={z0:o.get('tail',H-.5),z0+.10:H-.12,rfr:H-.045,(rfr+wst)/2:H-.012,wst:H-.055,cowl:hood+.035,max(wf,cowl+.2):hood+.01,z1:nose+.004}
    X={};
    for z,y in T.items():
        f=np.clip((y-hood)/(H-hood),0,1);X[z]=(h*(rx*f+(1-f)*(.70 if z>0 else .72)) if z<z1-.01 else h*.5,y)
    K[6]=X;K[7]={z:(0,y+c*(1 if y>hood+.1 else .6)) for z,(x,y) in X.items()}
    def mats(z,t):
        if t<1: return 'carbon'
        if t<1.99 and abs(z)<(wf-R): return 'carbon'
        if 5.12<t<5.88 and side[0]<z<side[1] and not any(abs(z-p)<.05 for p in pill): return 'glass'
        if t>6.14 and wst+.03<z<cowl-.05: return 'glass'
        if t>6.14 and rgb+(.12 if rgb>z0+.06 else .14)<z<rfr-.04: return 'glass'
        if o.get('bed') is not None and t>5.05 and z<o['bed']: return 'carbon'
        return 'paint'
    A=R+.055;zs,V,T2=body(M,K,120,[3,3,5,5,4,7,7],{1,2,4,5},[(wf,R,A,h*.60),(wr,R,A,h*.60)],mats,'paint','paint')
    fl=o.get('lamp',(3.35,4.35));strip(M,'lampW',V,zs,T2,z1-.30,z1-.03,fl[0],fl[1],.006);strip(M,'ledR',V,zs,T2,z0+.0,z0+.16,3.2,4.7,.006)
    y0=gc+.12;gy=nose-.17;gh=(nose-gc)*.11;gw=h*o.get('gw',.46);M.box('carbon',(0,gy,z1+.002),(gw,gh,.02))
    for k in range(4): M.box('chrome',(0,gy-gh+gh*2*(k+.5)/4,z1+.021),(gw*.97,.006,.006))
    for sg in (1,-1): M.box('chrome',(0,gy+sg*gh,z1+.02),(gw,.011,.012));M.box('chrome',(sg*gw,gy,z1+.02),(.011,gh,.012))
    M.box('carbon',(0,gc+.13,z1-.01),(h*.62,.05,.05),taper=(.97,.9));M.box('lampO',(h*.60,gc+.22,z1-.02),(.07,.018,.03),mirror=True);M.box('plate',(0,gc+.24,z1+.008),(.26,.058,.012))
    M.box('paint',(0,gc+.24,z0+.02),(h*.86,.085,.09),taper=(.99,.8));M.box('plate',(0,(deck+gc)/2+.12,z0-.005),(.26,.058,.012));M.box('ledR',(h*.72,(deck+gc)/2+.14,z0+.002),(h*.13,.075,.02),mirror=True);M.box('lampO',(h*.72,(deck+gc)/2+.02,z0+.002),(h*.13,.026,.02),mirror=True)
    M.box('paint',(h+.09,belt+.07,side[1]-.12),(.10,.065,.055),mirror=True,taper=(.9,.8));M.box('carbon',(h+.0,belt+.015,side[1]-.10),(.085,.018,.035),mirror=True);M.box('mirror',(h+.09,belt+.07,side[1]-.178),(.085,.05,.004),mirror=True);M.lathe('chrome',[(z0-.05,.03),(z0-.05,.038),(z0+.2,.038)],14,'z',(h*.62,gc+.08,0),True)
    dz=[side[1]-.10]+list(pill);
    for z in dz[:-1] if len(dz)>1 else dz: M.box('chrome',(h*.955,belt-.14,z-.92 if z-.92>side[0]-.4 else z-.3),(.012,.014,.075),mirror=True)
    s=cowl-.62;M.box('inside',(0,belt-.12,cowl-.30),(h*.72,.10,.20));M.box('inside',(0,gc+.2,0),(h*.8,.04,(side[1]-side[0])/2))
    for sg in (1,-1): M.box('inside',(sg*.37,gc+.42,s-.38),(.23,.10,.25));M.box('inside',(sg*.37,gc+.72,s-.68),(.22,.28,.06),rx=-.22);M.box('inside',(sg*.37,gc+1.06,s-.76),(.11,.08,.04),rx=-.22)
    if side[0]<-.8: M.box('inside',(0,gc+.42,s-1.28),(.62,.10,.25));M.box('inside',(0,gc+.72,s-1.56),(.62,.28,.06),rx=-.22)
    M.lathe('inside',[(-.012,.165),(0,.182),(.012,.165)],16,'z',(-.37,belt+.02,cowl-.52),rx=.4)
    return dict(wb=[wf,wr],R=[R,R],track=[h-ww/2-.012,h-ww/2-.012],w=[ww,ww],L=L,W=W,H=H,seat=[-.37,gc+.55,s-.36],door=[side[1]-.02,*pill,side[0]],cowl=cowl,rgb=rgb,z=[z0,z1],hood=hood,belt=belt,top=H)
def sedan(): M=Mesh();return M,auto(M,4.78,1.86,1.43,.17,.90,.93,.99,.70,.98,.28,-.86,-1.52,(1.42,-1.40),.335,.225,(-1.30,.84),(-.28,))
def taxi(): M,i=sedan();M.box('sign',(0,1.52,-.2),(.32,.09,.12),taper=(.85,.7));return M,i
def police():
    M,i=sedan();M.box('carbon',(0,1.475,-.15),(.62,.022,.13));M.box('barR',(-.33,1.53,-.15),(.27,.045,.11),taper=(.95,.8));M.box('barB',(.33,1.53,-.15),(.27,.045,.11),taper=(.95,.8));M.box('carbon',(0,.45,2.50),(.42,.16,.03));return M,i
def hatch(): M=Mesh();return M,auto(M,3.98,1.75,1.52,.17,.95,.97,1.00,.74,.96,.34,-1.35,-1.99,(1.24,-1.24),.31,.20,(-1.52,.84),(-.20,),dict(tail=1.02,rx=.70))
def suv():
    M=Mesh();i=auto(M,4.88,1.99,1.80,.23,1.08,1.12,1.14,.86,1.06,.42,-1.85,-2.44,(1.46,-1.42),.385,.26,(-2.05,.94),(-.22,-1.18),dict(tail=1.16,rx=.74))
    for x in (.62,-.62): M.box('chrome',(x,1.82,-.7),(.025,.025,1.1))
    return M,i
def pickup():
    M=Mesh();i=auto(M,5.55,2.02,1.88,.29,1.14,1.17,1.17,.92,1.16,.56,-.72,-.98,(1.72,-1.68),.41,.28,(-.82,1.02),(.02,),dict(rx=.74,bed=-1.02));M.box('carbon',(0,1.45,-1.00),(.80,.03,.03))
    for x in (.78,-.78): M.box('carbon',(x,1.30,-1.02),(.035,.17,.04))
    return M,i
def van():
    M=Mesh();i=auto(M,5.4,2.04,2.18,.21,1.16,1.20,1.24,.86,1.74,1.02,-2.3,-2.70,(1.78,-1.62),.36,.235,(.62,1.60),(),dict(tail=1.30,rx=.80));M.box('plate',(1.012,1.45,-1.0),(.006,.30,.95),mirror=True);return M,i
def nyx(): # low neon-lit wedge, flat planes
    M=Mesh();h=.99;Z=[-2.3,-1.9,-1.34,0,1.36,1.85,2.32];mk=lambda xs,ys:{z:(h*x,y) for z,x,y in zip(Z,xs,ys)};K=[None]*8
    K[1]=mk([.78,.90,.94,.95,.94,.90,.80],[.40,.22,.14,.12,.13,.15,.18]);K[0]={z:(0,y) for z,(x,y) in K[1].items()};K[2]=mk([.86,.96,1,.96,.99,.95,.86],[.50,.40,.34,.28,.32,.32,.28]);K[3]=mk([.88,.975,1.01,.93,1.005,.965,.88],[.66,.64,.62,.50,.58,.48,.37])
    K[4]=mk([.84,.90,.93,.90,.93,.88,.80],[.86,.88,.86,.74,.79,.64,.44]);K[5]=mk([.76,.80,.80,.80,.72,.68,.62],[.89,.90,.87,.80,.76,.62,.45]);T={-2.3:.90,-1.7:.96,-.95:1.12,-.15:1.17,.35:1.08,1.30:.79,1.85:.63,2.32:.455};K[6]={z:(h*(.52 if .35>=z>-1.7 else .56),y) for z,y in T.items()};K[7]={z:(0,y+.012) for z,y in T.items()}
    def mats(z,t):
        if t<2: return 'carbon'
        if 5.10<t<5.9 and -.95<z<.95: return 'glass'
        if t>6.10 and .30<z<1.26: return 'glass'
        if t>6.10 and -1.75<z<-.55: return 'louver'
        return 'paint'
    zs,V,T2=body(M,K,120,[3,3,5,5,4,7,7],{1,2,3,4,5,6},[(1.36,.35,.405,.58),(-1.34,.365,.42,.56)],mats,'carbon','carbon')
    strip(M,'neon',V,zs,T2,-1.0,1.0,1.95,2.1,.006);strip(M,'ledF',V,zs,T2,1.55,2.30,3.9,4.1,.007);M.box('ledF',(0,.40,2.325),(.76,.010,.010));M.box('ledR',(0,.76,-2.31),(.82,.014,.012));M.box('ledR',(0,.60,-2.31),(.60,.008,.012));M.box('neon',(0,.115,0),(.80,.008,1.0))
    M.plate('carbon',[(.60,2.42),(.88,2.25),(.95,1.85)],.12,.14);M.prism('carbon',[(-1.95,.94),(-2.45,1.06),(-2.52,1.05),(-2.35,.90)],-.86,.86);M.box('paint',(.97,.90,.62),(.07,.03,.05),mirror=True)
    inside(M,.36,.95,.15,.45);return M,dict(wb=[1.36,-1.34],R=[.35,.365],track=[.845,.84],w=[.25,.30],L=4.62,W=1.98,H=1.18,seat=[-.36,.52,-.1],door=[.9,-.75],cowl=1.3,rgb=-1.7,z=[-2.3,2.32],top=1.18)
def boxy(M,L,W,H,g,R,wf,wr,ww,front):
    h=W/2;M.box('paint',(0,(H+g)/2+.35,front[0]),(h,(H-g)/2-.35,front[1]));return h
def bus():
    M=Mesh();h=1.27;A=[]
    M.box('paint',(0,2.76,0),(h,.36,5.9));M.box('glass',(0,1.92,0),(h-.015,.50,5.88));M.box('paint',(0,1.0,0),(h,.44,5.9));M.box('carbon',(0,.42,0),(h-.04,.15,5.8));M.box('accentB',(0,1.36,0),(h+.004,.05,5.904))
    for z in np.arange(-5.2,5.3,1.3): M.box('carbon',(h-.008,1.92,z),(.02,.50,.045),mirror=True)
    for z in (3.0,-.6): M.box('glass',(-h-.004,1.38,z),(.02,1.0,.62));M.box('carbon',(-h-.008,1.38,z),(.022,1.0,.02))
    M.box('sign',(0,2.70,5.91),(.95,.15,.02));M.box('sign',(-h-.006,2.70,3.9),(.01,.13,.7));M.box('lampW',(.95,.86,5.91),(.18,.10,.02),mirror=True);M.box('ledR',(1.05,1.1,-5.91),(.12,.30,.02),mirror=True);M.box('ac',(0,3.22,-1.5),(.9,.13,1.6));M.box('cabin',(0,2.36,0),(1.0,.02,5.4))
    for z in np.arange(-4.6,3.6,.95):
        for x in (.82,.38,-.82): M.box('seat',(x,1.62,z),(.19,.28,.05))
    for wz in (3.3,-2.9): M.box('well',(0,.62,wz),(h+.003,.42,.60))
    return M,dict(wb=[3.3,-2.9],R=[.47,.47],track=[1.10,1.10],w=[.30,.30],L=11.8,W=2.54,H=3.1,seat=[-.6,1.15,4.6],z=[-5.9,5.9],top=3.1)
def truck():
    M=Mesh();h=1.2;M.box('plate',(0,2.05,-1.05),(1.24,1.25,2.75));M.box('carbon',(0,.62,-1.0),(.5,.12,3.2));M.box('paint',(0,1.24,2.72),(1.05,.46,.78));M.box('paint',(0,2.42,2.45),(1.0,.12,.55),taper=(.94,.8));M.box('glass',(0,2.0,2.62),(1.04,.32,.85),taper=(.95,.72));M.box('paint',(1.0,2.0,2.02),(.06,.34,.24),mirror=True);M.box('carbon',(0,.72,3.50),(1.06,.14,.10));M.box('carbon',(0,1.15,3.505),(.70,.17,.02));M.box('lampW',(.86,1.12,3.505),(.15,.10,.02),mirror=True);M.box('ledR',(1.0,.80,-3.82),(.14,.07,.02),mirror=True);M.box('accentB',(0,1.2,-1.05),(1.245,.05,2.752))
    M.box('paint',(1.28,1.75,3.0),(.06,.2,.09),mirror=True);M.box('inside',(0,1.3,2.5),(.9,.06,.4))
    return M,dict(wb=[2.55,-2.15],R=[.45,.45],track=[.98,.98],w=[.27,.40],L=7.4,W=2.5,H=3.3,seat=[-.5,1.38,2.45],z=[-3.8,3.6],top=3.3)
def tube(M,mat,a,b,r,n=8):
    a,b=np.array(a,float),np.array(b,float);d=b-a;l=np.linalg.norm(d);d/=l;u=np.cross(d,[0,0,1] if abs(d[2])<.9 else [0,1,0]);u/=np.linalg.norm(u);w=np.cross(d,u);n=5 if LOW else n;t=np.linspace(0,2*np.pi,n+1)[:-1];v=[p+r*(np.cos(x)*u+np.sin(x)*w) for p in (a,b) for x in t];f=[]
    for i in range(n): j=(i+1)%n;f+=[(i,j,n+i),(j,n+j,n+i)]
    M.add(mat,v,[q for q in f],None,60);
def moto():
    M=Mesh();M.lathe('paint',[(-.30,.02),(-.24,.13),(-.05,.17),(.18,.15),(.30,.05),(.32,0)],16,'z',(0,.86,.18),ang=60);M.box('carbon',(0,.84,-.34),(.12,.05,.30),taper=(.9,.9));M.box('paint',(0,.86,-.68),(.09,.06,.16),taper=(.5,.8));M.box('carbon',(0,.50,.05),(.15,.20,.24));M.box('chrome',(0,.36,.05),(.13,.06,.2))
    for z in (.02,.09,.16): M.box('chrome',(0,.62,z),(.17,.01,.02))
    for x in (.09,-.09): tube(M,'chrome',(x,.34,.72),(x*.9,.98,.44),.022);tube(M,'carbon',(x*1.3,.34,-.70),(x,.55,-.1),.025)
    tube(M,'carbon',(-.36,1.03,.36),(.36,1.03,.36),.014);tube(M,'chrome',(.17,.30,.2),(.19,.42,-.85),.045);M.box('paint',(0,.90,.55),(.11,.12,.07),taper=(.7,.6));M.box('ledF',(0,.90,.625),(.07,.05,.01));M.box('ledR',(0,.88,-.84),(.06,.02,.01));M.box('glass',(0,1.07,.52),(.10,.09,.01),rx=.5);M.box('paint',(0,.64,.74),(.055,.015,.16));M.box('neon',(.152,.42,.05),(.004,.012,.2),mirror=True)
    return M,dict(two=1,wb=[.72,-.70],R=[.32,.32],track=[.26,.26],w=[.13,.19],L=2.1,W=.75,H=1.15,seat=[0,.94,-.30],pose='moto',z=[-1,1],top=1.15)
def bike():
    M=Mesh();P=dict(b=(0,.29,-.04),s=(0,.62,-.17),h=(0,.70,.36),h2=(0,.58,.40),r=(0,.34,-.52),f=(0,.34,.54),st=(0,.90,-.24),br=(0,.96,.32))
    for a,b in (('b','s'),('s','h'),('b','h2'),('h','h2')): tube(M,'paint',P[a],P[b],.017)
    for x in (.045,-.045): tube(M,'paint',(x,.34,-.52),(x*.6,.29,-.04),.010);tube(M,'paint',(x,.34,-.52),(x*.4,.62,-.17),.009);tube(M,'carbon',(x,.34,.54),(x,.60,.40),.012)
    tube(M,'chrome',P['s'],P['st'],.013);M.box('carbon',(0,.92,-.25),(.075,.02,.13),taper=(.7,.9));tube(M,'chrome',P['h'],P['br'],.013);tube(M,'carbon',(-.27,.98,.30),(.27,.98,.30),.012);M.lathe('chrome',[(-.006,.0),(-.006,.095),(.006,.095),(.006,0)],20,'x',(0,.29,-.04));M.box('ledR',(0,.80,-.27),(.02,.02,.01));M.box('ledF',(0,.93,.37),(.022,.022,.012))
    return M,dict(two=1,wb=[.54,-.52],R=[.34,.34],track=[.22,.22],w=[.04,.04],L=1.75,W=.55,H=1.0,seat=[0,.97,-.20],pose='ride',z=[-.9,.9],top=1.0)
def spoked(R,w):
    M=Mesh();h=w/2;M.lathe('rubber',[(-h,R-.035),(-h*.8,R-.008),(0,R),(h*.8,R-.008),(h,R-.035)],40,ang=60);M.lathe('rim',[(h,R-.036),(h*.7,R-.052),(-h*.7,R-.052),(-h,R-.036)],40);M.lathe('chrome',[(-.03,0),(-.03,.022),(.03,.022),(.03,0)],10)
    for i in range(6 if LOW else 14): a=i*2*np.pi/(6 if LOW else 14);tube(M,'chrome',(.012*(-1)**i,.02*np.cos(a),.02*np.sin(a)),(0,(R-.05)*np.cos(a),(R-.05)*np.sin(a)),.0025 if not LOW else .004,3)
    return M
TAB=dict(paint=((1,1,1),.35,.35,1),carbon=((.02,.02,.022),.5,.2,0),glass=((.018,.024,.03),.06,.2,4),louver=((.02,.02,.022),.5,.3,0),ledF=((.9,.95,1),.3,0,2),lampW=((1,.93,.8),.2,0,2),lampglass=((.02,.02,.025),.1,.2,0),ledR=((.6,.01,.008),.3,0,3),lampO=((.8,.25,.02),.3,0,8),accent=((1,.12,.01),.4,.2,0),accentB=((.02,.22,.5),.4,.1,0),well=((.008,.008,.008),1,0,0),chrome=((.7,.72,.74),.2,1,0),hot=((.03,.015,.01),.6,.3,0),mirror=((.4,.45,.5),.05,1,0),inside=((.025,.02,.018),.85,0,0),rubber=((.012,.012,.012),.92,0,0),rim=((.35,.36,.38),.3,.9,0),disc=((.3,.28,.26),.4,.9,0),plate=((.75,.75,.72),.5,0,0),sign=((1,.72,.2),.5,0,5),barR=((1,.02,.02),.3,0,6),barB=((.02,.08,1),.3,0,7),neon=((.05,.8,1),.3,0,5),ac=((.6,.6,.6),.7,0,0),cabin=((1,.9,.72),.6,0,5),seat=((.02,.06,.16),.8,0,0))
out=bytearray();man={}
def put(a):
    while len(out)%4: out.append(0)
    o=len(out);out.extend(a.tobytes());return o
def dump(M):
    r={}
    for mat,L in M.m.items():
        P,N,U=[np.concatenate([l[i] for l in L]) for i in range(3)];q=np.concatenate([np.round(P*4e4),np.round(N*100),np.round(U*2e4)],1).astype(np.int64);_,i,inv=np.unique(q,axis=0,return_index=True,return_inverse=True)
        P,N,U=P[i],N[i],U[i];ix=inv.reshape(-1);lo=P.min(0);s=np.maximum(P.max(0)-lo,1e-6)
        r[mat]=dict(n=len(P),i=len(ix),pl=lo.tolist(),ps=s.tolist(),ul=[0,0],us=[1,1],p=put(np.round((P-lo)/s*65535).astype('<u2')),no=put(np.round(N*127).astype('i1')),uv=put(np.round(np.clip(U,0,1)*65535).astype('<u2')),ix=put(ix.astype('<u2' if len(P)<65536 else '<u4')))
    return r
def flatten(M,wh,i): # one mesh for traffic; wheel vertices carry their axle so the shader can spin them
    P=[];N=[];C=[];X=[]
    def ad(m,ox=0,oy=0,oz=0,flip=False,w=0):
        for mat,L in m.m.items():
            c,ro,me,code=TAB[mat]
            for p,n,u in L:
                p=p.copy();n=n.copy()
                if mat=='glass': # a pane mirrors one calm picture, not one per triangle
                    g=np.where(np.abs(n[:,0])>.62,np.where(n[:,0]>0,0,1),np.where(n[:,2]>0,2,3)).reshape(-1,3);g=np.repeat(np.sort(g,1)[:,1],3)
                    for q in range(4):
                        k=g==q
                        if k.any(): a=n[k].mean(0);a/=np.linalg.norm(a)+1e-9;b=n[k]*.30+a*.70;n[k]=b/np.linalg.norm(b,axis=1,keepdims=True)
                if flip: p[:,0]*=-1;n[:,0]*=-1;p=p.reshape(-1,3,3)[:,::-1].reshape(-1,3);n=n.reshape(-1,3,3)[:,::-1].reshape(-1,3)
                P.append(p+[ox,oy,oz]);N.append(n);C.append(np.tile([*np.sqrt(c),0],(len(p),1)));X.append(np.tile([code/10,ro,me,w],(len(p),1)))
    ad(M)
    for a in (0,1):
        for sd in ((0,) if i.get('two') else (1,-1)): ad(wh[a],i['track'][a]*sd,i['R'][a],i['wb'][a],sd<0,a+1)
    P,N,C,X=map(np.concatenate,(P,N,C,X));q=np.concatenate([np.round(P*2e3),np.round(N*20),np.round(C*60),np.round(X*40)],1).astype(np.int64);_,k,inv=np.unique(q,axis=0,return_index=True,return_inverse=True);P,N,C,X=P[k],N[k],C[k],X[k];lo=P.min(0);sz=np.maximum(P.max(0)-lo,1e-6);ix=inv.reshape(-1)
    return dict(n=len(P),i=len(ix),pl=lo.tolist(),ps=sz.tolist(),p=put(np.round((P-lo)/sz*65535).astype('<u2')),no=put(np.round(N*127).astype('i1')),c=put(np.round(C*255).astype('u1')),x=put(np.round(X*np.array([255,255,255,100])).astype('u1')),ix=put(ix.astype('<u2' if len(P)<65536 else '<u4')))
def wheel2(R,w,rim):
    M=Mesh();h=w/2;M.lathe('rubber',[(-h,0),(-h,R*.96),(h,R*.96),(h*.8,rim)],9,'x');M.lathe('chrome' if 'chrome' in TAB else 'rubber',[(h*.8,rim),(h*.55,0)],9,'x');return M
def make(fn,st,n):
    if LOW==2:
        M,i=fn();return M,i,[wheel2(i['R'][k],i['w'][k],i['R'][k]*(.94 if n=='bike' else .66)) for k in (0,1)]
    M,i=fn();rim=lambda k:i['R'][k]*(.735 if n in('vandal','nyx') else .66);W=[spoked(i['R'][k],i['w'][k]) if n=='bike' else wheel(i['R'][k],i['w'][k],rim(k),st[1],st[0]) for k in (0,1)];return M,i,W
for n,fn,st in (('vandal',hyper,('twin',7)),('marlow',retro,('mono',5)),('sedan',sedan,('twin',5)),('taxi',taxi,('mono',6)),('police',police,('mono',6)),('hatch',hatch,('mono',7)),('suv',suv,('twin',6)),('pickup',pickup,('mono',6)),('van',van,('mono',6)),('nyx',nyx,('twin',5)),('bus',bus,('mono',8)),('truck',truck,('mono',8)),('moto',moto,('twin',4)),('bike',bike,('mono',5))):
    LOW=False;M,i,W=make(fn,st,n);i.setdefault('L',4.6);i.setdefault('W',1.9);i.setdefault('H',1.2);i.setdefault('seat',[-.36,.5,-.15]);i.setdefault('top',1.2);i.setdefault('z',[-2.3,2.3]);full=sum(len(l[0]) for v in M.m.values() for l in v)//3
    e=dict(info=i,body=dump(M),wheels=[dump(w) for w in W]);LOW=True;M,_,W=make(fn,st,n);e['lod']=flatten(M,W,i);LOW=2;M,_,W=make(fn,st,n);e['far']=flatten(M,W,i);man[n]=e;print(n,full,'->',e['lod']['i']//3,'->',e['far']['i']//3)
open('assets/cars.txt','w').write(__import__('base64').b64encode(bytes(out)).decode());json.dump(man,open('assets/cars.json','w'),separators=(',',':'));print(len(out)/1e6)
