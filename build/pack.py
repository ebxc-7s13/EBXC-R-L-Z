import numpy as np,json,struct,cv2,os
meta=json.load(open('build/raw/meta.json'));out=bytearray();man={}
def put(a):
    while len(out)%4: out.append(0)
    o=len(out);out.extend(a.tobytes());return o
def pack(name,p,no,uv,ix,c):
    p=p.reshape(-1,3);uv=uv.reshape(-1,2);no=no.reshape(-1,3)
    lo,hi=p.min(0),p.max(0);s=np.maximum(hi-lo,1e-6);ul,uh=uv.min(0),uv.max(0);us=np.maximum(uh-ul,1e-6)
    man[name]=dict(n=len(p),i=len(ix),pl=lo.tolist(),ps=s.tolist(),ul=ul.tolist(),us=us.tolist(),
      p=put(np.round((p-lo)/s*65535).astype('<u2')),no=put(np.clip(np.round(no*127),-127,127).astype('i1')),uv=put(np.round((uv-ul)/us*65535).astype('<u2')),c=put(np.clip(c*255,0,255).astype('u1')),ix=put(ix.astype('<u2' if len(p)<65536 else '<u4')))
for n in meta:
    for L in (0,1):
        for k in 'bl':
            r=lambda a,t='<f4':np.fromfile(f'build/raw/{n}.{L}.{k}.{a}',t)
            pack(f'{n}.{L}.{k}',r('p'),r('no'),r('uv'),r('ix','<u4'),r('c'))
open('assets/trees.bin','wb').write(out);json.dump({'m':man,'meta':{k:{'hw':v['hw'],'cell':v.get('cell')} for k,v in meta.items()}},open('assets/trees.json','w'),separators=(',',':'))
print(len(out)/1e6,'MB trees')
def dilate(im,al):
    im=im.astype(np.float32);w=al.astype(np.float32)/255;pyr=[(im*w[...,None],w)]
    while min(pyr[-1][1].shape)>2:
        a,b=pyr[-1];pyr.append((cv2.resize(a,None,fx=.5,fy=.5,interpolation=cv2.INTER_AREA),cv2.resize(b,None,fx=.5,fy=.5,interpolation=cv2.INTER_AREA)))
    f=pyr[-1][0]/np.maximum(pyr[-1][1],1e-4)[...,None]
    for a,b in reversed(pyr[:-1]):
        f=cv2.resize(f,(b.shape[1],b.shape[0]),interpolation=cv2.INTER_LINEAR);k=np.clip(b*4,0,1)[...,None];f=a/np.maximum(b,1e-4)[...,None]*k+f*(1-k)
    return np.clip(f,0,255).astype(np.uint8)
from PIL import Image
def rgba(src,dst,size=None,q=88):
    im=cv2.imread(src,-1);
    if size: im=cv2.resize(im,size,interpolation=cv2.INTER_AREA)
    c=dilate(im[...,:3],im[...,3]);Image.fromarray(np.dstack([c[...,::-1],im[...,3]])).save(dst,quality=q,exact=True,method=5);return im[...,3]
al=rgba('build/raw/imp_a.png','assets/imp_a.webp')
n=cv2.imread('build/raw/imp_n.png',-1);Image.fromarray(dilate(n[...,:3],n[...,3])[...,::-1]).save('assets/imp_n.webp',quality=82)
L='../assets/eztree/package/src/lib/assets/'
for t in ('ash','aspen','oak','pine'): rgba(L+f'leaves/{t}_color.png',f'assets/leaf_{t}.webp',(512,512))
def j(src,dst,s=1024,q=82):
    im=Image.open(src).convert('RGB');im=im.resize((s,s),Image.LANCZOS);im.save('assets/'+dst,quality=q,method=5)
for t in ('birch','oak','pine'):
    j(L+f'bark/{t}_color_1k.jpg',f'bark_{t}.webp',512);j(L+f'bark/{t}_normal_1k.jpg',f'bark_{t}_n.webp',512)
T='../assets/tex/'
j(T+'leafy_grass_diff.jpg','grass.webp');j(T+'leafy_grass_nor_gl.jpg','grass_n.webp',1024,78)
j(T+'forest_leaves_diff.jpg','litter.webp');j(T+'forrest_ground_nor_gl.jpg','litter_n.webp',1024,78)
j(T+'aerial_rocks_02_diff_1k.jpg','rock.webp');j(T+'aerial_rocks_02_nor_gl_1k.jpg','rock_n.webp',1024,78)
j(T+'asphalt_02_diff.jpg','asphalt.webp');j(T+'asphalt_02_nor_gl.jpg','asphalt_n.webp',1024,78)
j(T+'grass_path_2_diff.jpg','gravel.webp',512)
