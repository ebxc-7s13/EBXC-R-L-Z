// Run before each push: gives the offline copy a new version whenever a model, texture or library changed.
import fs from 'fs'; import path from 'path'; import { createHash } from 'crypto';
const h = createHash('sha256'); for (const d of ['assets', 'lib', 'icons', 'fonts']) for (const f of fs.readdirSync(d).sort()) h.update(f).update(fs.readFileSync(path.join(d, f)));
const v = h.digest('hex').slice(0, 10); fs.writeFileSync('sw.js', fs.readFileSync('sw.js', 'utf8').replace(/VERSION = '[^']*'/, `VERSION = '${v}'`)); console.log('offline copy version', v);
// Every code file gets the same ?v=..., so a browser never mixes files from two versions of the game while its cache runs out.
const files = fs.readdirSync('js').filter(f => f.endsWith('.js')).sort(), c = createHash('sha256'); for (const f of files) c.update(f).update(fs.readFileSync(path.join('js', f))); c.update(fs.readFileSync('css/game.css')); const n = c.digest('hex').slice(0, 8);
const map = { three: './lib/three.module.js', rapier: './lib/rapier.mjs' }; for (const f of files) map[`./js/${f}`] = `./js/${f}?v=${n}`;
// The page asks for every file of the game at once instead of finding them one after another
const seen = new Set(), walk = f => { if (seen.has(f)) return; seen.add(f); for (const m of fs.readFileSync('js/' + f, 'utf8').matchAll(/^\s*(?:import|export)[^;]*?from\s*'\.\/([\w.]+)'/gm)) walk(m[1]); }; walk('main.js');
const pre = [...seen].sort().map(f => `<link rel="modulepreload" href="js/${f}">`).join('\n');
fs.writeFileSync('index.html', fs.readFileSync('index.html', 'utf8').replace(/(<link rel="modulepreload" href="js\/[^>]*>\n?)+/, pre + '\n'));
fs.writeFileSync('index.html', fs.readFileSync('index.html', 'utf8').replace(/<script type="importmap">.*?<\/script>/s, `<script type="importmap">${JSON.stringify({ imports: map })}</script>`).replace(/(href|src)="((?:js|css)\/[\w.]+\.(?:js|css))(\?v=\w+)?"/g, `$1="$2?v=${n}"`)); console.log('code version', n);
