# Every road vehicle of Halcyon Bay except the two from the first day (vandal, marlow), built from a few dozen measures each.
# python3 build/fleet.py            all of them, written to assets/
# python3 build/fleet.py sedan suv  only these, for a quick look
import json,base64,sys,numpy as np
src=open('build/cars.py').read();head=src[:src.index("for n,fn,st in (('vandal'")].replace("zs=np.linspace(z0,z1,ns)","zs=STA(z0,z1,ns)").replace("(16,[1,1,1,1,1,1,1])","(23,[1,1,1,1,1,1,1])")
def STA(z0,z1,n): # stations: close together at both ends, where a car is round
    u=np.linspace(0,1,n);e=.30 if n>20 else .12;u=u+e*(-np.sin(2*np.pi*u)/(2*np.pi));return z0+(z1-z0)*u
exec(compile(head,'cars.py','exec'),globals())
fsrc=open('build/future.py').read();exec(compile(fsrc[fsrc.index('AEROLOW='):fsrc.index("FLEET=(")],'future.py','exec'),globals())
C=lambda *a:np.array(a,float)
class Skin: # the painted shell, to lay things on
    def __init__(s,zs,V,T): s.zs,s.V,s.T=zs,V,T;d=np.gradient(V,axis=0),np.gradient(V,axis=1);N=np.cross(d[1],d[0]);N/=np.linalg.norm(N,axis=-1,keepdims=True)+1e-9;f=(N*(V-C(0,.55,0)*1)).sum(-1);N[f<0]*=-1;s.N=N
    def at(s,z,t):
        i=np.clip(np.searchsorted(s.zs,z)-1,0,len(s.zs)-2);j=np.clip(np.searchsorted(s.T,t)-1,0,len(s.T)-2);a=np.clip((z-s.zs[i])/(s.zs[i+1]-s.zs[i]),0,1);b=np.clip((t-s.T[j])/(s.T[j+1]-s.T[j]),0,1);w=[(1-a)*(1-b),(1-a)*b,a*(1-b),a*b]
        p=sum(k*s.V[x,y] for k,(x,y) in zip(w,((i,j),(i,j+1),(i+1,j),(i+1,j+1))));n=sum(k*s.N[x,y] for k,(x,y) in zip(w,((i,j),(i,j+1),(i+1,j),(i+1,j+1))));return p,n/(np.linalg.norm(n)+1e-9)
    def line(s,M,mat,pts,w=.007,off=.0025,mirror=True,step=.05): # a ribbon that follows the skin along points (z, t)
        if LOW==2: return
        if LOW: step*=2.2
        P=[];N=[]
        for (z0,t0),(z1,t1) in zip(pts,pts[1:]):
            n=max(1,int(np.ceil(max(abs(z1-z0)/step,abs(t1-t0)/.22))))
            for k in range(n+(pts[-1]==(z1,t1))): u=k/n;p,q=s.at(z0+(z1-z0)*u,t0+(t1-t0)*u);P.append(p+q*off);N.append(q)
        P=np.array(P);N=np.array(N);D=np.gradient(P,axis=0);D/=np.linalg.norm(D,axis=1,keepdims=True)+1e-9;S=np.cross(D,N);S/=np.linalg.norm(S,axis=1,keepdims=True)+1e-9;v=np.stack([P-S*w/2,P+S*w/2],1).reshape(-1,3);f=[]
        for i in range(len(P)-1): a=2*i;f+=[(a,a+1,a+3),(a,a+3,a+2)]
        g=v[np.array(f)];nn=np.cross(g[:,1]-g[:,0],g[:,2]-g[:,0]);flip=(nn*N[[int(q[0]/2) for q in f]]).sum(1)<0;f=[t[::-1] if fl else t for t,fl in zip(f,flip)];M.add(mat,v,f,None,60,mirror)
    def patch(s,M,mat,z0,z1,t0,t1,off=.004,mirror=True,nz=8,nt=5,cut=0): # a piece of the skin, lifted: lamps, badges, flaps. cut: slanted ends
        if LOW==2 and mat in('well','chrome','carbon'): return
        if LOW: nz=max(2,nz//2);nt=max(1,nt//2)
        v=[];nm=[]
        for i in range(nz+1):
            for j in range(nt+1): b=j/nt;z=z0+(z1-z0)*i/nz+cut*(b-.5)*(1-2*abs(i/nz-.5)*0);p,q=s.at(z,t0+(t1-t0)*b);v.append(p+q*off);nm.append(q)
        f=[]
        for i in range(nz):
            for j in range(nt): q=i*(nt+1)+j;f+=[(q,q+1,q+nt+2),(q,q+nt+2,q+nt+1)]
        v=np.array(v);nm=np.array(nm);g=v[np.array(f)];nn=np.cross(g[:,1]-g[:,0],g[:,2]-g[:,0]);flip=(nn*nm[[q[0] for q in f]]).sum(1)<0;f=[t[::-1] if fl else t for t,fl in zip(f,flip)];M.add(mat,v,f,None,60,mirror)
def ball(M,mat,c,r,ax='z',sgn=1,n=16,mirror=True,flat=.5): # a round lens
    if LOW==2: return
    pr=[(sgn*0,r),(sgn*r*flat*.7,r*.72),(sgn*r*flat,r*.3),(sgn*r*flat*1.05,0)];M.lathe(mat,pr if (ax=='z')==(sgn>0) or ax!='z' else pr[::-1],n,ax,c,mirror,ang=70);M.lathe(mat,pr[::-1],n,ax,c,mirror,ang=70)
def disc2(M,mat,c,r,h,ax='x',n=20,mirror=False): M.lathe(mat,[(-h,0),(-h,r),(h,r),(h,0)],n,ax,c,mirror,ang=40);M.lathe(mat,[(h,0),(h,r),(-h,r),(-h,0)],n,ax,c,mirror,ang=40)
def alloy(R,w,r,n=10,kind='y',col='rim'): # cast wheels: y, five, mesh, steel, turbine
    M=Mesh();h=w/2;M.lathe('rubber',[(-h*.80,r-.004),(-h*.98,r+.02),(-h,(r+R)/2),(-h*.93,R-.022),(-h*.80,R-.004),(-h*.4,R),(h*.4,R),(h*.80,R-.004),(h*.93,R-.022),(h,(r+R)/2),(h*.98,r+.02),(h*.80,r-.004)],48,ang=42)
    if not LOW:
        for x in (-.3,0,.3): M.lathe('well',[(h*x-.006,R+.0006),(h*x+.006,R+.0006)],48)
    M.lathe(col,[(h*.80,r+.004),(h*.90,r-.004),(h*.86,r-.016),(h*.60,r-.024),(-h*.7,r-.030),(-h*.8,r)],48,ang=30);M.lathe('well',[(-h*.55,0),(-h*.55,r-.03)],24);M.lathe('disc',[(-.030,.0),(-.030,r*.74),(-.012,r*.74),(-.012,.0)],32)
    def spoke(a,r0,r1,w0,w1,x0,x1,d=.022):
        v=[]
        for rr,ww,xx in ((r0,w0,x0),((r0+r1)/2,(w0+w1)/2*.92,(x0+x1)/2-.004),(r1,w1,x1)):
            t=C(np.cos(a),np.sin(a));m=C(-t[1],t[0])
            for sx,sn in ((-d,-1),(-d,1),(0,.62),(0,-.62)): q=t*rr+m*ww*sn;v.append((xx+sx,q[0],q[1]))
        f=[]
        for k in (0,4):
            for j in range(4): j2=(j+1)%4;f+=[(k+j,k+j2,k+4+j2),(k+j,k+4+j2,k+4+j)]
        M.add(col,v,f,None,35);M.add(col,v,[t[::-1] for t in f],None,35)
    if LOW and kind!='steel': n=5;kind='five' if kind!='five' else kind
    if kind=='y':
        for i in range(n//2):
            a=2*np.pi*i/(n//2);spoke(a,.05,r*.62,.026,.020,h*.62,h*.70)
            for e in (-1,1): spoke(a+e*.13,r*.52,r-.012,.012,.017,h*.67,h*.80)
    elif kind=='five':
        for i in range(n): spoke(2*np.pi*i/n,.05,r-.010,.040 if n<6 else .022,.030 if n<6 else .018,h*.60,h*.80)
    elif kind=='mesh':
        for i in range(n):
            a=2*np.pi*i/n
            for e in (-1,1): v0=a;spoke(v0+e*.10,.05,r-.010,.010,.013,h*.62,h*.80,.018)
    elif kind=='turbine':
        for i in range(n): spoke(2*np.pi*i/n,.06,r-.010,.018,.034,h*.64,h*.74,.03)
    else:
        M.lathe('plate' if kind=='cap' else col,[(h*.55,r-.02),(h*.70,r*.72),(h*.62,r*.50),(h*.80,r*.24),(h*.84,0)],32,ang=50)
        for i in range(8 if not LOW else 0): a=2*np.pi*i/8;M.box('well',(h*.665,np.cos(a)*r*.62,np.sin(a)*r*.62),(.004,.020,.012),rx=-a)
    M.lathe(col,[(h*.40,.07),(h*.70,.062),(h*.76,.040)],20);M.lathe('chrome',[(h*.76,.040),(h*.80,.026),(h*.80,.0)],16)
    if not LOW:
        for i in range(5): a=2*np.pi*i/5+.3;disc2(M,'well',(h*.70,np.cos(a)*.052,np.sin(a)*.052),.008,.012,'x',6)
    return M
def twin(R,w,r,n=8,wire=0): # a wheel seen from both sides
    M=Mesh();h=w/2;M.lathe('rubber',[(h*.62,r-.004),(h*.92,r+.02),(h,(r+R)/2),(h*.72,R-.020),(h*.3,R-.002),(-h*.3,R-.002),(-h*.72,R-.020),(-h,(r+R)/2),(-h*.92,r+.02),(-h*.62,r-.004)][::-1],44,ang=50);c='chrome' if wire else 'rim';M.lathe(c,[(h*.62,r),(h*.66,r-.014),(h*.35,r-.026),(-h*.35,r-.026),(-h*.66,r-.014),(-h*.62,r)],44,ang=40)
    k=(12 if LOW==2 else 14 if LOW else 28) if wire else n
    if LOW==2: k=5
    for i in range(k):
        a=2*np.pi*i/k
        if wire: b=a+(.35 if i%2 else -.35);tube(M,'chrome',(h*.30*(1 if i%4<2 else -1),.030*np.cos(b),.030*np.sin(b)),(0,(r-.02)*np.cos(a),(r-.02)*np.sin(a)),.0028 if not LOW else .005,4)
        else: b=a+.16;tube(M,c,(0,.035*np.cos(b),.035*np.sin(b)),(0,(r-.02)*np.cos(a),(r-.02)*np.sin(a)),.016,6)
    M.lathe(c,[(-h*.55,0),(-h*.55,.040),(-h*.2,.055),(h*.2,.055),(h*.55,.040),(h*.55,0)],16)
    for s in (1,-1): M.lathe('disc',[(s*h*.60-.003,r*.46),(s*h*.60-.003,r*.74),(s*h*.60+.003,r*.74),(s*h*.60+.003,r*.46)],28)
    return M
def road(M,L,W,H,gc,wb,R,ww,hood,belt,deck,nose,cowl,wst,rfr,rgb,side,pill,**o):
    """z runs forward. hood/belt/deck/nose: heights. cowl: foot of the windscreen, wst: its top, rfr: end of the roof, rgb: foot of the rear window. side: ends of the side glass, pill: pillars"""
    g=o.get;z0,z1=-L/2,L/2;h=W/2;wf,wr=wb;mid=(gc+belt)/2+g('mid',.05);rx=g('rx',.70);nw=g('nw',.52);tw=g('tw',.60);fl=g('flare',.012);cr=g('crown',.040);wag=rgb<=z0+.32
    Z=[z0,z0+.05,z0+.17,wr-.40,wr,wr+.42,wf-.42,wf,wf+.40,z1-.20,z1-.055,z1];F=lambda a,b,s:a+(b-a)*s
    def row(x,ys): xs=[tw*x,F(tw,1,.62)*x,.955*x,.985*x,x+fl,x*.995,x*.995,x+fl,.985*x,.93*x,F(nw,1,.55)*x,nw*x];return {z:(h*a,b) for z,a,b in zip(Z,xs,ys)}
    K=[None]*8;nb=g('bump',.0)
    K[1]=row(.955,[gc+.16,gc+.10,gc+.06,gc+.02]+[gc]*5+[gc+.02,gc+.05,gc+.08]);K[0]={z:(0,y) for z,(x,y) in K[1].items()}
    K[2]=row(.992,[gc+.24,gc+.21,gc+.18,gc+.15,gc+.13,gc+.11,gc+.11,gc+.13,gc+.14,gc+.15,gc+.17,gc+.20])
    K[3]=row(1.0,[mid+.03,mid+.02,mid+.01]+[mid]*6+[mid-.02,min(mid,F(gc,nose,.55)),F(gc,nose,.55)])
    sh=g('shoulder',.045);K[4]=row(.968,[deck-.10,deck-.075,deck-.06,F(deck,belt,.4)-sh,F(deck,belt,.8)-sh,belt-sh,F(belt,hood,.6)-sh,hood-sh*.9,F(hood,nose,.35)-sh,F(hood,nose,.72)-sh,nose-.075,nose-.085])
    K[5]=row(.90,[deck-.030,deck-.008,deck,F(deck,belt,.45),F(deck,belt,.9),belt,F(belt,hood,.55),hood+.004,F(hood,nose,.32),F(hood,nose,.66)+.004,nose-.006,nose-.02])
    for z in (wf-.42,wf,wf+.40): K[5][z]=(K[5][z][0]*g('hoodx',.955),K[5][z][1])
    zt=[(z0,deck-.012),(z0+.06,deck+.008),(rgb,deck+.022),(rfr,H-.060),((rfr*.45+wst*.55),H),(wst,H-.055),(cowl,hood+.040),(F(cowl,z1,.45),F(hood,nose,.24)+.028),(z1-.22,F(hood,nose,.70)+.018),(z1-.05,nose+.004),(z1,nose-.012)]
    if wag: t=g('tail',belt+.02);zt=[(z0,t-.10),(z0+.05,t),(rgb+.02,t+.06),(rfr,H-.055),((rfr*.35+wst*.65),H),(wst,H-.052),(cowl,hood+.040),(F(cowl,z1,.45),F(hood,nose,.24)+.028),(z1-.22,F(hood,nose,.70)+.018),(z1-.05,nose+.004),(z1,nose-.012)]
    if g('prof'): zt=g('prof')
    X={}
    for z,y in zt:
        f=np.clip((y-hood)/(H-hood),0,1);ends=np.clip(min(z1-z,z-z0)/.22,0,1);b=.80 if z>0 else .82;X[z]=(h*(rx*f+(1-f)*b*g('lid',.92))*(.62+.38*ends if f<.2 else 1),y-(cr if f>.3 else cr*.4))
    K[6]=X;K[7]={z:(0,y) for z,y in zt}
    if wag: K[5][z0]=(h*tw*.9,g('tail',belt)-.12);K[5][z0+.05]=(h*F(tw,1,.62)*.9,g('tail',belt)-.02);K[5][z0+.17]=(h*.90*.955,F(belt,g('tail',belt),.6))
    s0,s1=side;gl=g('glass',(5.10,5.90))
    def mats(z,t):
        if t<1: return 'carbon'
        if t<1.99 and (g('skirt') or abs(z)<wf-R*.6): return 'carbon'
        if gl[0]<t<gl[1] and s0<z<s1: return 'glass' if not any(abs(z-p)<g('pw',.035) for p in pill) else 'carbon'
        if t>6.10 and wst+.02<z<cowl-.03: return 'glass'
        if t>6.16 and rgb+(.10 if wag else .06)<z<rfr-.02 and g('rear',1): return 'glass'
        if g('bed') is not None and t>5.05 and z<g('bed'): return 'carbon'
        if g('mats'): return g('mats')(z,t) or 'paint'
        return 'paint'
    pw=g('pw',.035);SNAP[:]=[wst+.02,cowl-.03,s0,s1]+([rgb+(.10 if wag else .06),rfr-.02] if g('rear',1) else [])+([z for p in pill for z in (p-pw,p+pw)] if LOW!=2 else [])
    A=R+g('arch',.050);zs,V,T2=body(M,K,g('ns',132),[3,3,6,6,5,7,8],{1,4,5} if g('soft',1) else {1,2,4,5},[(wf,R,A,h*.58),(wr,R,A,h*.58)],mats,'paint','paint');S=Skin(zs,V,T2)
    # ---- shut lines
    d0=s1-.0;D=[s1+.0]+[p for p in pill if g('doors',1)];last=g('rear_door',s0+.10);dl=lambda z,l=0,z2=None:S.line(M,'well',[(z,5.04),(z-l*.35,4.2),(z-l,2.9),(z2 if z2 is not None else z-l,2.05)])
    fd=g('door0',min(s1-.06,wf-R-.12));dl(fd,-.02 if fd+.04<wf-R else 0)
    for i,p in enumerate(pill[:g('ndoor',9)]): dl(p,0)
    if len(pill)>=1 and g('ndoor',9)>1: dl(max(last,wr+R*.55),-.0,None) if g('five',1)==0 else S.line(M,'well',[(last,5.04),(last+.02,4.2),(max(last+.10,wr+R+.075),2.9),(max(last+.10,wr+R+.095),2.05)])
    if g('lines',1):
        S.line(M,'well',[(cowl+.03,5.06),(F(cowl,z1,.5),5.03),(z1-.20,5.03)]);S.line(M,'well',[(cowl+.03,5.06),(cowl+.03,7)],step=.02);S.line(M,'well',[(z1-.20,5.03),(z1-.115,5.6),(z1-.10,7)],step=.02)
        if not wag and rgb>z0+.35 and g('bed') is None: S.line(M,'well',[(rgb-.02,5.10),(rgb-.02,7)],step=.02);S.line(M,'well',[(rgb-.02,5.10),(z0+.10,5.05),(z0+.045,4.6)])
        if wag: S.line(M,'well',[(z0+.13,5.05),(z0+.115,4.2),(z0+.11,3.2)],step=.02)
        S.line(M,'well',[(z1-.30,2.15),(z1-.34,3.2),(z1-.30,3.9)],step=.02);S.line(M,'well',[(z0+.30,2.15),(z0+.33,3.2),(z0+.30,3.9)],step=.02)
        zf=wr-.10;S.line(M,'well',[(zf,4.15),(zf-.13,4.15),(zf-.13,4.62),(zf,4.62),(zf,4.15)],.004)
    # ---- brightwork round the windows
    cw=g('brite','chrome')
    if cw: S.line(M,cw,[(s0+.01,5.07),(s1-.01,5.07)],.016,.004)
    if g('briteTop'): S.line(M,cw,[(s0+.02,5.93),(max(wst,s0+.5),5.93)],.012,.004)
    # ---- handles
    for z in g('handles',[ (p+.13) for p in ([pill[0]] if pill else [])]+([last+.17] if len(pill)>=1 and g('ndoor',9)>1 else [])):
        p,q=S.at(z,4.35);S.patch(M,'well',z-.085,z+.085,4.18,4.50,.002);M.box(g('hmat','paint') if not LOW else 'chrome',p+q*.022,(.010,.011,.085),mirror=True)
    # ---- mirrors, wipers, aerial, plates
    mz=g('mirror',cowl-.42);my=belt+g('my',.085);mx=h*.965+.10;M.lathe('paint' if not g('mirrork') else 'carbon',[(mz+.075,0),(mz+.065,.030),(mz+.035,.056),(mz-.03,.064),(mz-.045,.060)],12,'z',(mx,my,0),True,ang=70) if not g('sqm') else M.box(g('sqm'),(mx,my+.03,mz),(.075,.115,.045),mirror=True)
    M.box('mirror',(mx,my+(.03 if g('sqm') else 0),mz-.047),(.048 if not g('sqm') else .064,.048 if not g('sqm') else .10,.002),mirror=True);M.box('carbon',(h*.925,my-.045,mz+.01),(.075,.012,.024),rz=.35,mirror=True)
    if not LOW:
        for x,a in ((.10,.10),(-.42,.06)): tube(M,'carbon',(x,hood+.055,cowl-.02),(x+.46,hood+.115+a*.2,cowl-.12),.008,4)
        if not g('noaerial'): M.prism('paint',[(rfr+.16,H-.035),(rfr-.03,H+.020),(rfr-.06,H-.050)],-.012,.012)
    y=F(gc,nose,g('plateF',.36));M.box('plate',(0,y,z1+.006),(.26,.056,.006));yr=g('plateR',F(gc,deck,.62));M.box('plate',(0,yr,z0-.004 if not wag else z0-.002),(.26,.056,.006))
    # ---- the face
    f=g('face','modern');cx=h*nw;gy=F(gc,nose,.70)
    if f=='modern': # a wide grille between slim lamps, a dark intake below
        M.box('carbon',(0,gy,z1+.001),(cx*.92,(nose-gc)*.125,.012),taper=(1.06,1))
        for k in range(5): M.box('chrome' if k in(0,4) else 'louver',(0,gy+(k-2)*(nose-gc)*.052,z1+.012),(cx*(.90+.012*k),.005,.006))
        disc2(M,'chrome',(0,gy+.004,z1+.018),.052,.006,'z',20);M.box('carbon',(0,gc+.13,z1-.002),(cx*.98,.045,.014),taper=(.94,1));S.patch(M,'carbon',z1-.17,z1-.02,2.05,2.62,.004)
        S.patch(M,'lampglass',z1-.34,z1-.012,3.95,4.62,.004,cut=-.05);S.patch(M,'ledF',z1-.33,z1-.015,4.44,4.58,.008);S.patch(M,'lampO',z1-.32,z1-.05,3.98,4.08,.008)
        for dz,tt in ((.055,4.22),(.125,4.24)): p,q=S.at(z1-dz,tt);ball(M,'lampW',p+q*.004,.030)
    elif f=='round': # two round eyes and a chrome bar
        p,q=S.at(z1-.10,4.10);r=g('eye',.098);c=(p[0]-.02,p[1]+.005,z1-.055);M.lathe('chrome',[(-.03,r+.014),(.030,r+.014),(.034,r),(.010,r-.004)],28,'z',c,True);ball(M,'lampW',(c[0],c[1],c[2]+.012),r,flat=.32,n=22);M.box('chrome',(0,F(gc,nose,.46),z1+.020),(cx*1.25,.020,.018),taper=(.98,.7));M.box('carbon',(0,gc+.15,z1),(cx*.9,.050,.010))
        for k in range(3): M.box('chrome',(0,gc+.12+k*.03,z1+.011),(cx*.86,.004,.004))
        disc2(M,'chrome',(0,nose-.085,z1+.004),.040,.008,'z',18);ball(M,'lampO',(c[0]+.02,c[1]-r-.055,z1-.030),.030)
    elif f=='block': # square lamps in a full-width black face
        M.box('carbon',(0,gy,z1+.002),(cx*1.18,(nose-gc)*.155,.014))
        for k in range(7): M.box('louver',(cx*.80*(k-3)/3,gy,z1+.017),(.020,(nose-gc)*.120,.008))
        for s in (1,): r=(nose-gc)*.115;c=(cx*1.05,gy,z1+.004);M.lathe('chrome',[(0,r+.012),(.026,r+.012),(.028,r),(.008,r-.004)],24,'z',c,True);ball(M,'lampW',(c[0],c[1],c[2]+.006),r,flat=.3,n=20)
        M.box('carbon',(0,F(gc,nose,.24),z1+.045),(h*.90,.075,.085),taper=(1,.86));M.box('lampO',(h*.80,gy+.01,z1-.03),(.030,.050,.02),mirror=True);M.box('ledF',(h*.62,F(gc,nose,.25),z1+.128),(.055,.026,.006),mirror=True);M.box('chrome',(0,F(gc,nose,.18),z1+.130),(.20,.012,.004))
    elif f=='sport': # low, no upper grille: big openings and slim lamps on the wings
        M.box('carbon',(0,gc+.135,z1+.001),(cx*1.02,.062,.012),taper=(.9,1));S.patch(M,'carbon',z1-.24,z1-.015,2.10,3.15,.004,cut=-.03)
        for k in range(3): M.box('louver',(0,gc+.10+k*.035,z1+.013),(cx*.92,.005,.004))
        S.patch(M,'lampglass',z1-.62,z1-.22,4.30,4.86,.004,cut=.06);S.patch(M,'ledF',z1-.60,z1-.23,4.34,4.42,.008);disc2(M,'chrome',(0,nose-.045,z1-.020),.030,.006,'z',18)
        for dz in (.32,.42): p,q=S.at(z1-dz,4.62);ball(M,'lampW',p+q*.002,.034,'z')
        M.plate('carbon',[(.40,z1+.045),(cx*1.2,z1-.02),(h*.93,z1-.32),(h*.93,z1-.40)],gc+.004,gc+.020)
    elif f=='classic': # four small round lamps in a chrome grille, chrome bumper
        M.box('carbon',(0,gy,z1+.003),(cx*1.30,(nose-gc)*.17,.016))
        for k in range(6): M.box('chrome',(0,gy+(k-2.5)*(nose-gc)*.050,z1+.021),(cx*1.26,.004,.004))
        M.box('chrome',(0,gy+(nose-gc)*.17,z1+.018),(cx*1.32,.010,.010));M.box('chrome',(0,gy-(nose-gc)*.17,z1+.018),(cx*1.32,.010,.010))
        for x in (.72,1.06): c=(cx*x,gy,z1+.008);M.lathe('chrome',[(0,.082),(.026,.082),(.030,.072),(.012,.068)],24,'z',c,True);ball(M,'lampW',(c[0],c[1],c[2]+.010),.068,flat=.3,n=18)
        by=F(gc,nose,.33);M.box('chrome',(0,by,z1+.055),(h*.88,.050,.035),taper=(.985,.6));S.line(M,'chrome',[(z1-.42,2.95),(z1-.03,2.95)],.085,.016);M.box('lampO',(h*.60,by-.10,z1+.02),(.07,.025,.02),mirror=True)
    elif f=='van':
        M.box('carbon',(0,gy-.05,z1+.002),(cx*1.0,(nose-gc)*.14,.014))
        for k in range(4): M.box('louver',(0,gy-.05+(k-1.5)*(nose-gc)*.060,z1+.017),(cx*.96,.008,.006))
        disc2(M,'chrome',(0,gy-.02,z1+.022),.062,.006,'z',20);S.patch(M,'carbon',z1-.30,z1-.005,2.0,3.05,.006);M.box('carbon',(0,gc+.17,z1+.004),(cx*1.02,.11,.018));S.patch(M,'lampglass',z1-.32,z1-.015,3.75,4.66,.005);S.patch(M,'lampO',z1-.31,z1-.18,3.8,4.6,.008)
        for dz in (.06,.13): p,q=S.at(z1-dz,4.2);ball(M,'lampW',p+q*.004,.046)
    # ---- the back
    b=g('back','modern');cx=h*tw
    if b=='modern':
        S.patch(M,'ledR',z0+.012,z0+.30,3.95,4.66,.004,cut=.05);S.patch(M,'lampO',z0+.02,z0+.12,3.98,4.18,.007);S.patch(M,'plate',z0+.03,z0+.10,4.22,4.34,.007);M.box('ledR',(0,F(gc,deck,.84),z0-.003),(cx*.98,.012,.006));disc2(M,'chrome',(0,F(gc,deck,.90) if not wag else F(gc,deck,.95),z0-.008),.044,.005,'z',18)
        M.box('carbon',(0,gc+.17,z0-.002),(cx*1.0,.065,.012));S.patch(M,'carbon',z0+.015,z0+.22,2.02,2.55,.004);S.patch(M,'ledR',z0+.03,z0+.12,2.62,2.76,.006)
        M.lathe('chrome',[(z0-.022,.026),(z0-.022,.036),(z0+.12,.036)],14,'z',(cx*.80,gc+.115,0),True);M.lathe('hot',[(z0+.0,.027),(z0+.0,0)],12,'z',(cx*.80,gc+.115,0),True)
    elif b=='tall': # lamps up the corners of a van, an estate or a big car
        S.patch(M,'ledR',z0+.02,z0+.15,3.5,4.9,.005,nt=8);S.patch(M,'lampO',z0+.03,z0+.13,4.0,4.2,.009);S.patch(M,'plate',z0+.03,z0+.13,4.3,4.45,.009);M.box('carbon',(0,gc+.16,z0-.012),(cx*1.06,.085,.03));disc2(M,'chrome',(0,F(gc,belt,.80),z0-.006),.045,.005,'z',18)
        M.lathe('chrome',[(z0-.012,.024),(z0-.012,.032),(z0+.12,.032)],12,'z',(cx*.75,gc+.05,0),False)
    elif b=='sport':
        S.patch(M,'ledR',z0+.012,z0+.24,4.28,4.52,.005);M.box('ledR',(0,F(gc,deck,.82),z0-.004),(cx*1.0,.013,.006));M.box('carbon',(0,gc+.20,z0-.004),(cx*1.04,.105,.016),taper=(1.03,1))
        for x in (.12,.30,.48): M.prism('carbon',[(z0+.30,gc+.02),(z0-.03,gc+.08),(z0-.03,gc+.20),(z0+.20,gc+.12)],x-.006,x+.006,mirror=True)
        for x in (.60,.75): M.lathe('chrome',[(z0-.045,.036),(z0-.045,.046),(z0+.12,.046)],18,'z',(cx*x,gc+.20,0),True);M.lathe('hot',[(z0-.02,.037),(z0-.02,0)],14,'z',(cx*x,gc+.20,0),True)
    elif b=='classic':
        M.box('carbon',(0,F(gc,deck,.72),z0-.002),(cx*1.24,(deck-gc)*.13,.012))
        for x in (.62,.86,1.10): M.box('ledR',(cx*x,F(gc,deck,.72),z0-.014),(cx*.105,(deck-gc)*.105,.010),mirror=True)
        M.box('chrome',(0,F(gc,deck,.42),z0-.050),(h*.88,.050,.035),taper=(.985,.6));S.line(M,'chrome',[(z0+.42,2.95),(z0+.03,2.95)],.085,.016)
        for x in (.52,.62): M.lathe('chrome',[(z0-.02,.024),(z0-.02,.032),(z0+.3,.032)],14,'z',(h*x,gc+.045,0),True)
    elif b=='round':
        p,q=S.at(z0+.10,3.95);xl=h*F(tw,1,.40);disc2(M,'chrome',(xl,p[1],z0+.022),.072,.020,'z',20,True);ball(M,'ledR',(xl,p[1],z0+.004),.062,sgn=-1);disc2(M,'lampO',(xl,p[1]-.105,z0+.020),.036,.020,'z',14,True);M.box('chrome',(0,F(gc,deck,.44),z0-.020),(cx*1.2,.020,.018))
    # ---- inside
    s=cowl-.66;M.box('inside',(0,min(belt-.10,hood-.075),cowl-.30),(h*.70,.09,.22),taper=(1,.7));M.box('inside',(0,gc+.17,(s0+s1)/2),(h*.78,.03,(s1-s0)/2))
    for sg in (1,-1): M.box('seat2',(sg*.37,gc+.38,s-.38),(.23,.10,.25));ht=min(1,(H-.20-gc)/1.08);M.box('seat2',(sg*.37,gc+.40+.28*ht,s-.68),(.22,.28*ht,.055),rx=-.20,taper=(.85,1));M.box('seat2',(sg*.37,gc+.40+.61*ht,s-.76),(.115,.070*ht,.040),rx=-.20)
    if s0<-.8 and g('bed') is None and H>1.4: M.box('seat2',(0,gc+.38,s-1.24),(.62,.10,.25));M.box('seat2',(0,gc+.68,s-1.52),(.62,.27,.055),rx=-.24)
    M.lathe('inside',[(-.012,.165),(0,.182),(.012,.165)],16,'z',(-.37,belt+.01,cowl-.54),rx=.4)
    if g('clad'): # black plastic over the wheels and along the sills
        for wz in wb:
            a=np.linspace(-.05,np.pi+.05,8 if LOW else 22);v=[];
            for t in a:
                for rr,dx in ((A+.002,.012),(A+.065,.014),(A+.075,-.03)): zz=wz+rr*np.cos(t);yy=R+rr*np.sin(t);v.append((np.interp(zz,zs,V[:,np.abs(T2-3).argmin(),0])+dx,max(yy,gc+.02),zz))
            f=[]
            for i in range(len(a)-1):
                for j in range(2): q=i*3+j;f+=[(q,q+1,q+4),(q,q+4,q+3)]
            if LOW!=2: M.add('carbon',v,f,None,50,True);M.add('carbon',v,[t[::-1] for t in f],None,50,True)
        S.patch(M,'carbon',wr+R+.1,wf-R-.1,1.95,2.55,.012,nz=4,nt=2)
    i=dict(wb=[wf,wr],R=[R,g('R2',R)],track=[h-ww/2-.022,h-g('ww2',ww)/2-.018],w=[ww,g('ww2',ww)],L=L,W=W,H=H,seat=[-.37,gc+.52,s-.36],cowl=cowl,rgb=rgb,z=[z0,z1],hood=hood,belt=belt,top=H,lines=1);return i,S
def rails(M,H,x,z0,z1,mat='chrome'):
    for s in (1,-1): tube(M,mat,(s*x,H+.045,z0),(s*x,H+.045,z1),.016);[M.box(mat,(s*x,H+.015,z),(.014,.030,.035)) for z in (z0+.05,(z0+z1)/2,z1-.05)]
# ---------- the cars
def sedan(): M=Mesh();i,S=road(M,4.84,1.86,1.45,.165,(1.42,-1.42),.335,.225,.90,.935,1.00,.72,.99,.30,-.74,-1.52,(-1.32,.86),(-.20,),R2=.335);return M,i
def taxi():
    M=Mesh();i,S=road(M,4.84,1.86,1.45,.165,(1.42,-1.42),.335,.225,.90,.935,1.00,.72,.99,.30,-.74,-1.52,(-1.32,.86),(-.20,),brite='carbon')
    M.box('carbon',(0,1.462,-.15),(.30,.014,.10));M.box('sign',(0,1.545,-.15),(.27,.070,.085),taper=(.88,.55))
    if LOW!=2:
        for r in (0,1):
            for k in range(26): z=-1.55+k*.10; S.patch(M,'well',z,z+.05,3.52+.20*r,3.72+.20*r,.003,nz=1,nt=1) if (k+r)%2==0 or 1 and (k%1==0 and r==((k)%2)) else None
    return M,i
def police():
    M=Mesh();i,S=road(M,4.90,1.88,1.47,.17,(1.44,-1.42),.345,.235,.91,.945,1.01,.74,.99,.30,-.74,-1.52,(-1.32,.86),(-.20,),brite='carbon')
    M.box('carbon',(0,1.500,-.12),(.60,.020,.13));M.box('barR',(-.33,1.553,-.12),(.26,.040,.105),taper=(.96,.8));M.box('barB',(.33,1.553,-.12),(.26,.040,.105),taper=(.96,.8));M.box('plate',(0,1.553,-.12),(.06,.038,.10))
    S.patch(M,'accentB',-1.05,1.0,3.45,3.95,.003,nz=16,nt=2);S.patch(M,'accentB',-2.2,-1.75,3.45,3.95,.003);S.patch(M,'accentB',1.80,2.15,3.45,3.95,.003);S.line(M,'accent',[(-2.2,3.38),(-1.78,3.38)],.02,.004);S.line(M,'accent',[(-1.05,3.38),(1.0,3.38)],.02,.004)
    for s in (1,-1): M.box('carbon',(s*.30,.50,2.50),(.030,.22,.035));
    M.box('carbon',(0,.62,2.52),(.42,.022,.022));M.box('carbon',(0,.42,2.53),(.52,.045,.03));tube(M,'carbon',(.25,1.02,-1.9),(.25,1.55,-2.0),.004);return M,i
def hatch(): M=Mesh();i,S=road(M,4.06,1.76,1.49,.165,(1.27,-1.27),.315,.205,.93,.965,1.00,.76,.97,.36,-1.18,-1.80,(-1.42,.86),(-.16,),tail=1.02,tw=.66,rx=.71,back='modern',plateR=.62,brite=None);M.box('paint',(0,1.462,-1.44),(.50,.016,.13),rx=.10,taper=(.94,.7));return M,i
def suv(): M=Mesh();i,S=road(M,4.78,1.93,1.71,.22,(1.42,-1.40),.375,.25,1.06,1.10,1.12,.86,1.03,.44,-1.50,-2.16,(-1.92,.92),(-.18,-1.14),tail=1.16,tw=.68,rx=.72,clad=1,back='modern',plateR=.78,ndoor=1,rear_door=-1.02,flare=.018);rails(M,1.70,.60,-1.55,.35);return M,i
def estate(): M=Mesh();i,S=road(M,4.90,1.86,1.49,.17,(1.43,-1.44),.335,.225,.91,.945,.98,.73,1.00,.30,-1.62,-2.22,(-2.02,.86),(-.20,-1.22),tail=1.00,tw=.64,rx=.70,ndoor=1,rear_door=-1.08,plateR=.66);rails(M,1.475,.57,-1.65,.20);return M,i
def city(): # a small round one
    M=Mesh();i,S=road(M,3.62,1.64,1.50,.165,(1.13,-1.17),.295,.185,.94,.955,.98,.78,.80,.28,-1.00,-1.55,(-1.22,.70),(-.38,),tail=.98,tw=.66,nw=.60,rx=.66,crown=.060,face='round',back='round',ndoor=1,five=0,flare=.020,shoulder=.060,plateR=.52,mirror=.36);return M,i
def coupe(): # a rear-engined sports coupe
    M=Mesh();i,S=road(M,4.50,1.88,1.29,.125,(1.23,-1.24),.340,.245,.76,.835,.885,.585,.92,.18,-.28,-1.62,(-.98,.80),(-.42,),nw=.62,tw=.68,rx=.62,face='sport',back='sport',brite='carbon',flare=.035,shoulder=.055,crown=.050,ndoor=1,ww2=.305,R2=.348,hoodx=.93,plateR=.56,pw=.02,mid=.02);S.patch(M,'louver',-1.98,-1.70,6.2,7,.004);M.box('carbon',(0,.925,-1.98),(.62,.012,.09),rx=-.10);return M,i
def wedge(): # mid-engined, low and wide
    M=Mesh();i,S=road(M,4.58,1.96,1.17,.11,(1.32,-1.31),.340,.255,.735,.800,.86,.50,1.16,.24,-.36,-1.55,(-.66,.92),(),nw=.60,tw=.80,rx=.58,face='sport',back='sport',brite=None,flare=.030,shoulder=.050,crown=.030,ndoor=0,ww2=.325,R2=.350,hoodx=.88,arch=.040,rear=0,plateR=.56,mid=.0,door0=.98,handles=[],mirror=.72,mats=lambda z,t:'louver' if t>6.15 and -1.95<z<-.44 else 'carbon' if 2.2<t<4.1 and -.98<z<-.70 else None)
    S.line(M,'well',[(-.55,5.0),(-.62,3.6),(-.45,2.05)]);M.prism('carbon',[(-1.92,.86),(-2.30,.985),(-2.36,.985),(-2.25,.86)],-.02,.02);M.box('carbon',(0,1.00,-2.28),(.88,.014,.13),rx=-.12);M.prism('carbon',[(-2.05,.80),(-2.28,1.0),(-2.40,1.0),(-2.28,.80)],.60,.62,mirror=True)
    for k in range(5 if LOW!=2 else 0): z=-.62-k*.24;y=float(np.interp(z,S.zs,S.V[:,-1,1]));M.box('carbon',(0,y+.012,z),(.44,.008,.07),rx=-.10)
    return M,i
def muscle(): # long bonnet, short deck, two doors
    M=Mesh();i,S=road(M,4.78,1.86,1.33,.17,(1.36,-1.38),.345,.235,.90,.895,.965,.80,.60,.02,-.62,-1.42,(-1.02,.44),(-.60,),nw=.74,tw=.74,rx=.60,face='classic',back='classic',flare=.022,shoulder=.050,crown=.030,ndoor=1,briteTop=1,mirror=.24,ww2=.265,my=.055,noaerial=1,plateR=.52)
    M.box('paint',(0,.945,1.18),(.20,.026,.38),taper=(.86,.86));M.box('well',(0,.952,1.555),(.16,.014,.010));S.line(M,'carbon',[(-1.9,4.55),(1.9,4.55)],.05,.002);return M,i
def cabrio(): # an open car from the sixties
    M=Mesh();i,S=road(M,4.30,1.70,1.24,.165,(1.20,-1.22),.325,.185,.845,.86,.89,.72,.62,.30,.22,-1.10,(.18,.46),(),nw=.66,tw=.60,rx=.62,face='round',back='round',brite='chrome',eye=.088,ndoor=0,door0=.50,handles=[-.30],rear=0,noaerial=1,plateR=.50,my=.10,mirror=.42,prof=[(-2.15,.86),(-2.09,.885),(-1.20,.905),(-.98,.900),(-.95,.52),(-.4,.46),(.30,.50),(.40,.60),(.50,.885),(.62,.885),(1.3,.855),(1.95,.775),(2.10,.725),(2.15,.71)])
    # the windscreen stands on its own
    v=[(-.62,.87,.60),(.62,.87,.60),(.55,1.22,.30),(-.55,1.22,.30)];M.add('glass',v,[(0,1,2),(0,2,3)],None,30);M.add('glass',v,[(2,1,0),(3,2,0)],None,30)
    for a,b in ((0,3),(3,2),(2,1)): tube(M,'chrome',v[a],v[b],.012)
    S.line(M,'well',[(-.62,5.0),(-.66,3.6),(-.60,2.05)]);M.box('seat2',(0,.90,-.98),(.60,.045,.12));S.line(M,'chrome',[(-1.95,3.9),(1.9,3.9)],.014,.004)
    for s in (1,-1): M.box('seat2',(s*.34,.60,-.30),(.24,.09,.25));M.box('seat2',(s*.34,.86,-.58),(.23,.22,.05),rx=-.2,taper=(.85,1))
    return M,i
def pickup():
    M=Mesh();i,S=road(M,5.62,2.00,1.88,.30,(1.74,-1.76),.405,.27,1.17,1.19,1.18,.98,1.20,.62,-.66,-.92,(-.80,1.05),(.06,),rx=.74,tw=.80,nw=.70,bed=-1.02,clad=1,face='block',back='tall',ndoor=1,rear_door=-.70,flare=.020,shoulder=.055,crown=.03,plateR=.62,sqm='carbon',my=.10,rear=1)
    M.box('carbon',(0,1.205,-1.02),(.92,.045,.035));[tube(M,'carbon',(s*.80,1.22,-1.05),(s*.66,1.78,-1.02),.026) for s in (1,-1)];tube(M,'carbon',(-.66,1.78,-1.02),(.66,1.78,-1.02),.026);M.box('chrome',(0,.52,-2.86),(.90,.07,.07));S.line(M,'well',[(-1.02,5.0),(-1.02,2.05)]);return M,i
def boxer(): # a square four-by-four with the spare wheel on its back door
    M=Mesh();i,S=road(M,4.60,1.92,1.94,.28,(1.34,-1.32),.405,.265,1.22,1.23,1.24,1.06,1.00,.74,-1.62,-2.14,(-1.95,.92),(-.10,-1.02),rx=.86,tail=1.26,tw=.86,nw=.82,clad=1,face='block',back='tall',ndoor=1,rear_door=-.94,flare=.026,shoulder=.050,crown=.030,sqm='carbon',brite=None,soft=0,plateR=.70,pw=.045)
    disc2(M,'carbon',(.10,.98,-2.42),.375,.10,'z',28);M.lathe('rim',[(-2.525,.22),(-2.525,.10),(-2.53,0)][::-1],24,'z',(.10,.98,0));M.lathe('rim',[(-2.525,.22),(-2.525,.10),(-2.53,0)],24,'z',(.10,.98,0))
    for s in (1,-1): tube(M,'carbon',(s*.70,2.03,-1.7),(s*.70,2.03,.55),.018);tube(M,'carbon',(s*.86,.42,-.75),(s*.86,.42,.72),.035)
    for z in np.linspace(-1.65,.5,8 if not LOW else 4): tube(M,'carbon',(-.70,2.03,z),(.70,2.03,z),.014)
    for z in (-1.6,-.6,.45): [M.box('carbon',(s*.70,1.97,z),(.015,.05,.02)) for s in (1,-1)]
    for x in (-.45,-.15,.15,.45): ball(M,'lampW',(x,2.03,.60),.062,mirror=False)
    return M,i
def panel(M,**k):
    a=dict(tail=1.95,tw=.86,nw=.72,rx=.86,face='van',back='tall',ndoor=0,flare=.012,shoulder=.055,crown=.05,brite=None,rear=0,sqm='carbon',door0=1.62,handles=[.98],mirror=1.42,my=.10,plateR=.72,skirt=1,mid=.0);a.update(k);return road(M,5.56,2.02,2.36,.23,(1.72,-1.62),.350,.225,1.22,1.24,1.30,.98,2.00,1.18,-2.40,-2.66,(.74,1.74),(),**a)
def van():
    M=Mesh();i,S=panel(M);S.line(M,'well',[(.66,6.0),(.66,4.0),(.66,2.05)]);S.line(M,'well',[(-.62,6.0),(-.62,4.0),(-.62,2.05)]);S.line(M,'well',[(-2.3,4.25),(.60,4.25)],.03);M.box('plate',(0,2.0,0),(.001,.001,.001))
    for s in (1,-1): M.box('carbon',(s*.30,1.60,-2.795),(.26,.26,.006))
    M.box('well',(0,1.35,-2.79),(.004,.95,.004));return M,i
def ambulance():
    M=Mesh();i,S=panel(M,glass=(5.10,5.88));
    for t in (3.05,): S.patch(M,'accent',-2.55,1.55,3.05,3.42,.004,nz=22,nt=2)
    for k in range(20): z=-2.5+k*.20;S.patch(M,'sign' if k%2 else 'accent',z,z+.20,3.44,3.72,.005,nz=1,nt=1) if z<1.4 and LOW!=2 else None
    S.line(M,'well',[(.66,6.0),(.66,4.0),(.66,2.05)])
    M.box('plate',(0,2.42,.95),(.72,.06,.22),taper=(.95,.8));M.box('barB',(-.40,2.50,.98),(.28,.050,.12),taper=(.95,.75));M.box('barB',(.40,2.50,.98),(.28,.050,.12),taper=(.95,.75));M.box('barB',(0,2.36,-2.55),(.70,.05,.07));M.box('barR',(.86,2.24,-2.72),(.07,.05,.03),mirror=True)
    for s in (1,-1): # a star of life would be somebody's sign; a plain cross in a circle
        M.box('accentB',(s*1.013,1.62,-.9),(.004,.26,.085));M.box('accentB',(s*1.013,1.62,-.9),(.005,.085,.26));M.box('glass',(s*.30,1.70,-2.792),(.24,.26,.006))
    return M,i
# ---------- the big ones
def cabover(M,h,z1,y0,H,roof=0): # the cab of a lorry: square, tall, a wide windscreen
    zc=z1-.95;M.box('paint',(0,y0+(H-y0)*.24,zc),(h,(H-y0)*.24,.95));M.box('paint',(0,y0+(H-y0)*.90,zc-.05),(h*.985,(H-y0)*.10,.88),taper=(.95,.90));M.box('glass',(0,y0+(H-y0)*.64,zc-.02),(h*.985,(H-y0)*.165,.925),taper=(.98,.955));M.box('paint',(0,y0+(H-y0)*.64,zc-.62),(h*.99,(H-y0)*.17,.33))
    for s in (1,-1): M.box('carbon',(s*(h*.985),y0+(H-y0)*.64,z1-.99+.02),(.012,(H-y0)*.165,.03));M.box('carbon',(s*(h+.17),y0+(H-y0)*.66,z1-.16),(.065,.25,.045));M.box('mirror',(s*(h+.17),y0+(H-y0)*.66,z1-.208),(.055,.22,.003));tube(M,'carbon',(s*h*.98,y0+(H-y0)*.80,z1-.18),(s*(h+.16),y0+(H-y0)*.78,z1-.16),.014)
    M.box('carbon',(0,y0+(H-y0)*.13,z1+.012),(h*.98,(H-y0)*.105,.05));M.box('carbon',(0,y0+(H-y0)*.36,z1+.004),(h*.70,(H-y0)*.085,.012))
    for k in range(4): M.box('louver',(0,y0+(H-y0)*(.30+.04*k),z1+.018),(h*.68,.012,.006))
    disc2(M,'chrome',(0,y0+(H-y0)*.36,z1+.022),.085,.006,'z',20)
    M.box('lampglass',(h*.76,y0+(H-y0)*.13,z1+.060),(h*.17,(H-y0)*.050,.012),mirror=True);ball(M,'lampW',(h*.70,y0+(H-y0)*.13,z1+.070),.062);ball(M,'lampW',(h*.84,y0+(H-y0)*.13,z1+.070),.050);M.box('lampO',(h*.955,y0+(H-y0)*.13,z1+.055),(.030,(H-y0)*.045,.02),mirror=True)
    for x in (-.45,.05,.5): tube(M,'carbon',(x-.15,y0+(H-y0)*.475,z1-.02),(x+.28,y0+(H-y0)*.56,z1-.02),.010,4)
    M.box('carbon',(0,y0+(H-y0)*.815,z1-.02),(h*.97,.045,.11),rx=.25);M.box('inside',(0,y0+(H-y0)*.46,zc+.2),(h*.85,.05,.55))
    for s in (1,-1): M.box('inside',(s*.52,y0+(H-y0)*.60,zc-.15),(.24,.26,.07));M.box('carbon',(s*h*1.002,y0+(H-y0)*.28,zc+.18),(.008,.018,.10));[M.box('well',(s*h*1.001,y0+(H-y0)*.40,q),(.003,(H-y0)*.38,.004)) for q in (zc+.52,zc-.42)];M.box('chrome',(s*h*.94,y0-.10,zc-.02),(.05,.02,.30))
def axle(M,z,R,x): disc2(M,'carbon',(0,R,z),.10,x,'x',10)
def truck():
    M=Mesh();h=1.15;cabover(M,h,3.70,.62,2.72);M.box('carbon',(0,.66,-.85),(.42,.11,3.0));M.box('plate',(0,2.16,-1.18),(1.25,1.22,2.62));M.box('carbon',(0,.93,-1.18),(1.26,.035,2.63))
    for s in (1,-1):
        for z in (-3.80,1.44): M.box('chrome',(s*1.235,2.16,z),(.022,1.23,.014))
        M.box('chrome',(s*1.24,3.37,-1.18),(.018,.018,2.62));M.box('carbon',(s*1.16,.56,-.55),(.03,.22,.95));M.box('accent',(s*1.253,1.36,-1.18),(.003,.045,2.6));M.box('ledR',(s*1.05,.76,-3.83),(.12,.055,.02));M.box('lampO',(s*.86,.76,-3.83),(.05,.055,.02));M.box('plate',(s*.60,2.12,-3.815),(.59,1.14,.012));M.box('well',(s*.30,2.12,-3.830),(.012,1.14,.008))
    M.box('carbon',(0,2.90,1.75),(.92,.20,.35),taper=(.9,.6));M.box('carbon',(0,.62,-3.84),(1.12,.055,.05));axle(M,-2.25,.47,.9);axle(M,2.75,.47,.9)
    return M,dict(wb=[2.75,-2.25],R=[.47,.47],track=[.99,.94],w=[.26,.46],L=7.6,W=2.5,H=3.42,seat=[-.5,1.50,2.70],z=[-3.86,3.76],top=3.4)
def semi(): # a tractor and its long trailer, as one body
    M=Mesh();h=1.22;cabover(M,h,6.10,.70,3.10);M.box('paint',(0,3.32,5.0),(1.10,.26,.75),taper=(.85,.55));M.box('carbon',(0,.72,3.1),(.45,.12,2.0));M.box('plate',(0,2.52,-1.62),(1.27,1.40,5.55));M.box('carbon',(0,1.08,-1.62),(1.26,.05,5.56));M.box('carbon',(0,.94,-1.6),(.42,.10,5.3))
    for s in (1,-1):
        for z in np.linspace(-6.9,3.7,12 if not LOW else 5): M.box('chrome',(s*1.272,2.52,z),(.006,1.38,.020))
        M.box('chrome',(s*1.26,3.90,-1.62),(.018,.02,5.55));M.box('accentB',(s*1.274,1.75,-1.62),(.003,.22,5.5));M.box('chrome',(s*1.02,.82,2.75),(.20,.24,.52));M.box('carbon',(s*1.20,.72,-.4),(.02,.30,2.1));M.box('ledR',(s*1.02,.98,-7.18),(.15,.055,.02));M.box('lampO',(s*.78,.98,-7.18),(.06,.055,.02));M.box('plate',(s*.61,2.50,-7.175),(.60,1.32,.010));M.box('well',(s*.61,2.50,-7.186),(.004,1.30,.002));M.box('chrome',(s*.30,2.50,-7.19),(.012,1.30,.010));M.lathe('chrome',[(1.7,.07),(3.45,.07),(3.45,.055)],12,'y',(s*.95,0,3.95))
        for k in range(8 if not LOW else 3): M.box('lampO',(s*1.275,1.16,-6.6+k*1.4),(.006,.018,.035))
    for z,rr in ((-4.40,.50),(2.0,.50)): axle(M,z,rr,1.18);[disc2(M,'rubber',(s*.98,rr,z),rr,.22,'x',22) for s in (1,-1)];[disc2(M,'rim',(s*1.13,rr,z),.27,.075,'x',16) for s in (1,-1)]
    axle(M,-5.55,.50,.9);return M,dict(wb=[5.05,-5.55],R=[.50,.50],track=[1.02,.98],w=[.28,.48],L=13.4,W=2.55,H=3.95,seat=[-.55,1.75,5.05],z=[-7.2,6.2],top=3.9)
def fire():
    M=Mesh();h=1.22;cabover(M,h,4.10,.66,2.86);M.box('paint',(0,1.88,2.05),(h,.98,.62));M.box('glass',(h+.001,2.28,2.05),(.006,.28,.42),mirror=True);M.box('paint',(0,1.92,-1.35),(1.24,1.05,2.75));M.box('carbon',(0,.72,-1.0),(.46,.12,3.0));M.box('chrome',(0,.98,-1.35),(1.245,.06,2.76))
    for s in (1,-1):
        for k in range(4): z=.75-k*1.18;M.box('chrome',(s*1.243,1.98,z),(.008,.70,.52));[M.box('louver',(s*1.253,1.40+q*.085,z),(.002,.006,.50)) for q in range(14 if not LOW else 0)];M.box('carbon',(s*1.256,1.33,z),(.008,.018,.12))
        M.box('sign',(s*1.245,1.10,-1.35),(.004,.05,2.72));M.box('plate',(s*1.225,1.32,3.2),(.004,.06,.90));M.box('ledR',(s*1.10,1.3,-4.115),(.09,.24,.02));M.box('barR',(s*1.10,2.80,-4.115),(.09,.07,.02));M.box('chrome',(s*.40,3.02,-.8),(.030,.045,3.0))
    for z in np.linspace(-3.6,2.0,15 if not LOW else 5): tube(M,'chrome',(-.40,3.04,z),(.40,3.04,z),.018)
    M.box('carbon',(0,2.94,3.35),(1.02,.05,.20));M.box('barR',(-.58,3.04,3.35),(.42,.065,.15),taper=(.97,.8));M.box('barR',(.58,3.04,3.35),(.42,.065,.15),taper=(.97,.8));M.box('chrome',(0,1.9,-4.12),(.80,.80,.012));M.box('chrome',(0,.74,4.30),(1.1,.10,.14))
    disc2(M,'accent',(.62,1.5,-4.10),.28,.05,'z',20);axle(M,2.85,.50,.95);axle(M,-2.05,.50,.95)
    return M,dict(wb=[2.95,-2.05],R=[.50,.50],track=[1.03,.96],w=[.29,.50],L=8.5,W=2.5,H=3.10,seat=[-.55,1.62,3.10],z=[-4.15,4.45],top=3.1)
def bus():
    M=Mesh();h=1.27;L=5.95;M.box('paint',(0,2.92,-.02),(h-.02,.20,L-.05),taper=(.93,.985));M.box('glass',(0,2.10,0),(h-.012,.62,L-.03));M.box('paint',(0,1.05,0),(h,.44,L));M.box('carbon',(0,.45,0),(h-.03,.16,L-.08));M.box('accentB',(0,1.46,0),(h+.004,.035,L+.004));M.box('accent',(0,.66,0),(h+.004,.030,L+.004));M.box('paint',(0,3.16,-1.6),(.82,.13,2.1),taper=(.92,.95));M.box('paint',(0,3.16,2.5),(.78,.12,.8),taper=(.92,.9))
    for z in np.arange(-5.35,5.4,1.34): M.box('carbon',(h-.006,2.10,z),(.012,.62,.040),mirror=True)
    for z in (3.95,.30,-3.55): # doors on the kerb side
        M.box('glass',(-h-.004,1.60,z),(.012,1.10,.60));[M.box('carbon',(-h-.012,1.60,z+q),(.014,1.12,.024)) for q in (-.62,0,.62)];M.box('carbon',(-h-.012,2.72,z),(.014,.025,.64))
    M.box('glass',(0,2.02,L-.005),(h-.10,.66,.02));M.box('carbon',(0,2.80,L+.004),(h-.10,.17,.014));M.box('sign',(0,2.80,L+.020),(.86,.10,.004));M.box('sign',(-h-.004,2.76,2.3),(.006,.085,.55));M.box('carbon',(0,.62,L+.012),(h-.02,.16,.05));M.box('lampglass',(.94,.98,L+.006),(.24,.11,.012),mirror=True);ball(M,'lampW',(.84,.98,L+.012),.070);ball(M,'lampW',(1.03,.98,L+.012),.058);M.box('lampO',(1.17,.98,L-.01),(.045,.09,.03),mirror=True)
    for s in (1,-1): tube(M,'carbon',(s*1.10,2.75,L-.05),(s*1.36,2.62,L+.26),.018);M.box('carbon',(s*1.36,2.30,L+.27),(.085,.24,.055));M.box('mirror',(s*1.36,2.30,L+.212),(.072,.21,.003));M.box('ledR',(s*1.10,1.10,-L-.004),(.085,.28,.014));M.box('lampO',(s*1.10,1.46,-L-.004),(.085,.06,.014))
    for x in (-.35,.45): tube(M,'carbon',(x-.3,1.44,L+.025),(x+.25,1.85,L+.025),.012,4)
    M.box('glass',(0,2.20,-L-.002),(h-.22,.44,.012));M.box('louver',(0,1.05,-L-.004),(.70,.32,.012));M.box('sign',(0,2.80,-L-.004),(.36,.09,.008));M.box('cabin',(0,2.66,0),(1.0,.015,5.4));M.box('inside',(0,.80,0),(1.18,.02,5.7))
    for z in np.arange(-4.9,3.3,.92):
        for x in (.90,.46,-.90): M.box('seat',(x,1.62,z),(.20,.30,.045),taper=(.85,1));M.box('seat',(x,1.34,z+.20),(.20,.045,.20))
    if LOW!=2:
        for z in np.arange(-4.4,4,1.8): tube(M,'sign',(-.30,.82,z),(-.30,2.66,z),.018,5)
    for wz in (3.25,-2.75): # wheel arches
        a=np.linspace(0,np.pi,9 if LOW else 17);v=[];
        for t in a: v+=[(h+.006,.47+.60*np.sin(t),wz+.60*np.cos(t)),(h+.006,.47+.53*np.sin(t),wz+.53*np.cos(t))]
        v+=[(h+.005,.40,wz)];n=len(a);f=[(2*i,2*i+2,2*i+1) for i in range(n-1)]+[(2*i+1,2*i+2,2*i+3) for i in range(n-1)];M.add('carbon',v,f+[t[::-1] for t in f],None,60,True);f=[(2*i+1,2*i+3,2*n) for i in range(n-1)];M.add('well',v,f+[t[::-1] for t in f],None,60,True)
    return M,dict(wb=[3.25,-2.75],R=[.48,.48],track=[1.12,1.10],w=[.29,.40],L=12,W=2.54,H=3.2,seat=[-.6,1.22,4.75],z=[-6,6],top=3.2)
# ---------- two wheels
def ring(M,mat,c,r,t,a0,a1,w,n=16): # a mudguard
    n=6 if LOW else n;a=np.linspace(a0,a1,n);v=[]
    for q in a: s,k=np.sin(q),np.cos(q);v+=[(c[0]-w,c[1]+(r-t)*s,c[2]+(r-t)*k),(c[0]-w*.75,c[1]+r*s,c[2]+r*k),(c[0]+w*.75,c[1]+r*s,c[2]+r*k),(c[0]+w,c[1]+(r-t)*s,c[2]+(r-t)*k)]
    f=[]
    for i in range(n-1):
        for j in range(3): q=i*4+j;f+=[(q,q+1,q+5),(q,q+5,q+4)]
    M.add(mat,v,f,None,60);M.add(mat,v,[t[::-1] for t in f],None,60)
def lump(M,mat,rows,n=18,ang=60): # a closed skin through ellipses: (z, y, half width, half height, squareness)
    n=8 if LOW==2 else 12 if LOW else n
    if not LOW and len(rows)>2:
        A=np.array(rows,float);u=np.arange(len(A));w=np.linspace(0,len(A)-1,(len(A)-1)*4+1);A=np.stack([PC(u,A[:,k])(w) for k in range(5)],1)
    else: A=np.array(rows,float)
    v=[]
    for z,y,a,b,q in A:
        for k in range(n): t=2*np.pi*k/n;c,s=np.cos(t),np.sin(t);p=2/max(q,.2);v.append((a*np.sign(c)*abs(c)**p,y+b*np.sign(s)*abs(s)**p,z))
    m=len(A);f=[]
    for i in range(m-1):
        for k in range(n): j=(k+1)%n;f+=[(i*n+k,i*n+j,(i+1)*n+j),(i*n+k,(i+1)*n+j,(i+1)*n+k)]
    v+=[(0,A[0][1],A[0][0]),(0,A[-1][1],A[-1][0])];f+=[(m*n,j,i) for i,j in ((k,(k+1)%n) for k in range(n))]+[(m*n+1,(m-1)*n+i,(m-1)*n+j) for i,j in ((k,(k+1)%n) for k in range(n))]
    g=np.array(v)[np.array(f)];nn=np.cross(g[:,1]-g[:,0],g[:,2]-g[:,0]);ce=np.array([(0,np.interp(q,sorted(A[:,0]),A[np.argsort(A[:,0]),1]),q) for q in g[:,:,2].mean(1)]);fl=(nn*(g.mean(1)-ce)).sum(1)<0;M.add(mat,v,[t[::-1] if q else t for t,q in zip(f,fl)],None,ang)
def pipe(M,mat,P,r,n=9):
    P=np.array(P,float)
    if not LOW: u=np.arange(len(P));P=np.stack([PC(u,P[:,k])(np.linspace(0,len(P)-1,(len(P)-1)*4+1)) for k in range(3)],1)
    for a,b in zip(P,P[1:]): tube(M,mat,a,b,r,n)
def engine(M,z,y,w=.15,mat='louver'): # crankcase, two leaning cylinders with fins, covers
    lump(M,mat,[(z-.20,y-.02,w*.7,.10,3),(z-.12,y-.03,w,.14,3),(z+.10,y-.05,w,.14,3),(z+.19,y-.06,w*.7,.09,3)],14);disc2(M,'chrome',(w*.95,y-.03,z-.06),.085,.020,'x',18,True);disc2(M,'carbon',(w*.98+.012,y-.03,z-.06),.055,.012,'x',14,True)
    for k in range(6 if not LOW else 2): t=.09+k*.026;M.box('chrome' if k%2 else mat,(0,y+t+.02,z+.055+t*.28),(w*.92,.007,.105),rx=.28)
    M.box(mat,(0,y+.265,z+.135),(w*.86,.040,.095),rx=.28)
def common(M,forkx,fz,fy,hz,hy,R,wf): # fork, bars, controls, mirrors
    for s in (1,-1): tube(M,'chrome',(s*forkx,R,wf),(s*forkx,(R+fy)/2+.05,(wf+fz)/2),.026,10);tube(M,'carbon',(s*forkx,(R+fy)/2+.02,(wf+fz)/2+.005),(s*forkx,fy,fz),.031,10);M.box('carbon',(s*forkx,R+.02,wf-.04),(.018,.05,.030))
    M.box('carbon',(0,fy-.02,fz),(forkx+.03,.016,.035));M.box('carbon',(0,fy-.17,fz+.05),(forkx+.03,.016,.035))
def bikeinfo(wf,wr,R,w,L,W,H,seat,pose,**k): return dict(two=1,wb=[wf,wr],R=[R,R],track=[.24,.24],w=list(w),L=L,W=W,H=H,seat=seat,pose=pose,z=[-L/2,L/2],top=H,**k)
def naked(): # a classic roadster: round lamp, bare engine
    M=Mesh();R=.325;wf,wr=.74,-.70;lump(M,'paint',[(-.20,.80,.075,.035,2.4),(-.12,.83,.115,.080,2.4),(.06,.87,.155,.105,2.5),(.22,.88,.140,.095,2.4),(.32,.86,.070,.050,2.2)],20);M.lathe('chrome',[(.0,.034),(.018,.034),(.022,.0)],16,'y',(0,.968,.10));lump(M,'inside',[(-.88,.835,.080,.030,3),(-.80,.830,.115,.045,3),(-.52,.800,.125,.050,3),(-.30,.780,.110,.050,3),(-.17,.790,.070,.040,3)],16);lump(M,'paint',[(-.96,.80,.050,.025,3),(-.86,.785,.085,.040,3),(-.62,.74,.100,.035,3)],12)
    engine(M,.03,.40);common(M,.105,.44,.94,0,0,R,wf)
    for s in (1,-1): tube(M,'carbon',(s*.05,.90,.40),(s*.14,.62,.12),.022);tube(M,'carbon',(s*.14,.62,.12),(s*.13,.34,-.16),.022);tube(M,'carbon',(s*.10,.74,-.18),(s*.10,.74,-.80),.016);tube(M,'carbon',(s*.13,.34,-.18),(s*.105,R,wr),.026);tube(M,'chrome',(s*.145,.40,-.62),(s*.115,.74,-.56),.020);tube(M,'chrome',(s*.15,.36,-.05),(s*.24,.36,-.05),.012);pipe(M,'carbon',[(s*.02,1.0,.40),(s*.16,1.05,.42),(s*.30,1.04,.36),(s*.40,1.03,.29)],.012);tube(M,'inside',(s*.30,1.04,.36),(s*.42,1.03,.28),.019);tube(M,'chrome',(s*.27,1.05,.38),(s*.33,1.17,.36),.006);disc2(M,'mirror',(s*.345,1.19,.352),.046,.006,'z',14);ball(M,'lampO',(s*.17,.90,.50),.022,mirror=False)
    pipe(M,'chrome',[(.09,.56,.20),(.12,.44,.30),(.13,.26,.16),(.15,.24,-.20),(.17,.29,-.42)],.022);M.lathe('chrome',[(-.92,.030),(-.90,.048),(-.52,.048),(-.40,.026)],16,'z',(.175,.34,0),rx=0);M.lathe('hot',[(-.915,.030),(-.915,0)],12,'z',(.175,.34,0));M.lathe('chrome',[(-.05,.050),(.0,.088),(.075,.094),(.080,.082)],22,'z',(0,.90,.52));ball(M,'lampW',(0,.90,.585),.084,mirror=False,flat=.3,n=20);disc2(M,'carbon',(.045,1.02,.47),.042,.018,'z',16);disc2(M,'carbon',(-.045,1.02,.47),.042,.018,'z',16);ring(M,'paint',(0,R,wf),.360,.02,.55,2.35,.062);ring(M,'carbon',(0,R,wr),.370,.02,.75,2.7,.085);M.box('ledR',(0,.735,-1.005),(.055,.030,.020));M.box('plate',(0,.62,-1.03),(.09,.055,.006),rx=.2);M.box('carbon',(0,.68,-.99),(.020,.09,.02),rx=.3)
    return M,bikeinfo(wf,wr,R,(.115,.165),2.12,.84,1.2,[0,.86,-.36],'moto')
def flank(M,mat,poly,x,bulge=.03,lean=0): # one side of a fairing: a bent plate with a rounded edge
    c=np.mean(np.array(poly,float),0);n=len(poly);v=[];lay=((1.0,-.02),(.94,.012),(.55,bulge),(0.0,bulge*1.12))
    for s,dx in lay:
        for z,y in poly: v.append((x+dx+lean*(y-c[1]),c[1]+(y-c[1])*s,c[0]+(z-c[0])*s))
    f=[]
    for k in range(3):
        for i in range(n): j=(i+1)%n;f+=[(k*n+i,k*n+j,(k+1)*n+j),(k*n+i,(k+1)*n+j,(k+1)*n+i)]
    g=np.array(v)[np.array(f)];nn=np.cross(g[:,1]-g[:,0],g[:,2]-g[:,0]);f=[t if q[0]>0 else t[::-1] for t,q in zip(f,nn)];M.add(mat,v,f,None,42,True)
def sport(): # a fully faired sports bike
    M=Mesh();R=.315;wf,wr=.72,-.70
    lump(M,'paint',[(.92,.775,.018,.020,2.4),(.86,.785,.085,.060,2.8),(.74,.815,.150,.095,3.2),(.56,.850,.180,.110,3.2),(.40,.865,.150,.085,3)],22);engine(M,.06,.42,.12);lump(M,'carbon',[(.44,.60,.10,.10,4),(.36,.58,.14,.16,4),(.26,.56,.14,.16,4)],12)
    flank(M,'paint',[(.80,.79),(.62,.925),(.36,.86),(.20,.74),(.06,.66),(-.12,.60),(-.02,.50),(.18,.56),(.34,.50),(.50,.56),(.62,.68)],.155,.035);flank(M,'paint',[(.44,.50),(.26,.52),(.05,.46),(-.16,.46),(-.40,.34),(-.30,.22),(.10,.205),(.34,.26)],.150,.035,.12);flank(M,'accent',[(.60,.80),(.44,.80),(.24,.70),(.40,.72)],.197,.004)
    lump(M,'paint',[(-.20,.79,.080,.045,2.8),(-.08,.85,.140,.090,2.8),(.14,.895,.165,.105,2.8),(.32,.885,.120,.065,2.6),(.40,.88,.08,.04,2.4)],20);lump(M,'inside',[(-.54,.80,.09,.030,3),(-.34,.795,.130,.042,3),(-.16,.80,.09,.035,3)],14);lump(M,'paint',[(-1.02,.985,.018,.012,3),(-.88,.955,.075,.036,3.4),(-.64,.885,.110,.052,3.4),(-.44,.80,.110,.050,3)],16);lump(M,'inside',[(-.86,1.0,.055,.015,3),(-.72,.965,.080,.020,3),(-.60,.930,.065,.016,3)],12)
    v=[(-.115,.895,.76),(.115,.895,.76),(.085,1.07,.52),(-.085,1.07,.52),(0,.915,.81),(0,1.095,.54)];f=[(0,4,5),(0,5,3),(4,1,2),(4,2,5)];M.add('glass',v,f,None,60);M.add('glass',v,[t[::-1] for t in f],None,60)
    M.box('lampglass',(.072,.800,.855),(.046,.022,.020),mirror=True,rz=-.28,ry=.55);M.box('ledF',(.074,.824,.858),(.046,.005,.018),mirror=True,rz=-.28,ry=.55);ball(M,'lampW',(.062,.797,.876),.018);M.box('carbon',(0,.735,.86),(.055,.020,.030))
    for s in (1,-1):
        tube(M,'carbon',(s*.12,.96,.40),(s*.32,.94,.32),.013);tube(M,'inside',(s*.24,.945,.35),(s*.34,.94,.31),.019);M.box('carbon',(s*.30,1.03,.62),(.075,.030,.012),rz=s*.2);tube(M,'carbon',(s*.17,.93,.60),(s*.25,1.02,.62),.008);tube(M,'chrome',(s*.105,R,wf),(s*.105,.62,.60),.024);tube(M,'carbon',(s*.105,.60,.61),(s*.105,.80,.54),.030);tube(M,'chrome',(s*.10,.40,-.12),(s*.105,R,wr),.034);tube(M,'chrome',(s*.15,.40,-.30),(s*.23,.42,-.32),.011)
    lump(M,'chrome',[(-.86,.46,.045,.050,2.6),(-.80,.455,.055,.062,2.6),(-.52,.40,.055,.060,2.6),(-.40,.36,.030,.034,2.4)],14) if 0 else M.lathe('carbon',[(-.80,.030),(-.79,.052),(-.42,.056),(-.34,.028)],16,'z',(.185,.40,0));M.lathe('chrome',[(-.812,.030),(-.80,.053),(-.77,.054)],16,'z',(.185,.40,0));ring(M,'paint',(0,R,wf),.348,.018,.7,2.5,.062);ring(M,'carbon',(0,R,wr),.350,.018,.9,2.1,.085);M.box('ledR',(0,.925,-.985),(.060,.010,.020));M.box('plate',(0,.70,-.98),(.085,.055,.005),rx=.35);M.box('carbon',(0,.80,-.93),(.015,.13,.015),rx=.4)
    return M,bikeinfo(wf,wr,R,(.12,.19),2.06,.74,1.14,[0,.88,-.34],'moto')
def scoot(): # a step-through scooter with a round lamp in the handlebar
    M=Mesh();R=.225;wf,wr=.64,-.60
    lump(M,'paint',[(-.93,.62,.050,.060,2.4),(-.82,.60,.150,.150,2.5),(-.60,.57,.195,.185,2.6),(-.36,.54,.175,.170,2.7),(-.20,.47,.110,.110,2.8)],20);lump(M,'inside',[(-.86,.80,.070,.025,3),(-.74,.80,.125,.045,3),(-.42,.79,.135,.050,3),(-.16,.77,.090,.040,3)],16);M.box('paint',(0,.265,.02),(.165,.030,.30));M.box('carbon',(0,.298,.02),(.150,.006,.28));[M.box('chrome',(x,.306,.02),(.005,.004,.27)) for x in (-.09,-.03,.03,.09)]
    v=[];Z=[(.30,.27,.165),(.37,.45,.195),(.43,.65,.205),(.46,.82,.150),(.45,.95,.070)];n=9
    for z,y,w in Z:
        for k in range(n): a=(k/(n-1)-.5)*2;v.append((a*w,y,z+.055*(1-a*a)))
    f=[]
    for i in range(len(Z)-1):
        for k in range(n-1): q=i*n+k;f+=[(q,q+1,q+n+1),(q,q+n+1,q+n)]
    M.add('paint',v,f,None,60);M.add('paint',np.array(v)-C(0,0,.012),[t[::-1] for t in f],None,60);tube(M,'paint',(0,.55,.49),(0,1.00,.43),.045)
    lump(M,'paint',[(.62,.90,.035,.035,2),(.55,.97,.085,.075,2.2),(.44,1.0,.115,.065,2.3),(.34,.99,.060,.035,2.2)],16);M.lathe('chrome',[(.585,.072),(.625,.078),(.630,.066)],22,'z',(0,.965,0));ball(M,'lampW',(0,.965,.612),.066,mirror=False,flat=.35,n=18)
    for s in (1,-1): pipe(M,'chrome',[(s*.08,1.01,.43),(s*.22,1.03,.41),(s*.33,1.02,.35)],.015);tube(M,'inside',(s*.24,1.03,.40),(s*.36,1.015,.335),.020);tube(M,'chrome',(s*.24,1.04,.41),(s*.31,1.20,.40),.006);disc2(M,'mirror',(s*.32,1.215,.395),.052,.006,'z',16);ball(M,'lampO',(s*.14,.78,.49),.022,mirror=False);tube(M,'chrome',(s*.19,.52,-.92),(s*.19,.70,-.88),.007)
    ring(M,'paint',(0,R,wf),.275,.05,.15,2.75,.085);tube(M,'chrome',(.075,R,wf),(.075,.52,.52),.020);M.lathe('chrome',[(-.86,.028),(-.85,.044),(-.52,.044),(-.44,.022)],14,'z',(.19,.225,0));M.lathe('chrome',[(-.965,.030),(-.945,.034),(-.93,.034)],14,'z',(0,.665,0));ball(M,'ledR',(0,.665,-.955),.030,sgn=-1,mirror=False);M.box('plate',(0,.50,-.925),(.085,.055,.005),rx=-.1);tube(M,'chrome',(-.10,.80,-.92),(.10,.80,-.92),.008);M.box('carbon',(0,.56,-.90),(.020,.05,.03))
    return M,bikeinfo(wf,wr,R,(.095,.105),1.82,.74,1.24,[0,.83,-.42],'moto')
TAB['seat2']=((.05,.045,.04),.85,0,0)
FLEET={ # kind: (builder, wheel kind, spokes, share of the wheel that is rim)
 'sedan':(sedan,'y',10,.70),'taxi':(taxi,'cap',8,.66),'police':(police,'steel',8,.66),'hatch':(hatch,'five',7,.68),'suv':(suv,'five',5,.68),'pickup':(pickup,'five',6,.62),'van':(van,'steel',8,.62),'ambulance':(ambulance,'steel',8,.62),'levin':(estate,'mesh',9,.70),'pod':(city,'cap',8,.66),
 'nyx':(coupe,'five',5,.76),'aether':(wedge,'y',10,.78),'ronin':(boxer,'five',5,.58),'muscle':(muscle,'five',5,.64),'cabrio':(cabrio,'cap',8,.62),'truck':(truck,'steel',8,.58),'rig':(semi,'steel',8,.58),'fire':(fire,'steel',8,.58),'bus':(bus,'steel',8,.58),'moto':(naked,'wire',10,.80),'saber':(sport,'cast',6,.80),'manta':(scoot,'cast',5,.62)}
def build(n):
    fn,wk,sp,rs=FLEET[n];M,i=fn();W=[twin(i['R'][k],i['w'][k],i['R'][k]*rs,sp,wk=='wire') if i.get('two') else wheel2(i['R'][k],i['w'][k],i['R'][k]*rs) if LOW==2 else alloy(i['R'][k],i['w'][k],i['R'][k]*rs,sp,wk,'carbon' if n in('nyx','aether','saber') else 'rim') for k in (0,1)];return M,i,W
def clean(i): return {k:([round(float(q),4) for q in v] if isinstance(v,(list,tuple)) else round(float(v),4) if isinstance(v,(int,float,np.floating)) and not isinstance(v,bool) else v) for k,v in i.items()}
if __name__=='__main__':
    want=sys.argv[1:] or list(FLEET);J=json.load(open('assets/cars.json'));old=base64.b64decode(open('assets/cars.txt').read());base=bytearray()
    def keep(n): # carry the small versions of an untouched vehicle over
        for k in ('lod','far'):
            e=J[n][k]
            for a,sz in (('p',6*e['n']),('no',3*e['n']),('c',4*e['n']),('x',4*e['n']),('ix',(2 if e['n']<65536 else 4)*e['i'])):
                while len(base)%4: base.append(0)
                o=len(base);base.extend(old[e[a]:e[a]+sz]);e[a]=o
    for n in list(J):
        if n in ('vandal','marlow'): # the two from the first day: only their small versions
            fn,st=(hyper,('twin',7)) if n=='vandal' else (retro,('mono',5));e=J[n];i=e['info'];out=base;LOW=True;M,_,W=make(fn,st,n);e['lod']=flatten(M,W,i);LOW=2;M,_,W=make(fn,st,n);e['far']=flatten(M,W,i);base=out;LOW=False
        elif n not in want: keep(n)
    for n in want:
        LOW=False;out=bytearray();M,i,W=build(n);full=sum(len(l[0]) for v in M.m.values() for l in v)//3;e=dict(info=clean(i),body=dump(M),wheels=[dump(w) for w in W]);open(f'assets/car_{n}.txt','w').write(base64.b64encode(bytes(out)).decode());size=len(out)
        if 'size' in (J.get('sedan') or {}): e['size']=size
        out=base;LOW=True;M,_,W=build(n);e['lod']=flatten(M,W,i);LOW=2;M,_,W=build(n);e['far']=flatten(M,W,i);base=out;J[n]=e;print(n,full,'->',e['lod']['i']//3,'->',e['far']['i']//3,round(size/1e3),'kB',flush=True)
    open('assets/cars.txt','w').write(base64.b64encode(bytes(base)).decode());json.dump(J,open('assets/cars.json','w'),separators=(',',':'));print(round(len(base)/1e6,2),'MB together')
