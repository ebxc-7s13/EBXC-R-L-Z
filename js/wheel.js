// The quick wheel: a dozen things under one key or one small button. Hold, point, let go. Or press once and pick.
import { svg } from './icons.js';
export class Wheel {
  constructor(root, o) { // {items(), open(), shut()}
    this.r = root; Object.assign(this, o); root.innerHTML = '<div class="ring"></div><div class="hub"><b></b><span></span></div>'; this.ring = root.firstChild; this.hub = root.lastChild; this.x = this.y = 0;
    root.addEventListener('pointerdown', e => { e.preventDefault(); const b = e.target.closest('button'); if (b) this.pick(+b.dataset.n); else this.close(); }); root.addEventListener('pointerover', e => { const b = e.target.closest('button'); if (b && e.pointerType === 'mouse') this.aim(+b.dataset.n); });
  }
  show() { if (this.on || !this.open()) return; this.on = true; this.t = performance.now(); this.x = this.y = 0; this.n = -1; const L = this.L = this.items(); this.ring.textContent = ''; L.forEach((i, k) => { const b = document.createElement('button'), a = k / L.length * Math.PI * 2; b.innerHTML = svg(i.icon); b.dataset.n = k; b.setAttribute('aria-label', i.name + (i.now ? ', ' + i.now : '')); b.style.left = 50 + Math.sin(a) * 39.5 + '%'; b.style.top = 50 - Math.cos(a) * 39.5 + '%'; if (i.on) b.classList.add('on'); this.ring.append(b); }); this.r.hidden = false; this.aim(-1); }
  aim(n) { if (n === this.n) return; this.n = n; [...this.ring.children].forEach((b, k) => b.classList.toggle('hot', k === n)); const i = this.L[n]; this.hub.firstChild.textContent = i ? i.name : ''; this.hub.lastChild.textContent = i ? i.now || '' : ''; if (i) this.tick?.(); }
  /* the mouse, while the key is held */ move(dx, dy) { this.x += dx; this.y += dy; const l = Math.hypot(this.x, this.y); if (l > 90) { this.x *= 90 / l; this.y *= 90 / l; } if (l > 26) { const n = this.L.length; this.aim(Math.round((Math.atan2(this.x, -this.y) / (Math.PI * 2) + 1) * n) % n); } }
  /* key let go */ up() { if (!this.on) return; if (this.n >= 0) this.pick(this.n); else if (performance.now() - this.t > 260) this.close(); else { this.stay = true; document.exitPointerLock?.(); } }
  pick(n) { const i = this.L[n]; this.close(); i?.do(); }
  close() { if (!this.on) return; this.on = this.stay = false; this.r.hidden = true; this.shut(); }
}
