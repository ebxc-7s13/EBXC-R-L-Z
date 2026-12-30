// Does it start without a word of complaint? And does every material get along with 16 pictures at once, which is all that most graphics cards allow?
// (The software renderer in a test machine allows 32, so it would never say so itself.)
import {open} from './play.mjs';const p=await open(process.argv[2]||'?test');
const u=await p.evaluate(()=>{const R=game.R,gl=R.getContext(),S=new Set([gl.SAMPLER_2D,gl.SAMPLER_3D,gl.SAMPLER_CUBE,gl.SAMPLER_2D_SHADOW,gl.SAMPLER_2D_ARRAY,gl.SAMPLER_CUBE_SHADOW,gl.INT_SAMPLER_2D,gl.UNSIGNED_INT_SAMPLER_2D]),L=[];for(const q of R.info.programs){let n=0;const a=[];for(let i=0,c=gl.getProgramParameter(q.program,gl.ACTIVE_UNIFORMS);i<c;i++){const u=gl.getActiveUniform(q.program,i);if(u&&S.has(u.type)){n+=u.size;a.push(u.name)}}L.push([n,a.join(' ')])}L.sort((a,b)=>b[0]-a[0]);return {n:L.length,L:L.slice(0,4)}});
console.log(u.n+' programs, at most '+u.L[0][0]+' pictures in one');for(const [n,a] of u.L)if(n>16)console.log('TOO MANY PICTURES: '+n+' '+a);
console.log(p.logs.filter(l=>!/ERR_FAILED/.test(l)).join('\n')||'clean');await p.done();
