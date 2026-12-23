import {NodeIO} from '@gltf-transform/core';import {ALL_EXTENSIONS} from '@gltf-transform/extensions';
import {weld,simplify,dedup,prune,textureCompress,quantize,join,flatten} from '@gltf-transform/functions';import {MeshoptSimplifier} from 'meshoptimizer';import sharp from 'sharp';import fs from 'fs';
await MeshoptSimplifier.ready;const io=new NodeIO().registerExtensions(ALL_EXTENSIONS);
for(const [n,ratio,err,sz] of [['boulder_01',.02,.05,512],['dead_tree_trunk',.05,.05,512],['fern_02',.5,.02,512]]){
 const d=`../assets/phn/${n}/1k/`,f=fs.readdirSync(d).find(x=>x.endsWith('.gltf'));const doc=await io.read(d+f);
 const c=()=>doc.getRoot().listMeshes().map(m=>m.getName()+':'+m.listPrimitives().map(p=>p.getIndices().getCount()/3));const b=c();
 await doc.transform(weld(),simplify({simplifier:MeshoptSimplifier,ratio,error:err}),dedup(),prune(),textureCompress({encoder:sharp,targetFormat:'webp',resize:[sz,sz],quality:82}),quantize());
 console.log(n,b,'->',c(),doc.getRoot().listNodes().map(x=>x.getName()));await io.write(`assets/${n}.glb`,doc)}
