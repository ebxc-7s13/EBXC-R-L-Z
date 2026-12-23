# One file per character plus a shared animation file, so characters can stream in one at a time.
import json,base64,os
j=json.load(open('/tmp/people0.json'));b=base64.b64decode(open('/tmp/people0.txt').read());NB=len(j['bones']);O='assets/'
class W:
    def __init__(s): s.b=bytearray()
    def put(s,o,n):
        while len(s.b)%4: s.b.append(0)
        r=len(s.b);s.b+=b[o:o+n];return r
w=W()
for g in j['clips'].values():
    for c in g.values(): c['q']=w.put(c['q'],c['N']*NB*8);c['p']=w.put(c['p'],c['N']*12)
open(O+'people.txt','w').write(base64.b64encode(w.b).decode());T=len(w.b)
for n,p in j['people'].items():
    w=W();k=p['n'];p['p']=w.put(p['p'],k*6);p['no']=w.put(p['no'],k*3);p['uv']=w.put(p['uv'],k*4);p['si']=w.put(p['si'],k*4);p['sw']=w.put(p['sw'],k*4);p['rest']=w.put(p['rest'],NB*64);p['loc']=w.put(p['loc'],NB*12);p['lod']=[[c,w.put(o,c*2)] for c,o in p['lod']]
    open(O+f'p_{n}.txt','w').write(base64.b64encode(w.b).decode());T+=len(w.b)
json.dump(j,open(O+'people.json','w'),separators=(',',':'));print(T/1e6,len(b)/1e6,os.path.getsize(O+'people.txt')/1e6)
