// The strategy room. A plan is tried on copies of the real game: same company, same rivals, same city, a different roll of luck
// each time. Half the copies follow the plan and half carry on as now, so the difference is what the plan is worth.
import { BLD } from './data.js';
import { Game, passive } from './engine.js';
import { isShop } from './flow.js';

// what your managers do in a copy while you are not there: keep every building on the work it had, and sell what piles up
export function mind(g) {
  const S = g.S, h = ((S.h % 24) + 24) % 24; for (const b of S.b) { if (b.job || b.up > S.h || passive(b) || b.auto) continue; if (b.last && g.again(b)) continue; const k = BLD[b.t].kind; if (k !== 'make' && k !== 'shop') continue; const best = g.profits(k).find((x) => x.b === b.t && x.v > 0); if (best) { b.auto = { r: best.r, q: 0, hrs: 12 }; g.runAuto(b); } }
  for (const b of S.b) if (b.v && !b.v.r) b.v.r = g.bestRent(b); if (h % 6 !== 3) return; const need = new Set(S.b.flatMap((b) => b.job && b.job.k === 'make' ? Object.keys(g.ing(b, b.job.r)) : b.job && b.job.k === 'shop' ? [b.job.r] : [])); for (const r of Object.keys(S.wh)) if (!need.has(r) && !S.lock[r] && r !== 'freight') for (const l of [...(S.wh[r] || [])]) if (l.n * g.price(r) > 2500) g.dump(r, Math.floor(l.n), l.q);
}
export const PLANS = {
  build: (g, p) => g.build(p.t, p.i, p.c), upgrade: (g, p) => { const b = g.S.b.find((x) => x.id === p.id); if (b.job) g.stop(b); return g.upgrade(b); }, buyout: (g, p) => g.buyout(p.i, p.c), ads: (g) => g.advertise(),
  price: (g, p) => { const b = g.S.b.find((x) => x.id === p.id); b.hold = p.x; return { ok: true }; },
};
export class Futures {
  constructor(S, plan, n = 12, days = 14) { this.src = JSON.stringify(S); this.S0 = S; this.plan = plan; this.n = n; this.days = days; this.k = 0; this.g = null; this.A = []; this.B = []; this.bad = null; this.luck = []; }
  // works for a few milliseconds and comes back later
  step(ms) {
    const end = performance.now() + ms; while (performance.now() < end) {
      if (this.k >= this.n * 2) return 1; if (!this.g) { const S = JSON.parse(this.src), run = Math.floor(this.k / 2), on = this.k % 2; S.seed = (S.seed + 7919 * (run + 1)) | 0; S.news = []; S.note = []; S.led = []; const g = this.g = new Game(S); g.quick = true; this.y = [g.assets().eq]; this.on = on; this.h = 0; if (on) { const r = PLANS[this.plan.k](g, this.plan); if (!r.ok) { this.bad = r.m || 'This plan is not possible right now.'; return 1; } } }
      const g = this.g; g.hour(); if (g.S.h % 3 === 0) mind(g); g.ev.length = 0; if (++this.h % 24 === 0) this.y.push(g.assets().eq); if (this.h >= this.days * 24) { (this.on ? this.B : this.A).push(this.y); this.g = null; this.k++; }
    } return (this.k + this.h / (this.days * 24)) / (this.n * 2);
  }
  // the answer so far
  result() { const m = Math.min(this.A.length, this.B.length); if (!m) return null; const d = Array.from({ length: m }, (_, i) => this.B[i].at(-1) - this.A[i].at(-1)).sort((a, b) => a - b), q = (l, u) => l[Math.min(l.length - 1, Math.max(0, Math.round((l.length - 1) * u)))], X = Array.from({ length: m }, (_, i) => this.B[i].map((v, t) => v - this.A[i][t])), band = (u) => Array.from({ length: this.days + 1 }, (_, i) => q(X.map((y) => y[i]).sort((a, b) => a - b), u)); return { m, win: d.filter((x) => x > 0).length, mid: q(d, .5), lo: d[0], hi: d[d.length - 1], b: band(.5), b0: band(.1), b1: band(.9), end: q(this.A.map((y) => y.at(-1)).sort((a, b) => a - b), .5) }; }
}
void isShop;
