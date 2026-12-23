import http from 'http';import fs from 'fs';import path from 'path';
const T={'.html':'text/html','.js':'text/javascript','.mjs':'text/javascript','.json':'application/json','.wasm':'application/wasm','.jpg':'image/jpeg','.png':'image/png','.webp':'image/webp','.css':'text/css','.svg':'image/svg+xml','.webmanifest':'application/manifest+json'};
export function serve(root,port,onPost){return new Promise(r=>{const s=http.createServer((q,a)=>{const u=decodeURIComponent(q.url.split('?')[0]);
 if(q.method==='POST'){const c=[];q.on('data',d=>c.push(d));q.on('end',()=>{onPost(u,Buffer.concat(c));a.end('ok')});return}
 const f=path.join(root,u.endsWith('/')?u+'index.html':u);fs.readFile(f,(e,b)=>{if(e){a.statusCode=404;a.end();return}a.setHeader('content-type',T[path.extname(f)]||'application/octet-stream');a.end(b)})}).listen(port,()=>r(s))})}
