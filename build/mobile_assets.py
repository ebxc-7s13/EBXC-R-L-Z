# Half-size textures for phones, and one file per full-detail vehicle.
import json,base64,os
from PIL import Image
A='assets/';n=0;small=[]
for f in sorted(os.listdir(A)):
    if not f.endswith('.webp') or f.endswith('_s.webp'): continue
    im=Image.open(A+f);w=im.width;nm=f.endswith('_n.webp')
    t={2048:1024,1536:512,1024:512,768:256}.get(w)
    if not t: continue
    if im.mode=='RGBA': # keep colour under transparent edges
        r=im.resize((t,t),Image.LANCZOS)
    else: r=im.resize((t,t),Image.LANCZOS)
    r.save(A+f[:-5]+'_s.webp',quality=86 if nm else 80,method=6,exact=True);n+=os.path.getsize(A+f[:-5]+'_s.webp');small.append(f)
print(len(small),n/1e6);json.dump(small,open('/tmp/small.json','w'))
j=json.load(open(A+'cars.json'));b=base64.b64decode(open(A+'cars.txt').read())
class W:
    def __init__(s): s.b=bytearray()
    def mesh(s,m):
        L=dict(p=m['n']*6,no=m['n']*3,uv=m['n']*4,c=m['n']*4,x=m['n']*4,ix=m['i']*(2 if m['n']<65536 else 4))
        for k,l in L.items():
            if k in m:
                while len(s.b)%4: s.b.append(0)
                o=m[k];m[k]=len(s.b);s.b+=b[o:o+l]
w=W()
for k,c in j.items(): w.mesh(c['lod']);w.mesh(c['far'])
T=[len(w.b)]
for k,c in j.items():
    q=W()
    for m in c['body'].values(): q.mesh(m)
    for h in c['wheels']:
        for m in h.values(): q.mesh(m)
    open(A+f'car_{k}.txt','w').write(base64.b64encode(q.b).decode());T.append(len(q.b))
open(A+'cars.txt','w').write(base64.b64encode(w.b).decode());json.dump(j,open(A+'cars.json','w'),separators=(',',':'));print([t//1024 for t in T],sum(T),len(b))
