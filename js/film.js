// The ticket desk: choose a video from this device and buy a ticket. Nothing is ever uploaded.
import { TICKET } from './cinema.js';
import { cash } from './jobs.js';
const $ = i => document.getElementById(i), hms = s => { s = Math.max(0, Math.floor(s || 0)); const h = s / 3600 | 0, m = (s % 3600) / 60 | 0, p = n => String(n).padStart(2, '0'); return h ? `${h}:${p(m)}:${p(s % 60)}` : `${m}:${p(s % 60)}`; }, size = b => b > 1e9 ? (b / 1e9).toFixed(1) + ' GB' : b > 1e6 ? Math.round(b / 1e6) + ' MB' : Math.max(1, Math.round(b / 1e3)) + ' KB';
const WHY = { format: 'This browser cannot play that file. An MP4 (H.264) or WebM copy will work.', slow: 'That file is taking too long to open. Try a smaller one, or an MP4.', 'sound only': 'That file has sound, but no picture this browser can show. Try an MP4.' };
export class Desk {
  constructor(cine, o) { // {save, spend, refund, opened, closed, started}
    this.c = cine; Object.assign(this, o); this.up = false; this.info = null; const d = this.drop = document.querySelector('#film .drop'), f = $('ff'); f.onchange = () => { if (f.files[0]) this.choose(f.files[0]); f.value = ''; };
    for (const n of ['dragenter', 'dragover']) d.addEventListener(n, e => { e.preventDefault(); d.classList.add('over'); }); for (const n of ['dragleave', 'drop']) d.addEventListener(n, () => d.classList.remove('over')); d.addEventListener('drop', e => { e.preventDefault(); const x = [...(e.dataTransfer?.files || [])]; const v = x.find(q => q.type.startsWith('video/')) || x[0]; if (v) this.choose(v); }); $('film').addEventListener('dragover', e => e.preventDefault()); $('film').addEventListener('drop', e => e.preventDefault());
    $('fb').onclick = () => this.buy(); $('fx').onclick = () => this.shut();
  }
  open() { this.up = true; this.info = null; this.opened(); $('film').hidden = false; $('fn').textContent = 'Choose a video'; $('fd').textContent = 'or drop one here. MP4 and WebM work best.'; $('fe').hidden = true; this.drop.classList.remove('has'); this.pic?.remove(); this.price(); $('ff').focus(); }
  get cost() { return this.save.own?.cinema ? 0 : TICKET; }
  price() { if (!this.cost) { const b = $('fb'); $('fc').textContent = 'Your cinema, your films. This one is free.'; b.textContent = 'Play'; b.disabled = !this.info; return; } const s = this.save.cash, ok = s >= TICKET, b = $('fb'); $('fc').textContent = ok ? `A ticket is ${cash(TICKET)}. You have ${cash(s)}.` : `A ticket is ${cash(TICKET)} and you have ${cash(s)}. The map shows every way to earn more.`; b.textContent = ok ? 'Buy ticket and play' : `You need ${cash(TICKET - s)} more`; b.disabled = !ok || !this.info; }
  error(t) { $('fe').textContent = t; $('fe').hidden = false; }
  choose(file) {
    const my = this.job = {}; this.info = null; this.price(); $('fe').hidden = true; $('fn').textContent = 'Opening'; $('fd').textContent = file.name; this.pic?.remove(); this.drop.classList.remove('has');
    this.c.load(file).then(info => { if (this.job !== my || !this.up) return; this.info = info; const v = this.c.video, p = this.pic = document.createElement('canvas'), h = 190, w = Math.round(h * info.w / info.h); p.width = Math.min(w, 460); p.height = Math.round(p.width / info.w * info.h); const draw = () => { try { p.getContext('2d').drawImage(v, 0, 0, p.width, p.height); } catch { } }; draw(); if (isFinite(info.s)) { v.onseeked = () => { v.onseeked = null; draw(); }; v.currentTime = Math.min(3, info.s * .1); } this.drop.prepend(p); this.drop.classList.add('has'); $('fn').textContent = file.name.length > 44 ? file.name.slice(0, 30) + '...' + file.name.slice(-10) : file.name; $('fd').textContent = `${isFinite(info.s) ? hms(info.s) + ', ' : ''}${info.w} by ${info.h}, ${size(file.size)}`; this.price(); if (!$('fb').disabled) $('fb').focus(); }, e => { if (this.job !== my) return; $('fn').textContent = 'Choose another video'; $('fd').textContent = 'or drop one here'; this.error(WHY[e.message] || WHY.format); });
  }
  buy() { // the money only goes once the film is really running
    if (!this.info || this.save.cash < this.cost) return; const b = $('fb'); b.disabled = true; this.c.play(this.info).then(() => { if (this.cost) this.spend(this.cost); const i = this.info; this.shut(true); this.started(i); }, () => { this.c.stop(); this.info = null; this.price(); this.error('The film would not start, so you have not paid. Try choosing it again.'); });
  }
  shut(kept) { if (!this.up) return; this.up = false; this.job = null; $('film').hidden = true; if (!kept && !this.c.film) this.c.stop(); this.closed(); }
}
