# Packs the worn mountains: every value guessed from its neighbours, only the difference is kept, high and low bytes apart. In: out.f32 from peaks.c, out: assets/peaks.txt
import numpy as np,base64,zlib,sys
N=769;h=np.fromfile(sys.argv[1],np.float32).reshape(N,N).astype(np.float64);x=-3072+8*np.arange(N);X,Z=np.meshgrid(x,x);m=np.maximum(abs(X),abs(Z))
q=np.round((np.clip(h,-30,None)+30)*10).astype(np.int64);q[m<960]=0;q[(X>1040)&(abs(Z)<640)]=0
p=np.zeros_like(q);p[1:,1:]=q[1:,:-1]+q[:-1,1:]-q[:-1,:-1];r=((q-p+32768)&0xffff)-32768;z=np.where(r<0,-2*r-1,2*r)
b=(z>>8).astype(np.uint8).tobytes()+(z&255).astype(np.uint8).tobytes();t=base64.b64encode(b);open(sys.argv[2],'wb').write(t);print(len(t),len(zlib.compress(t,9)))
