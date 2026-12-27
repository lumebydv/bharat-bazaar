// Small maths, springs and helpers shared by everything.
export const clamp = (v, a = 0, b = 1) => v < a ? a : v > b ? b : v;
export const lerp = (a, b, t) => a + (b - a) * t;
export const damp = (a, b, k, dt) => b + (a - b) * Math.exp(-k * dt);
export const smooth = (t) => { t = clamp(t); return t * t * (3 - 2 * t); };
export const easeOut = (t) => 1 - Math.pow(1 - clamp(t), 3);
export const back = (t) => { t = clamp(t) - 1; return 1 + 2.7 * t * t * t + 1.7 * t * t; };
export const inr = (n) => '₹' + Math.round(n).toLocaleString('en-IN');
export const short = (n) => { n = Math.round(n); return n >= 1e7 ? '₹' + (n / 1e7).toFixed(2) + ' Cr' : n >= 1e5 ? '₹' + (n / 1e5).toFixed(2) + ' L' : inr(n); };
export const $ = (id) => document.getElementById(id);
export function rng(seed) { let a = seed >>> 0; const r = () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; r.range = (a, b) => a + r() * (b - a); r.int = (a, b) => Math.floor(r.range(a, b + 1)); r.pick = (l) => l[Math.floor(r() * l.length)]; r.weigh = (l, w) => { const t = l.reduce((s, x) => s + w(x), 0); let q = r() * t; for (const x of l) if ((q -= w(x)) <= 0) return x; return l[l.length - 1]; }; return r; }
// A damped spring. Nearly everything that moves in the game moves on one of these.
export class Spring {
  constructor(x = 0, k = 180, d = 18) { this.x = this.to = x; this.v = 0; this.k = k; this.d = d; }
  step(dt, to = this.to) { this.to = to; const n = dt > .02 ? 2 : 1, h = dt / n; for (let i = 0; i < n; i++) { this.v += ((to - this.x) * this.k - this.v * this.d) * h; this.x += this.v * h; } return this.x; }
  kick(v) { this.v += v; return this; }
  set(x) { this.x = this.to = x; this.v = 0; return this; }
}
export const buzz = (prefs, p) => { if (prefs.haptic && navigator.vibrate) try { navigator.vibrate(p); } catch (e) { /* unsupported */ } };
