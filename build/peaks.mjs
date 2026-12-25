import {World} from '../js/world.js';import {ridge,vnoise,fbm,smooth} from '../js/lib.js';import fs from 'fs';
const w=new World(),N=769,D=8,A=new Float32Array(N*N*2);for(let j=0;j<N;j++)for(let i=0;i<N;i++){const x=-3072+i*D,z=-3072+j*D,m=Math.max(Math.abs(x),Math.abs(z)),l=Math.hypot(x,z);const f=x>700?smooth(760,1180,Math.abs(z))*(1-smooth(1850,2650,x)):1;
 const h=m<=1024?w.grid(w.H,x,z):w.base(x,z);/* uplift: none at the rim, most in a belt 500 to 1500 m further out, in clumps */const d=m-1024+(vnoise(x*.0026+9,z*.0026)-.5)*420,c=vnoise(x*.0017+21,z*.0017+3),c2=vnoise(x*.0041+5,z*.0041+13);
 const u=(.22+smooth(-60,700,d)*(1-.45*smooth(1500,2100,d))*(.16+1.05*smooth(.25,.85,c)+.35*c2))*f;A[(j*N+i)*2]=m<=1024?h:-1e6*(f<.04?1:0)+(f>=.04?h:0);A[(j*N+i)*2+1]=m<=1024?0:u}
fs.writeFileSync('in.f32',Buffer.from(A.buffer));
