import numpy as np,json
from skimage.measure import marching_cubes
import fast_simplification as fs
def hexc(h): c=np.array([int(h[i:i+2],16) for i in (0,2,4)])/255; return np.where(c<=.04045,c/12.92,((c+.055)/1.055)**2.4)
class A:
    def __init__(s,vox): s.v=vox;s.p=[];s.b={};s.order=[]
    def bone(s,n,parent,pos): s.b[n]=(parent,tuple(pos));s.order.append(n)
    def cap(s,b,a,c,ra,rb,col,k=.05,sx=1,hard=False,mir=False,sq=(1,1,1)):
        s.p.append(('c',b,np.array(a,float),np.array(c,float),ra,rb,col,k,hard,np.array(sq,float)))
        if mir: m=np.array([-1,1,1]);s.p.append(('c',b.replace('L_','R_'),np.array(a)*m,np.array(c)*m,ra,rb,col,k,hard,np.array(sq,float)))
    def ell(s,b,c,r,col,k=.05,rot=0,yaw=0,roll=0,hard=False,mir=False):
        s.p.append(('e',b,np.array(c,float),np.array(r,float),rot,(yaw,roll),col,k,hard,None))
        if mir: s.p.append(('e',b.replace('L_','R_'),np.array(c)*np.array([-1,1,1]),np.array(r,float),rot,(-yaw,-roll),col,k,hard,None))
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
        return d
    def build(s,lo,hi,tris,paint):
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
        C=paint(v,N,C,hard);C=C*(.35+.65*np.clip(ao,0,1))[:,None]
        print(len(v),len(f),'verts/tris',v.min(0).round(2),v.max(0).round(2));return v,N,C,f,ix,w,hard
def noise(v,fq,seed=0):
    r=np.random.RandomState(seed);o=np.zeros(len(v))
    for i in range(10): d=r.normal(size=3)*fq;o+=np.sin(v@d+r.rand()*6.28)
    return o/10
def deer(ant):
    a=A(.0105);c1='8a5a34';c2='6f4526';be='c9ad86';dk='2a1c14';wh='efe6d6'
    B=a.bone;B('pelvis',None,(0,.98,-.30));B('chest','pelvis',(0,1.0,.05));B('neck','chest',(0,1.10,.40));B('head','neck',(0,1.52,.62));B('tail','pelvis',(0,1.04,-.62))
    for s,x in (('L',1),('R',-1)):
        B(s+'_fu','chest',(.10*x,.94,.32));B(s+'_fl',s+'_fu',(.105*x,.62,.27));B(s+'_ff',s+'_fl',(.10*x,.36,.31))
        B(s+'_hu','pelvis',(.10*x,.96,-.40));B(s+'_hl',s+'_hu',(.12*x,.66,-.31));B(s+'_hf',s+'_hl',(.11*x,.45,-.58))
    a.ell('chest',(0,.95,.20),(.175,.235,.33),c1,.12);a.ell('pelvis',(0,.96,-.12),(.17,.20,.34),c1,.14);a.ell('pelvis',(0,.99,-.42),(.155,.19,.22),c1,.12)
    a.ell('chest',(0,.83,.22),(.11,.14,.24),c2,.1);a.ell('pelvis',(0,.86,-.10),(.12,.12,.28),be,.1)
    a.cap('neck',(0,1.04,.36),(0,1.28,.50),.135,.095,c1,.12);a.cap('neck',(0,1.28,.50),(0,1.51,.61),.095,.075,c1,.08)
    a.ell('head',(0,1.545,.655),(.074,.082,.115),c1,.05,rot=.3);a.cap('head',(0,1.535,.70),(0,1.47,.90),.058,.034,c1,.045);a.ell('head',(0,1.452,.80),(.034,.026,.10),be,.03,rot=.34)
    a.ell('head',(0,1.475,.925),(.030,.026,.022),dk,.012,hard=True);a.ell('head',(.063,1.565,.695),(.016,.019,.021),'0c0806',.004,hard=True,mir=True)
    a.ell('head',(.135,1.625,.585),(.088,.040,.018),c1,.03,roll=.5,yaw=.35,mir=True);a.ell('head',(.14,1.625,.602),(.060,.024,.010),be,.01,roll=.5,yaw=.35,mir=True)
    a.cap('tail',(0,1.05,-.60),(0,.90,-.69),.035,.022,wh,.03);a.ell('pelvis',(0,.93,-.585),(.085,.12,.05),wh,.05)
    a.ell('L_fu',(.105,.88,.31),(.075,.17,.115),c1,.09,mir=True);a.cap('L_fu',(.10,.86,.31),(.105,.62,.27),.075,.045,c1,.06,mir=True)
    a.cap('L_fl',(.105,.62,.27),(.10,.36,.31),.043,.027,c1,.03,mir=True);a.ell('L_ff',(.10,.36,.312),(.029,.036,.032),c2,.02,mir=True);a.cap('L_ff',(.10,.36,.31),(.10,.11,.30),.021,.019,c2,.02,mir=True)
    a.cap('L_ff',(.10,.11,.30),(.10,.06,.325),.023,.024,c2,.02,mir=True);a.cap('L_ff',(.10,.052,.33),(.10,.018,.345),.024,.031,dk,.008,hard=True,mir=True)
    a.ell('L_hu',(.10,.88,-.40),(.085,.20,.155),c1,.09,mir=True);a.cap('L_hu',(.105,.82,-.38),(.12,.66,-.33),.095,.062,c1,.07,mir=True)
    a.cap('L_hl',(.12,.66,-.32),(.11,.45,-.565),.058,.028,c1,.04,mir=True);a.ell('L_hf',(.11,.455,-.585),(.024,.035,.034),c2,.02,mir=True);a.cap('L_hf',(.11,.45,-.575),(.11,.12,-.53),.024,.020,c2,.02,mir=True)
    a.cap('L_hf',(.11,.12,-.53),(.11,.065,-.505),.024,.024,c2,.02,mir=True);a.cap('L_hf',(.11,.055,-.50),(.11,.018,-.485),.024,.031,dk,.008,hard=True,mir=True)
    if ant:
        h='cdb48c';P=[(.035,1.61,.62),(.085,1.72,.56),(.17,1.86,.50),(.235,2.02,.52),(.225,2.17,.60)]
        for i in range(4): a.cap('head',P[i],P[i+1],.019-.003*i,.016-.003*i,h if i<3 else 'e9dcc2',.012,hard=True,mir=True)
        for s,e in ((1,(.12,1.80,.70)),(2,(.18,1.98,.66)),(3,(.33,2.15,.50)),(2,(.27,1.95,.40))): a.cap('head',P[s],e,.013,.006,h,.012,hard=True,mir=True)
    def paint(v,N,C,hard):
        n=noise(v,14)[:,None];C=np.where(hard[:,None],C,C*(1+.35*n));b=np.clip((-N[:,1]-.25)*1.6,0,1)[:,None]*(v[:,1:2]>.7)*(np.abs(v[:,2:3])<.62);C=np.where(hard[:,None],C,C*(1-b*.75)+hexc(be)*b*.75)
        bk=np.clip((N[:,1]-.6)*2,0,1)[:,None]*(v[:,1:2]>1.0);return np.where(hard[:,None],C,C*(1-.4*bk))
    return a,a.build((-.42,-.03,-.78),(.42,2.24 if ant else 1.80,1.0),9000 if ant else 7600,paint)
def bull():
    a=A(.0165);c1='3a241a';c2='241611';dk='15100d';h='d9cdb0';mz='6d584a'
    B=a.bone;B('pelvis',None,(0,1.12,-.45));B('chest','pelvis',(0,1.14,.10));B('neck','chest',(0,1.25,.62));B('head','neck',(0,1.27,1.02));B('tail','pelvis',(0,1.33,-.98))
    for s,x in (('L',1),('R',-1)):
        B(s+'_fu','chest',(.22*x,1.02,.50));B(s+'_fl',s+'_fu',(.23*x,.66,.42));B(s+'_ff',s+'_fl',(.22*x,.38,.46))
        B(s+'_hu','pelvis',(.20*x,1.08,-.66));B(s+'_hl',s+'_hu',(.24*x,.70,-.54));B(s+'_hf',s+'_hl',(.22*x,.46,-.86))
    a.ell('chest',(0,1.08,.38),(.36,.44,.48),c1,.2);a.ell('chest',(0,1.36,.42),(.20,.22,.40),c1,.2);a.ell('pelvis',(0,1.05,-.20),(.36,.37,.60),c1,.2);a.ell('pelvis',(0,1.13,-.68),(.31,.32,.34),c1,.18)
    a.cap('neck',(0,1.22,.58),(0,1.25,.98),.30,.20,c1,.18,sq=(.85,1.15,1));a.cap('neck',(0,.92,.70),(0,1.02,.98),.10,.06,c2,.14)
    a.ell('head',(0,1.28,1.09),(.165,.165,.18),c1,.08);a.cap('head',(0,1.25,1.14),(0,1.05,1.42),.135,.098,c1,.08);a.ell('head',(0,1.02,1.455),(.105,.078,.06),mz,.04);a.ell('head',(.045,1.035,1.508),(.020,.016,.012),'080505',.006,hard=True,mir=True)
    a.ell('head',(.135,1.255,1.205),(.024,.026,.03),'070505',.006,hard=True,mir=True);a.ell('head',(.28,1.30,1.03),(.125,.055,.03),c2,.05,roll=-.15,yaw=.3,mir=True)
    P=[(.12,1.42,1.07),(.27,1.47,1.08),(.38,1.55,1.15),(.40,1.68,1.23)]
    for i in range(3): a.cap('head',P[i],P[i+1],(.052,.043,.030)[i],(.043,.030,.010)[i],(h,h,'3a322a')[i],.02,hard=True,mir=True)
    a.cap('tail',(0,1.36,-.97),(0,1.00,-1.10),.035,.022,c1,.05);a.cap('tail',(0,1.0,-1.10),(0,.62,-1.09),.020,.016,c1,.03);a.ell('tail',(0,.52,-1.09),(.045,.12,.045),dk,.04)
    a.ell('L_fu',(.24,.96,.48),(.15,.30,.22),c1,.14,mir=True);a.cap('L_fu',(.23,.88,.48),(.23,.66,.43),.13,.085,c1,.1,mir=True);a.cap('L_fl',(.23,.66,.42),(.22,.38,.46),.083,.058,c1,.06,mir=True)
    a.ell('L_ff',(.22,.38,.465),(.062,.07,.066),c2,.04,mir=True);a.cap('L_ff',(.22,.36,.46),(.22,.14,.46),.046,.046,c2,.04,mir=True);a.cap('L_ff',(.22,.085,.475),(.22,.035,.49),.055,.07,dk,.02,hard=True,mir=True)
    a.ell('L_hu',(.21,1.00,-.66),(.16,.34,.27),c1,.15,mir=True);a.cap('L_hu',(.22,.88,-.62),(.24,.70,-.56),.16,.11,c1,.12,mir=True);a.cap('L_hl',(.24,.70,-.55),(.22,.46,-.85),.105,.058,c1,.07,mir=True)
    a.ell('L_hf',(.22,.46,-.865),(.05,.065,.065),c2,.04,mir=True);a.cap('L_hf',(.22,.45,-.85),(.22,.14,-.79),.048,.046,c2,.04,mir=True);a.cap('L_hf',(.22,.085,-.775),(.22,.035,-.755),.055,.07,dk,.02,hard=True,mir=True)
    def paint(v,N,C,hard):
        n=noise(v,8)[:,None];f=np.clip(1.4-np.abs(v[:,2:3]-.55)*1.5,0,1);C=np.where(hard[:,None],C,C*(1+.4*n)*(1-.35*f));return C
    return a,a.build((-.62,-.05,-1.22),(.62,1.78,1.60),9000,paint)
def elephant():
    a=A(.032);g='77706a';g2='5f5853';iv='e9dfc6';nl='b3a48f';pk='8f7a70'
    B=a.bone;B('pelvis',None,(0,2.05,-.75));B('chest','pelvis',(0,2.1,.10));B('neck','chest',(0,2.35,.95));B('head','neck',(0,2.50,1.30));B('trunk1','head',(0,2.12,1.92));B('trunk2','trunk1',(0,1.48,2.10));B('trunk3','trunk2',(0,.88,2.12));B('tail','pelvis',(0,2.25,-1.62));B('L_ear','head',(.42,2.65,1.28));B('R_ear','head',(-.42,2.65,1.28))
    for s,x in (('L',1),('R',-1)):
        B(s+'_fu','chest',(.45*x,1.85,.72));B(s+'_fl',s+'_fu',(.46*x,1.02,.70));B(s+'_ff',s+'_fl',(.46*x,.42,.72))
        B(s+'_hu','pelvis',(.42*x,1.80,-1.10));B(s+'_hl',s+'_hu',(.45*x,.98,-1.02));B(s+'_hf',s+'_hl',(.44*x,.42,-1.16))
    a.ell('chest',(0,2.02,.42),(.74,.88,.88),g,.4);a.ell('pelvis',(0,1.98,-.45),(.80,.92,1.0),g,.4);a.ell('pelvis',(0,2.05,-1.12),(.66,.76,.62),g,.35)
    a.cap('neck',(0,2.30,.90),(0,2.45,1.35),.55,.46,g,.3);a.ell('head',(0,2.58,1.52),(.46,.52,.48),g,.2);a.ell('head',(0,2.86,1.42),(.36,.26,.32),g,.2);a.ell('head',(0,2.20,1.58),(.30,.24,.34),g,.18)
    T=[(0,2.44,1.84),(0,2.12,1.98),(0,1.78,2.07),(0,1.45,2.11),(0,1.12,2.11),(0,.82,2.11),(0,.54,2.17),(0,.36,2.33)];r=[.29,.235,.195,.165,.14,.12,.10,.082];bn=['trunk1','trunk1','trunk1','trunk2','trunk2','trunk3','trunk3']
    for i in range(7): a.cap(bn[i],T[i],T[i+1],r[i],r[i+1],g,.09)
    a.ell('trunk3',(0,.35,2.40),(.055,.05,.035),pk,.03)
    a.ell('L_ear',(.80,2.36,1.20),(.46,.66,.050),g,.09,yaw=.62,roll=.12,mir=True);a.ell('L_ear',(.74,2.02,1.22),(.28,.44,.045),g2,.09,yaw=.62,roll=.25,mir=True)
    a.ell('head',(.375,2.52,1.80),(.045,.045,.05),'120c09',.012,hard=True,mir=True);a.ell('head',(.375,2.60,1.79),(.07,.045,.08),g2,.05,mir=True)
    P=[(.23,2.12,1.88),(.31,1.78,2.12),(.33,1.62,2.42),(.28,1.66,2.70)]
    for i in range(3): a.cap('head',P[i],P[i+1],(.075,.066,.050)[i],(.066,.050,.018)[i],iv,.03,hard=True,mir=True)
    a.cap('tail',(0,2.30,-1.64),(0,1.55,-1.86),.075,.035,g,.08);a.cap('tail',(0,1.55,-1.86),(0,1.12,-1.85),.034,.028,g2,.05);a.ell('tail',(0,1.02,-1.85),(.05,.16,.05),'221c19',.04)
    a.cap('L_fu',(.44,1.85,.70),(.46,1.02,.70),.36,.265,g,.25,mir=True);a.cap('L_fl',(.46,1.02,.70),(.46,.42,.72),.26,.215,g,.12,mir=True);a.cap('L_ff',(.46,.42,.72),(.46,.12,.74),.215,.25,g2,.08,mir=True)
    a.cap('L_hu',(.42,1.80,-1.10),(.45,.98,-1.02),.42,.27,g,.28,mir=True);a.cap('L_hl',(.45,.98,-1.02),(.44,.42,-1.14),.265,.205,g,.12,mir=True);a.cap('L_hf',(.44,.42,-1.14),(.44,.12,-1.11),.205,.235,g2,.08,mir=True)
    for leg,z,x in (('L_ff',.74,.46),('L_hf',-1.11,.44)):
        for t in (-.6,0,.6): a.ell(leg,(x+np.sin(t)*.235,.09,z+np.cos(t)*.235),(.058,.07,.035),nl,.015,yaw=t,hard=True,mir=True)
    def paint(v,N,C,hard):
        n=noise(v,4)[:,None];m=noise(v,1.3,3)[:,None];dirt=np.clip((.9-v[:,1:2])/.9,0,1)*.5+np.clip(m,0,1)*.35;C=np.where(hard[:,None],C,C*(1+.3*n));return np.where(hard[:,None],C,C*(1-dirt)+hexc('7d6248')*dirt)
    return a,a.build((-1.42,-.17,-2.08),(1.42,3.25,2.86),11000,paint)
out=bytearray();man={}
def put(a):
    while len(out)%4: out.append(0)
    o=len(out);out.extend(a.tobytes());return o
for n,(a,(v,N,C,f,ix,w,hard)) in dict(deer=deer(False),stag=deer(True),bull=bull(),elephant=elephant()).items():
    lo=v.min(0);s=v.max(0)-lo;W=np.round(w*255).astype('u1')
    man[n]=dict(n=len(v),i=f.size,pl=lo.tolist(),ps=s.tolist(),p=put(np.round((v-lo)/s*65535).astype('<u2')),no=put(np.round(N*127).astype('i1')),c=put(np.round(np.sqrt(np.clip(C,0,1))*255).astype('u1')),h=put((hard*255).astype('u1')),si=put(ix.astype('u1')),sw=put(W),ix=put(f.astype('<u2')),bones=[[b,a.order.index(a.b[b][0]) if a.b[b][0] else -1,*map(float,a.b[b][1])] for b in a.order])
open('assets/animals.bin','wb').write(out);json.dump(man,open('assets/animals.json','w'),separators=(',',':'));print(len(out)/1e6)
