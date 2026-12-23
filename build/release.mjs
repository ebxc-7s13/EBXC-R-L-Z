// Run before each push: gives the offline copy a new version whenever a model, texture or library changed.
import fs from 'fs'; import path from 'path'; import { createHash } from 'crypto';
const h = createHash('sha256'); for (const d of ['assets', 'lib', 'icons']) for (const f of fs.readdirSync(d).sort()) h.update(f).update(fs.readFileSync(path.join(d, f)));
const v = h.digest('hex').slice(0, 10); fs.writeFileSync('sw.js', fs.readFileSync('sw.js', 'utf8').replace(/VERSION = '[^']*'/, `VERSION = '${v}'`)); console.log('offline copy version', v);
