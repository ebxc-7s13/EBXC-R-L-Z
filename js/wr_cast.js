// Ready-made grown-ups for the dressing room, and a random one.
import { ITEMS, ITEM, SLOTS, SWATCHES, SKINS, HAIRS, EYES, LIPS, suits, forSex } from './wr_items.js';
import { HAIR, BEARD } from './wr_hair.js';
import { PATTERNS, PRINTS } from './wr_cloth.js';
const w = o => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, typeof v === 'string' ? { id: v } : v]));
export const CAST = [
  { name: 'Asha', sex: 'f', age: 27, skin: '#c98d62', eyes: '#4a2c17', hair: 'wavy', hairColor: '#241512', bindi: '#b3202e', wear: w({ top: 'kurti', bottom: 'churidar', shoes: 'kolhapuri', ears: 'jhumkas', wrist: 'bangles' }) },
  { name: 'Kabir', sex: 'm', age: 31, skin: '#b17549', eyes: '#2a1810', hair: 'classic', hairColor: '#120d0e', beard: 'short', build: .4, wear: w({ top: 'tee', outer: 'denimjacket', bottom: 'chinos', shoes: 'chelsea' }) },
  { name: 'Dadaji', sex: 'm', age: 76, skin: '#c98d62', eyes: '#4a2c17', hair: 'bald', hairColor: '#3c2217', beard: 'moustache', wear: w({ top: 'kurtaset', outer: 'nehru', shoes: 'juttis', eyes: 'round' }) },
  { name: 'Nani', sex: 'f', age: 71, skin: '#dba276', eyes: '#2a1810', hair: 'bun', hairColor: '#241512', bindi: '#8c1f33', wear: w({ top: 'cottonsaree', shoes: 'chappals', eyes: 'wire', wrist: 'bangles' }) },
  { name: 'Dr Meera', sex: 'f', age: 39, skin: '#b17549', eyes: '#4a2c17', hair: 'bob', hairColor: '#241512', wear: w({ top: 'scrubs', outer: 'labcoat', shoes: 'sneakers', neck: 'stetho', eyes: 'square' }) },
  { name: 'Zuri', sex: 'f', age: 24, skin: '#5e3722', eyes: '#2a1810', hair: 'afro', hairColor: '#120d0e', makeup: true, lip: '#c92b5a', face: { mood: 'grin' }, wear: w({ top: { id: 'wrapdress', a: '#e4572e', b: '#ffd84d' }, shoes: 'wedges', ears: 'hoops2' }) },
  { name: 'Gurpreet', sex: 'm', age: 44, skin: '#c98d62', eyes: '#4a2c17', hair: 'none', hairColor: '#120d0e', beard: 'long', weight: .3, wear: w({ top: 'suit', shoes: 'oxfords', hat: 'dastar', wrist: 'watch' }) },
  { name: 'Ingrid', sex: 'f', age: 66, skin: '#fbe0cd', eyes: '#4a7fb0', hair: 'pixie', hairColor: '#e6c886', wear: w({ top: 'fairisle', bottom: 'pleated', shoes: 'maryjanes', neck: 'pearlset' }) },
  { name: 'Unit 7', sex: 'f', age: 29, skin: '#e8b78f', eyes: '#3f8a7a', hair: 'bobfringe', hairColor: '#2fa58a', keepColor: true, wear: w({ top: 'neosuit', outer: 'neojacket', shoes: 'neoboots', hat: 'neovisor' }) }
];
const HAIR_M = ['buzz', 'crop', 'classic', 'quiff', 'fade', 'mop', 'curlytop', 'waves', 'slick', 'afroshort', 'mullet', 'spikes'], HAIR_F = ['wavy', 'straight', 'bob', 'bobfringe', 'lob', 'fringe', 'curlylong', 'curlybob', 'ponytail', 'highpony', 'bun', 'braid', 'afro', 'pixie', 'shag', 'sideswept', 'frontbraid', 'topknot'], OLD_M = ['thinning', 'bald', 'classic', 'slick', 'crop'], OLD_F = ['bun', 'bob', 'curlybob', 'pixie', 'waves', 'shoulder'];
const NAMES = { f: ['Anaya', 'Rosa', 'Mei', 'Ife', 'Tara', 'Sofia', 'Noor', 'Lila', 'Yuki', 'Priya', 'Hana', 'Clara'], m: ['Rohan', 'Omar', 'Mateo', 'Kofi', 'Ishaan', 'Finn', 'Dev', 'Haru', 'Luca', 'Samir', 'Theo', 'Vikram'] };
export const MOODS = ['smile', 'grin', 'neutral', 'serious', 'sad'];
/** Reads a recipe from the save, from the dressing room or pasted by hand, and accepts only what a recipe may hold. Nobody under 18 plays. */
export function tidy(j) {
  if (!j || typeof j !== 'object') j = CAST[0]; const n = (v, a, b, d) => typeof v === 'number' && isFinite(v) ? Math.min(b, Math.max(a, v)) : d, c = (v, d) => /^#[0-9a-f]{6}$/i.test(v) ? v : d, has = (o, k) => typeof k === 'string' && Object.hasOwn(o, k), o = { v: 1, name: String(j.name || 'Nobody').slice(0, 20), sex: j.sex === 'm' ? 'm' : 'f', age: Math.round(n(j.age, 18, 90, 27)) };
  for (const k of ['height', 'weight', 'build']) o[k] = n(j[k], -1, 1, 0); for (const [k, d] of [['skin', '#c98d62'], ['eyes', '#4a2c17'], ['hairColor', '#241512'], ['lip', '#b5404a'], ['bindi', 'none']]) o[k] = c(j[k], d); o.hair = has(HAIR, j.hair) ? j.hair : 'crop'; o.beard = has(BEARD, j.beard) && o.sex === 'm' ? j.beard : 'none'; for (const k of ['makeup', 'freckles', 'keepColor']) o[k] = !!j[k];
  o.face = {}; for (const k of ['jaw', 'cheek', 'chin', 'nose', 'noseW', 'eye', 'gap', 'lips', 'brow']) o.face[k] = n(j.face?.[k], -1, 1, 0); o.face.mood = MOODS.includes(j.face?.mood) ? j.face.mood : 'smile';
  o.wear = {}; for (const s in SLOTS) { const w = j.wear?.[s], it = w && has(ITEM, w.id) && ITEM[w.id]; if (!it || it.slot !== s) continue; const q = o.wear[s] = { id: it.id }; for (const k of ['a', 'b']) if (c(w[k])) q[k] = w[k]; if (has(PATTERNS, w.p)) q.p = w.p; if (PRINTS.includes(w.g)) q.g = w.g; } return o;
}
export function randomPerson(r = Math.random) {
  const pick = a => a[Math.floor(r() * a.length)], sex = r() < .5 ? 'f' : 'm', age = pick([19, 22, 25, 29, 34, 38, 43, 50, 58, 66, 74]), s = { v: 1, name: pick(NAMES[sex]), sex, age, height: (r() - .5) * 1.2, weight: r() * 1.4 - .6, build: r() - .4, skin: pick(SKINS), eyes: pick(EYES), hairColor: pick(HAIRS.slice(0, r() < .12 ? 16 : 8)), face: {}, wear: {} };
  for (const k of ['jaw', 'cheek', 'chin', 'nose', 'noseW', 'eye', 'gap', 'lips', 'brow']) s.face[k] = Math.round((r() * 2 - 1) * 70) / 100; s.face.mood = pick(['smile', 'smile', 'smile', 'neutral', 'grin', 'serious']);
  s.hair = pick(sex === 'f' ? age > 60 ? OLD_F : HAIR_F : age > 55 ? OLD_M : HAIR_M); s.beard = sex === 'm' && age > 18 && r() < .5 ? pick(['stubble', 'short', 'full', 'goatee', 'moustache', 'long']) : 'none'; s.freckles = r() < .12; s.makeup = sex === 'f' && age > 17 && r() < .4; s.lip = pick(LIPS);
  const of = (slot, f = () => true) => ITEMS.filter(i => i.slot === slot && suits(i, s) && forSex(i, s) && f(i)), put = (slot, p, f) => { if (r() > p) return; const it = pick(of(slot, f)); if (!it) return; const o = { id: it.id }; if (r() < .45 && !/ears|eyes|bag/.test(slot)) { o.a = pick(SWATCHES); if (r() < .5) o.b = pick(SWATCHES); } s.wear[slot] = o; return it; };
  const top = put('top', 1, i => r() < .4 ? i.cat === 'full' : i.cat === 'top') || put('top', 1); if (top.cat !== 'full') { put('bottom', 1); put('outer', .3); } put('shoes', 1); put('hat', .16); put('eyes', .2); put('neck', .12); put('wrist', .2); put('bag', .14); if (sex === 'f') put('ears', .45);
  return s;
}
