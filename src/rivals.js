// Five firms run the shops of every city, and each has a head of its own. A firm works out what a move would do by playing it
// through the same model of the city that decides your customers, allows for how you are likely to answer, and picks what pays.
// It then watches what really happened and trusts that kind of idea a little more or less next time.
import { clamp, rng } from './core.js';
import { RES, BLD, TIER, lname } from './data.js';
import { SEG, EU, isShop } from './flow.js';

// horizon: days a firm looks ahead. bite: how much your loss is worth to it. nerve: how readily it gambles. word: how it keeps promises
export const MINDS = {
  build: { n: 'Patient builder', d: 'Thinks in months. Opens carefully and rarely picks a fight.', hz: 60, bite: 0, nerve: .5, word: .9 },
  fight: { n: 'Price fighter', d: 'Would rather lose money than customers.', hz: 24, bite: .35, nerve: 1, word: .5 },
  family: { n: 'Old family firm', d: 'Slow to move, and never forgets a favour or an insult.', hz: 45, bite: .05, nerve: .3, word: 1 },
  quick: { n: 'Opportunist', d: 'Copies whatever works and wants results this week.', hz: 14, bite: .1, nerve: 1.3, word: .25 },
  deal: { n: 'Deal maker', d: 'Prefers an agreement to a battle, on good terms.', hz: 36, bite: .08, nerve: .6, word: .8 },
};
const MK_ = Object.keys(MINDS), DAY = 24, STEP = .01, pct = (x) => `${Math.abs(Math.round(x * 100))}%`, art = (t) => `${/^[aeiou]/i.test(BLD[t].n) ? 'an' : 'a'} ${lname(t)}`;
export const plural = (t) => ({ dhaba: 'restaurants', chemist: 'chemists' })[t] || lname(t).replace(/y$/, 'ie') + 's';

export const rivalMethods = {
  // ---------- who they are. Older companies meet them the first time this runs
  firms(c = this.S.city) {
    const S = this.S, t = S.cities[c]; if (t.ai) return t.ai.f; const R = rng((S.seed ^ [...c].reduce((a, x) => Math.imul(a, 33) + x.charCodeAt(0) | 0, 5)) >>> 0), n = {}, shops = Object.keys(t.riv).filter((i) => isShop(t.riv[i][1])); for (const i of shops) { const e = t.riv[i]; n[e[0]] = (n[e[0]] || 0) + 1; } const own = Object.keys(n).map(Number).sort((a, b) => n[b] - n[a] || a - b).slice(0, 5); for (const i of t.loc || []) if (own.length < 5 && !own.includes(i)) own.push(i);
    for (const i of shops) if (!own.includes(t.riv[i][0]) && R() < .6) t.riv[i] = [own[Math.floor(R() * own.length)], t.riv[i][1], t.riv[i][2]]; const m = MK_.slice().sort(() => R() - .5); t.sig++; t.ai = { f: own.map((ci, k) => ({ ci, m: m[k], cash: Math.round(R.range(12, 40) * 1e5), pz: {}, br: 0, bel: [1.2, 1.2], cal: {}, log: [], day: k, fear: 0, tru: {} })) }; for (const f of t.ai.f) for (const i in t.riv) if (t.riv[i][0] === f.ci && isShop(t.riv[i][1])) f.pz[t.riv[i][1]] = Math.round(R.range(.95, 1.05) * 100) / 100; this.bump(c); return t.ai.f;
  },
  bump(c) { const y = this.dyn(c); y.pv = (y.pv || 0) + 1; },
  firm(ci, c = this.S.city) { return this.firms(c).find((f) => f.ci === ci); },
  fname(f) { return this.S.W.c[f.ci].n; },
  // ---------- the sandbox every firm plans in: visits and daily profit for any list of shops
  visits(c, L) { const y = this.crowd(c), N = this.net(c), n = N.L.length, J = L.length, V = new Float64Array(J), e = new Float64Array(J), A = L.map((x) => N.near(x.i)), O = L.map((x) => [0, 1, 2].map((g) => this.own(x, g))); for (let k = 0; k < n; k++) { if (y.pop[k] < 8) continue; for (let g = 0; g < 3; g++) { const u = k * 3 + g; let d = EU[g]; for (let j = 0; j < J; j++) { let v = A[j][u] * O[j][g]; if (L[j].loy) v *= Math.exp(L[j].loy[u] / 100); d += e[j] = v; } const p = y.pop[k] * N.L[k].mix[g] / d; for (let j = 0; j < J; j++) V[j] += p * e[j]; } } return V; },
  earns(c, ty, s, v) { const T = TIER[BLD[ty].tier].v * DAY; return T * (Math.min(1.25 * v / this.norm(c, ty), 1.8 * s.l) * (s.pr - .75) / .25 - .6 * s.l); },
  // what everyone would earn if the shops looked like this: [this firm, you]
  play(c, ty, L, ci) { const V = this.visits(c, L); let a = 0, b = 0; L.forEach((s, j) => { const x = this.earns(c, ty, s, V[j]); if (s.who === ci) a += x; if (s.me) b += x; }); return [a, b]; },
  profitOf(f, c = this.S.city) { let v = 0; for (const ty of Object.keys(f.pz)) v += this.play(c, ty, this.stores(c, ty), f.ci)[0]; return v; },
  shopsOf(f, c = this.S.city) { const t = this.S.cities[c]; return Object.keys(t.riv).filter((i) => t.riv[i][0] === f.ci && isShop(t.riv[i][1])).map((i) => ({ i: +i, t: t.riv[i][1], l: t.riv[i][2] })); },
  myPrice(c, ty) { let a = 0, n = 0; for (const b of this.S.b) if (b.c === c && b.t === ty && b.up <= this.S.h) { a += b.pr || 1; n++; } return n ? a / n : 0; },
  // how sure it is that you answer a price cut with one of your own
  expects(f) { return f.bel[0] / (f.bel[0] + f.bel[1]); },
  // ---------- one firm weighs its options. Each is played out twice: once where you answer and once where you do not
  weigh(f, c) {
    const S = this.S, t = S.cities[c], M = MINDS[f.m], C = S.W.c[f.ci], R = this.R, O = [], P = this.map(c).plots, green = S.st.days < 5, pm = clamp(this.expects(f) + f.fear * .4, .03, .97), bite = green ? 0 : M.bite * (1 - this.trustOf(C.n) / 130), add = (k, txt, v, cost, x) => { const q = f.cal[k] == null ? 1 : f.cal[k]; O.push({ k, txt, v: v * M.hz * (v > 0 ? q : 2 - q) - cost, cost, day: v, ...x }); };
    const types = [...new Set([...Object.keys(f.pz), ...C.b.map((x) => x[0]).filter((x) => isShop(x))])];
    for (const ty of types) {
      const L = this.stores(c, ty), mine = L.filter((s) => s.who === f.ci), me = L.some((s) => s.me), [a0, b0] = this.play(c, ty, L, f.ci), pz = f.pz[ty] || 1, tr = f.tru[ty] > S.h, V = this.visits(c, L), val = (l2, ans) => { const x = this.play(c, ty, l2, f.ci); let v = x[0] - a0 + bite * (b0 - x[1]); if (ans) { const y = this.play(c, ty, l2.map((s) => s.me || (s.who != null && s.who !== f.ci && s.br > .3) ? { ...s, pr: s.pr * ans } : s), f.ci); v = v * (1 - pm) + (y[0] - a0 + bite * (b0 - y[1])) * pm; } return v; };
      if (mine.length) {
        for (const d of [-.08, -.04, .04, .08]) { const n = Math.round((pz + d) * 100) / 100; if (n < .82 || n > 1.2) continue; const v = val(L.map((s) => s.who === f.ci ? { ...s, pr: n } : s), d < 0 && me ? 1 + d : 0), br = tr && d < 0 ? (M.word * 40 + this.trustOf(C.n)) * TIER[BLD[ty].tier].v * .5 : 0; add(d < 0 ? 'cut' : 'raise', `${d < 0 ? 'Cut' : 'Raise'} ${lname(ty)} prices ${pct(d)}`, v, br + 2500, { ty, n, me, brk: br > 0 }); }
        const j = L.map((s, i) => [s, V[i]]).filter(([s]) => s.who === f.ci).sort((a, b) => b[1] / b[0].l - a[1] / a[0].l); const [up, uv] = j[0]; if (up.l < 9) add('grow', `Enlarge the ${lname(ty)} ${this.at(P[up.i])}`, val(L.map((s) => s === up ? { ...s, l: s.l + 1 } : s)), this.base(ty) * up.l * .9, { ty, i: up.i }); void uv;
        const low = j[j.length - 1], lv = this.earns(c, ty, low[0], low[1]), nw = t.riv[low[0].i] && t.riv[low[0].i][3]; if (lv < 0 && mine.length + types.length > 2 && !(nw && S.st.days - nw < 14)) add('shut', `Close the ${lname(ty)} ${this.at(P[low[0].i])}`, val(L.filter((s) => s !== low[0])), this.base(ty) * low[0].l * .3, { ty, i: low[0].i });
        if (!f.br) add('ads', `Advertise its ${plural(ty)}`, val(L.map((s) => s.who === f.ci ? { ...s, br: s.br + .18 } : s)) * 12 / M.hz, TIER[BLD[ty].tier].v * (60 + 26 * mine.reduce((a, s) => a + s.l, 0)), { ty });
      }
      // looks at a handful of free plots, the way a scout would
      if (mine.length < 4 && f.cash > this.base(ty) * 1.8) { let best = null; for (let k = 0; k < 16; k++) { const p = P[Math.floor(R() * P.length)]; if (p.zn > 1 || this.taken(p.i, c)) continue; const near = f.tru.area > S.h && S.b.some((b) => b.c === c && isShop(b.t) && Math.hypot(P[b.s].x - p.x, P[b.s].z - p.z) < 18); if (near) continue; const s = { i: p.i, q: this.net(c).pq[p.i], l: 2, pr: pz, qu: C.tech * .5, who: f.ci, br: .3 + f.br }, v = this.reach(c, ty, p.i, { l: 2, pr: pz, qu: s.qu, br: s.br }).v; if (!best || v > best[1]) best = [s, v, p]; } if (best) { const v = val([...L, best[0]], 0), cost = this.base(ty) * 2 + this.landPrice(best[2].i, c), nb = S.b.filter((b) => b.c === c && b.t === ty).map((b) => Math.hypot(P[b.s].x - best[2].x, P[b.s].z - best[2].z)).sort((a, b) => a - b)[0]; add('open', `Open ${art(ty)} ${this.at(best[2])}`, v, cost, { ty, i: best[2].i, close: nb < 14, pay: cost }); } }
      // a price war that hurts both sides is worth ending
      if (me && mine.length && !tr && !green && pz < .97 && this.myPrice(c, ty) < .985) { const v = this.play(c, ty, L.map((s) => s.who === f.ci || s.me ? { ...s, pr: 1 } : s), f.ci)[0] - a0; if (v > 0) add('truce', `Offer you a truce on ${lname(ty)} prices`, v * (M.word * .8 + .3), 0, { ty }); }
    }
    return O.sort((a, b) => b.v - a.v);
  },
  at(p) { return p.road && p.road !== p.area ? `on ${p.road}` : `in ${p.area}`; },
  // it picks what pays, not always the very best, because it is not always sure
  think(f, c) {
    const S = this.S, R = this.R, C = S.W.c[f.ci], M = MINDS[f.m], O = this.weigh(f, c), t = S.cities[c], T = Math.max(2e4, Math.abs(this.profitOf(f, c)) * 1.6) * M.nerve + 1e4; const l = O.filter((o) => (o.pay || 0) + Math.max(0, o.k === 'grow' ? o.cost : 0) < f.cash).slice(0, 7), W = [{ k: 'wait', txt: 'Leave things as they are', v: 0, cost: 0, day: 0 }, ...l.filter((o) => o.v > -T * .5)], e = W.map((o) => Math.exp(clamp(o.v / T, -9, 9))), sum = e.reduce((a, b) => a + b, 0); let q = R() * sum, k = 0; while (k < W.length - 1 && (q -= e[k]) > 0) k++; const pick = W[k];
    f.log.unshift({ h: S.h, o: W.slice().sort((a, b) => b.v - a.v).slice(0, 4).map((o) => [o.txt, Math.round(o.v)]), k: pick.txt, why: this.reason(f, pick) }); f.log.length = Math.min(5, f.log.length); if (pick.k !== 'wait') this.act(f, c, pick, t, C);
  },
  reason(f, o) { const e = Math.round(this.expects(f) * 100); return { wait: 'Nothing on the table looked better than standing still.', cut: o.me ? `Thinks you answer a cut ${e}% of the time, and that it pays anyway.` : 'More customers should make up for the lower margin.', raise: 'Too few customers would leave to matter.', open: o.close ? 'Your customers live there too, and that is the point.' : 'Plenty of homes, few shops.', grow: 'The busiest shop has outgrown its walls.', shut: 'It loses money every day it stays open.', ads: 'A name people know draws them from further away.', truce: 'The price war costs more than it wins.' }[o.k]; },
  act(f, c, o, t, C) {
    const S = this.S, P = this.map(c).plots, mine = S.b.some((b) => b.c === c && b.t === o.ty), seen = c === S.city, before = this.profitOf(f, c); if (f.chk) this.learnt(f, c); f.chk = { k: o.k, d: S.st.days + 5, v: o.day, p0: before };
    if (o.k === 'cut' || o.k === 'raise') { const was = f.pz[o.ty] || 1; f.pz[o.ty] = o.n; this.bump(c); if (o.k === 'cut' && mine) { f.w = { ty: o.ty, d: S.st.days + 3, p: this.myPrice(c, o.ty) }; if (o.brk) { f.tru[o.ty] = 0; this.trustUp(C.n, -20); this.notify(`${C.n} broke the truce and cut ${lname(o.ty)} prices ${pct(was - o.n)}.`, 'cos', 1); } else if (seen) this.notify(`${C.n} cut ${lname(o.ty)} prices ${pct(was - o.n)}.`, 'cos', 1); } else if (seen && mine && this.R() < .5) this.say(`${C.n} raises ${lname(o.ty)} prices`, 'Shoppers may look around for something cheaper.', 'Rivals'); }
    if (o.k === 'grow') { const e = t.riv[o.i]; if (e) { e[2]++; f.cash -= this.base(o.ty) * e[2]; t.sig++; } }
    if (o.k === 'shut') { delete t.riv[o.i]; f.cash += this.base(o.ty) * .5; t.sig++; if (seen) this.say(`${C.n} closes ${art(o.ty)} ${this.at(P[o.i])}`, 'Its customers will be looking for somewhere else.', 'Rivals'); if (!this.shopsOf(f, c).some((s) => s.t === o.ty)) delete f.pz[o.ty]; }
    if (o.k === 'open' && !this.taken(o.i, c)) { t.riv[o.i] = [f.ci, o.ty, 2, S.st.days + 1]; f.pz[o.ty] = f.pz[o.ty] || 1; f.cash -= o.pay; t.sig++; if (o.close) { this.trustUp(C.n, -3); this.notify(`${C.n} opened ${art(o.ty)} near yours, ${this.at(P[o.i])}.`, 'cos', 1); } else if (seen) this.say(`${C.n} opens ${art(o.ty)} ${this.at(P[o.i])}`, 'It studied the area first.', 'Rivals'); }
    if (o.k === 'ads') { f.br = .18; f.ad = S.st.days + 12; f.cash -= o.cost; this.bump(c); if (seen && mine) this.say(`${C.n} is on every hoarding`, `It is spending on its ${plural(o.ty)}.`, 'Rivals'); }
    if (o.k === 'truce') { f.ask = { k: 'truce', ty: o.ty, z: S.h + 48 }; this.notify(`${C.n} offers a truce on ${lname(o.ty)} prices.`, 'cos'); }
  },
  // ---------- learning: did you answer, and did the last idea work?
  learnt(f, c) { const k = f.chk; f.chk = null; if (!k || Math.abs(k.v) < 200) return; const got = this.profitOf(f, c) - k.p0, r = clamp(got / k.v, -1, 2); f.cal[k.k] = Math.round(clamp((f.cal[k.k] == null ? 1 : f.cal[k.k]) * .75 + (.4 + r * .6) * .25, .3, 1.5) * 100) / 100; },
  rivalsDay(c) {
    const S = this.S, F = this.firms(c), d = S.st.days; for (const f of F) {
      f.cash = Math.round(clamp(f.cash + this.profitOf(f, c) * .4 + 6000, 0, 6e8)); f.fear = Math.round(f.fear * 92) / 100; if (f.ad && d >= f.ad) { f.br = 0; f.ad = 0; this.bump(c); } if (f.ask && S.h > f.ask.z) f.ask = null; if (f.chk && d >= f.chk.d) this.learnt(f, c);
      if (f.w) { const p = this.myPrice(c, f.w.ty); if (p && p < f.w.p - .018) { f.bel[0]++; f.w = null; } else if (d >= f.w.d || !p) { if (p) f.bel[1]++; f.w = null; } if (!f.w) { f.bel = f.bel.map((x) => Math.round(x * 94) / 100); } }
      // promises are watched from both sides
      for (const ty in f.tru) { if (!(f.tru[ty] > S.h)) { delete f.tru[ty]; continue; } if (ty !== 'area') { const p = this.myPrice(c, ty); if (p && p < .955) { delete f.tru[ty]; this.trustUp(this.fname(f), -22); f.bel[0] += .5; this.notify(`${this.fname(f)} says you broke the truce on ${lname(ty)} prices.`, 'cos', 1); } } else if ((S.lastShop || 0) > f.tru.at && S.lastNear === f.ci) { delete f.tru.area; this.trustUp(this.fname(f), -22); this.notify(`${this.fname(f)} says you broke your agreement by opening near its shop.`, 'cos', 1); } }
      }
  },
  // each has its own hour for thinking, so the clock never stumbles
  rivalsHour(hh) { const S = this.S; if (hh < 1 || hh > 9 || hh % 2 === 0) return; for (const c in S.cities) { const m = this.map(c), t = S.cities[c]; if (!m || !t.ai) continue; const f = t.ai.f[(hh - 1) / 2]; if (f && (S.st.days + f.day) % 3 === 0) this.think(f, c); } },
  // ---------- talking to them. They answer after working out what it is worth
  talk(ci, k, ty, c = this.S.city) {
    const S = this.S, f = this.firm(ci, c), C = S.W.c[ci], M = MINDS[f.m], tr = this.trustOf(C.n), rs = this.rs; if (f.mute > S.h) return { ok: false, m: `${C.n} is not taking your calls until tomorrow.` }; f.mute = S.h + 20;
    if (k === 'truce') { const L = this.stores(c, ty), a = this.play(c, ty, L, ci)[0], b = this.play(c, ty, L.map((s) => s.me || s.who === ci ? { ...s, pr: 1 } : s), ci)[0], pm = this.expects(f), cut = this.play(c, ty, L.map((s) => s.who === ci ? { ...s, pr: Math.max(.82, s.pr - .06) } : s.me ? { ...s, pr: s.pr * (1 - .06 * pm) } : s), ci)[0], v = (b - Math.max(a, cut)) * 14 + (tr - 45) * 400 * M.word; if (v > 0) { f.pz[ty] = 1; f.tru[ty] = S.h + 14 * 24; f.ask = null; this.bump(c); this.trustUp(C.n, 6); S.st.truce = (S.st.truce || 0) + 1; return { ok: true, m: `Agreed. No cuts for 14 days. It expects to gain ${rs(Math.max(0, (b - a) * 14))}.` }; } return { ok: false, m: cut > b ? `No. Undercutting you is worth ${rs((cut - b) * 14)} more to it over two weeks.` : 'No. It does not trust you enough yet.' }; }
    if (k === 'area') { const mine = S.b.filter((b) => b.c === c && isShop(b.t)).length, risk = mine * 9000 * (tr / 60 + .3), cost = M.nerve * 14000 * (1 + mine * .3); if (risk + (tr - 40) * 500 * M.word > cost) { f.tru.area = S.h + 30 * 24; f.tru.at = S.h; this.trustUp(C.n, 5); return { ok: true, m: 'Agreed. For 30 days neither of you opens within 250 metres of the other.' }; } return { ok: false, m: mine < 2 ? 'You have too few shops for that to interest it.' : 'It would rather keep its options open.' }; }
    if (k === 'warn') { const cred = clamp(this.expects(f) * .7 + clamp(S.cash / (f.cash + 1), 0, 1.5) * .35, 0, 1); this.trustUp(C.n, -7); if (cred > .45) { f.fear = Math.round(cred * 100) / 100; return { ok: true, m: `It believes you. ${cred > .7 ? 'You have matched its cuts before and you have the cash to do it again.' : 'It will think twice for a week or two.'}` }; } return { ok: false, m: this.expects(f) < .45 ? 'It is not worried. You have let its price cuts pass before.' : 'It is not worried. It has far more cash than you.' }; }
    return { ok: false };
  },
  askYes(ci, c = this.S.city) { const f = this.firm(ci, c), a = f && f.ask; if (!a) return { ok: false }; f.ask = null; f.pz[a.ty] = 1; f.tru[a.ty] = this.S.h + 14 * 24; this.bump(c); this.trustUp(this.fname(f), 8); this.S.st.truce = (this.S.st.truce || 0) + 1; return { ok: true, m: 'Agreed. Neither of you cuts prices for 14 days.' }; },
  askNo(ci, c = this.S.city) { const f = this.firm(ci, c); if (f) f.ask = null; this.trustUp(this.fname(f), -3); return { ok: true, m: 'You turned it down.' }; },
  // your name on hoardings: people from further away try your shops for two weeks
  adCost() { const n = this.S.b.filter((b) => isShop(b.t)); return Math.round((30000 + n.reduce((a, b) => a + TIER[BLD[b.t].tier].v * b.l * 15, 0)) / 1000) * 1000; },
  advertise() { const S = this.S, v = this.adCost(); if (!S.b.some((b) => isShop(b.t))) return { ok: false, m: 'You have no shops to advertise.' }; if (S.st.ad > S.h) return { ok: false, m: 'Your campaign is still running.' }; if (S.cash < v) return { ok: false, m: `A campaign costs ${this.rs(v)}.` }; this.pay(-v, 'ad', 'Advertising'); S.st.ad = S.h + 14 * 24; for (const c in S.cities) this.bump(c); this.resite(); return { ok: true, m: 'Your name is going up all over town. It lasts 14 days.' }; },
};
export { SEG, STEP };
void RES;
