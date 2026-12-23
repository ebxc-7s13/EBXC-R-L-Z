import {serve} from './server.mjs';import {chromium} from 'playwright-core';import fs from 'fs';
fs.mkdirSync('build/raw',{recursive:true});fs.mkdirSync('ez',{recursive:true});fs.copyFileSync('../assets/eztree/package/build/ez-tree.es.js','ez/ez-tree.es.js');
const s=await serve('.',8123,(u,b)=>fs.writeFileSync('build/raw/'+u.split('/').pop(),b));
const b=await chromium.launch({executablePath:'/usr/bin/google-chrome',args:['--use-angle=swiftshader','--enable-unsafe-swiftshader','--no-sandbox']});
const p=await b.newPage();p.on('console',m=>console.log(m.text().slice(0,300)));p.on('pageerror',e=>console.log('ERR',e.message));
await p.goto('http://localhost:8123/build/bake.html');await p.waitForFunction(()=>document.title==='done',null,{timeout:280000}).catch(e=>console.log(e.message));
await b.close();s.close();console.log(fs.existsSync('build/raw/meta.json')&&fs.readFileSync('build/raw/meta.json','utf8'));
