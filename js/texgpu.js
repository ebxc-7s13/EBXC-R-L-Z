// Textures are decoded off the main thread, compressed on the graphics card to BC1/BC3/BC5
// (4 to 8 times smaller than plain RGBA, and faster to sample), and handed to three.js as they are.
import * as THREE from 'three';
// A dropped connection gets three more tries before the game gives up on a file
export const grab = async (u, t, n = 0) => { try { const r = await fetch(u); if (!r.ok) throw Error('Could not load ' + u); return await r[t](); } catch (e) { if (n > 2) throw e; await new Promise(k => setTimeout(k, 500 * 2 ** n)); return grab(u, t, n + 1); } };
export const GPU = { R: null, gl: null, s3: null, rg: null, bytes: 0, max: 4096, aniso: 4 };
const VS = `#version 300 es
void main(){vec2 p=vec2(gl_VertexID&1,gl_VertexID>>1)*4.-1.;gl_Position=vec4(p,0.,1.);}`;
const FS = `#version 300 es
precision highp float;precision highp int;uniform sampler2D t;uniform int lod,mode,srgb;out uvec4 o;vec4 c[16];
vec3 enc(vec3 l){return srgb==1?mix(l*12.92,1.055*pow(max(l,vec3(0.)),vec3(1./2.4))-.055,step(.0031308,l)):l;}
void load(ivec2 b){ivec2 s=textureSize(t,lod)-1;for(int i=0;i<16;i++){vec4 v=texelFetch(t,min(b*4+ivec2(i&3,i>>2),s),lod);c[i]=vec4(enc(v.rgb),v.a);}}
uint p565(vec3 v){uvec3 q=uvec3(clamp(v,0.,1.)*vec3(31.,63.,31.)+.5);return (q.r<<11)|(q.g<<5)|q.b;}
vec3 u565(uint v){return vec3(float(v>>11),float((v>>5)&63u),float(v&31u))/vec3(31.,63.,31.);}
uvec2 bc1(){vec3 m=vec3(0.);for(int i=0;i<16;i++)m+=c[i].rgb;m/=16.;vec3 d=vec3(0.),e=vec3(0.);for(int i=0;i<16;i++){vec3 v=c[i].rgb-m;d+=v*v;e+=vec3(v.x*v.y,v.x*v.z,v.y*v.z);}
 vec3 a=vec3(.9,1.,.7);for(int k=0;k<5;k++){a=vec3(d.x*a.x+e.x*a.y+e.y*a.z,e.x*a.x+d.y*a.y+e.z*a.z,e.y*a.x+e.z*a.y+d.z*a.z);float l=max(max(abs(a.x),abs(a.y)),abs(a.z));if(l<1e-9){a=vec3(.577);break;}a/=l;}a=normalize(a);
 float lo=1e9,hi=-1e9;for(int i=0;i<16;i++){float p=dot(c[i].rgb-m,a);lo=min(lo,p);hi=max(hi,p);}float s=(hi-lo)*.04;uint A=p565(m+a*(hi-s)),B=p565(m+a*(lo+s));if(A<B){uint q=A;A=B;B=q;}if(A==B)return uvec2(A|(B<<16),0u);
 vec3 x=u565(A),y=u565(B),g=x-y;float gg=dot(g,g);uint r=0u;for(int i=0;i<16;i++){float f=clamp(dot(c[i].rgb-y,g)/gg,0.,1.)*3.;int k=int(f+.5);uint n=k==3?0u:k==0?1u:k==2?2u:3u;r|=n<<uint(i*2);}return uvec2(A|(B<<16),r);}
uvec2 bc4(int ch){float lo=1.,hi=0.;for(int i=0;i<16;i++){float v=c[i][ch];lo=min(lo,v);hi=max(hi,v);}uint A=uint(hi*255.+.5),B=uint(lo*255.+.5);if(A==B)return uvec2(A|(B<<8),0u);uvec2 r=uvec2(A|(B<<8),0u);float a=float(A)/255.,b=float(B)/255.;
 for(int i=0;i<16;i++){int k=int(clamp((c[i][ch]-b)/(a-b),0.,1.)*7.+.5);uint n=k==7?0u:k==0?1u:uint(8-k);int s=16+i*3;if(s<32){r.x|=n<<uint(s);if(s>29)r.y|=n>>uint(32-s);}else r.y|=n<<uint(s-32);}return r;}
void main(){ivec2 p=ivec2(gl_FragCoord.xy);if(mode==0){load(ivec2(p.x*2,p.y));uvec2 a=bc1();load(ivec2(p.x*2+1,p.y));o=uvec4(a,bc1());}else{load(p);o=mode==1?uvec4(bc4(3),bc1()):uvec4(bc4(0),bc4(1));}}`;
let prog, loc, fb, vao;
export function initGPU(R, max) {
  const gl = R.getContext(); Object.assign(GPU, { R, gl, max, s3: gl.getExtension('WEBGL_compressed_texture_s3tc'), s3s: gl.getExtension('WEBGL_compressed_texture_s3tc_srgb'), rg: gl.getExtension('EXT_texture_compression_rgtc'), af: gl.getExtension('EXT_texture_filter_anisotropic') }); GPU.aniso = Math.min(8, R.capabilities.getMaxAnisotropy()); if (new URLSearchParams(location.search).has('nobc')) GPU.s3 = null; if (!GPU.s3 || !GPU.s3s) { GPU.s3 = null; if (max <= 1024) GPU.max = 512; return; }
  const sh = (t, s) => { const o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o); return o; }; prog = gl.createProgram(); gl.attachShader(prog, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, FS)); gl.linkProgram(prog); fb = gl.createFramebuffer(); vao = gl.createVertexArray(); loc = null;
}
// Asked for only when the first picture has arrived: the driver translates the compressor while the files are still coming in
const check = () => { if (loc || !GPU.s3) return; const { gl } = GPU; if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) { console.warn('Texture compressor unavailable', gl.getProgramInfoLog(prog)); GPU.s3 = null; return; } loc = Object.fromEntries(['lod', 'mode', 'srgb'].map(n => [n, gl.getUniformLocation(prog, n)])); };
// kind: 'c' colour, 'a' colour with alpha, 'n' tangent normals (only x and y are kept)
export function toGPU(src, kind = 'c', o) { check(); const g = build(src, kind, o); g.next(); return g.next().value; }
function* build(src, kind, { srgb = true, wrap = true, aniso = GPU.aniso } = {}, parts) {
  if (!GPU.s3 && src.width > 1024 && src.getContext) { const c = document.createElement('canvas'); c.width = src.width / 2; c.height = src.height / 2; c.getContext('2d').drawImage(src, 0, 0, c.width, c.height); src = c; }
  const { gl, R } = GPU, w = src.width, h = src.height, flip = !(typeof ImageBitmap !== 'undefined' && src instanceof ImageBitmap), sr = srgb && kind !== 'n'; R.state.unbindTexture?.(); gl.activeTexture(gl.TEXTURE0);
  const up = gl.createTexture(), bc = GPU.s3 && w % 4 === 0 && h % 4 === 0 && (kind !== 'n' || GPU.rg); gl.bindTexture(gl.TEXTURE_2D, up); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, flip); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4); gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE); gl.bindBuffer(gl.PIXEL_UNPACK_BUFFER, null);
  if (!bc && kind === 'n') gl.texImage2D(gl.TEXTURE_2D, 0, gl.RG8, gl.RG, gl.UNSIGNED_BYTE, src);
  else if (parts) { /* a strip per frame: a whole picture at once would hold up a frame on a slow laptop */
    gl.texImage2D(gl.TEXTURE_2D, 0, sr ? gl.SRGB8_ALPHA8 : gl.RGBA8, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    for (const [y, b] of parts) { gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, y, gl.RGBA, gl.UNSIGNED_BYTE, b); b.close?.(); gl.bindTexture(gl.TEXTURE_2D, null); R.resetState(); yield 1; R.state.unbindTexture?.(); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, up); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4); gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE); gl.bindBuffer(gl.PIXEL_UNPACK_BUFFER, null); }
  } else gl.texImage2D(gl.TEXTURE_2D, 0, sr ? gl.SRGB8_ALPHA8 : gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, src); gl.generateMipmap(gl.TEXTURE_2D); let out = up, size = w * h * (kind === 'n' && !bc ? 2 : 4) * 4 / 3, top = 1000;
  if (bc) {
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST_MIPMAP_NEAREST); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST); const mode = kind === 'c' ? 0 : kind === 'a' ? 1 : 2, fmt = mode === 0 ? (sr ? GPU.s3s.COMPRESSED_SRGB_S3TC_DXT1_EXT : GPU.s3.COMPRESSED_RGB_S3TC_DXT1_EXT) : mode === 1 ? (sr ? GPU.s3s.COMPRESSED_SRGB_ALPHA_S3TC_DXT5_EXT : GPU.s3.COMPRESSED_RGBA_S3TC_DXT5_EXT) : GPU.rg.COMPRESSED_RED_GREEN_RGTC2_EXT;
    let L = 0; for (let a = w, b = h; a >= 8 && b >= 4 && a % 8 === 0 && b % 4 === 0; a >>= 1, b >>= 1)L++; L = Math.max(1, L); top = L - 1; out = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, out); gl.texStorage2D(gl.TEXTURE_2D, L, fmt, w, h); size = 0;
    const rt = gl.createTexture(), tw = mode ? w / 4 : w / 8, th = h / 4; gl.bindTexture(gl.TEXTURE_2D, rt); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA32UI, tw, th); gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, rt, 0); gl.drawBuffers([gl.COLOR_ATTACHMENT0]); gl.readBuffer(gl.COLOR_ATTACHMENT0);
    for (const c of [gl.BLEND, gl.DEPTH_TEST, gl.CULL_FACE, gl.SCISSOR_TEST, gl.STENCIL_TEST]) gl.disable(c); gl.colorMask(true, true, true, true); gl.useProgram(prog); gl.bindVertexArray(vao); gl.uniform1i(loc.mode, mode); gl.uniform1i(loc.srgb, sr ? 1 : 0); const pbo = gl.createBuffer(), steps = []; { let n = 0; for (let l = 0; l < L; l++) n += ((w >> l) / (mode ? 4 : 8)) * ((h >> l) / 4) * 16; gl.bindBuffer(gl.PIXEL_PACK_BUFFER, pbo); gl.bufferData(gl.PIXEL_PACK_BUFFER, n, gl.STREAM_COPY); } gl.pixelStorei(gl.PACK_ALIGNMENT, 4);
    for (let l = 0; l < L; l++) { const a = w >> l, b = h >> l, x = mode ? a / 4 : a / 8, y = b / 4, n = x * y * 16; gl.bindTexture(gl.TEXTURE_2D, up); gl.uniform1i(loc.lod, l); gl.viewport(0, 0, x, y); gl.drawArrays(gl.TRIANGLES, 0, 3); gl.readPixels(0, 0, x, y, gl.RGBA_INTEGER, gl.UNSIGNED_INT, size); steps.push([l, a, b, n, size]); size += n; }
    gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null); gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.deleteTexture(rt); gl.deleteTexture(up); gl.bindVertexArray(null); gl.bindTexture(gl.TEXTURE_2D, null); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false); R.resetState();
    yield gl; /* the caller may wait here until the graphics chip is done, so that the copy below does not hold up a frame */
    gl.activeTexture(gl.TEXTURE0); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4); gl.bindBuffer(gl.PIXEL_UNPACK_BUFFER, pbo); gl.bindTexture(gl.TEXTURE_2D, out); for (const [l, a, b, n, at] of steps) gl.compressedTexSubImage2D(gl.TEXTURE_2D, l, 0, 0, a, b, fmt, n, at); gl.bindBuffer(gl.PIXEL_UNPACK_BUFFER, null); gl.deleteBuffer(pbo);
  } else yield null;
  gl.bindTexture(gl.TEXTURE_2D, out); const W = wrap ? gl.REPEAT : gl.CLAMP_TO_EDGE; gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, W); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, W); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR); if (top < 1000) gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAX_LEVEL, top); if (GPU.af) gl.texParameterf(gl.TEXTURE_2D, GPU.af.TEXTURE_MAX_ANISOTROPY_EXT, aniso);
  gl.bindTexture(gl.TEXTURE_2D, null); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false); R.resetState(); const t = new THREE.ExternalTexture(out); t.wrapS = t.wrapT = wrap ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping; t.colorSpace = sr ? THREE.SRGBColorSpace : THREE.NoColorSpace; t.bytes = size; GPU.bytes += size; t.free = () => { if (!t.sourceTexture) return; GPU.bytes -= size; gl.deleteTexture(out); t.sourceTexture = null; }; return t;
}
// Older phone browsers: decode through an ordinary image instead
const plain = b => new Promise((ok, no) => { const u = URL.createObjectURL(b), i = new Image(); i.onload = () => { const c = document.createElement('canvas'); c.width = i.naturalWidth; c.height = i.naturalHeight; c.getContext('2d').drawImage(i, 0, 0); URL.revokeObjectURL(u); ok(c); }; i.onerror = () => { URL.revokeObjectURL(u); no(Error('Could not read an image')); }; i.src = u; });
const nap = ms => new Promise(r => setTimeout(r, ms));
let line = Promise.resolve(); // while the player drives, textures wait their turn
export async function loadGPU(url, kind, o = {}) {
  const b = await grab(url, 'blob'); check(); const opt = { imageOrientation: 'flipY', premultiplyAlpha: 'none', colorSpaceConversion: 'none' }; let i; try { i = await createImageBitmap(b, opt); } catch { i = await plain(b); } const cap = Math.min(GPU.max, o.max || 4096); if (i.close && i.width > cap || i.close && (!GPU.s3 && o.half && i.width > 512)) { const k = i.width > cap ? cap / i.width : .5, w = Math.round(i.width * k / 8) * 8, h = Math.round(i.height * k / 8) * 8; const s = await createImageBitmap(i, { resizeWidth: w, resizeHeight: h, resizeQuality: 'high', premultiplyAlpha: 'none', colorSpaceConversion: 'none' }); i.close(); i = s; }
  if (!GPU.live) { const t = toGPU(i, kind, o); i.close?.(); return t; }
  const mine = line.then(async () => {
    let cut = null; if (GPU.live && GPU.s3 && i.close && i.height > 256 && i.height % 4 === 0 && i.width % 4 === 0 && (kind !== 'n' || GPU.rg)) cut = await Promise.all(Array.from({ length: Math.ceil(i.height / 192) }, async (_, k) => [k * 192, await createImageBitmap(i, 0, k * 192, i.width, Math.min(192, i.height - k * 192), { premultiplyAlpha: 'none', colorSpaceConversion: 'none' })])).catch(() => null);
    const g = build(i, kind, o, cut); let gl = g.next().value; while (gl === 1) { if (GPU.live) await nap(12); gl = g.next().value; } i.close?.(); if (gl) { const f = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0); gl.flush(); for (let k = 0; k < 40; k++) { await nap(GPU.live ? 12 : 1); const s = gl.clientWaitSync(f, 0, 0); if (s === gl.ALREADY_SIGNALED || s === gl.CONDITION_SATISFIED || s === gl.WAIT_FAILED) break; } gl.deleteSync(f); } else if (GPU.live) await nap(30); const t = g.next().value; if (GPU.live) await nap(30); return t; }); line = mine.catch(() => { }); return mine;
}
