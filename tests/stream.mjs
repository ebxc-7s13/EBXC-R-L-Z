/* Longest frames while people and cars arrive during a drive, without the test switch: node tests/stream.mjs */
import {open} from './play.mjs';
const p=await open('?where=park&time=day&auto=60&q=low',480,300);await p.waitForFunction(()=>window.ready,null,{timeout:120000});
await p.waitForTimeout(1500);console.log('on the menu',await p.evaluate(()=>[game.people.count,game.people.busy,game.GPU.live]));
await p.evaluate(()=>document.getElementById('go').click());for(let i=0;i<14;i++){await p.waitForTimeout(3000);const r=await p.evaluate(()=>[game.S.mode,game.people.count,game.people.busy,Object.keys(game.people.miss).length,game.GPU.live]);console.log(r.join(' '));if(r[1]>=23)break}
console.log(await p.evaluate(()=>{const gl=game.R.getContext();return ['gl error',gl.getError()]}),p.logs.filter(l=>!/ERR_FAILED/.test(l)).slice(0,5));await p.done();
