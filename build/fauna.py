import numpy as np,json
from skimage.measure import marching_cubes
import fast_simplification as fs
def hexc(h): c=np.array([int(h[i:i+2],16) for i in (0,2,4)])/255; return np.where(c<=.04045,c/12.92,((c+.055)/1.055)**2.4)
class A:
    def __init__(s,vox): s.v=vox;s.p=[];s.b={};s.order=[];s.x=[];s.e=[];s.balls=[];s.h=[]
    def bone(s,n,parent,pos): s.b[n]=(parent,tuple(pos));s.order.append(n)
    def cap(s,b,a,c,ra,rb,col,k=.05,sx=1,hard=False,mir=False,sq=(1,1,1)):
        s.p.append(('c',b,np.array(a,float),np.array(c,float),ra,rb,col,k,hard,np.array(sq,float)))
        if mir: m=np.array([-1,1,1]);s.p.append(('c',b.replace('L_','R_'),np.array(a)*m,np.array(c)*m,ra,rb,col,k,hard,np.array(sq,float)))
    def ell(s,b,c,r,col,k=.05,rot=0,yaw=0,roll=0,hard=False,mir=False):
        s.p.append(('e',b,np.array(c,float),np.array(r,float),rot,(yaw,roll),col,k,hard,None))
        if mir: s.p.append(('e',b.replace('L_','R_'),np.array(c)*np.array([-1,1,1]),np.array(r,float),rot,(-yaw,-roll),col,k,hard,None))
    # take something away: nostrils, the line of the mouth, the inside of an ear
    def cut(s,b,a,c,ra,rb,col=None,k=.01,mir=False,sq=(1,1,1)):
        s.x.append(('c',b,np.array(a,float),np.array(c,float),ra,rb,col,k,False,np.array(sq,float)))
        if mir: m=np.array([-1,1,1]);s.x.append(('c',b.replace('L_','R_'),np.array(a)*m,np.array(c)*m,ra,rb,col,k,False,np.array(sq,float)))
    # an eye: a real ball in a socket with lids, one on each side. Where exactly is worked out from the skin around it
    def eye(s,c,r,iris='1c0e06',lid='140d09',squint=.72): s.e.append((np.array(c,float),r,iris,lid,squint))
    def eyes(s):
        for c,r,iris,lid,sq in s.e:
            g=np.array([(s.field((c+np.eye(3)[i]*r*.5)[None])-s.field((c-np.eye(3)[i]*r*.5)[None]))[0] for i in range(3)]);g/=np.linalg.norm(g);c=c-g*(s.field(c[None])[0]+r*.42);s.balls.append((c,r,g,iris))
        for (c,r,g,iris),(_,_,_,lid,sq) in zip(s.balls,s.e):
            m=np.array([-1,1,1])
            for q,h in ((c,g),(c*m,g*m)):
                s.p.append(('e','head',q+h*r*.12,np.array([1.30,1.18,1.36])*r,0,(0,0),lid,r*.7,False,None));s.p.append(('e','head',q+h*r*.10+np.array([0,r*.95,0]),np.array([1.25,.62,1.45])*r,0,(0,0),lid,r*.9,False,None));s.x.append(('e','head',q+h*r*.62,np.array([1.06,sq,1.10])*r,0,(0,0),lid,r*.22,False,None))
    # long hair: thin bands from a root, hanging along a list of points. Each point carries the bones it follows
    def lock(s,pts,side,wide,col,bones): s.h.append((np.array(pts,float),np.array(side,float),wide,col,bones))
    def locks(s):
        V=[];Nn=[];Co=[];Fa=[];Bo=[];We=[];n0=0
        for P,sd,wd,col,bn in s.h:
            m=len(P);T=np.gradient(P,axis=0);T/=np.linalg.norm(T,axis=1)[:,None];S=sd-T*(T@sd)[:,None];S/=np.linalg.norm(S,axis=1)[:,None];Q=np.cross(T,S);t=np.linspace(0,1,m);w=wd*(.75+.6*t-1.35*t**3)[:,None]*.5
            for sg in (1,-1): # both faces
                v=np.empty((m*2,3));v[0::2]=P-S*w;v[1::2]=P+S*w;n=np.empty_like(v);n[0::2]=Q*sg-S*.55;n[1::2]=Q*sg+S*.55;n/=np.linalg.norm(n,axis=1)[:,None];c=hexc(col)*(.7+.75*np.repeat(t,2))[:,None]
                f=[]
                for i in range(m-1): a,b,d,e=2*i,2*i+1,2*i+2,2*i+3;f+=[(a,b,d),(b,e,d)] if sg>0 else [(a,d,b),(b,d,e)]
                f=np.array(f);q=np.cross(v[f[0,1]]-v[f[0,0]],v[f[0,2]]-v[f[0,0]])
                if q@n[f[0,0]]<0: f=f[:,::-1]
                V.append(v);Nn.append(n);Co.append(np.clip(c,0,1));Fa.append(f+n0);n0+=len(v);Bo+=[bn[min(len(bn)-1,int(k*len(bn)))] for k in np.repeat(t*.999,2)]
        return np.vstack(V),np.vstack(Nn),np.vstack(Co),np.vstack(Fa),Bo
    # the balls themselves: pupil, iris, and the dark rest
    def spheres(s):
        V=[];Nn=[];Co=[];Fa=[];n0=0;nu,nv=14,9
        for c,r,g,iris in s.balls:
            for sg in (1,-1):
                m=np.array([sg,1,1]);h=g*m;o=c*m;u=np.cross(h,[0,1,0]);u/=np.linalg.norm(u);y=np.cross(h,u);t=np.repeat(np.pi*.62*np.arange(nv+1)/nv,nu);a=np.tile(6.2832*np.arange(nu)/nu,nv+1)
                D=np.cos(t)[:,None]*h+np.sin(t)[:,None]*(np.cos(a)[:,None]*u+np.sin(a)[:,None]*y);co=np.where((t<.42)[:,None],hexc('050404'),np.where((t<.98)[:,None],hexc(iris)*(1.25-1.6*np.abs(t-.7))[:,None],hexc('1a0f0a')))
                I=np.array([q for j in range(nv) for i in range(nu) for q in ((j*nu+i,j*nu+(i+1)%nu,(j+1)*nu+(i+1)%nu),(j*nu+i,(j+1)*nu+(i+1)%nu,(j+1)*nu+i))]);P=o+D*r*.97;q=np.cross(P[I[:,1]]-P[I[:,0]],P[I[:,2]]-P[I[:,0]])
                if (q*D[I[:,0]]).sum()<0: I=I[:,::-1]
                V.append(P);Nn.append(D);Co.append(np.clip(co,0,1));Fa.append(I+n0);n0+=len(P)
        return np.vstack(V),np.vstack(Nn),np.vstack(Co),np.vstack(Fa)
    def dist(s,q,P):
        if P[0]=='c':
            _,_,a,c,ra,rb,_,_,_,sq=P;m=(a+c)/2;x=(q-m)/sq+m;ab=c-a;t=np.clip(((x-a)@ab)/(ab@ab),0,1);return (np.linalg.norm(x-a-t[:,None]*ab,axis=1)-(ra+(rb-ra)*t))*sq.min()
        _,_,c,r,rx,(ry,rz),*_=P;x=q-c
        for ang,(i,j) in ((-ry,(2,0)),(-rx,(1,2)),(-rz,(0,1))):
            if ang: ca,sa=np.cos(ang),np.sin(ang);x=x.copy();u,w=x[:,i].copy(),x[:,j].copy();x[:,i]=ca*u-sa*w;x[:,j]=sa*u+ca*w
        k0=np.linalg.norm(x/r,axis=1);k1=np.linalg.norm(x/(r*r),axis=1);return np.where(k0<1e-6,-r.min(),k0*(k0-1)/np.maximum(k1,1e-9))
    def field(s,q):
        d=None
        for P in s.p:
            e=s.dist(q,P);k=P[7]
            if d is None: d=e;continue
            h=np.maximum(k-np.abs(d-e),0)/k;d=np.minimum(d,e)-h*h*k*.25
        for P in s.x: e=-s.dist(q,P);k=P[7];h=np.maximum(k-np.abs(d-e),0)/k;d=np.maximum(d,e)+h*h*k*.25
        return d
    def build(s,lo,hi,tris,paint,more=1.4):
        tris=int(tris*more);s.eyes()
        n=np.ceil((np.array(hi)-lo)/s.v).astype(int);ax=[lo[i]+np.arange(n[i])*s.v for i in range(3)]
        g=np.stack(np.meshgrid(*ax,indexing='ij'),-1).reshape(-1,3);F=np.concatenate([s.field(c) for c in np.array_split(g,24)]).reshape(n)
        v,f,_,_=marching_cubes(F,0,spacing=(s.v,)*3);v=v+lo;v,f=fs.simplify(v.astype(np.float32),f.astype(np.int64),target_count=tris)
        v=np.array(v,float)
        # keep largest pieces, project onto surface, normals from the field gradient
        e=s.v*.6
        def grad(q): return np.stack([s.field(q+np.eye(3)[i]*e)-s.field(q-np.eye(3)[i]*e) for i in range(3)],-1)/(2*e)
        for _ in range(2): G=grad(v);v-=np.clip(s.field(v),-s.v,s.v)[:,None]*G/np.maximum((G**2).sum(1,keepdims=True),.25)
        G=grad(v);N=G/np.maximum(np.linalg.norm(G,axis=1,keepdims=True),1e-6)
        t=v[f];fn=np.cross(t[:,1]-t[:,0],t[:,2]-t[:,0]);
        if (fn*N[f].mean(1)).sum()<0: f=f[:,::-1]
        # occlusion
        ao=np.ones(len(v))
        for h,w in ((s.v*4,.5),(s.v*9,.35)): ao-=w*np.clip(1-s.field(v+N*h)/h,0,1)
        D=np.stack([s.dist(v,P) for P in s.p],1);names=s.order;W=np.zeros((len(v),len(names)))
        sig=s.v*2.2
        dm=D.min(1,keepdims=True)
        for i,P in enumerate(s.p): W[:,names.index(P[1])]=np.maximum(W[:,names.index(P[1])],np.exp(-(D[:,i]-dm[:,0])/sig))
        ix=np.argsort(-W,1)[:,:4];w=np.take_along_axis(W,ix,1);w[w<.03]=0;w/=w.sum(1,keepdims=True)
        C=np.zeros((len(v),3));cw=np.exp(-(D-dm)/(s.v*1.6))
        for i,P in enumerate(s.p): C+=cw[:,i:i+1]*hexc(P[6])
        C/=cw.sum(1,keepdims=True);near=D.argmin(1);hard=np.array([P[8] for P in s.p])[near]
        hc=np.array([hexc(P[6]) for P in s.p])[near];C=np.where(hard[:,None],hc,C)
        C=paint(v,N,C,hard)
        for P in s.x: # what was cut out is dark inside
            if P[6] is None: continue
            e=np.exp(-np.maximum(np.abs(s.dist(v,P))-s.v*.3,0)/(s.v*.8))[:,None];C=C*(1-e)+hexc(P[6])*e
        C=C*(.35+.65*np.clip(ao,0,1))[:,None];hard=hard.astype(float)
        if s.balls:
            a,b,c,d=s.spheres();n=len(v);v=np.vstack([v,a]);N=np.vstack([N,b]);C=np.vstack([C,c]);f=np.vstack([f,d+n]);o=np.zeros((len(a),4));q=o.copy();o[:,0]=names.index('head');q[:,0]=1;ix=np.vstack([ix,o.astype(ix.dtype)]);w=np.vstack([w,q]);hard=np.concatenate([hard,np.full(len(a),.785)])
        if s.h:
            a,b,c,d,e=s.locks();n=len(v);v=np.vstack([v,a]);N=np.vstack([N,b]);C=np.vstack([C,c]);f=np.vstack([f,d+n]);o=np.zeros((len(a),4));q=o.copy();o[:,0]=[names.index(k) for k in e];q[:,0]=1;ix=np.vstack([ix,o.astype(ix.dtype)]);w=np.vstack([w,q]);hard=np.concatenate([hard,np.full(len(a),.55)])
        s.look=[*s.balls[0][0],s.balls[0][1]] if s.balls else None
        print(len(v),len(f),'verts/tris',v.min(0).round(2),v.max(0).round(2));return v,N,C,f,ix,w,hard
def noise(v,fq,seed=0):
    r=np.random.RandomState(seed);o=np.zeros(len(v))
    for i in range(10): d=r.normal(size=3)*fq;o+=np.sin(v@d+r.rand()*6.28)
    return o/10

# The rest of the park. Same bone names as the deer, so they share its walk, run, graze and ragdoll. Written to assets/fauna.*
def rig(a,pel,che,nek,hed,tai,fu,fl,ff,hu,hl,hf):
    B=a.bone;B('pelvis',None,pel);B('chest','pelvis',che);B('neck','chest',nek);B('head','neck',hed);B('tail','pelvis',tai)
    for s,x in (('L',1),('R',-1)):
        m=lambda p:(p[0]*x,p[1],p[2]);B(s+'_fu','chest',m(fu));B(s+'_fl',s+'_fu',m(fl));B(s+'_ff',s+'_fl',m(ff));B(s+'_hu','pelvis',m(hu));B(s+'_hl',s+'_hu',m(hl));B(s+'_hf',s+'_hl',m(hf))
def fur(fq,am,belly=None,back=None,by=(.7,1.0),bk=.4):
    def paint(v,N,C,hard):
        n=noise(v,fq)[:,None];C=np.where(hard[:,None],C,C*(1+am*n))
        if belly: b=np.clip((-N[:,1]-.2)*1.6,0,1)[:,None]*(v[:,1:2]>by[0]);C=np.where(hard[:,None],C,C*(1-b*.7)+hexc(belly)*b*.7)
        if back: b=np.clip((N[:,1]-.35)*2,0,1)[:,None]*(v[:,1:2]>by[1]);C=np.where(hard[:,None],C,C*(1-b*bk)+hexc(back)*b*bk)
        return C
    return paint
def wolf():
    a=A(.0098);c='7b7167';l='b9ad9a';d='463f39';k='14100e'
    rig(a,(0,.72,-.30),(0,.74,.06),(0,.82,.32),(0,.97,.53),(0,.80,-.50),(.085,.66,.27),(.09,.43,.22),(.09,.21,.25),(.085,.70,-.35),(.10,.46,-.27),(.10,.26,-.47))
    a.ell('chest',(0,.69,.16),(.125,.19,.24),c,.09);a.ell('pelvis',(0,.71,-.10),(.11,.145,.27),c,.09);a.ell('pelvis',(0,.73,-.34),(.105,.14,.17),c,.08);a.ell('neck',(0,.82,.33),(.145,.175,.15),c,.09);a.ell('neck',(0,.70,.36),(.095,.12,.11),l,.07)
    a.cap('neck',(0,.80,.28),(0,.955,.49),.125,.093,c,.08);a.ell('head',(0,.985,.56),(.088,.082,.10),c,.05);a.ell('head',(.05,.95,.57),(.045,.055,.07),l,.04,mir=True);a.cap('head',(0,.972,.62),(0,.938,.785),.060,.040,c,.035);a.ell('head',(0,.912,.735),(.030,.022,.085),l,.02)
    a.ell('head',(0,.952,.826),(.020,.017,.016),k,.006,hard=True);a.ell('head',(.034,1.028,.625),(.030,.016,.040),c,.03,mir=True);a.cut('head',(.020,.915,.815),(.047,.925,.700),.0045,.0050,'1a1210',.006,mir=True);a.cut('head',(.010,.952,.846),(.017,.948,.836),.004,.003,'050404',.004,mir=True);a.cut('head',(.050,1.055,.548),(.062,1.110,.538),.016,.006,'8a7a6c',.01,mir=True);a.eye((.050,1.004,.642),.0165,'c08a24')
    a.cap('head',(.052,1.035,.53),(.068,1.145,.515),.036,.008,d,.02,mir=True)
    a.cap('tail',(0,.79,-.49),(0,.61,-.65),.036,.058,c,.05);a.cap('tail',(0,.61,-.65),(0,.36,-.73),.058,.020,d,.03)
    a.ell('L_fu',(.085,.63,.26),(.050,.15,.085),c,.07,mir=True);a.cap('L_fu',(.085,.57,.26),(.09,.43,.22),.048,.034,l,.04,mir=True);a.cap('L_fl',(.09,.43,.22),(.09,.21,.25),.032,.024,l,.02,mir=True);a.cap('L_ff',(.09,.21,.25),(.09,.06,.27),.024,.023,l,.02,mir=True);a.ell('L_ff',(.09,.032,.302),(.036,.030,.055),l,.02,mir=True)
    a.ell('L_hu',(.08,.64,-.35),(.060,.16,.12),c,.08,mir=True);a.cap('L_hu',(.085,.58,-.33),(.10,.46,-.27),.070,.045,c,.05,mir=True);a.cap('L_hl',(.10,.46,-.27),(.10,.26,-.47),.042,.025,l,.03,mir=True);a.cap('L_hf',(.10,.26,-.47),(.10,.06,-.43),.025,.022,l,.02,mir=True);a.ell('L_hf',(.10,.032,-.40),(.036,.030,.055),l,.02,mir=True)
    return a,a.build((-.24,-.03,-.86),(.24,1.22,.92),6400,fur(16,.45,'c9bfae','3c352f',(.45,.62),.6))
def bear():
    a=A(.0165);c='4c3320';d='2e1e13';m='8a6a48';k='0d0a08'
    rig(a,(0,.90,-.42),(0,.94,.10),(0,1.0,.50),(0,1.05,.85),(0,1.0,-.86),(.22,.80,.38),(.24,.47,.34),(.23,.20,.38),(.21,.80,-.55),(.23,.47,-.44),(.22,.21,-.58))
    a.ell('chest',(0,.85,.28),(.33,.39,.42),c,.2);a.ell('chest',(0,1.12,.33),(.20,.20,.27),c,.16);a.ell('pelvis',(0,.83,-.18),(.35,.39,.50),c,.2);a.ell('pelvis',(0,.85,-.58),(.33,.37,.33),c,.2)
    a.cap('neck',(0,.96,.48),(0,1.03,.84),.28,.21,c,.16);a.ell('head',(0,1.06,.95),(.19,.18,.19),c,.09);a.cap('head',(0,1.02,1.06),(0,.965,1.25),.100,.072,m,.07);a.ell('head',(0,1.005,1.315),(.038,.032,.024),k,.01,hard=True);a.ell('head',(.062,1.150,1.055),(.050,.026,.060),c,.05,mir=True);a.cut('head',(.024,.928,1.318),(.088,.945,1.150),.0070,.0085,'20120c',.01,mir=True);a.cut('head',(.017,1.004,1.340),(.026,.998,1.326),.007,.005,'040303',.005,mir=True);a.cut('head',(.137,1.232,.940),(.137,1.236,.925),.034,.030,'3a271a',.02,mir=True);a.eye((.086,1.105,1.10),.0195,'2c160a');a.ell('head',(.135,1.23,.90),(.055,.058,.028),d,.04,mir=True);a.ell('tail',(0,.98,-.90),(.06,.07,.06),c,.05)
    a.ell('L_fu',(.22,.72,.38),(.15,.28,.19),c,.15,mir=True);a.cap('L_fu',(.23,.62,.37),(.24,.47,.34),.145,.12,c,.1,mir=True);a.cap('L_fl',(.24,.47,.34),(.23,.20,.38),.12,.092,d,.07,mir=True);a.cap('L_ff',(.23,.20,.38),(.23,.08,.42),.092,.10,d,.06,mir=True);a.ell('L_ff',(.23,.06,.50),(.10,.058,.13),d,.05,mir=True)
    a.ell('L_hu',(.21,.70,-.56),(.17,.30,.24),c,.15,mir=True);a.cap('L_hu',(.22,.58,-.52),(.23,.47,-.44),.16,.125,c,.1,mir=True);a.cap('L_hl',(.23,.47,-.44),(.22,.21,-.58),.12,.09,d,.07,mir=True);a.cap('L_hf',(.22,.21,-.58),(.22,.08,-.52),.09,.095,d,.06,mir=True);a.ell('L_hf',(.22,.055,-.44),(.10,.055,.15),d,.05,mir=True)
    for leg,z,x in (('L_ff',.62,.23),('L_hf',-.30,.22)):
        for t in (-.055,-.018,.018,.055): a.cap(leg,(x+t,.055,z-.02),(x+t*1.1,.022,z+.055),.014,.006,'b8ab93',.008,hard=True,mir=True)
    return a,a.build((-.46,-.03,-1.04),(.46,1.40,1.42),6800,fur(9,.42,None,'6a4a2e',(.5,.95),.45))
def boar():
    a=A(.0100);c='4a4038';d='1e1916';l='6d6156';iv='e6dcc4'
    rig(a,(0,.56,-.28),(0,.60,.05),(0,.63,.32),(0,.60,.54),(0,.66,-.56),(.11,.48,.24),(.11,.28,.21),(.11,.15,.235),(.11,.48,-.38),(.12,.30,-.31),(.11,.18,-.43))
    a.ell('chest',(0,.58,.16),(.175,.265,.28),c,.12);a.ell('pelvis',(0,.55,-.18),(.17,.225,.31),c,.12);a.ell('pelvis',(0,.54,-.40),(.155,.205,.18),c,.1);a.ell('chest',(0,.83,.16),(.04,.06,.26),d,.05);a.ell('neck',(0,.80,.40),(.038,.07,.13),d,.05)
    a.cap('neck',(0,.62,.32),(0,.585,.56),.19,.135,c,.1);a.cap('head',(0,.585,.56),(0,.44,.86),.130,.056,c,.07);a.ell('head',(0,.432,.90),(.052,.046,.018),'8a6d5e',.012,hard=True);a.ell('head',(.014,.434,.915),(.008,.011,.006),'0a0807',.002,hard=True,mir=True);a.eye((.082,.60,.645),.0135,'24120a')
    a.cap('head',(.052,.42,.79),(.092,.44,.82),.013,.011,iv,.008,hard=True,mir=True);a.cap('head',(.092,.44,.82),(.098,.52,.815),.011,.004,iv,.008,hard=True,mir=True);a.cap('head',(.085,.68,.545),(.125,.79,.52),.040,.010,d,.02,mir=True)
    a.cap('tail',(0,.66,-.56),(0,.46,-.62),.013,.009,c,.02);a.ell('tail',(0,.42,-.62),(.014,.05,.014),d,.015)
    a.ell('L_fu',(.11,.46,.24),(.072,.17,.10),c,.09,mir=True);a.cap('L_fu',(.11,.40,.24),(.11,.28,.21),.060,.040,d,.04,mir=True);a.cap('L_fl',(.11,.28,.21),(.11,.15,.235),.038,.028,d,.02,mir=True);a.cap('L_ff',(.11,.15,.235),(.11,.055,.24),.027,.027,d,.02,mir=True);a.cap('L_ff',(.11,.045,.245),(.11,.018,.256),.028,.031,'0c0a09',.006,hard=True,mir=True)
    a.ell('L_hu',(.11,.46,-.39),(.080,.18,.13),c,.09,mir=True);a.cap('L_hu',(.11,.40,-.37),(.12,.30,-.31),.074,.048,c,.05,mir=True);a.cap('L_hl',(.12,.30,-.31),(.11,.18,-.43),.046,.028,d,.03,mir=True);a.cap('L_hf',(.11,.18,-.43),(.11,.055,-.41),.027,.027,d,.02,mir=True);a.cap('L_hf',(.11,.045,-.405),(.11,.018,-.395),.028,.031,'0c0a09',.006,hard=True,mir=True)
    return a,a.build((-.26,-.03,-.72),(.26,.98,1.0),5200,fur(22,.55,l,d,(.3,.62),.5))
def hare():
    a=A(.0046);c='8f7a5e';l='e8dfcf';d='4a3b2b'
    rig(a,(0,.17,-.06),(0,.17,.05),(0,.20,.11),(0,.275,.165),(0,.18,-.17),(.032,.13,.09),(.034,.085,.085),(.034,.045,.095),(.045,.15,-.09),(.052,.10,-.03),(.050,.05,-.12))
    a.ell('chest',(0,.165,.06),(.052,.070,.085),c,.04);a.ell('pelvis',(0,.175,-.07),(.068,.090,.115),c,.05);a.cap('neck',(0,.195,.10),(0,.262,.155),.046,.040,c,.03);a.ell('head',(0,.283,.185),(.038,.042,.055),c,.02);a.ell('head',(0,.268,.225),(.024,.022,.022),l,.015);a.eye((.033,.295,.200),.0112,'2a1408',squint=.95);a.ell('head',(0,.277,.247),(.007,.005,.005),'6a3f3a',.002,hard=True)
    a.cap('head',(.016,.315,.170),(.030,.40,.140),.013,.018,c,.012,mir=True);a.cap('head',(.030,.40,.140),(.036,.462,.118),.018,.007,d,.010,mir=True);a.ell('tail',(0,.20,-.185),(.026,.030,.026),'f4efe6',.015)
    a.cap('L_fu',(.032,.14,.09),(.034,.085,.085),.022,.015,c,.02,mir=True);a.cap('L_fl',(.034,.085,.085),(.034,.045,.095),.014,.011,c,.01,mir=True);a.cap('L_ff',(.034,.045,.095),(.034,.014,.115),.011,.012,l,.01,mir=True)
    a.ell('L_hu',(.048,.135,-.08),(.032,.068,.065),c,.03,mir=True);a.cap('L_hl',(.052,.10,-.03),(.050,.05,-.12),.024,.015,c,.02,mir=True);a.cap('L_hf',(.050,.045,-.12),(.050,.016,-.02),.014,.014,l,.01,mir=True)
    return a,a.build((-.11,-.02,-.24),(.11,.49,.27),2600,fur(60,.4,l,d,(.06,.18),.35))
def croc():
    a=A(.0165);c='55532f';l='b1a673';d='2c2b18';iv='efe6cc';B=a.bone
    B('pelvis',None,(0,.28,-.45));B('chest','pelvis',(0,.28,.20));B('neck','chest',(0,.29,.68));B('head','neck',(0,.31,.96));B('tail','pelvis',(0,.28,-.82));B('tail2','tail',(0,.25,-1.42));B('tail3','tail2',(0,.21,-2.0));B('jaw','head',(0,.265,.98))
    for s,x in (('L',1),('R',-1)): B(s+'_fu','chest',(.24*x,.26,.42));B(s+'_fl',s+'_fu',(.44*x,.22,.40));B(s+'_ff',s+'_fl',(.47*x,.08,.48));B(s+'_hu','pelvis',(.24*x,.26,-.55));B(s+'_hl',s+'_hu',(.47*x,.23,-.48));B(s+'_hf',s+'_hl',(.50*x,.08,-.62))
    a.ell('pelvis',(0,.28,-.30),(.32,.185,.60),c,.16);a.ell('chest',(0,.28,.30),(.31,.185,.52),c,.16);a.ell('chest',(0,.19,.18),(.24,.10,.60),l,.08);a.ell('pelvis',(0,.19,-.32),(.24,.10,.55),l,.08);a.cap('neck',(0,.29,.66),(0,.32,.98),.205,.165,c,.12,sq=(1.05,.85,1))
    a.ell('head',(0,.345,1.05),(.170,.088,.18),c,.07);a.cap('head',(0,.350,1.14),(0,.325,1.60),.128,.086,c,.05,sq=(1.25,.48,1));a.ell('head',(0,.352,1.63),(.062,.030,.050),d,.03);a.ell('head',(.024,.378,1.65),(.010,.007,.010),'0a0a06',.004,hard=True,mir=True);a.ell('head',(.085,.425,1.04),(.045,.045,.055),c,.04,mir=True);a.eye((.112,.440,1.055),.021,'c39a1c',lid='2c2b18')
    a.cap('jaw',(0,.258,.98),(0,.262,1.58),.136,.080,l,.03,sq=(1.25,.36,1))
    for i,z in enumerate(np.linspace(1.14,1.62,9)): x=.156-.062*(z-1.14)/.48;a.cap('jaw' if i%2 else 'head',(x,.292 if i%2 else .322,z),(x+.004,.330 if i%2 else .286,z),.0095,.003,iv,.005,hard=True,mir=True)
    a.cap('tail',(0,.28,-.78),(0,.25,-1.42),.195,.125,c,.1,sq=(.85,1,1));a.cap('tail2',(0,.25,-1.42),(0,.21,-2.0),.125,.075,c,.06,sq=(.7,1.15,1));a.cap('tail3',(0,.21,-2.0),(0,.17,-2.62),.075,.018,d,.04,sq=(.6,1.4,1))
    for z in np.arange(-.78,.66,.15): b='chest' if z>-.1 else 'pelvis';a.ell(b,(.075,.462-.05*abs(z)**2,z),(.030,.032,.062),d,.03,mir=True);a.ell(b,(.185,.428-.05*abs(z)**2,z+.06),(.026,.026,.055),d,.03,mir=True)
    for i,z in enumerate(np.arange(-.95,-2.5,-.135)): t=(-.95-z)/1.55;b='tail' if z>-1.42 else 'tail2' if z>-2.0 else 'tail3';a.ell(b,(0,.475-.215*t,z),(.016,.055-.02*t,.050),d,.02)
    a.cap('L_fu',(.20,.26,.42),(.44,.22,.40),.095,.062,c,.07,mir=True);a.cap('L_fl',(.44,.22,.40),(.47,.08,.48),.060,.044,c,.04,mir=True);a.ell('L_ff',(.49,.035,.54),(.070,.030,.095),d,.03,mir=True)
    a.cap('L_hu',(.20,.26,-.52),(.47,.23,-.48),.115,.075,c,.08,mir=True);a.cap('L_hl',(.47,.23,-.48),(.50,.08,-.62),.070,.050,c,.04,mir=True);a.ell('L_hf',(.52,.035,-.55),(.078,.030,.11),d,.03,mir=True)
    def paint(v,N,C,hard):
        n=noise(v,11)[:,None];b=np.clip(np.sin(v[:,2:3]*9+n*2)*1.6-.3,0,1)*np.clip(N[:,1:2]+.4,0,1);C=np.where(hard[:,None],C,C*(1+.5*n)*(1-.45*b));u=np.clip((-N[:,1:2]-.15)*2,0,1);return np.where(hard[:,None],C,C*(1-.7*u)+hexc(l)*.7*u)
    return a,a.build((-.66,-.03,-2.70),(.66,.56,1.78),8200,paint)
def horse(zeb):
    a=A(.0125);c='7a4a2a' if not zeb else 'd8d0c2';d='17100b' if not zeb else '1c1815';k='0b0807';mz='3a261c' if not zeb else '2b2320'
    rig(a,(0,1.26,-.42),(0,1.28,.10),(0,1.42,.50),(0,1.93,.94),(0,1.40,-.90),(.14,1.24,.46),(.155,.86,.40),(.15,.50,.45),(.15,1.24,-.60),(.17,.88,-.48),(.16,.60,-.81))
    # barrel, withers, loin, croup
    a.ell('chest',(0,1.20,.24),(.235,.335,.40),c,.14);a.ell('pelvis',(0,1.215,-.18),(.262,.300,.50),c,.16);a.ell('pelvis',(0,1.29,-.62),(.235,.250,.30),c,.14);a.cap('chest',(0,1.50,.30),(0,1.475,-.02),.062,.050,c,.10);a.ell('pelvis',(0,1.44,-.40),(.115,.085,.30),c,.10);a.ell('pelvis',(.165,1.405,-.50),(.055,.055,.085),c,.09,mir=True)
    # breast, shoulder blade, upper arm
    a.ell('chest',(.085,1.10,.60),(.105,.150,.105),c,.07,mir=True);a.cap('L_fu',(.115,1.44,.27),(.165,1.12,.55),.075,.092,c,.10,mir=True,sq=(.8,1,1));a.ell('L_fu',(.170,1.10,.36),(.075,.185,.135),c,.08,mir=True)
    # neck: deep at the base, a clean line under the jaw, a crest above
    a.cap('neck',(0,1.29,.50),(0,1.56,.72),.245,.178,c,.13,sq=(.66,1.05,1));a.cap('neck',(0,1.56,.72),(0,1.86,.93),.178,.118,c,.08,sq=(.62,1.05,1));a.cap('neck',(0,1.52,.38),(0,1.99,.86),.055,.045,c,.09)
    # head: flat forehead, round jowls, long nose bone, soft muzzle
    a.cap('head',(0,1.965,.985),(0,1.735,1.265),.088,.060,c,.05,sq=(.92,1,1));a.ell('head',(.040,1.835,1.020),(.046,.128,.118),c,.05,mir=True);a.cap('head',(0,1.995,1.010),(0,1.725,1.318),.050,.038,c,.04);a.cap('head',(.044,1.905,1.115),(.040,1.790,1.235),.020,.014,c,.035,mir=True)
    a.ell('head',(0,1.655,1.335),(.054,.066,.064),mz,.045);a.ell('head',(.030,1.668,1.372),(.030,.034,.032),mz,.025,mir=True);a.ell('head',(0,1.596,1.318),(.036,.028,.036),mz,.022)
    a.cut('head',(.040,1.678,1.398),(.052,1.655,1.384),.012,.010,'0a0605',.012,mir=True);a.cut('head',(0,1.611,1.374),(.060,1.655,1.262),.0052,.0062,'140b08',.008,mir=True)
    a.eye((.080,1.915,1.105),.0225,'1c0d06',squint=.82);a.ell('head',(.062,1.950,1.090),(.026,.016,.040),c,.03,mir=True)
    a.cap('head',(.046,2.030,.955),(.060,2.115,.968),.026,.030,c,.02,mir=True);a.cap('head',(.060,2.115,.968),(.062,2.215,.985),.030,.007,c,.012,mir=True);a.cut('head',(.070,2.085,1.004),(.068,2.175,1.004),.017,.007,'2a1a12',.012,mir=True)
    # mane and forelock lie on the crest; the long hair itself is drawn in the game
    for t in np.linspace(0,1,11): y,z=1.575+.47*t,.375+.485*t;a.ell('neck' if t<.86 else 'head',(.012,y,z),(.022,.062,.058),d,.022)
    a.ell('head',(.004,2.045,.985),(.030,.030,.050),d,.02);a.cap('head',(.004,2.035,1.020),(.006,1.965,1.075),.020,.010,d,.015)
    a.cap('tail',(0,1.425,-.885),(0,1.30,-1.00),.040,.052,d,.04);a.cap('tail',(0,1.30,-1.00),(0,1.02,-1.055),.050,.050,d,.04);a.cap('tail',(0,1.02,-1.055),(0,.66,-1.06),.050,.022,d,.04)
    if not zeb:
        R=np.random.RandomState(4)
        for i in range(64):
            t=(i+R.rand()*.6)/64;y,z=1.60+.44*t,.36+.53*t;l=(.20+.10*np.sin(t*3.1)+R.rand()*.05);x=.012+R.rand()*.014;sw=(R.rand()-.5)*.05;wb=.050+.075*np.sin(min(1,(1-t)*1.15)*1.57)
            a.lock([(x-.012,y+.030,z+.006),(x+.030,y+.022,z+.004+sw*.2),(x+wb*.80+.012,y-l*.34,z-.010+sw*.6),(x+wb+.014,y-l*.70,z-.016+sw),(x+wb+.012+R.rand()*.012,y-l*1.02,z-.022+sw*1.5)],(0,.35,1),.030+R.rand()*.014,d,['neck' if t<.82 else 'head'])
        for i in range(11):
            u=(i/10-.5);a.lock([(u*.020,2.052,.985),(u*.045,2.050,1.030),(u*.085,1.985,1.092),(u*.095,1.930,1.135),(u*.090,1.868+R.rand()*.03,1.172)],(1,0,0),.022,d,['head'])
        for i in range(46):
            b=i*2.39996;q=np.sqrt((i+.5)/46);cx,cz=np.cos(b)*q,np.sin(b)*q;e=.42+R.rand()*.22+(.12 if q<.6 else 0)
            a.lock([(cx*.034,1.425-.02*max(0,-cz),-.905+cz*.020),(cx*.052,1.34,-.985+cz*.030),(cx*.066,1.16,-1.045+cz*.048),(cx*.074,.92,-1.066+cz*.060),(cx*.068,.70,-1.070+cz*.060),(cx*.044,e,-1.066+cz*.045)],(-np.sin(b),0,np.cos(b)+.001),.040+R.rand()*.014,d,['tail'])
    # forelegs: forearm, knee, cannon with the tendon behind it, fetlock, pastern, hoof
    a.cap('L_fu',(.158,1.02,.41),(.155,.86,.40),.092,.068,c,.07,mir=True);a.cap('L_fl',(.155,.88,.395),(.150,.54,.440),.072,.041,c,.05,mir=True);a.ell('L_ff',(.150,.500,.452),(.046,.062,.048),d,.025,mir=True);a.cap('L_ff',(.150,.47,.455),(.150,.20,.450),.029,.027,d,.02,mir=True);a.cap('L_ff',(.150,.46,.425),(.150,.20,.418),.020,.019,d,.018,mir=True);a.ell('L_ff',(.150,.175,.440),(.036,.040,.042),d,.02,mir=True);a.cap('L_ff',(.150,.165,.445),(.150,.092,.487),.030,.033,d,.02,mir=True);a.cap('L_ff',(.150,.078,.492),(.150,.026,.512),.041,.056,k,.008,hard=True,mir=True)
    # hind legs: thigh, stifle, gaskin, hock with its point, cannon
    a.ell('L_hu',(.140,1.18,-.68),(.115,.270,.215),c,.12,mir=True);a.cap('L_hu',(.158,1.06,-.56),(.170,.92,-.47),.128,.092,c,.09,mir=True);a.ell('L_hu',(.150,1.02,-.78),(.085,.200,.120),c,.09,mir=True);a.cap('L_hl',(.170,.90,-.50),(.160,.645,-.765),.092,.044,c,.05,mir=True);a.ell('L_hf',(.160,.600,-.810),(.040,.062,.050),d,.022,mir=True);a.cap('L_hf',(.160,.668,-.868),(.160,.600,-.835),.020,.028,d,.02,mir=True);a.cap('L_hf',(.160,.58,-.800),(.160,.20,-.755),.031,.028,d,.02,mir=True);a.cap('L_hf',(.160,.57,-.838),(.160,.20,-.788),.021,.020,d,.018,mir=True);a.ell('L_hf',(.160,.175,-.765),(.037,.041,.043),d,.02,mir=True);a.cap('L_hf',(.160,.165,-.758),(.160,.092,-.712),.031,.034,d,.02,mir=True);a.cap('L_hf',(.160,.078,-.706),(.160,.026,-.686),.041,.055,k,.008,hard=True,mir=True)
    def paint(v,N,C,hard):
        n=noise(v,9)[:,None];C=np.where(hard[:,None],C,C*(1+.16*n))
        if zeb: return C
        y=v[:,1:2];leg=np.clip((.78-y)/.22,0,1)*(np.abs(v[:,0:1])>.05);C=np.where(hard[:,None],C,C*(1-.55*leg*(y>.52)))
        fl=np.clip((-N[:,1:2]-.1)*1.2,0,1)*(y>.8);return np.where(hard[:,None],C,C*(1+.35*fl))
    return a,a.build((-.42,-.03,-1.20),(.42,2.26,1.50),8600,paint,1.5)
def cat(mane):
    a=A(.0125);c='b98a4e';l='e2cda6';d='4a2a14';k='120c08';B=a.bone
    rig(a,(0,.86,-.40),(0,.88,.08),(0,.96,.42),(0,1.07,.66),(0,.93,-.70),(.12,.80,.33),(.125,.52,.27),(.12,.25,.31),(.12,.82,-.47),(.135,.54,-.37),(.125,.30,-.62));B('tail2','tail',(0,.55,-.95))
    a.ell('chest',(0,.81,.24),(.165,.245,.32),c,.12);a.ell('pelvis',(0,.81,-.15),(.150,.205,.42),c,.12);a.ell('pelvis',(0,.83,-.48),(.148,.19,.21),c,.11);a.cap('neck',(0,.93,.36),(0,1.05,.60),.160,.128,c,.1);a.ell('head',(0,1.09,.68),(.122,.118,.13),c,.06);a.cap('head',(0,1.055,.75),(0,1.035,.830),.086,.074,l,.04);a.ell('head',(0,.995,.80),(.055,.042,.06),l,.03);a.ell('head',(0,1.086,.900),(.031,.019,.016),'6a3a30',.006,hard=True);a.ell('head',(.032,1.040,.868),(.037,.032,.038),l,.02,mir=True);a.cap('head',(0,1.150,.76),(0,1.100,.885),.036,.030,c,.03);a.cut('head',(0,1.030,.908),(.058,1.012,.810),.0050,.0062,'2a1712',.007,mir=True);a.cut('head',(0,1.072,.912),(0,1.034,.908),.0035,.0035,'2a1712',.005);a.cut('head',(.014,1.084,.915),(.022,1.082,.906),.0048,.004,'0a0605',.004,mir=True);a.cut('head',(.097,1.205,.665),(.097,1.208,.655),.030,.026,'6b5236',.014,mir=True);a.eye((.056,1.125,.784),.0195,'d69a1e');a.ell('head',(.095,1.205,.64),(.042,.045,.020),c if not mane else d,.03,mir=True)
    if mane: a.ell('neck',(0,1.03,.46),(.275,.32,.22),d,.09);a.ell('neck',(0,.80,.44),(.21,.27,.20),'33190c',.09);a.ell('head',(0,1.22,.585),(.205,.155,.13),'7a4a20',.06);a.ell('head',(.150,1.07,.62),(.095,.19,.12),'7a4a20',.06,mir=True);a.ell('head',(0,.90,.66),(.13,.14,.12),d,.06)
    a.cap('tail',(0,.92,-.67),(0,.55,-.95),.034,.024,c,.04);a.cap('tail2',(0,.55,-.95),(0,.40,-1.22),.024,.020,c,.02);a.ell('tail2',(0,.40,-1.27),(.036,.036,.07),d,.03)
    a.ell('L_fu',(.12,.74,.32),(.080,.19,.12),c,.09,mir=True);a.cap('L_fu',(.12,.66,.31),(.125,.52,.27),.078,.058,c,.06,mir=True);a.cap('L_fl',(.125,.52,.27),(.12,.25,.31),.056,.044,c,.04,mir=True);a.cap('L_ff',(.12,.25,.31),(.12,.07,.32),.044,.046,c,.03,mir=True);a.ell('L_ff',(.12,.045,.365),(.060,.045,.082),l,.03,mir=True)
    a.ell('L_hu',(.12,.72,-.47),(.095,.22,.17),c,.1,mir=True);a.cap('L_hu',(.125,.63,-.44),(.135,.54,-.37),.100,.068,c,.07,mir=True);a.cap('L_hl',(.135,.54,-.37),(.125,.30,-.62),.064,.040,c,.05,mir=True);a.cap('L_hf',(.125,.30,-.62),(.125,.07,-.57),.038,.042,c,.03,mir=True);a.ell('L_hf',(.125,.042,-.52),(.058,.042,.085),l,.03,mir=True)
    return a,a.build((-.34,-.03,-1.38),(.34,1.42,.98),6600,fur(13,.25,l,None,(.45,2)))
def giraffe():
    a=A(.0255);c='c99a55';l='eadfc4';d='5a3518';k='140e0a'
    rig(a,(0,2.35,-.50),(0,2.45,.15),(0,2.80,.55),(0,4.55,1.28),(0,2.52,-1.02),(.20,2.20,.45),(.225,1.45,.40),(.22,.85,.45),(.20,2.15,-.65),(.235,1.50,-.50),(.22,1.02,-.86))
    a.ell('chest',(0,2.40,.33),(.38,.54,.50),c,.25);a.ell('pelvis',(0,2.28,-.22),(.38,.46,.62),c,.25);a.ell('pelvis',(0,2.26,-.68),(.33,.40,.36),c,.22);a.cap('neck',(0,2.70,.52),(0,3.45,.86),.36,.205,c,.2,sq=(.8,1,1));a.cap('neck',(0,3.45,.86),(0,4.52,1.25),.205,.135,c,.1,sq=(.85,1,1))
    a.cap('head',(0,4.60,1.28),(0,4.36,1.76),.150,.085,c,.08);a.ell('head',(0,4.33,1.80),(.085,.08,.09),l,.05);a.ell('head',(.045,4.36,1.88),(.016,.020,.012),k,.006,hard=True,mir=True);a.eye((.122,4.56,1.44),.038,'22100a',lid='3a2415',squint=.8);a.cap('head',(.065,4.68,1.24),(.085,4.90,1.17),.036,.038,d,.03,mir=True);a.ell('head',(.215,4.60,1.20),(.12,.05,.028),l,.04,roll=.25,mir=True)
    for y,z in ((3.1,.52),(3.4,.67),(3.7,.80),(4.0,.92),(4.3,1.03)): a.ell('neck',(0,y,z),(.028,.20,.09),d,.05)
    a.cap('tail',(0,2.50,-1.0),(0,1.90,-1.20),.050,.030,c,.05);a.ell('tail',(0,1.62,-1.21),(.05,.32,.05),k,.04)
    a.ell('L_fu',(.21,2.10,.44),(.16,.38,.24),c,.18,mir=True);a.cap('L_fu',(.21,1.90,.44),(.225,1.45,.40),.165,.115,c,.12,mir=True);a.cap('L_fl',(.225,1.45,.40),(.22,.85,.45),.110,.074,l,.08,mir=True);a.ell('L_ff',(.22,.85,.455),(.078,.09,.08),l,.05,mir=True);a.cap('L_ff',(.22,.85,.45),(.22,.20,.45),.062,.054,l,.05,mir=True);a.cap('L_ff',(.22,.13,.46),(.22,.035,.49),.066,.086,d,.02,hard=True,mir=True)
    a.ell('L_hu',(.20,2.02,-.66),(.17,.40,.28),c,.18,mir=True);a.cap('L_hu',(.21,1.80,-.60),(.235,1.50,-.50),.180,.120,c,.13,mir=True);a.cap('L_hl',(.235,1.50,-.50),(.22,1.02,-.84),.115,.074,c,.08,mir=True);a.ell('L_hf',(.22,1.02,-.86),(.070,.09,.08),l,.05,mir=True);a.cap('L_hf',(.22,1.02,-.85),(.22,.20,-.77),.064,.054,l,.05,mir=True);a.cap('L_hf',(.22,.13,-.75),(.22,.035,-.72),.066,.086,d,.02,hard=True,mir=True)
    return a,a.build((-.62,-.05,-1.40),(.62,5.02,2.02),7600,fur(5,.18,l,None,(1.6,9)))
out=bytearray();man={}
def put(a):
    while len(out)%4: out.append(0)
    o=len(out);out.extend(a.tobytes());return o
for n,(a,(v,N,C,f,ix,w,hard)) in dict(wolf=wolf(),bear=bear(),boar=boar(),hare=hare(),croc=croc(),horse=horse(False),zebra=horse(True),lion=cat(True),lioness=cat(False),giraffe=giraffe()).items():
    lo=v.min(0);s=v.max(0)-lo;W=np.round(w*255).astype('u1')
    man[n]=dict(n=len(v),i=f.size,**(dict(eye=[round(float(q),4) for q in a.look]) if a.look else {}),pl=lo.round(5).tolist(),ps=s.round(5).tolist(),p=put(np.round((v-lo)/s*65535).astype('<u2')),no=put(np.round(N*127).astype('i1')),c=put(np.round(np.sqrt(np.clip(C,0,1))*255).astype('u1')),h=put((hard*255).astype('u1')),si=put(ix.astype('u1')),sw=put(W),ix=put(f.astype('<u2')),bones=[[b,a.order.index(a.b[b][0]) if a.b[b][0] else -1,*[round(float(q),4) for q in a.b[b][1]]] for b in a.order])
import base64
open('assets/fauna.txt','w').write(base64.b64encode(bytes(out)).decode());json.dump(man,open('assets/fauna.json','w'),separators=(',',':'));print(len(out)/1e6)
