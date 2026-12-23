// On-screen controls: big thumb buttons for driving, a stick for walking, and a small action bar.
import { device } from './device.js';
import { clamp } from './lib.js';
const svg = (d, f) => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${d}" ${f ? 'fill="currentColor"' : 'fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"'}/></svg>`;
const I = {
  left: svg('M15.5 4.5 7 12l8.5 7.5z', 1), right: svg('M8.5 4.5 17 12l-8.5 7.5z', 1), gas: svg('M12 4 4.5 13h4.7v7h5.6v-7h4.7z', 1), brake: svg('M7 5h10v14H7z', 1), nitro: svg('M13.5 2 5 13.5h5.5L9 22l9.5-12.5H13z', 1), hand: svg('M4 18c6 0 5-10 16-11M15.5 3.5 20 7l-3.5 4.5'),
  cam: svg('M3 8h4l2-3h6l2 3h4v11H3zM12 10a3.4 3.4 0 1 0 0 6.8 3.4 3.4 0 0 0 0-6.8z'), pause: svg('M7 4.5h3.6v15H7zM13.4 4.5H17v15h-3.6z', 1), radio: svg('M9 18V6l11-2v12M9 18a2.7 2.7 0 1 1-5.4 0A2.7 2.7 0 0 1 9 18zM20 16a2.7 2.7 0 1 1-5.4 0 2.7 2.7 0 0 1 5.4 0z'), horn: svg('M3 10v4h4l7 5V5L7 10zM17.5 8.5a5 5 0 0 1 0 7M20 6a8.5 8.5 0 0 1 0 12'), run: svg('M5 5l7 7-7 7M12 5l7 7-7 7'), use: svg('M5 21V4.5L15 3v18M15 6h4v15M5 21h14M11.5 12v1.5'),
};
const B = (k, t, c = '') => `<button data-k="${k}" class="${c}" aria-label="${t}">${I[k]}<span>${t}</span></button>`;
export class Touch {
  constructor(root, act) {
    this.root = root; this.act = act; this.on = device.touch; this.p = new Map(); this.s = { x: 0, y: 0 }; this.steer = 'buttons'; root.innerHTML = `<div id="tz"><div id="ts"><i></i></div></div>
      <div class="cl drive" id="tl" data-g="steer">${B('left', 'Steer left')}${B('right', 'Steer right')}</div>
      <div class="cl drive" id="tr" data-g="ped">${B('hand', 'Drift', 'sm')}${B('nitro', 'Nitro', 'sm')}${B('brake', 'Brake')}${B('gas', 'Gas', 'go')}</div>
      <div class="cl foot" id="tw" data-g="walk">${B('run', 'Run')}</div>
      <div id="tu">${B('use', 'Get out', 'pill')}${B('horn', 'Horn', 'sm drive')}</div>
      <div id="tt">${B('radio', 'Radio', 'ic')}${B('cam', 'Camera', 'ic drive')}${B('pause', 'Pause', 'ic')}</div>`;
    const $ = s => root.querySelector(s); this.ub = $('[data-k=use]'); this.ul = this.ub.querySelector('span'); this.st = $('#ts'); this.kn = $('#ts i'); this.zone = $('#tz'); const opt = { passive: false };
    root.addEventListener('pointerdown', e => { e.preventDefault(); const b = e.target.closest('button'); if (b) { const k = b.dataset.k, g = b.parentElement.dataset.g; if (['use', 'cam', 'pause', 'radio'].includes(k)) { b.classList.add('on'); setTimeout(() => b.classList.remove('on'), 140); this.buzz(8); act[k](); return; } this.p.set(e.pointerId, { g, k, b }); this.buzz(6); } else if (e.target.closest('#tz')) { const r = this.st.offsetWidth / 2, z = this.zone.getBoundingClientRect(), bx = z.left + this.st.offsetLeft + r, by = z.top + this.st.offsetTop + r, x = clamp(e.clientX, z.left + r + 6, z.right - r * .3), y = clamp(e.clientY, z.top + r * .3, z.bottom - r - 6); this.p.set(e.pointerId, { g: 'stick', x, y, r }); this.st.style.transform = `translate(${x - bx}px,${y - by}px)`; this.move(e); } else return; try { root.setPointerCapture(e.pointerId); } catch { } this.calc(); }, opt);
    root.addEventListener('pointermove', e => { const q = this.p.get(e.pointerId); if (!q) return; e.preventDefault(); if (q.g === 'stick') this.move(e); else if (q.g) { const b = document.elementFromPoint(e.clientX, e.clientY)?.closest?.('#touch button'); if (b && b !== q.b && b.parentElement.dataset.g === q.g) { q.k = b.dataset.k; q.b = b; this.buzz(4); this.calc(); } } }, opt);
    const up = e => { const q = this.p.get(e.pointerId); if (!q) return; this.p.delete(e.pointerId); if (q.g === 'stick') { this.s.x = this.s.y = 0; this.kn.style.transform = ''; this.st.style.transform = ''; } this.calc(); }; for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) root.addEventListener(n, up); root.addEventListener('contextmenu', e => e.preventDefault()); root.addEventListener('touchstart', e => e.preventDefault(), opt); document.addEventListener('gesturestart', e => e.preventDefault(), opt);
    // A computer with a touch screen, or a tablet with a keyboard, switches to whatever is being used.
    addEventListener('pointerdown', e => { if (e.pointerType === 'touch' && !this.on) this.set(true); }, true); addEventListener('keydown', e => { if (this.on && /^(Key[WASDF]|Arrow|Space)/.test(e.code)) this.set(false); }, true); this.set(this.on);
  }
  set(on) { this.on = on; document.body.classList.toggle('touch', on); document.body.classList.toggle('coarse', on); this.clear(); this.act.mode?.(on); }
  move(e) { const q = this.p.get(e.pointerId); let x = (e.clientX - q.x) / q.r, y = (e.clientY - q.y) / q.r; const l = Math.hypot(x, y); if (l > 1) { x /= l; y /= l; } this.kn.style.transform = `translate(${x * q.r * .62}px,${y * q.r * .62}px)`; const d = v => Math.abs(v) < .1 ? 0 : Math.sign(v) * (Math.abs(v) - .1) / .9; this.s.x = d(x); this.s.y = d(y); this.s.full = l > .92; }
  calc() { const s = this.s; for (const k of ['left', 'right', 'gas', 'brake', 'hand', 'nitro', 'run', 'horn']) s[k] = 0; const on = new Set(); for (const q of this.p.values()) if (q.k) { s[q.k] = 1; on.add(q.b); if (q.k === 'nitro') s.gas = 1; if (q.k === 'hand') s.gas = Math.max(s.gas, .5); } this.root.querySelectorAll('button').forEach(b => { if (!['use', 'cam', 'pause', 'radio'].includes(b.dataset.k)) b.classList.toggle('on', on.has(b)); }); if (s.horn !== this.hn) { this.hn = s.horn; this.act.horn(!!s.horn); } }
  clear() { this.p.clear(); this.s.x = this.s.y = 0; this.s.full = false; this.kn && (this.kn.style.transform = this.st.style.transform = ''); this.calc(); }
  // foot: walking or driving. near: name of a vehicle within reach.
  show(live, foot, near) { this.root.hidden = !(live && this.on); if (this.root.hidden) { if (this.p.size) this.clear(); return; } const c = this.root.classList; if (c.contains('walk') !== !!foot) { this.clear(); c.toggle('walk', !!foot); } c.toggle('stick', this.steer === 'stick'); c.toggle('near', !!near); const t = foot ? near ? 'Get in' : 'Get in' : 'Get out'; if (this.ul.textContent !== t) { this.ul.textContent = t; this.ub.setAttribute('aria-label', t); } this.ub.disabled = !!foot && !near; }
  buzz(ms) { try { if (this.on) navigator.vibrate?.(ms); } catch { } }
}
