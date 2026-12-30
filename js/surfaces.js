// The photographed surfaces: one shelf of pictures for their colour and one for their relief. Every material can take any of them
// by number, and together they count as two pictures only. The ones that the game tints itself are kept neutral: their mean is SFM.
import { cfg, track } from './lib.js';
import { ENV } from './env.js';
import { shelf, loadGPU } from './texgpu.js';
export const SURF = [
  ['asph', 'asphalt', 'asphalt_n'], ['asph2', 'sf_asph2', 'sf_asph2_n'], ['pave', 'pave', 'pave_n'], ['conc', 'conc', 'conc_n'], ['conc2', 'sf_conc2', 'sf_conc2_n'],
  ['brickA', 'sf_brickA', 'sf_brickA_n'], ['brickB', 'sf_brickB', 'sf_brickB_n'], ['brickC', 'sf_brickC', 'sf_brickC_n'], ['brickD', 'sf_brickD', 'sf_brickD_n'], ['brickE', 'sf_brickE', 'sf_brickE_n'],
  ['ashlar', 'sf_ashlar', 'sf_ashlar_n'], ['brown', 'sf_brown', 'sf_brown_n'], ['plaster', 'sf_plaster', 'sf_plaster_n'], ['peel', 'sf_peel', 'sf_peel_n'], ['setts', 'sf_setts', 'sf_setts_n'], ['slabs', 'sf_slabs', 'sf_slabs_n'],
  ['granite', 'sf_granite', 'sf_granite_n'], ['sand', 'sf_sand', 'sf_sand_n'], ['grass', 'grass', 'grass_n'], ['litter', 'litter', 'litter_n'], ['rock', 'rock', 'rock_n'], ['gravel', 'gravel', 'pave_n'],
  ['leaves', 'sf_leaves', 'sf_leaves_n'], ['cliff', 'sf_cliff', 'sf_cliff_n'], ['moss', 'sf_moss', 'sf_moss_n'], ['leaves2', 'sf_leaves2', 'sf_leaves2_n'], /* where rain runs down a wall, and what others have written on it */ ['leak', 'sf_leak', 'conc_n'], ['graf', 'sf_graf', 'conc_n'],
];
export async function loadSurfaces() {
  const small = cfg.small, size = small ? 256 : 1024, n = SURF.length, C = shelf(n, size, 'c'), N = shelf(n, size, 'n'), f = u => `./assets/${u}${small && u !== 'gravel' ? '_s' : ''}.webp`;
  await Promise.all(SURF.flatMap(([, c, r], i) => [track(loadGPU(f(c), 'c', { size, into: C.at(i) })), track(loadGPU(f(r), 'n', { size, into: N.at(i) }))]));
  C.done(); N.done(); ENV.uSfC.value = C.t; ENV.uSfN.value = N.t; return C;
}
