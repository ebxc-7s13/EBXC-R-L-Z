# Clouds from real photographed skies (Poly Haven, CC0). The blue behind them is worked out and taken away,
# so the game can put the same clouds into any sky it needs. The sun of each photo ends up in the middle of the picture.
import cv2,numpy as np,sys
P='/home/claude/ph/src/';W,H=2048,1024
def load(n):
    i=cv2.imread(f'{P}{n}_puresky/{n}_puresky_2k.hdr',-1)[...,::-1].astype(np.float32);j=np.unravel_index(cv2.GaussianBlur(i.sum(2),(0,0),3)[:520].argmax(),(520,W));return np.roll(i,W//2-j[1],1),j[0]
def tm(x): return x/(1+x)
def save(a,f,q=88):
    from PIL import Image;Image.fromarray(np.clip(np.round(a),0,255).astype(np.uint8)).save(f,quality=q,method=6,exact=True)
R=516   # rows kept: straight up to just below the horizon
def day():
    i,sj=load('kloofendal_48d_partly_cloudy');i=i[:R];y=np.arange(R);el=np.pi/2-(y+.5)/H*np.pi
    # colour cast of the photo: the thickest cloud tops should be white
    l=i.mean(2);c=i.reshape(-1,3);b=(i[...,2]/np.maximum(i[...,0],1e-4))
    sky=np.zeros_like(i);ratio=np.percentile(b,82,axis=1);ratio=cv2.GaussianBlur(ratio.reshape(-1,1).astype(np.float32),(0,0),14).ravel()
    m=(l>np.percentile(l,93))&(l<np.percentile(l,99));wb=i[m].mean(0);wb=wb.mean()/wb;print('cast',wb);j=i*wb;b=j[...,2]/np.maximum(j[...,0],1e-4)
    top=cv2.GaussianBlur(np.percentile(b,90,axis=1).reshape(-1,1).astype(np.float32),(0,0),16).ravel()
    s=np.clip((b-1.03)/np.maximum(top[:,None]*.90-1.03,.15),0,1.0);a=1-s;a=np.clip((a-.10)/.62,0,1);a=a*a*(3-2*a)
    # glare round the sun is not cloud: only the bright, sharp part of it stays
    x=np.arange(W);az=(x-W/2)/W*2*np.pi;se=np.pi/2-(sj+.5)/H*np.pi;mu=np.sin(el)[:,None]*np.sin(se)+np.cos(el)[:,None]*np.cos(se)*np.cos(az)[None];ang=np.degrees(np.arccos(np.clip(mu,-1,1)));lum=j.mean(2)
    lo=cv2.GaussianBlur(lum,(0,0),40);t=np.median(lum[(a>.9)&(ang>25)]);L=lum/t;L=np.where(ang<16,np.minimum(L,2.2+.0*L),L);print('sun row',sj,'white level',t,'cover',a.mean())
    back=cv2.GaussianBlur(np.percentile(L,12,axis=1).reshape(-1,1).astype(np.float32),(0,0),16);L=np.clip((L-(1-a)*back)/np.maximum(a,.12),0,2.2);L=np.where(a<.12,np.maximum(L,.75),L);k=np.clip((ang-4.5)/7,0,1);a*=k*k*(3-2*k);
    fade=np.clip((el/np.pi*180-0)/3.5,0,1)[:,None];a=a*fade
    d=np.dstack([np.clip(L*.5,0,1.6)/1.6,a,cv2.GaussianBlur(a,(0,0),2)]);
    save(d*255,'/home/claude/repo/assets/sky_day.webp',90);return d
def heal(f='/home/claude/repo/assets/sky_day.webp'):
    # The photo's own sun left a round hole in a cloud. Grow the cloud back in from its rim, with a ragged edge like the others have.
    from PIL import Image;d=np.asarray(Image.open(f).convert('RGB')).astype(np.float32)/255;cx,cy,rx,ry=1037,238,92,74;x0,x1,y0,y1=cx-190,cx+190,cy-150,cy+150;p=d[y0:y1,x0:x1].copy();h,w=p.shape[:2];yy,xx=np.mgrid[0:h,0:w];r=np.hypot((xx-190)/rx,(yy-150)/ry)
    hole=r<1.0;q=p.copy()
    for c in range(2):
        v=q[...,c];v[hole]=v[~hole&(r<1.25)].mean()
        for s in (24,12,6,3):
            for _ in range(140): b=cv2.blur(v,(2*s+1,2*s+1));v[hole]=b[hole]
    rng=np.random.default_rng(12);n=np.zeros((h,w),np.float32);a=1.
    for k in (5,9,17,33,65): n+=a*cv2.resize(rng.random((k*h//w+2,k+1)).astype(np.float32)-.5,(w,h),interpolation=cv2.INTER_CUBIC);a*=.62
    t=np.clip((q[...,1]+n*.85-.36)/.16,0,1);t=t*t*(3-2*t);m=np.clip((1.12-r)/.24,0,1);m=m*m*(3-2*m);p[...,1]=p[...,1]*(1-m)+t*m;p[...,0]=p[...,0]*(1-m)+np.clip(q[...,0]*.80+n*.16,.2,.75)*m;p[...,2]=cv2.GaussianBlur(p[...,1],(0,0),2)*m+p[...,2]*(1-m);d[y0:y1,x0:x1]=p;save(d*255,f,92);return p
def whole(n,f,q,w=W):
    i,sj=load(n);i=i[:R];x=np.arange(W);y=np.arange(R);el=np.pi/2-(y+.5)/H*np.pi;az=(x-W/2)/W*2*np.pi;se=np.pi/2-(sj+.5)/H*np.pi;mu=np.sin(el)[:,None]*np.sin(se)+np.cos(el)[:,None]*np.cos(se)*np.cos(az)[None];ang=np.degrees(np.arccos(np.clip(mu,-1,1)))
    t=np.median(i.mean(2));i=i/t;lim=3+30*np.exp(-ang/5)[...,None];i=np.minimum(i,6.);print(n,'sun',sj,'median',t,i.mean((0,1)),i[ -20:].mean((0,1)))
    e=np.sqrt(tm(i*.7));e=cv2.resize(e,(w,R*w//W),interpolation=cv2.INTER_AREA);save(e*255,f'/home/claude/repo/assets/{f}.webp',q);return i
if __name__=='__main__':
    if 'heal' in sys.argv: heal();sys.exit()
    d=day();heal();whole('kloppenheim_06','sky_low',96);whole('overcast_soil','sky_grey',95,1024)
    v=np.dstack([d[...,0]*d[...,1]*1.6+(1-d[...,1])*c for c in (.12,.25,.5)]);cv2.imwrite('/tmp/w/m.jpg',(np.clip(v,0,1)[...,::-1]**(1/2.2)*255))
