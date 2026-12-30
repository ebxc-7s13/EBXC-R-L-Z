# bake.py : the photographed surfaces as the game wants them. Tintable ones are divided by their mean colour (mean = .5 of full in linear light x .42),
# so that the game's own colours decide the tone and the photograph brings everything else.
import cv2,numpy as np,os,sys
S='src/';O='assets/'
lin=lambda c:np.where(c<=.04045,c/12.92,((c+.055)/1.055)**2.4);srgb=lambda c:np.where(c<=.0031308,c*12.92,1.055*np.clip(c,0,None)**(1/2.4)-.055)
# name: source, mode (n normalised, o own colour), flatten (take away slow changes of brightness: the eye finds repeats by them), colour kept, normal strength
L=[('asph2','asphalt_04','n',.55,.6,1),('conc2','Concrete042A','n',.25,.6,1),('brickA','brick_wall_001','n',.35,1,1),('brickB','red_brick','n',.45,.9,1),('brickC','factory_brick','n',.4,.9,1),('brickD','brick_wall_10','n',.4,.8,1),('brickE','brick_wall_003','n',.4,.8,1),('ashlar','stone_tile_wall','n',.3,.6,1),('brown','red_sandstone_pavement','n',.35,.8,1),('plaster','painted_plaster_wall','n',.2,.5,1),('peel','PaintedPlaster015','n',.3,.8,1),('setts','cobblestone_pavement','n',.5,1,1),('slabs','concrete_pavement_02','n',.4,.8,1),('granite','Granite005A','n',.3,.5,1),('sand','aerial_beach_01','n',.4,.7,1),('leaves','leaves_forest_ground','o',.4,.9,1),('cliff','marble_cliff_05','n',.35,.9,1),('moss','mossy_rock','o',.4,.9,1),('leaves2','forest_leaves_03','o',.4,.9,1)]
tot=[0,0]
def size(p): return os.path.getsize(p)
for n,src,mode,fl,col,_ in L:
    if len(sys.argv)>1 and n not in sys.argv[1:]: continue
    a=cv2.imread(S+src+'_c.jpg')[:,:,::-1].astype(np.float32)/255.
    if a.shape[0]!=a.shape[1]: m=min(a.shape[:2]);a=a[:m,:m]
    a=cv2.resize(a,(1024,1024),interpolation=cv2.INTER_AREA) if a.shape[0]!=1024 else a;c=lin(a)
    w=np.tile(c,(3,3,1));b=cv2.GaussianBlur(cv2.resize(w,(768,768),interpolation=cv2.INTER_AREA),(0,0),34);b=cv2.resize(b,(3072,3072),interpolation=cv2.INTER_LINEAR)[1024:2048,1024:2048];m=c.mean((0,1));c=c*(1-fl)+fl*c*m/np.maximum(b,1e-4)
    m=c.mean((0,1));
    if mode=='n': g=c@np.array([.25,.6,.15]);gm=g.mean();c=(c/m)*col+(g/gm)[...,None]*(1-col);c=c*.42
    else: g=(c@np.array([.25,.6,.15]))[...,None];c=c*col+g*(1-col)
    clip=float((c>1).mean());o=(srgb(np.clip(c,0,1))*255+.5).astype(np.uint8)[:,:,::-1]
    cv2.imwrite(O+f'sf_{n}.webp',o,[cv2.IMWRITE_WEBP_QUALITY,76]);cv2.imwrite(O+f'sf_{n}_s.webp',cv2.resize(o,(256,256),interpolation=cv2.INTER_AREA),[cv2.IMWRITE_WEBP_QUALITY,78])
    f=S+src+'_n.jpg'
    q=cv2.imread(f)
    if q.shape[0]!=q.shape[1]: mm=min(q.shape[:2]);q=q[:mm,:mm]
    q=cv2.resize(q,(1024,1024),interpolation=cv2.INTER_AREA) if q.shape[0]!=1024 else q;q=q.copy();q[:,:,0]=255 # only x and y are used
    cv2.imwrite(O+f'sf_{n}_n.webp',q,[cv2.IMWRITE_WEBP_QUALITY,58]);cv2.imwrite(O+f'sf_{n}_n_s.webp',cv2.resize(q,(256,256),interpolation=cv2.INTER_AREA),[cv2.IMWRITE_WEBP_QUALITY,66])
    A=[size(O+f'sf_{n}{e}.webp')//1024 for e in ('','_n','_s','_n_s')];tot[0]+=A[0]+A[1];tot[1]+=A[2]+A[3];print(n,src,'mean',m.round(3),'clip %.3f'%clip,A,flush=True)
print('all',tot)
