import { loadPeople } from './people.js';
import { loadSky } from './sky.js';
import { loadPeaks } from './peaks.js';
import { loadIsle } from './ocean.js';
import { all, tex, loadTrees, loadAnimals, loadCars, loadProps } from './lib.js';
export async function loadAll() {
  const T = {}, s = (k, u, n) => T[k] = tex(u + '.webp', n ? 'n' : 'c');
  for (const k of ['grass', 'litter', 'rock', 'asphalt', 'conc', 'pave']) { s(k, k); s(k + 'N', k + '_n', 1); } s('gravel', 'gravel');
  for (const k of ['birch', 'oak', 'pine']) { s('bark_' + k, 'bark_' + k); s('bark_' + k + 'N', 'bark_' + k + '_n', 1); }
  for (const k of ['ash', 'aspen', 'oak', 'pine']) T['leaf_' + k] = tex('leaf_' + k + '.webp', 'a', { wrap: false });
  T.p_fern = tex('fern.webp', 'a'); T.p_rock = tex('boulder.webp'); T.p_log = tex('log.webp'); T.p_rockN = tex('boulder_n.webp', 'n'); T.p_logN = tex('log_n.webp', 'n');
  T.impA = tex('imp_a.webp', 'a', { srgb: false, wrap: false, aniso: 1 }); T.impN = tex('imp_n.webp', 'c', { srgb: false, wrap: false, aniso: 1 });
  return all({ T: all(T), trees: loadTrees(), animals: loadAnimals(), cars: loadCars(), people: loadPeople(), glb: loadProps(), sky: loadSky(), peaks: loadPeaks(), isle: loadIsle() });
}
