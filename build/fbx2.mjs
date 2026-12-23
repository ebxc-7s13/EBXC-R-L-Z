import fs from 'fs';globalThis.window=globalThis;globalThis.self=globalThis;globalThis.document={createElementNS:()=>({addEventListener(){},removeEventListener(){},set src(v){}})};
const THREE=await import('three');const {FBXLoader}=await import('three/addons/loaders/FBXLoader.js');
console.warn=()=>{};const L=new FBXLoader();const rd=f=>{const b=fs.readFileSync(f);return L.parse(b.buffer.slice(b.byteOffset,b.byteOffset+b.length),'')};
for(const n of ['Male_Child_01','Female_Child_02']){const o=rd(`../assets/rbf/${n}.fbx`);const b=[];o.traverse(m=>{if(m.isBone&&!/Finger|brow|Eye|Lip|Cheek|Mouth|Nose|Jaw|Tongue|Mass|Can/.test(m.name))b.push(m.name)});console.log(b.join(' '))}
