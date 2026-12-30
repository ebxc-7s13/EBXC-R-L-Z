// The plan of Halcyon Bay: which quarter every block belongs to, what kind of street runs past it, and what things are called.
// West is left, the sea is right, north is up. One letter a block:
//  V villas  F family houses  B brownstones  O old town  S tin town  C offices  M flats over shops  N nightlife  H hotels  W warehouses
//  and the blocks with one purpose: m market  s school  t stadium  u studio  c cinema  k Koi Plaza  p park  l mall  g garden  a car park
//  h hospital  j police and court  q City Hall  r fire station, post office and library  x stunt yard  d docks
export const GRID = [
  'OOMMFFVV',
  'OONMFFVV',
  'OONNMFsH',
  'OmMCCCHH',
  'tMCCCCHH',
  'uMMckCMH',
  'BBlpMhjH',
  'BBaMgqrH',
  'BBMMMxSW',
  'BBMMWSSd'];
export const quarter = (i, j) => GRID[j]?.[i] ?? '';
export const QUARTERS = { V: 'Palm Heights', F: 'Maple Grove', B: 'Brownstone Row', O: 'Old Town', S: 'Tin Town', C: 'Financial District', M: 'Midtown', N: 'Neon Row', H: 'Ocean Drive', W: 'Harbour Works', m: 'Lantern Market', s: 'Maple Grove', t: 'West End', u: 'West End', c: 'Midtown', k: 'Koi Plaza', p: 'Orchard Green', l: 'Midtown', g: 'Stillwater', a: 'Midtown', h: 'Civic Quarter', j: 'Civic Quarter', q: 'Civic Quarter', r: 'Civic Quarter', x: 'Skyline Yard', d: 'South Shore Docks' };
export const AVENUES = ['Blackpine Avenue', 'Cinder Avenue', 'Mercer Avenue', 'Orchard Avenue', 'Halcyon Avenue', 'Lantern Avenue', 'Stillwater Avenue', 'Tidewater Avenue', 'Ocean Drive'];
export const STREETS = ['North Street', 'Maple Street', 'Juniper Street', 'Bank Street', 'Copper Street', 'Boulevard of Lights', 'Garden Street', 'Orchard Row', 'Yard Street', 'Rope Street', 'South Street'];
/* streets: 0 ordinary, 1 under big trees with grass at the kerb, 2 stone setts, 3 broken tar and earth, 4 with cycle lanes */
const soft = a => 'VFs'.includes(a), old = a => 'OmB'.includes(a), poor = a => a === 'S', biz = a => 'Ck'.includes(a);
export const kindOf = (a, b, wide) => { if (wide) return 0; const has = f => a && f(a) || b && f(b), all = f => (!a || f(a)) && (!b || f(b)); return has(poor) && all(q => 'SxWd'.includes(q)) ? 3 : has(soft) && all(q => soft(q) || 'HM'.includes(q)) ? 1 : has(old) && all(q => old(q) || 'tu'.includes(q)) ? 2 : has(biz) && all(q => 'CkMcHp'.includes(q)) ? 4 : 0; };
export const avKind = (i, j) => kindOf(quarter(i - 1, j), quarter(i, j), i === 4 || i === 8), stKind = (i, j) => kindOf(quarter(i, j - 1), quarter(i, j), j === 5);
/* a house number and a street for any place: numbers grow away from the boulevard and from the park */
export const address = (x, z, nx, nz, AV, ST) => { let b = 0, bd = 1e9; const L = nx ? AV : ST, p = nx ? x + nx * 8 : z + nz * 8; L.forEach((l, i) => { const d = Math.abs(l.c - p); if (d < bd) { bd = d; b = i; } }); const n = nx ? Math.round((z + 660) / 4) * 2 + (nx > 0 ? 1 : 0) : Math.round((x - 1100) / 4) * 2 + (nz > 0 ? 1 : 0); return `${Math.max(1, n)} ${(nx ? AVENUES : STREETS)[b]}`; };
