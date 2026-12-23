// Keeps the game light: caps the frame rate, watches how long frames really take on this machine,
// and trades render scale and extras for speed before the player feels it.
export class Pace {
  constructor(R, post, apply) { const gl = this.gl = R.getContext(); this.x = gl.getExtension('EXT_disjoint_timer_query_webgl2'); this.post = post; this.apply = apply; this.q = []; this.free = []; this.gpu = 0; this.cpu = 0; this.dt = 16; this.cap = 60; this.next = 0; this.level = 0; this.wait = 1.5; this.auto = true; this.half = false; this.bad = 0; this.hold = 1.4; this.clk = 0; this.fps = 60; this.k = post.scale; this.ring = []; this.hw = 20; this.hc = 0; }
  // Should this display refresh be used? (skips refreshes above the cap)
  due(t) { if (!this.cap) return true; const s = 1000 / this.cap; if (t < this.next - 2) return false; this.next = Math.max(this.next + s, t - s); return true; }
  begin() { this.t0 = performance.now(); if (!this.x || this.q.length > 3) { this.cur = null; return; } const g = this.gl, q = this.cur = this.free.pop() || g.createQuery(); g.beginQuery(this.x.TIME_ELAPSED_EXT, q); }
  rest(s) { this.wait = s; this.ring.length = 0; this.up = 0; } // ignore the first moments after a start: files are still arriving
  end(rdt, live) {
    const g = this.gl; if (this.cur) { g.endQuery(this.x.TIME_ELAPSED_EXT); this.q.push(this.cur); this.cur = null; } const c = performance.now() - this.t0; this.cpu += (Math.min(c, this.cpu * 3 + 4) - this.cpu) * .05; if (this.x && g.getParameter(this.x.GPU_DISJOINT_EXT)) { this.free.push(...this.q); this.q = []; }
    while (this.q.length && g.getQueryParameter(this.q[0], g.QUERY_RESULT_AVAILABLE)) { const q = this.q.shift(), ms = g.getQueryParameter(q, g.QUERY_RESULT) / 1e6; this.free.push(q); if (ms < 200) this.gpu = this.gpu ? this.gpu + (Math.min(ms, this.gpu * 2 + 2) - this.gpu) * .08 : ms; }
    const want = 1000 / (this.cap || 100), R = this.ring; if (rdt < .2) { const ms = rdt * 1000; this.dt += (ms - this.dt) * .06; this.fps = 1000 / this.dt; R.push(ms > want * 1.45 ? 1 : 0); if (R.length > 60) R.shift(); }
    this.clk += rdt; if (!live || !this.auto) return; this.wait -= rdt; if (this.wait > 0 || R.length < 30) return; const P = this.post, timed = this.x && this.gpu > 0, late = R.reduce((a, b) => a + b, 0) / R.length;
    /* Laptop chips lower their own clock when they have time to spare, so a long GPU time alone does not mean trouble. Late frames do. */
    const slow = timed ? this.gpu > want * .92 || late > .2 && this.gpu > want * .6 : late > .2, spare = late < .06 && (!timed || this.gpu < want * (this.half ? .5 : .72));
    if (slow) { const k = timed ? Math.sqrt(want * .75 / this.gpu) : .9, lo = [.56, .5, .42][this.level]; if (P.scale > lo + .01) P.setScale(Math.max(lo, P.scale * Math.min(.95, Math.max(.8, k)))); else if (this.level < 2) this.apply(++this.level); else if (++this.bad > 4 && this.cap > 30) { this.half = true; this.bad = 0; this.hc = this.clk; } /* steady 30 beats an uneven 40 */ if (this.clk - (this.lu ?? -99) < 9) this.hold = Math.min(60, this.hold * 2.5); this.rest(1.1); }
    else if (this.half && this.clk - this.hc > this.hw && (!timed || this.gpu < 15)) { this.half = false; this.hw = Math.min(180, this.hw * 2); this.rest(1.5); } /* now and then, see if 60 works after all */
    else if (spare) { if ((this.up = (this.up || 0) + 1) > 2) { const hi = [this.k + .1, .64, .56][this.level]; if (P.scale < hi - .01) P.setScale(Math.min(hi, P.scale + .06)); else if (this.level > 0) this.apply(--this.level); this.lu = this.clk; this.up = 0; R.length = 0; } this.bad = 0; this.wait = this.hold; } else { this.wait = .8; this.bad = Math.max(0, this.bad - 1); }
  }
}
