// Every sound is made live, from nothing. Three separate channels, each with its own switch and volume in Settings:
// effects, city sounds, and music, which is off until you ask for it.
import { clamp } from './core.js';
import { Music } from './music.js';

const PENTA = [0, 2, 4, 7, 9], SA = 62;
export const midi = (n) => 440 * Math.pow(2, (n - 69) / 12);
export class Sound {
  constructor(prefs) { this.prefs = prefs; this.ctx = null; this.plucks = {}; this.last = {}; this.sc = { night: 0, near: .4, on: false }; }
  start() {
    if (this.ctx) { if (this.ctx.state === 'suspended' && !this.hush) this.ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return; const c = this.ctx = new AC({ latencyHint: 'interactive' });
    const lim = c.createDynamicsCompressor(); lim.threshold.value = -10; lim.ratio.value = 8; lim.attack.value = .003; lim.release.value = .16; lim.connect(c.destination); const G = (to) => { const g = c.createGain(); g.gain.value = 0; g.connect(to); return g; }; this.master = G(lim); this.sfx = G(this.master); this.amb = G(this.master); this.mus = G(this.master);
    // an open square with buildings around it: a few early echoes and a soft tail
    const n = c.sampleRate * 1.9 | 0, ir = c.createBuffer(2, n, c.sampleRate); for (let ch = 0; ch < 2; ch++) { const d = ir.getChannelData(ch); let lp = 0; for (let i = 0; i < n; i++) { const t = i / c.sampleRate; lp += ((Math.random() * 2 - 1) - lp) * (.5 * Math.exp(-t * 1.5) + .05); d[i] = t < .012 ? 0 : lp * Math.exp(-t * 3.9); } [.013, .021, .034, .047].forEach((t, k) => { d[(t + ch * .003) * c.sampleRate | 0] += .4 / (k + 1); }); }
    this.revs = {}; for (const k of ['sfx', 'amb', 'mus']) { const v = c.createConvolver(), g = c.createGain(); v.buffer = ir; g.gain.value = .5; v.connect(g); g.connect(this[k]); this.revs[k] = v; }
    const nb = c.createBuffer(1, c.sampleRate * 2, c.sampleRate), nd = nb.getChannelData(0); for (let i = 0; i < nd.length; i++) nd[i] = Math.random() * 2 - 1; this.noise = nb; const pb = c.createBuffer(1, c.sampleRate * 5, c.sampleRate), pd = pb.getChannelData(0); let b0 = 0, b1 = 0, b2 = 0; for (let i = 0; i < pd.length; i++) { const w = Math.random() * 2 - 1; b0 = .997 * b0 + w * .029; b1 = .985 * b1 + w * .032; b2 = .95 * b2 + w * .048; pd[i] = (b0 + b1 + b2 + w * .02) * 1.6; } for (let i = 0; i < 4000; i++) pd[i] = pd[i] * i / 4000 + pd[pd.length - 4000 + i] * (1 - i / 4000); this.pink = pb;
    this.music = new Music(this); this.apply();
  }
  // the settings, turned into gains. A volume slider feels even when loudness follows its square
  apply() { if (!this.ctx) return; const t = this.ctx.currentTime, p = this.prefs, v = (x) => clamp(x) ** 2, set = (g, x, k = .06) => g.gain.setTargetAtTime(x, t, k); set(this.master, v(p.vol) * 1.5); set(this.sfx, p.sound ? v(p.sfx) * 1.2 : 0); set(this.mus, p.music ? v(p.mus) * .95 : 0, .4); const a = p.city && this.sc.on; set(this.amb, a ? v(p.amb) * .8 : 0, .8); if (a && !this.street) this.streets(); if (this.music) this.music.on(p.music && p.vol > 0); }
  pause(on) { this.hush = on; if (this.ctx) on ? this.ctx.suspend() : this.ctx.resume(); }
  ok() { return this.ctx && this.ctx.state === 'running' && this.prefs.sound && this.prefs.vol > 0; }
  // the same sound twice in a blink is once too many
  gate(k, ms) { const t = performance.now(); if (t - (this.last[k] || -1e9) < ms) return false; this.last[k] = t; return this.ok(); }
  // ---------- building blocks
  env(g, t, a, peak, d) { g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime(peak, t + a); g.gain.exponentialRampToValueAtTime(.0001, t + a + d); }
  out(node, wet, pan, bus) { let n = node; if (pan && this.ctx.createStereoPanner) { const p = this.ctx.createStereoPanner(); p.pan.value = clamp(pan, -1, 1); n.connect(p); n = p; } n.connect(this[bus]); if (wet) { const w = this.ctx.createGain(); w.gain.value = wet; n.connect(w); w.connect(this.revs[bus]); } }
  tone(f, d, { type = 'sine', g = .2, a = .003, to = 0, at = 0, wet = .1, pan = 0, bus = 'sfx' } = {}) { const c = this.ctx, t = c.currentTime + at, o = c.createOscillator(), v = c.createGain(); o.type = type; o.frequency.setValueAtTime(f, t); if (to) o.frequency.exponentialRampToValueAtTime(to, t + d); this.env(v, t, a, g, d); o.connect(v); this.out(v, wet, pan, bus); o.start(t); o.stop(t + a + d + .05); }
  hiss(d, { f = 2000, q = 1, type = 'bandpass', g = .3, a = .002, to = 0, at = 0, wet = .05, pan = 0, bus = 'sfx' } = {}) { const c = this.ctx, t = c.currentTime + at, s = c.createBufferSource(), b = c.createBiquadFilter(), v = c.createGain(); s.buffer = this.noise; b.type = type; b.frequency.setValueAtTime(f, t); if (to) b.frequency.exponentialRampToValueAtTime(to, t + d); b.Q.value = q; this.env(v, t, a, g, d); s.connect(b); b.connect(v); this.out(v, wet, pan, bus); s.start(t, Math.random() * 1.6); s.stop(t + a + d + .05); }
  // a plucked string, worked out once for each pitch
  pluck(n, { g = .3, at = 0, wet = .35, pan = 0, bright = .5, bus = 'sfx' } = {}) {
    const c = this.ctx, key = n + ':' + bright; let b = this.plucks[key]; if (!b) { const sr = c.sampleRate, f = midi(n), N = sr / f, L = Math.round(N), len = sr * 1.9 | 0; b = c.createBuffer(1, len, sr); const d = b.getChannelData(0), r = new Float32Array(L + 1); let lp = 0; for (let i = 0; i <= L; i++) { lp += ((Math.random() * 2 - 1) - lp) * bright; r[i] = lp; } let p = 0, last = 0, m = 0; const fr = N - Math.floor(N); for (let i = 0; i < len; i++) { const y = r[p], nx = r[(p + 1) % L]; d[i] = y * (1 - fr * .5) + last * fr * .5; last = y; r[p] = .5 * (y + nx) * .9968; p = (p + 1) % L; m = Math.max(m, Math.abs(d[i])); } for (let i = 0; i < len; i++) d[i] = d[i] / m * Math.min(1, (len - i) / 5000); this.plucks[key] = b; }
    const s = c.createBufferSource(), v = c.createGain(), t = c.currentTime + at; s.buffer = b; v.gain.value = g; s.connect(v); this.out(v, wet, pan, bus); s.start(t);
  }
  note(d) { return SA + PENTA[((d % 5) + 5) % 5] + 12 * Math.floor(d / 5); }
  // ---------- effects
  tap() { if (!this.gate('tap', 40)) return; this.hiss(.007, { f: 3600, q: 1.6, g: .13 }); this.tone(1180, .03, { g: .045, to: 820 }); }
  open() { if (!this.gate('open', 90)) return; this.hiss(.09, { f: 900, to: 2600, q: .7, g: .05, a: .02 }); this.tone(520, .07, { g: .035, to: 700 }); }
  tick() { if (!this.gate('tick', 28)) return; this.hiss(.004, { f: 5200, q: 3, g: .1 }); }
  flip(on) { if (!this.gate('flip', 40)) return; this.tone(on ? 620 : 520, .05, { g: .09, to: on ? 930 : 380 }); this.hiss(.006, { f: 3000, q: 2, g: .12 }); }
  plop(k = 1) { if (!this.gate('plop', 50)) return; this.tone(330 * k, .09, { g: .22, to: 860 * k, wet: .2 }); this.hiss(.05, { f: 1700, to: 800, q: .7, g: .07 }); }
  // work begins: a scoop of grain poured out
  scoop() { if (!this.gate('scoop', 90)) return; this.tone(210, .1, { g: .2, to: 330, wet: .15 }); for (let i = 0; i < 11; i++) this.hiss(.02 + Math.random() * .02, { f: 2600 + Math.random() * 2600, q: 2.5, g: .1 * (1 - i / 14), at: .05 + i * .021 + Math.random() * .012, pan: Math.random() * .5 - .25 }); }
  // a building comes down
  splat() { if (!this.gate('splat', 200)) return; this.tone(120, .24, { g: .34, to: 52, wet: .25 }); this.hiss(.34, { f: 900, to: 220, q: .6, g: .24, wet: .3 }); for (let i = 0; i < 6; i++) this.hiss(.03, { f: 1400 + Math.random() * 1500, q: 3, g: .11, at: .08 + Math.random() * .3, pan: Math.random() - .5 }); }
  coin(n = 1) { if (!this.gate('coin', 70)) return; for (let i = 0; i < Math.min(4, n); i++) { const at = i * .052 + Math.random() * .01, f = 2280 + Math.random() * 460; [1, 1.51, 2.27, 3.13].forEach((r, k) => this.tone(f * r, .26 - k * .05, { g: .05 / (k + 1), at, wet: .22, pan: .2 })); this.hiss(.008, { f: 7000, g: .08, at }); } }
  serve(q, n = 4) { if (!this.gate('serve', 80)) return; this.pluck(this.note(5 + n), { g: .26, bright: .7, wet: .45 }); if (q > .8) this.pluck(this.note(9 + n), { g: .14, at: .07, bright: .8, wet: .6 }); }
  bell() { if (!this.gate('bell', 200)) return; [1, 2.01, 2.99, 4.2, 5.43].forEach((r, k) => this.tone(880 * r, 1.5 / (1 + k * .5), { g: .1 / (k + 1), wet: .5 })); }
  build() { if (!this.gate('build', 200)) return; [0, .15, .3].forEach((at, i) => { this.hiss(.03, { f: 1500 + i * 220, q: 2, g: .3, at, wet: .25 }); this.tone(210 + i * 16, .07, { type: 'triangle', g: .2, at, to: 120 }); }); this.tone(660, .6, { g: .05, at: .44, wet: .5 }); }
  bad() { if (!this.gate('bad', 250)) return; this.tone(196, .22, { type: 'triangle', g: .16, to: 150 }); this.tone(185, .26, { type: 'triangle', g: .12, to: 139, at: .09 }); }
  win() { if (!this.gate('win', 500)) return; [0, 2, 4, 5, 7].forEach((d, i) => this.pluck(this.note(d + 3), { g: .27, at: i * .08, wet: .6, bright: .75, pan: (i - 2) * .18 })); [0, 3, 5].forEach((d) => this.pluck(this.note(d), { g: .2, at: .46, wet: .7 })); this.tone(73, .5, { g: .26, at: .46, to: 60 }); }
  // ---------- the city below: traffic, horns, birds in the morning, crickets at night. Louder as you come closer
  streets() {
    const c = this.ctx, mk = (f, q, g, r) => { const s = c.createBufferSource(), b = c.createBiquadFilter(), v = c.createGain(), l = c.createOscillator(), lg = c.createGain(); s.buffer = this.pink; s.loop = true; b.type = 'bandpass'; b.frequency.value = f; b.Q.value = q; v.gain.value = g; l.frequency.value = r; lg.gain.value = g * .35; l.connect(lg); lg.connect(v.gain); l.start(); s.connect(b); b.connect(v); v.connect(this.amb); s.start(0, Math.random() * 3); return v; }; this.street = [mk(150, .5, .42, .06), mk(480, .9, .12, .21), mk(1300, 1.2, .035, .37)];
    const go = () => { if (c.state === 'running' && this.prefs.city && this.sc.on && this.prefs.amb > 0) { const { night, near } = this.sc, r = Math.random(), pan = Math.random() * 1.6 - .8, k = .25 + near * .75; if (night > .6) { if (r < .7) for (let i = 0; i < 5; i++) this.tone(4200 + Math.random() * 60, .03, { g: .018 * k, at: i * .055, pan, bus: 'amb', wet: .3 }); else if (r < .8) { const f = 300; this.tone(f, .5, { type: 'sine', g: .03 * k, at: 0, wet: .9, pan, bus: 'amb', a: .1 }); } } else if (r < .26) { const f = 390 + Math.random() * 90, two = Math.random() < .5; for (const at of two ? [0, .17] : [0]) { this.tone(f, .1 + Math.random() * .1, { type: 'square', g: .035 * k, at, wet: .5, pan, bus: 'amb' }); this.tone(f * 1.26, .1, { type: 'square', g: .018 * k, at, wet: .5, pan, bus: 'amb' }); } } else if (r < .5) { const f = 2300 + Math.random() * 1500, m = 2 + Math.random() * 3 | 0; for (let i = 0; i < m; i++) this.tone(f * (1 + Math.random() * .08), .06, { g: .035, to: f * (1.15 + Math.random() * .25), at: i * .11, wet: .5, pan, bus: 'amb' }); } else if (r < .62) { [0, .1, .24].forEach((at) => this.tone(2650, .13, { g: .03 * k, at, wet: .4, pan, bus: 'amb' })); } } setTimeout(go, 1600 + Math.random() * 4200); }; setTimeout(go, 1500);
  }
  scene(night, near, on) { const s = this.sc, was = s.on; s.night = night; s.near = near; s.on = on; if (!this.ctx) return; if (was !== on) this.apply(); if (this.street && performance.now() - (this.st || 0) > 400) { this.st = performance.now(); const t = this.ctx.currentTime, k = (.3 + near * .7) * (1 - night * .62); this.street.forEach((v, i) => v.gain.setTargetAtTime([.42, .12, .035][i] * k * (i ? near + .2 : 1), t, .8)); } if (this.music) this.music.mood(night); }
}
