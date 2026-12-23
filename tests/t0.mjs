import {open} from './play.mjs';const p=await open('?test');console.log(p.logs.filter(l=>!/ERR_FAILED/.test(l)).join('\n')||'clean');await p.done();
