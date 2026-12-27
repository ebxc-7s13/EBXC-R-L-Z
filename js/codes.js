// Words that change the game. Type one while playing, or press it in the list.
// Several letters are also game keys, so once two letters match a word the key's own job waits half a second.
export const CODES = [
  { w: 'SWING', g: 'You', t: 'Become Halyard and cross the city on cables' }, { w: 'BOUNCE', g: 'You', t: 'Jump six meters high' }, { w: 'JESUS', g: 'You', t: 'Walk and sprint over the lake and sea' },
  { w: 'BOARD', g: 'You', t: 'Ride a skateboard on city streets' },
  { w: 'SCOOT', g: 'You', t: 'Ride a two-wheel kick scooter in town' },
  { w: 'JETPACK', g: 'You', t: 'Hold Space to fly on foot', p: 'Hold Jump to fly on foot' }, { w: 'ARMOR', g: 'You', t: 'Nothing hurts you or your vehicle' },
  { w: 'ARSENAL', g: 'Guns', t: 'Draw your guns', once: 1 }, { w: 'BANG', g: 'Guns', t: 'Every bullet explodes' },
  { w: 'SKYWARD', g: 'Vehicles', t: 'Vehicles fly. Hold Space to rise', p: 'Vehicles fly. Hold Drift to rise' }, { w: 'ZOOM', g: 'Vehicles', t: 'Nitro never runs out' }, { w: 'VALET', g: 'Vehicles', t: 'A random vehicle is delivered to you', once: 1 }, { w: 'CHOPPER', g: 'Vehicles', t: 'A helicopter is delivered to you', once: 1 }, { w: 'OVERHAUL', g: 'Vehicles', t: 'Repair your vehicle on the spot', once: 1 }, { w: 'BULLION', g: 'Vehicles', t: 'Paint your vehicle gold', once: 1 },
  { w: 'LAWLESS', g: 'Police', t: 'The police look away' }, { w: 'WARRANT', g: 'Police', t: 'Full wanted level, right now', once: 1 },
  { w: 'SLOWMO', g: 'World', t: 'Slow motion' }, { w: 'LOWGRAV', g: 'World', t: 'Gravity like the moon' }, { w: 'DISCO', g: 'World', t: 'Everybody dances' }, { w: 'JUBILEE', g: 'World', t: 'Confetti instead of blood' }, { w: 'OPENROAD', g: 'World', t: 'No traffic' }, { w: 'STORM', g: 'World', t: 'Heavy rain at night', once: 1 }, { w: 'SUNSHINE', g: 'World', t: 'Clear sky at noon', once: 1 },
];
const MOVE = /^Key[WASD]$/;

export class Codes {
  constructor({ fx, say, $, chime }) { // fx: word -> function(on)
    this.fx = fx; this.say = say; this.chime = chime; this.on = {}; this.todo = []; this.buf = ''; this.t = 0; this.live = false; this.$ = $; const list = $('codel'); let g = '';
    for (const c of CODES) { if (c.g !== g) { g = c.g; const h = document.createElement('h3'); h.textContent = g; list.append(h); } const b = document.createElement('button'), w = document.createElement('b'), t = document.createElement('span'); w.textContent = c.w; t.textContent = c.t; b.append(w, t); if (c.p) { t.className = 'ponly'; const s = document.createElement('span'); s.className = 'tonly'; s.textContent = c.p; b.append(s); } if (!c.once) b.setAttribute('aria-pressed', 'false'); b.onclick = () => this.run(c); list.append(b); c.b = b; }
  }
  run(c, typed) {
    if (c.once) { if (!this.live) { const q = this.todo.includes(c.w); this.todo = this.todo.filter(w => w !== c.w); if (!q) this.todo.push(c.w); c.b.classList.toggle('next', !q); this.chime(); return; } this.fx[c.w](true); } else { const v = this.on[c.w] = !this.on[c.w]; c.b.setAttribute('aria-pressed', v); if (this.live) this.fx[c.w](v); else c.due = true; } if (typed || this.live) this.say(c, this.on[c.w]); this.chime();
  }
  // The game has started or goes on: carry out what was chosen in a menu
  start(fresh) { this.live = true; for (const c of CODES) { if (!c.once && (fresh ? this.on[c.w] || c.due : c.due)) this.fx[c.w](!!this.on[c.w]); c.due = false; } for (const c of CODES) if (c.once) c.b.classList.remove('next'); const q = this.todo; this.todo = []; for (const w of q) this.fx[w](true); }
  stop() { this.live = false; }

  // Switch a code off from outside
  off(w) { if (!this.on[w]) return; const c = CODES.find(c => c.w === w); this.on[w] = false; c.b.setAttribute('aria-pressed', 'false'); if (this.live) this.fx[w](false); else c.due = true; }

  /* Feed every key here first. go() runs the key's normal job. Returns true if that job waits or is dropped.
     Once three letters fit a word, or two when the word starts with a letter the game does not use, the player is clearly typing: from there on the letters do nothing else. */
  type(e, go) {
    const ch = /^[a-z]$/i.test(e.key) ? e.key.toUpperCase() : /^Key[A-Z]$/.test(e.code) ? e.code[3] : ''; if (!ch || e.ctrlKey || e.metaKey || e.altKey) return false; const n = performance.now(); if (n - this.t > 2600) this.buf = ''; const late = this.wait; clearTimeout(this.tm); this.wait = null;
    let b = this.buf + ch; while (b && !CODES.some(c => c.w.startsWith(b))) b = b.slice(1); const kept = b.length > this.buf.length; if (e.shiftKey && e.code === 'KeyG' && (!kept || b.length < 3)) { this.buf = ''; this.see(''); return false; } this.t = n; this.buf = b; if (late && !kept) late(); /* it was not a word after all */
    const c = CODES.find(c => c.w === b); if (c) { this.buf = ''; this.see(b, true); this.run(c, true); return true; } const sure = b.length >= 3 || b.length === 2 && /[BJLOVZ]/.test(b[0]); this.see(b.length > 1 ? b : ''); if (sure) return 'typing'; if (b.length < 2 || MOVE.test(e.code)) return false; const f = () => { this.wait = null; go(); }; this.wait = f; this.tm = setTimeout(f, 900); return true;
  }
  // The letters so far, so a slip is easy to see
  see(b, done) { const e = this.$('typed'); if (!e) return; clearTimeout(this.sm); e.hidden = !b; if (!b) return; const l = CODES.filter(c => c.w.startsWith(b)); e.firstChild.textContent = b; e.lastChild.textContent = l.length === 1 ? l[0].w.slice(b.length) : ''; e.classList.toggle('done', !!done); this.sm = setTimeout(() => { e.hidden = true; }, done ? 700 : 2600); }
}
