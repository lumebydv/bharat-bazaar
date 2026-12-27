// Every sound is synthesised live. The street has one shared clock and one raga,
// and each serve plays the next note of it, so good service literally sounds better.
import { clamp } from './core.js';

const midi = (n) => 440 * Math.pow(2, (n - 69) / 12);
// scale degrees in semitones, tempo and a short sthayi phrase for each place
export const RAGAS = {
  yaman: { s: [0, 2, 4, 6, 7, 9, 11], bpm: 92, sa: 60, ph: [6, 1, 2, -1, 3, 2, 1, -1, 2, 4, 5, 4, 3, 2, -1, 1] },
  desh: { s: [0, 2, 4, 5, 7, 9, 10], bpm: 100, sa: 62, ph: [1, 3, 4, -1, 6, 5, 4, -1, 3, 4, 3, 2, 1, -1, 0, -1] },
  bhupali: { s: [0, 2, 4, 7, 9], bpm: 104, sa: 60, ph: [0, 1, 2, 3, 2, -1, 4, 3, 2, 1, 2, -1, 1, 0, -1, -1] },
  kalavati: { s: [0, 4, 7, 9, 10], bpm: 108, sa: 59, ph: [0, 1, 2, -1, 3, 4, 3, 2, 1, -1, 2, 1, 0, -1, -1, 1] },
  bhairavi: { s: [0, 1, 3, 5, 7, 8, 10], bpm: 84, sa: 61, ph: [4, 5, 4, -1, 3, 2, 3, -1, 2, 1, 0, -1, 1, 2, -1, -1] },
  hamsadhwani: { s: [0, 2, 4, 7, 11], bpm: 112, sa: 60, ph: [0, 2, 3, 4, 3, 2, 1, -1, 2, 3, 2, 1, 0, -1, 1, -1] },
  kirwani: { s: [0, 2, 3, 5, 7, 8, 11], bpm: 96, sa: 61, ph: [4, -1, 5, 4, 3, 2, -1, 1, 2, 3, 2, 1, 0, -1, -1, 0] },
};
// 16-step patterns, in the spirit of keherwa and dadra-ish street grooves
const THEKA = 'D.kND.t.D.kNt.DN', FILL = 'DkNtDkNtDDNNtkDN', GROOVE = 'x...x..xx...x.x.';

export class Sound {
  constructor(prefs) { this.prefs = prefs; this.ctx = null; this.loops = {}; this.combo = 0; this.level = 0; this.raga = RAGAS.yaman; this.step = 0; this.deg = 0; this.mode = 'calm'; }
  start() {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return; const c = this.ctx = new AC({ latencyHint: 'interactive' });
    const comp = c.createDynamicsCompressor(); comp.threshold.value = -16; comp.ratio.value = 3.5; comp.attack.value = .004; comp.release.value = .18; comp.connect(c.destination);
    this.master = c.createGain(); this.master.connect(comp); this.sfx = c.createGain(); this.sfx.connect(this.master); this.mus = c.createGain(); this.mus.connect(this.master); this.amb = c.createGain(); this.amb.connect(this.master);
    // an open street: short early reflections, then a soft tail
    const n = c.sampleRate * 1.7 | 0, ir = c.createBuffer(2, n, c.sampleRate); for (let ch = 0; ch < 2; ch++) { const d = ir.getChannelData(ch); let lp = 0; for (let i = 0; i < n; i++) { const t = i / c.sampleRate, k = .55 * Math.exp(-t * 1.6) + .06; lp += ((Math.random() * 2 - 1) - lp) * k; d[i] = lp * Math.exp(-t * 4.4) * (t < .012 ? 0 : 1); } [.013, .021, .034, .047].forEach((t, k) => { d[(t + ch * .003) * c.sampleRate | 0] += .5 / (k + 1); }); }
    this.rev = c.createConvolver(); this.rev.buffer = ir; const rg = c.createGain(); rg.gain.value = .5; this.rev.connect(rg); rg.connect(this.master);
    const nb = c.createBuffer(1, c.sampleRate * 2, c.sampleRate), nd = nb.getChannelData(0); for (let i = 0; i < nd.length; i++) nd[i] = Math.random() * 2 - 1; this.noise = nb;
    const pb = c.createBuffer(1, c.sampleRate * 4, c.sampleRate), pd = pb.getChannelData(0); let b0 = 0, b1 = 0, b2 = 0; for (let i = 0; i < pd.length; i++) { const w = Math.random() * 2 - 1; b0 = .997 * b0 + w * .029; b1 = .985 * b1 + w * .032; b2 = .95 * b2 + w * .048; pd[i] = (b0 + b1 + b2 + w * .02) * 1.6; } this.pink = pb;
    this.plucks = {}; this.apply(); this.next = c.currentTime + .1; this.timer = setInterval(() => this.schedule(), 40); this.street();
  }
  apply() { if (!this.ctx) return; const t = this.ctx.currentTime, p = this.prefs; this.sfx.gain.setTargetAtTime(p.sound ? 1.25 : 0, t, .05); this.amb.gain.setTargetAtTime(p.sound ? .06 : 0, t, .3); this.mus.gain.setTargetAtTime(p.music ? .7 : 0, t, .2); }
  pause(on) { if (this.ctx) on ? this.ctx.suspend() : this.ctx.resume(); }
  // ---- building blocks
  env(g, t, a, peak, d) { g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime(peak, t + a); g.gain.exponentialRampToValueAtTime(.0001, t + a + d); }
  out(node, wet = 0, pan = 0, bus = this.sfx) { let n = node; if (pan && this.ctx.createStereoPanner) { const p = this.ctx.createStereoPanner(); p.pan.value = clamp(pan, -1, 1); n.connect(p); n = p; } n.connect(bus); if (wet) { const w = this.ctx.createGain(); w.gain.value = wet; n.connect(w); w.connect(this.rev); } }
  tone(f, d, { type = 'sine', g = .2, a = .003, to = 0, at = 0, wet = .1, pan = 0, bus } = {}) { const c = this.ctx, t = c.currentTime + at, o = c.createOscillator(), v = c.createGain(); o.type = type; o.frequency.setValueAtTime(f, t); if (to) o.frequency.exponentialRampToValueAtTime(to, t + d); this.env(v, t, a, g, d); o.connect(v); this.out(v, wet, pan, bus); o.start(t); o.stop(t + a + d + .05); }
  hiss(d, { f = 2000, q = 1, type = 'bandpass', g = .3, a = .002, to = 0, at = 0, wet = .05, pan = 0, bus } = {}) { const c = this.ctx, t = c.currentTime + at, s = c.createBufferSource(), b = c.createBiquadFilter(), v = c.createGain(); s.buffer = this.noise; b.type = type; b.frequency.setValueAtTime(f, t); if (to) b.frequency.exponentialRampToValueAtTime(to, t + d); b.Q.value = q; this.env(v, t, a, g, d); s.connect(b); b.connect(v); this.out(v, wet, pan, bus); s.start(t, Math.random() * 1.6); s.stop(t + a + d + .05); }
  // Karplus-Strong string, rendered once per pitch: warm enough for a santoor or sitar
  pluck(n, { g = .3, at = 0, wet = .35, pan = 0, bright = .5, bus = this.mus } = {}) {
    const c = this.ctx, key = n + ':' + bright; let b = this.plucks[key]; if (!b) { const sr = c.sampleRate, f = midi(n), N = sr / f, L = Math.round(N), len = sr * 1.7 | 0; b = c.createBuffer(1, len, sr); const d = b.getChannelData(0), r = new Float32Array(L + 1); let lp = 0; for (let i = 0; i <= L; i++) { lp += ((Math.random() * 2 - 1) - lp) * bright; r[i] = lp; } let p = 0, last = 0; const fr = N - Math.floor(N); for (let i = 0; i < len; i++) { const y = r[p]; const nx = r[(p + 1) % L]; const z = .5 * (y + nx) * .9965; d[i] = y * (1 - fr * .5) + last * fr * .5; last = y; r[p] = z; p = (p + 1) % L; } let m = 0; for (let i = 0; i < len; i++) m = Math.max(m, Math.abs(d[i])); for (let i = 0; i < len; i++) d[i] = d[i] / m * Math.min(1, (len - i) / 4000); this.plucks[key] = b; }
    const s = c.createBufferSource(), v = c.createGain(), t = c.currentTime + at; s.buffer = b; v.gain.value = g; s.connect(v); this.out(v, wet, pan, bus); s.start(t);
  }
  // tabla: a pitched membrane for the right hand, a bending bass for the left
  drum(k, at, g = 1) {
    const sa = midi(this.raga.sa), T = (f, d, gg, to) => this.tone(f, d, { g: gg * g, to, at, a: .001, wet: .12, bus: this.mus });
    if (k === 'D' || k === 'N') { T(sa * 2, .32, .2); T(sa * 4.02, .16, .07); T(sa * 6.05, .1, .04); this.hiss(.018, { f: 3800, g: .16 * g, at, bus: this.mus }); }
    if (k === 'D') { T(78, .42, .42, 58); T(150, .06, .16, 80); }
    if (k === 't') { this.hiss(.04, { f: 2300, q: 2.5, g: .22 * g, at, bus: this.mus }); T(sa * 3, .05, .06); }
    if (k === 'k') { this.hiss(.05, { f: 900, q: 1.8, g: .2 * g, at, bus: this.mus }); }
  }
  // ---- the sequencer: layers join as the combo grows
  setRaga(name) { this.raga = RAGAS[name] || RAGAS.yaman; this.deg = 0; }
  note(d) { const s = this.raga.s, n = s.length; return this.raga.sa + s[((d % n) + n) % n] + 12 * Math.floor(d / n); }
  schedule() {
    const c = this.ctx; if (!c || c.state !== 'running') { if (c) this.next = c.currentTime + .1; return; } if (this.next < c.currentTime - .2) this.next = c.currentTime + .05;
    const q = 60 / this.raga.bpm / 4; while (this.next < c.currentTime + .14) {
      const at = Math.max(0, this.next - c.currentTime), i = this.step % 16, bar = Math.floor(this.step / 16), L = this.mode === 'rush' ? this.level : this.mode === 'calm' ? 0 : 0;
      if (this.prefs.music) {
        if (i === 0 && bar % 2 === 0) { [-12, -5, 0].forEach((o, k) => this.pluck(this.raga.sa + o - 12, { g: .16, at: at + k * q * 2.6, bright: .22, wet: .5, pan: (k - 1) * .4 })); }
        if (this.mode === 'rush') { const k = (bar % 4 === 3 && i > 7 ? FILL : THEKA)[i]; if (k !== '.') this.drum(k, at, .55 + Math.min(L, 4) * .09 + (i % 4 === 0 ? .12 : 0)); if (L >= 1 && i % 2 === 0) this.hiss(.03, { f: 7800, q: .8, g: i % 4 ? .05 : .025, at, bus: this.mus, pan: .3 }); if (L >= 2 && GROOVE[i] === 'x') this.tone(midi(this.note([0, 0, 4, 3][bar % 4]) - 24), q * 1.7, { type: 'triangle', g: .22, at, wet: .02, bus: this.mus }); }
        const p = this.raga.ph[(this.step >> 1) % 16]; if (i % 2 === 0 && p >= 0 && (this.mode === 'calm' ? bar % 2 === 0 || i > 7 : L >= 1 || bar % 4 < 2)) this.pluck(this.note(p) + (this.mode === 'calm' ? 0 : 12), { g: this.mode === 'calm' ? .2 : .1 + L * .02, at, pan: -.25, bright: .4, wet: .6 });
        if (L >= 3 && i % 4 === 2) this.pluck(this.note(p < 0 ? 2 : p + 2) + 12, { g: .1, at, pan: .4, bright: .7 });
        if (L >= 4 && i === 0) this.tone(midi(this.note(0) + 24), 1.2, { g: .05, at, wet: .9, bus: this.mus });
      }
      this.next += q; this.step++;
    }
  }
  toBeat() { const c = this.ctx, q = 60 / this.raga.bpm / 4; let d = this.next - c.currentTime; while (d > q) d -= q; return d < .09 && d > 0 ? d : 0; }
  // ---- food
  crunch(pan = 0, big = 1) { if (!this.ok()) return; const n = 5 + Math.random() * 3 | 0; for (let i = 0; i < n; i++) { const at = Math.pow(Math.random(), 1.4) * .11 * big; this.hiss(.012 + Math.random() * .02, { f: 1800 + Math.random() * 4200, q: 1.6 + Math.random() * 3, g: (1 - at * 3) * (.6 + Math.random() * .5), at, pan, wet: .04 }); } this.tone(420 + Math.random() * 160, .035, { type: 'triangle', g: .16, to: 180, pan }); }
  crack() { if (!this.ok()) return; this.hiss(.016, { f: 3600, q: 3, g: .5 }); this.hiss(.012, { f: 5200, q: 4, g: .3, at: .02 }); this.tone(900, .03, { type: 'triangle', g: .14, to: 380 }); }
  scoop() { if (!this.ok()) return; this.hiss(.07, { f: 700, to: 1500, q: 1.2, g: .3 }); this.tone(190, .06, { g: .16, to: 120 }); }
  plop(k = 1) { if (!this.ok()) return; this.tone(340 * k, .09, { g: .3, to: 980 * k, wet: .25 }); this.tone(210 * k, .07, { g: .2, to: 520 * k, at: .035, wet: .2 }); this.hiss(.12, { f: 1900, to: 700, q: .7, g: .16 }); }
  drip() { if (!this.ok()) return; const f = 900 + Math.random() * 900; this.tone(f, .05, { g: .07, to: f * 1.7, wet: .4 }); }
  // the next note of the street's own song
  serve(q, combo, pan = 0) {
    if (!this.ok()) return; const at = this.toBeat(), up = [0, 1, 2, 3, 4, 3, 5, 4, 6, 5, 7, 6, 8, 7, 9, 8][combo % 16]; this.level = Math.min(4, combo >= 24 ? 4 : combo >= 14 ? 3 : combo >= 7 ? 2 : combo >= 3 ? 1 : 0);
    const n = this.note(up) + 12; this.pluck(n, { g: .42, at, bright: .8, wet: .5, pan, bus: this.sfx }); if (q > .85) this.pluck(n + 12, { g: .2, at: at + .02, bright: .9, wet: .7, pan, bus: this.sfx }); if (combo && combo % 8 === 0) [0, 2, 4, 7].forEach((d, i) => this.pluck(this.note(d) + 24, { g: .2, at: at + .07 * i, wet: .8, bus: this.sfx }));
  }
  coin(n = 1) { if (!this.ok()) return; for (let i = 0; i < n; i++) { const at = i * .055 + Math.random() * .01, f = 2350 + Math.random() * 500; [1, 1.51, 2.27, 3.13].forEach((r, k) => this.tone(f * r, .28 - k * .05, { g: .06 / (k + 1), at, wet: .25, pan: -.35 })); this.hiss(.01, { f: 7000, g: .12, at, pan: -.35 }); } }
  bad() { if (!this.ok()) return; this.tone(196, .22, { type: 'triangle', g: .2, to: 146 }); this.tone(207, .22, { type: 'triangle', g: .14, to: 150, at: .02 }); this.level = 0; }
  splat() { if (!this.ok()) return; this.hiss(.16, { f: 900, to: 260, q: .7, g: .5 }); this.tone(160, .12, { g: .25, to: 60 }); }
  bell() { if (!this.ok()) return; [1, 2.01, 2.99, 4.2, 5.43].forEach((r, k) => this.tone(980 * r, 1.6 / (1 + k * .5), { g: .13 / (k + 1), wet: .6 })); }
  tap() { if (!this.ok()) return; this.hiss(.008, { f: 4200, q: 2, g: .16 }); this.tone(1250, .025, { g: .05, to: 900 }); }
  open() { if (!this.ok()) return; this.pluck(this.note(4), { g: .18, bus: this.sfx, bright: .3 }); }
  win() { if (!this.ok()) return; [0, 2, 4, 5, 7].forEach((d, i) => this.pluck(this.note(d) + 12, { g: .34, at: i * .085, wet: .7, bright: .8, bus: this.sfx, pan: (i - 2) * .15 })); [0, 4, 7].forEach((d) => this.pluck(this.note(d), { g: .24, at: .5, wet: .8, bus: this.sfx })); this.drum('D', .5, 1); }
  // short vowel-shaped voices: two formants over a buzz, so each person has their own
  voice(kind, pitch = 180, pan = 0) {
    if (!this.ok()) return; const c = this.ctx, V = { hm: [[300, 900], .16, 1.08], aah: [[760, 1250], .34, .9], ooh: [[380, 820], .3, 1.35], wow: [[420, 900], .38, 1.5], tss: [[500, 1500], .1, 1], nah: [[640, 1100], .24, .7], hey: [[520, 1850], .22, 1.2] }[kind], [F, d, bend] = V, t = c.currentTime;
    if (kind === 'tss') { this.hiss(.32, { f: 5600, q: .9, g: .22, a: .04, pan }); return; } const o = c.createOscillator(), v = c.createGain(); o.type = 'sawtooth'; o.frequency.setValueAtTime(pitch, t); o.frequency.linearRampToValueAtTime(pitch * bend, t + d * .5); o.frequency.linearRampToValueAtTime(pitch * .92, t + d); this.env(v, t, .03, .24, d); F.forEach((f, i) => { const b = c.createBiquadFilter(); b.type = 'bandpass'; b.frequency.setValueAtTime(f, t); if (kind === 'wow') b.frequency.linearRampToValueAtTime(f * 1.7, t + d * .6); b.Q.value = 7; const g = c.createGain(); g.gain.value = i ? .5 : 1; o.connect(b); b.connect(g); g.connect(v); }); this.out(v, .15, pan); o.start(t); o.stop(t + d + .1);
  }
  // ---- continuous sounds, driven every frame by the station
  loop(name, make) { if (!this.ok()) return null; return this.loops[name] || (this.loops[name] = make(this.ctx)); }
  noiseLoop(name, f, q, type, buf) { return this.loop(name, (c) => { const s = c.createBufferSource(), b = c.createBiquadFilter(), g = c.createGain(); s.buffer = buf || this.noise; s.loop = true; b.type = type; b.frequency.value = f; b.Q.value = q; g.gain.value = 0; s.connect(b); b.connect(g); g.connect(this.sfx); s.start(); return { b, g }; }); }
  // pitch climbs as the cup fills, the way a real one does
  pour(on, fill = 0, height = 0) { const l = this.noiseLoop('pour', 600, 3.2, 'bandpass'), h = this.noiseLoop('pour2', 3400, .8, 'bandpass'); if (!l) return; const t = this.ctx.currentTime; l.g.gain.setTargetAtTime(on ? .3 : 0, t, .03); l.b.frequency.setTargetAtTime(420 + fill * 1150, t, .05); h.g.gain.setTargetAtTime(on ? .04 + height * .07 : 0, t, .03); if (on && Math.random() < .2) this.tone(500 + fill * 900 + Math.random() * 200, .03, { g: .04, to: 1300 + fill * 700 }); }
  sizzle(v) { const a = this.noiseLoop('siz', 5200, .6, 'bandpass'), b = this.noiseLoop('siz2', 1900, .8, 'bandpass'); if (!a) return; const t = this.ctx.currentTime; a.g.gain.setTargetAtTime(Math.min(.13, v * .05) * (.8 + Math.random() * .4), t, .06); b.g.gain.setTargetAtTime(Math.min(.07, v * .025), t, .1); if (v > .1 && Math.random() < v * .08) this.hiss(.012, { f: 3000 + Math.random() * 4000, q: 3, g: .14 * Math.random(), pan: Math.random() - .5 }); }
  hush() { this.pour(false); this.sizzle(0); }
  // distance: traffic wash, murmur, and now and then a bell, horn or bird
  street() { const c = this.ctx, mk = (f, q, g, r) => { const s = c.createBufferSource(), b = c.createBiquadFilter(), v = c.createGain(), l = c.createOscillator(), lg = c.createGain(); s.buffer = this.pink; s.loop = true; b.type = 'bandpass'; b.frequency.value = f; b.Q.value = q; v.gain.value = g; l.frequency.value = r; lg.gain.value = g * .5; l.connect(lg); lg.connect(v.gain); l.start(); s.connect(b); b.connect(v); v.connect(this.amb); s.start(0, Math.random() * 3); return v; }; mk(160, .5, .5, .07); this.crowd = mk(560, 1.1, .16, .31); mk(1250, 1.6, .05, .53); this.birds = 0; const go = () => { if (c.state === 'running' && this.prefs.sound) { const r = Math.random(), pan = Math.random() * 1.6 - .8; if (r < .35) { const f = 380 + Math.random() * 90; [0, .16].forEach((at) => this.tone(f, .12, { type: 'square', g: .07, at, wet: .3, pan, bus: this.amb })); } else if (r < .6) this.tone(2100, .9, { g: .1, wet: .4, pan, bus: this.amb }); else if (r < .8) for (let i = 0; i < 4; i++) this.tone(2600 + Math.random() * 900, .07, { g: .06, to: 3400, at: i * .12, wet: .8, pan, bus: this.amb }); } this.at = setTimeout(go, 2500 + Math.random() * 5500); }; go(); }
  busy(v) { if (this.crowd) this.crowd.gain.setTargetAtTime(.1 + v * .22, this.ctx.currentTime, .8); }
  ok() { return this.ctx && this.ctx.state === 'running' && this.prefs.sound; }
}
