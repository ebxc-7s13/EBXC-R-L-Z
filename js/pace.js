// Keeps the game light: caps the frame rate, watches how long frames really take on this machine,
// and trades render scale and extras for speed before the player feels it.
export class Pace {
  constructor(R, post, apply) { const gl = this.gl = R.getContext(); this.x = gl.getExtension('EXT_disjoint_timer_query_webgl2'); this.post = post; this.apply = apply; this.q = []; this.free = []; this.gpu = 0; this.cpu = 0; this.dt = 16; this.cap = 60; this.next = 0; this.level = 0; this.wait = 1.5; this.auto = true; this.half = false; this.bad = 0; this.hold = 1.4; this.clk = 0; this.fps = 60; this.k = post.scale; this.ring = []; this.hw = 60; this.hc = 0; }
  // Should this display refresh be used? (skips refreshes above the cap)
  due(t) { if (!this.cap) return true; const s = 1000 / this.cap; if (t < this.next - 2) return false; this.next = Math.max(this.next + s, t - s); return true; }
  begin() { this.t0 = performance.now(); if (!this.x || this.q.length > 3) { this.cur = null; return; } const g = this.gl, q = this.cur = this.free.pop() || g.createQuery(); g.beginQuery(this.x.TIME_ELAPSED_EXT, q); }
  rest(s) { this.wait = s; this.ring.length = 0; this.up = 0; } // ignore the first moments after a start: files are still arriving
  end(rdt, live) {
    const g = this.gl; if (this.cur) { g.endQuery(this.x.TIME_ELAPSED_EXT); this.q.push(this.cur); this.cur = null; } const c = performance.now() - this.t0; this.cpu += (Math.min(c, this.cpu * 3 + 4) - this.cpu) * .05; if (this.x && g.getParameter(this.x.GPU_DISJOINT_EXT)) { this.free.push(...this.q); this.q = []; }
    while (this.q.length && g.getQueryParameter(this.q[0], g.QUERY_RESULT_AVAILABLE)) { const q = this.q.shift(), ms = g.getQueryParameter(q, g.QUERY_RESULT) / 1e6; this.free.push(q); if (ms < 200) this.gpu = this.gpu ? this.gpu + (Math.min(ms, this.gpu * 2 + 2) - this.gpu) * .08 : ms; }
    const want = 1000 / (this.cap || 100), R = this.ring; if (rdt < .2) { const ms = rdt * 1000; this.dt += (ms - this.dt) * .06; this.fps = 1000 / this.dt; R.push(ms > want * 1.45 ? 1 : 0); if (R.length > 60) R.shift(); }
    this.clk += rdt; if (!live || !this.auto) return; this.wait -= rdt; if (this.wait > 0 || R.length < 30) return; const P = this.post, timed = this.x && this.gpu > 0, late = R.reduce((a, b) => a + b, 0) / R.length;
    /* Thin laptops share one power budget between processor and graphics: after some seconds of hard work both slow down together.
       So late frames decide, not GPU time alone, and when 60 cannot be held the answer is a steady 30 at full sharpness, not a blurred and uneven 45. */
    const sixty = this.cap > 30, easy = !sixty && timed && this.gpu < want * .6 && this.cpu < want * .5, /* late, but not because of the graphics: another program had the machine. A smaller picture would not help */ slow = late > .22 && !easy || timed && this.gpu > want * .92, spare = (late < .06 || easy) && (!timed || this.gpu < want * (sixty ? .72 : .6)), step = lo => { const k = timed ? Math.sqrt(want * .75 / this.gpu) : .9; if (P.scale > lo + .01) { P.setScale(Math.max(lo, P.scale * Math.min(.95, Math.max(.8, k)))); return true; } return false; };
    if (slow) {
      if (sixty) { if (late < .5 && step([.56, .5, .5][this.level])) this.bad++; else if (late < .5 && this.level < 1) this.apply(++this.level); else { this.half = true; this.hc = this.clk; this.apply(this.level = 0); P.setScale(this.k); this.note?.(true); this.rest(2.5); return; } }
      else if (!step([.56, .5, .42][this.level]) && this.level < 2) this.apply(++this.level);
      if (this.clk - (this.lu ?? -99) < 9) this.hold = Math.min(60, this.hold * 2.5); this.rest(1.1);
    }
    else if (this.half && this.clk - this.hc > this.hw && (!timed || this.gpu < 10) && this.cpu < 6) { this.half = false; if (P.scale > this.k) P.setScale(this.k); this.hw = Math.min(900, this.hw * 3); this.hc = this.clk; this.rest(1.5); } /* plenty of room at 30: see if 60 works after all */
    else if (spare) { if (sixty && this.clk - this.hc > 40) { this.hc = this.clk; this.note?.(false); } if ((this.up = (this.up || 0) + 1) > 2) { const hi = [this.sharp && !sixty ? (this.slim ? .9 : 1) : this.k + (this.slim ? 0 : .1), .64, .56][this.level]; /* on a computer at 30 frames there is time left: it goes into a sharper picture */ if (P.scale < hi - .01) P.setScale(Math.min(hi, P.scale + .06)); else if (this.level > 0) this.apply(--this.level); this.lu = this.clk; this.up = 0; R.length = 0; } this.wait = this.hold; } else this.wait = .8;
  }
}
