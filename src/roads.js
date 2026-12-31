// The road network of a city, junction by junction, and the traffic that finds its own way through it.
// Every neighbourhood sends out trips to work, to shops and to the edge of town. Each driver takes the quickest road, the quick
// roads fill up and slow down, some drivers change their minds, and jams appear where the network is weakest. No drawing in here.
import { clamp } from './core.js';
import { shapes } from './cities.js';
import { net } from './flow.js';

export const KIND = ['Expressway', 'Trunk road', 'Main road', 'City road', 'Local main road', 'Residential street', 'Lane'];
const SPEED = [52, 44, 36, 31, 27, 20, 14], CAP = [1050, 900, 780, 700, 620, 420, 260];      // km/h when empty, and vehicles an hour in each lane
// how busy the roads are through the day, against the evening rush
const DAY = [.10, .07, .05, .05, .08, .20, .42, .68, .92, 1, .88, .78, .74, .72, .70, .74, .84, .97, 1.04, .98, .80, .58, .36, .20]; export const rush = (h) => { const a = Math.floor(h) % 24, f = h - Math.floor(h); return DAY[a] * (1 - f) + DAY[(a + 1) % 24] * f; };

const LOCAL = [420, 300, 210, 130, 70, 26, 8];                                                    // what moves on every road, even when nobody passes through
export class Roads {
  constructor(m) {
    this.m = m; const o = shapes(m.j), H = m.half, key = (p) => Math.round(p[0] * 28) * 100003 + Math.round(p[1] * 28), use = new Map(), all = [...o.roads.filter((r) => r.c <= 6).map((r) => ({ ...r, up: 0 })), ...o.decks.map((d) => ({ ...d, up: 1, n: -1 }))];
    for (const r of all) r.p.forEach((p, i) => { const k = key(p); use.set(k, (use.get(k) || 0) + (i && i < r.p.length - 1 ? 2 : 1)); });
    const id = new Map(), N = this.nodes = [], S = this.segs = [], node = (p) => { const k = key(p); let i = id.get(k); if (i == null) { id.set(k, i = N.length); N.push({ i, x: p[0], z: p[1], arms: [], c: 9 }); } return i; };
    for (const r of all) { let a = 0; for (let i = 1; i < r.p.length; i++) { if (i < r.p.length - 1 && use.get(key(r.p[i])) < 3) continue; const p = r.p.slice(a, i + 1); let L = 0; for (let k = 1; k < p.length; k++) L += Math.hypot(p[k][0] - p[k - 1][0], p[k][1] - p[k - 1][1]); if (L > .05) { const s = { i: S.length, a: node(p[0]), b: node(p[p.length - 1]), p, L, c: r.c, w: r.w, up: r.up, name: r.n >= 0 ? m.j.names[r.n] : '' }; if (s.a !== s.b) { S.push(s); N[s.a].arms.push(s.i); N[s.b].arms.push(s.i); } } a = i; } }
    // the map files leave small gaps where a lane meets a road: close them, or whole blocks could never be reached
    const g = Int32Array.from(N, (_, i) => i), top = (i) => { while (g[i] !== i) i = g[i] = g[g[i]]; return i; }, cell = new Map(), ck = (x, z) => Math.floor(x / 2) * 4099 + Math.floor(z / 2); for (const s of S) g[top(s.a)] = top(s.b); for (const n of N) { const k = ck(n.x, n.z); if (!cell.has(k)) cell.set(k, []); cell.get(k).push(n); }
    const gaps = []; for (const n of N) for (let u = -1; u <= 1; u++) for (let v = -1; v <= 1; v++) for (const q of cell.get(ck(n.x + u * 2, n.z + v * 2)) || []) { const d = Math.hypot(q.x - n.x, q.z - n.z); if (q.i > n.i && d < 1.9 && top(q.i) !== top(n.i)) gaps.push([d, n, q]); } gaps.sort((a, b) => a[0] - b[0]); for (const [d, a, b] of gaps) { if (top(a.i) === top(b.i)) continue; g[top(a.i)] = top(b.i); const c = Math.max(4, ...[a, b].map((n) => Math.min(6, ...n.arms.map((i) => S[i].c)))); S.push({ i: S.length, a: a.i, b: b.i, p: [[a.x, a.z], [b.x, b.z]], L: d, c, w: .4, up: 0, name: '', gap: 1 }); a.arms.push(S.length - 1); b.arms.push(S.length - 1); }
    for (const n of N) { n.c = Math.min(...n.arms.map((i) => S[i].c)); n.deg = n.arms.length; n.edge = Math.max(Math.abs(n.x), Math.abs(n.z)) > H - 2.2; }
    // big crossings, many of which are several points close together: one set of signals serves them all
    const big = N.filter((n) => n.deg >= 3 && n.arms.filter((i) => S[i].c <= 4).length >= 2).sort((a, b) => a.c - b.c || b.deg - a.deg); this.cross = []; for (const n of big) { const q = this.cross.find((q) => Math.hypot(q.x - n.x, q.z - n.z) < 2.6); if (q) { q.n.push(n.i); continue; } this.cross.push({ i: this.cross.length, x: n.x, z: n.z, n: [n.i], c: n.c }); } this.at = new Int16Array(N.length).fill(-1);
    for (const q of this.cross) { q.x = q.n.reduce((s, i) => s + N[i].x, 0) / q.n.length; q.z = q.n.reduce((s, i) => s + N[i].z, 0) / q.n.length; const names = {}; for (const i of q.n) { this.at[i] = q.i; for (const a of N[i].arms) { const s = S[a]; if (s.name) names[s.name] = Math.min(names[s.name] ?? 9, s.c); } } q.names = Object.entries(names).sort((a, b) => a[1] - b[1]).slice(0, 2).map((x) => x[0]); q.arms = [...new Set(q.n.flatMap((i) => N[i].arms))].filter((a) => !(q.n.includes(S[a].a) && q.n.includes(S[a].b))); }
    this.n = N.length; this.e = S.length; this.lanes = S.map((s) => clamp(Math.round(s.w * 14 / 3.3), 1, 10)); this.build();
    // where trips begin and end: the nearest street to each neighbourhood's middle, and the big roads that leave the map
    const F = net(m); this.L = F.L; this.home = F.L.map((b) => this.close(b.x, b.z, 5)); this.gates = N.filter((n) => n.edge && n.c <= 3).sort((a, b) => a.c - b.c).filter((n, i, l) => !l.slice(0, i).some((q) => Math.hypot(q.x - n.x, q.z - n.z) < 5)).slice(0, 18).map((n) => ({ n: n.i, w: [1150, 950, 700, 420][n.c] }));
    // the two halves of a divided road share their traffic: the map does not say which way each one runs
    this.pair = new Int32Array(this.e).fill(-1); const mids = S.filter((s) => s.c <= 3 && !s.up && s.L > 1).map((s) => { const a = s.p[0], b = s.p[s.p.length - 1], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, m = this.mid(s); return { s, x: m[0], z: m[1], dx: (b[0] - a[0]) / l, dz: (b[1] - a[1]) / l }; }); for (const a of mids) { let d = 2.6; for (const b of mids) { if (a === b || Math.abs(a.s.c - b.s.c) > 1) continue; const vx = b.x - a.x, vz = b.z - a.z, al = Math.abs(vx * a.dx + vz * a.dz), ac = Math.abs(vz * a.dx - vx * a.dz); if (ac < .35 || ac > d || al > (a.s.L + b.s.L) / 2 || Math.abs(a.dx * b.dx + a.dz * b.dz) < .94) continue; d = ac; this.pair[a.s.i] = b.s.i; } }
    this.vol = new Float32Array(this.e); this.use = null; this.plan = null;
  }
  // a flat list of who is next to whom, quick to walk through
  build() { const deg = new Int32Array(this.n + 1); for (const s of this.segs) { deg[s.a + 1]++; deg[s.b + 1]++; } for (let i = 0; i < this.n; i++) deg[i + 1] += deg[i]; this.o = deg; const f = deg.slice(), to = this.to = new Int32Array(this.e * 2), by = this.by = new Int32Array(this.e * 2); for (const s of this.segs) { to[f[s.a]] = s.b; by[f[s.a]++] = s.i; to[f[s.b]] = s.a; by[f[s.b]++] = s.i; } this.hp = new Float64Array(this.e * 4 + 16); this.hq = new Int32Array(this.e * 4 + 16); this.d = new Float64Array(this.n); this.via = new Int32Array(this.n); this.seq = new Int32Array(this.n); }
  close(x, z, c = 6) { let b = 0, d = 1e9; for (const n of this.nodes) { if (n.c > c) continue; const e = (n.x - x) ** 2 + (n.z - z) ** 2; if (e < d) { d = e; b = n.i; } } return b; }
  // the stretch of road under a finger
  under(x, z, far = 1.2) { let b = null, d = far; for (const s of this.segs) { if (Math.abs(s.p[0][0] - x) > s.L + 2 || Math.abs(s.p[0][1] - z) > s.L + 2) continue; for (let i = 1; i < s.p.length; i++) { const a = s.p[i - 1], e = s.p[i], vx = e[0] - a[0], vz = e[1] - a[1], t = clamp(((x - a[0]) * vx + (z - a[1]) * vz) / (vx * vx + vz * vz || 1), 0, 1), q = Math.hypot(a[0] + vx * t - x, a[1] + vz * t - z) - s.w / 2; if (q < d) { d = q; b = s; } } } return b; }
  mid(s) { const P = s.p; let l = s.L / 2; for (let i = 1; i < P.length; i++) { const d = Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]); if (l <= d) { const t = l / (d || 1); return [P[i - 1][0] + (P[i][0] - P[i - 1][0]) * t, P[i - 1][1] + (P[i][1] - P[i - 1][1]) * t, (P[i][2] || 0)]; } l -= d; } return P[P.length - 1]; }
  // ---------- what the city has done to each stretch and crossing. R: rules { s: { id: {...} }, x: { id: {...} } }, ways: share of trips that leave the road
  rules(R) {
    const e = R.enf == null ? .55 : R.enf, n = this.e, cap = this.cap = new Float32Array(n), t0 = this.t0 = new Float32Array(n), dir = this.dir = new Int8Array(n), J = this.jt = new Float32Array(this.cross.length), jc = this.jc = new Float32Array(this.cross.length);
    for (const s of this.segs) { const r = (R.s && R.s[s.i]) || {}, c = s.c; let ln = this.lanes[s.i], k = CAP[c], v = SPEED[c]; const wear = r.pot || 0; if (r.lane) ln += r.lane * 2; // wider
      let side = c >= 2 && !s.up ? c <= 3 ? .24 : .30 : 0; if (side && r.nopark) side = side + (.04 - side) * e; if (side && r.meter) side = side + (.12 - side) * e; if (side && r.foot) side *= .72; if (r.vend) side += .08; if (r.clear) side -= .06 * e; if (r.bus) ln = Math.max(1, ln - 1); k *= 1 - clamp(side, 0, .5); if (r.one) k *= 1.28; if (r.hump) { v *= .8; k *= .95; } if (r.fly) { k *= 1.9; v *= 1.35; } v *= 1 - wear * .35; k *= 1 - wear * .22; if (r.dig) { k *= .5; v *= .7; } const no = r.shut || r.ped; if (no) { k = 1e7; v = 6; } cap[s.i] = Math.max(4, ln * k); t0[s.i] = s.L * 14 / 1000 / v * 60 + (no ? 2.5 : 0); dir[s.i] = r.one || 0; }
    // a crossing without signals works until it is busy; then whoever pushes hardest goes first
    for (const q of this.cross) { const r = (R.x && R.x[q.i]) || {}, arms = q.arms.reduce((a, i) => a + this.lanes[i], 0); jc[q.i] = arms * [205, 290, 395, 335, 760][r.k || 0] * (q.c === 0 ? 2.4 : q.c === 1 ? 1.7 : 1) * (r.cop ? 1.16 : 1); J[q.i] = [.05, .24, .12, .07, .02][r.k || 0]; }
  }
  time(i, v) { const x = v / this.cap[i]; return this.t0[i] * (1 + .62 * x * x * Math.min(x, 3)); }
  wait(q, v) { const x = v / this.jc[q]; return this.jt[q] + .95 * Math.pow(Math.min(x, 1.75), 3.4); }
  // quickest ways from one point to everywhere, on the roads as they are now
  walk(s) {
    const { d, via, o, to, by, dir, tt, seq, hp, hq, at, jw, segs } = this; d.fill(1e9); via.fill(-1); let n = 0, m = 0; const push = (k, v) => { let i = n++; while (i) { const p = (i - 1) >> 1; if (hp[p] <= k) break; hp[i] = hp[p]; hq[i] = hq[p]; i = p; } hp[i] = k; hq[i] = v; }; d[s] = 0; push(0, s);
    while (n) { const k = hp[0], u = hq[0]; const lk = hp[--n], lv = hq[n]; let i = 0; for (;;) { let c = 2 * i + 1; if (c >= n) break; if (c + 1 < n && hp[c + 1] < hp[c]) c++; if (hp[c] >= lk) break; hp[i] = hp[c]; hq[i] = hq[c]; i = c; } hp[i] = lk; hq[i] = lv; if (k > d[u]) continue; seq[m++] = u; const w = at[u] >= 0 ? jw[at[u]] : 0; for (let e = o[u]; e < o[u + 1]; e++) { const q = by[e]; if (dir[q] && (dir[q] > 0) !== (segs[q].a === u)) continue; const v = to[e], c = k + tt[q] + (at[v] >= 0 && at[v] === at[u] ? 0 : w); if (c < d[v]) { d[v] = c; via[v] = q; push(c, v); } } } return m;
  }
  // starts a new count of the evening rush. trips: how many leave each neighbourhood, and how strongly each one draws them in
  begin(out, pull, through = 1) { const n = this.e; this.nv = new Float32Array(n); this.nj = new Float32Array(this.cross.length); this.tt = Float32Array.from({ length: n }, (_, i) => this.time(i, 0)); this.jw = Float32Array.from(this.jc, (c, i) => this.wait(i, 0)); this.pl = { out: out.map((v) => v * 1.45), pull, through: through * 1.12, k: 0, r: 0 }; }
  // some of the count: k starting points at a time, so that the page never stalls. True when it is finished
  step(k = 4) {
    const p = this.pl; if (!p) return true; const H = this.home, G = this.gates, all = H.length + G.length, F = [.3, .24, .2, .15, .11]; while (k-- > 0) {
      const g = p.k - H.length, s = g < 0 ? H[p.k] : G[g].n, T = (g < 0 ? p.out[p.k] : G[g].w * p.through) * F[p.r]; if (T > .5) { const m = this.walk(s), d = this.d, load = this.ld || (this.ld = new Float64Array(this.n)); load.fill(0); const w = [], b = g < 0 ? .20 : .06; let sum = 0; for (let i = 0; i < H.length; i++) { const v = H[i] === s || d[H[i]] > 1e8 ? 0 : p.pull[i] * Math.exp(-b * d[H[i]]); w.push(v); sum += v; } let gs = 0; const gw = G.map((q) => { const v = q.n === s || d[q.n] > 1e8 ? 0 : q.w * Math.exp(-.035 * d[q.n]); gs += v; return v; }); const go = g < 0 ? .30 : .62; for (let i = 0; i < H.length; i++) if (w[i]) load[H[i]] += T * (1 - go) * w[i] / sum; for (let i = 0; i < G.length; i++) if (gw[i]) load[G[i].n] += T * go * gw[i] / gs; for (let i = m - 1; i > 0; i--) { const u = this.seq[i], v = load[u]; if (!v) continue; const e = this.via[u]; this.nv[e] += v; const q = this.segs[e], a = q.a === u ? q.b : q.a; load[a] += v; if (this.at[u] >= 0 && this.at[a] !== this.at[u]) this.nj[this.at[u]] += v; } }
      if (++p.k >= all) { p.k = 0; const o = this.nv.slice(); for (let i = 0; i < this.e; i++) if (this.pair[i] >= 0) this.nv[i] = (o[i] + o[this.pair[i]]) / 2; const f = F.slice(0, ++p.r).reduce((a, x) => a + x, 0); if (p.r >= F.length) { for (const s of this.segs) this.nv[s.i] = Math.max(this.nv[s.i], this.cap[s.i] > 1e6 ? 0 : LOCAL[s.c]); this.vol = this.nv; this.xv = this.nj; this.pl = null; this.sum(); return true; } for (let i = 0; i < this.e; i++) this.tt[i] = this.time(i, this.nv[i] / f); for (let i = 0; i < this.jw.length; i++) this.jw[i] = this.wait(i, this.nj[i] / f); }
    } return false;
  }
  all(out, pull, t) { this.begin(out, pull, t); while (!this.step(50)); return this; }
  // the result in a few numbers: average speed, minutes lost by each vehicle, the worst places
  sum() { let km = 0, tm = 0, fr = 0; for (const s of this.segs) { const v = this.vol[s.i]; km += v * s.L * .014; tm += v * this.time(s.i, v) / 60; fr += v * this.t0[s.i] / 60; } let jw = 0, tr = 0; this.xv.forEach((v, i) => { const w = this.wait(i, v); jw += v * w / 60; tr += v; }); void tr; this.speed = km / Math.max(1, tm + jw); this.lost = (tm + jw - fr) / Math.max(1, fr); this.kmh = km; this.worst = this.cross.map((q) => [q, this.xv[q.i] * (this.wait(q.i, this.xv[q.i]) - this.jt[q.i] * .85)]).sort((a, b) => b[1] - a[1]).slice(0, 8).map((x) => x[0]); return this; }
  // how full a stretch is at an hour of the day, from 0 to about 1.6, and how fast it moves
  full(i, h = 18) { return this.vol[i] * rush(h) / this.cap[i]; }
  kmph(i, h = 18) { const s = this.segs[i], v = this.vol[i] * rush(h); return s.L * .014 / (this.time(i, v) / 60); }
  busy(q, h = 18) { return this.xv ? this.xv[q] * rush(h) / this.jc[q] : 0; }
}
export const roads = (m) => m.roads || (m.roads = new Roads(m));
