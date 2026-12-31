// Land and what stands on it: prices, what makes a place good, neighbours, tenants, rivals who want the same corner,
// and branches in other cities. Everything here is mixed into the Game class.
import { clamp, rng } from './core.js';
import { RES, BLD, SMOKE, HOMES, JOBS, DRAW, WANT, lname } from './data.js';
import { CITY } from './cities.js';
import { dateOf } from './world.js';
import { isShop } from './flow.js';

export const maps = {}, DUTY = .06;                                 // maps that are loaded; brokerage when you sell land
const NEAR = 13, w8 = (d) => Math.max(0, 1 - d / 15), nice = (x) => { const k = Math.pow(10, Math.max(0, Math.floor(Math.log10(Math.max(1, x))) - 1)); return Math.round(x / k) * k; };
export const passive = (b) => BLD[b.t].kind === 'rent' || BLD[b.t].kind === 'aux', isRent = (t) => BLD[t].kind === 'rent';
export const homesAt = (l) => l < 2 ? 0 : Math.min(20, 1 + Math.floor(l * .6));
const FIELD = ['farm', 'garden', 'plant'], PIT = ['mine', 'deep', 'oilfield'], GRID = ['power', 'water', 'freight'];
// who buys from whom, for the bonus of having suppliers and customers next door
const LINK = {}; const link = (a, b) => { if (a === b) return; (LINK[a] = LINK[a] || new Set()).add(b); (LINK[b] = LINK[b] || new Set()).add(a); }; for (const r of Object.values(RES)) { for (const k in r.in) if (!GRID.includes(k)) link(r.b, RES[k].b); for (const s of r.shop) link(r.b, s); }
export const links = (t) => LINK[t] || new Set();
export const heavy = (t) => (SMOKE[t] || 0) >= 2;
// which land suits a building, best first
export const zonesFor = (t) => { const k = BLD[t].kind; if (FIELD.includes(t) || t === 'dairy' || t === 'solar') return [3]; if (PIT.includes(t) || t === 'water') return [3, 2]; if (k === 'make') return heavy(t) ? [2, 3] : [2, 0, 3]; if (k === 'shop' || k === 'rest') return [0, 1]; if (k === 'rent') return { pg: [1, 0], flats: [1], villas: [1, 3], tower: [1, 0], school: [1], hospital: [1, 2], godown: [2], ev: [2, 0], banquet: [3, 1], itpark: [2, 0], offices: [0, 2] }[t] || [0]; return k === 'lab' ? [2, 0, 1] : [0, 2, 1, 3]; };

export function addMap(m) { maps[m.id] = m; for (const p of m.plots) { const l = m.near(p.x, p.z, 12), n = Math.max(1, l.length); p.hn = p.sn = p.jn = 0; for (const [q] of l) { if (q.zn === 1) p.hn += 1 / n; if (q.zn === 0) p.sn += 1 / n; if (q.zn === 2) p.jn += 1 / n; } p.mt = clamp(1 - p.m / 900); p.q = .62 * (p.f / 99) ** 2 + .2 * p.a / 99 + .14 * p.g / 99 + .24 * p.mt; } return m; }

export const landMethods = {
  map(c = this.S.city) { return maps[c]; }, town(c = this.S.city) { return this.S.cities[c]; },
  plot(b) { const m = maps[b.c]; return m && m.plots[b.s]; },
  where(b) { const p = this.plot(b); return p ? this.addr(p) : CITY[b.c].city; }, addr(p) { return p.road && p.road !== p.area ? `${p.road}, ${p.area}` : p.area; },
  plotsOwned() { let n = 0; for (const c in this.S.cities) n += Object.keys(this.S.cities[c].land).length; return n; },
  on(i, c = this.S.city) { return this.S.b.find((b) => b.c === c && b.s === i); },
  empty(c = this.S.city) { const u = new Set(this.S.b.filter((b) => b.c === c).map((b) => b.s)); return Object.keys(this.S.cities[c].land).map(Number).filter((i) => !u.has(i)); },
  taken(i, c = this.S.city) { const t = this.S.cities[c]; return t.land[i] != null || !!t.riv[i]; },
  busy(k) { return this.S.b.filter((b) => (k === 'rent') === isRent(b.t)).length; },
  holdMax() { return 3 + Math.floor(this.S.l / 2); },
  // ---------- what a plot costs today
  landPrice(i, c = this.S.city) { const t = this.S.cities[c], m = maps[c], p = m.plots[i]; let n = 0; for (const [q] of m.near(p.x, p.z, 8)) if (q !== p && this.taken(q.i, c)) n++; return nice(62000 * CITY[c].land * [1.3, 1, .85, .6][p.zn] * (.35 + 1.55 * p.q) * t.li * (1 + Math.min(.42, n * .035)) * (1 + .022 * Math.max(0, this.plotsOwned() - 2)) * (t.eye && t.eye.i === i ? 1.1 : 1)); },
  buyLand(i, c = this.S.city) { const S = this.S, t = S.cities[c]; if (this.taken(i, c)) return { ok: false, m: 'This plot is already taken.' }; const v = this.landPrice(i, c); if (S.cash < v) return { ok: false, m: `The land costs ${this.rs(v)}.` }; if (this.empty(c).length >= this.holdMax()) return { ok: false, m: `You can hold ${this.holdMax()} empty plots at your level. Build on one first.` }; this.pay(-v, null, `Land in ${maps[c].plots[i].area}`, 'inv'); t.land[i] = v; t.sig++; if (t.eye && t.eye.i === i) { this.trustUp(t.eye.who, -4); t.eye = null; } S.st.land = (S.st.land || 0) + 1; return { ok: true, m: `The plot in ${maps[c].plots[i].area} is yours.` }; },
  sellLand(i, c = this.S.city) { const S = this.S, t = S.cities[c]; if (t.land[i] == null) return { ok: false }; if (this.on(i, c)) return { ok: false, m: 'Clear the building first.' }; const v = Math.round(this.landPrice(i, c) * (1 - DUTY)), paid = t.land[i]; this.pay(v, null, `Sold land in ${maps[c].plots[i].area}`, 'inv'); S.is.land = (S.is.land || 0) + v - paid; delete t.land[i]; t.sig++; this.resite(c); return { ok: true, m: `Sold for ${this.rs(v)}, ${v >= paid ? this.rs(v - paid) + ' more' : this.rs(paid - v) + ' less'} than you paid.` }; },
  landVal() { let v = 0; for (const c in this.S.cities) for (const i in this.S.cities[c].land) v += this.S.cities[c].land[i]; return v; },
  // ---------- what makes a place good or bad for a building: a list of reasons, and the speed or rent they add up to
  around(p, c, skip) { const O = {}, t = this.S.cities[c], l = []; for (const b of this.S.b) if (b.c === c && b.id !== skip) O[b.s] = b; for (const [q, d] of maps[c].near(p.x, p.z, NEAR)) { if (q === p) continue; const b = O[q.i], r = t.riv[q.i]; if (b) l.push({ t: b.t, l: b.l, w: w8(d), me: 1, on: b.up <= this.S.h || b.ug }); else if (r) l.push({ t: r[1], l: r[2], w: w8(d), who: r[0], on: 1 }); } return l; },
  scene(p, c, skip) { const o = { home: 0, job: 0, shop: 0, school: 0, smoke: 0, draw: 0, park: 0, l: this.around(p, c, skip) }; for (const x of o.l) { if (!x.on) continue; const q = Math.sqrt(x.l) * x.w, k = BLD[x.t].kind; o.home += (HOMES[x.t] || 0) * q; o.job += (JOBS[x.t] || 0) * q; if (k === 'shop' || k === 'rest' || x.t === 'market' || x.t === 'mallr') o.shop += q; if (x.t === 'school') o.school += q; o.smoke += (SMOKE[x.t] || 0) * q; o.draw += (DRAW[x.t] || 0) * q; if (x.t === 'park') o.park += q; } return o; },
  values(p, e, c) { return { f: clamp(this.foot(p, c) + e.draw * .07 + e.home * .025, 0, 1.25), a: p.a / 99, g: clamp(p.g / 99 + e.park * .09, 0, 1.15), m: maps[c].stations.length ? p.mt : null, h: clamp(p.hn * .75 + e.home * .11, 0, 1.2), j: clamp(p.jn * .4 + p.sn * .3 + e.job * .16, 0, 1.2), s: clamp(p.sn * .6 + e.shop * .1, 0, 1.2), e: clamp(e.school * .6), q: clamp(1.05 - e.smoke * .17 - (p.f > 88 ? .15 : 0), -.4, 1) }; },
  site(t, i, c = this.S.city, skip) {
    const m = maps[c], C = CITY[c]; if (!m) return { k: 1, o: [] }; const p = m.plots[i], d = BLD[t], K = d.kind, e = this.scene(p, c, skip), v = this.values(p, e, c), o = [], add = (n, x) => { if (Math.abs(x) >= .005) o.push([n, x]); }, twins = e.l.filter((x) => x.t === t), cap = (x, a) => Math.min(a, x);
    if (C.good.includes(t)) add(`${C.city} is known for this`, .12);
    if (K === 'shop' || K === 'rest') { const b = skip != null ? this.S.b.find((x) => x.id === skip) : null; for (const [n, x] of this.drawTo(t, i, c, b).o) add(n, x); if (K === 'rest') add('Offices nearby', cap(v.j * .12 - .03, .1)); add('Shoppers in this city', C.foot - 1); add('Smoke nearby', -Math.min(.15, e.smoke * .02)); }
    else if (FIELD.includes(t)) { add('Soil', (p.s / 99 - .5) * .5); add('Smoke nearby', -Math.min(.14, e.smoke * .02)); }
    else if (t === 'dairy' || t === 'solar') { add('Open, green land', (v.g - .5) * .24); }
    else if (K === 'make') { add('Road access', (v.a - .5) * (PIT.includes(t) ? .12 : .26)); if (p.zn === 2) add('Industrial land', .04); if (p.zn === 1) add('Lorries on a quiet street', -.07); const L = links(t), n = new Set(e.l.filter((x) => L.has(x.t) && x.on).map((x) => x.t)).size; add('Suppliers and buyers next door', Math.min(.12, n * .03)); }
    else if (K === 'lab') { if (v.m != null) add('Metro for the staff', v.m * .1 - .03); add('Pleasant surroundings', (v.g - .5) * .1); }
    else if (K === 'office') add('Road access', (v.a - .5) * .1);
    else if (K === 'rent') for (const k in d.rent.want) { const x = v[k], n = d.rent.want[k]; if (x != null) add({ f: 'Footfall', a: 'Main roads', g: 'Greenery', m: 'Metro station', h: 'Homes nearby', j: 'Offices nearby', s: 'Shops nearby', e: 'School nearby', q: x < .55 ? 'Smoke and noise' : 'Peace and quiet' }[k], k === 'e' ? n * x : (x - .5) * 2 * n); }
    if (K === 'rent') { const a = twins.reduce((s, x) => s + x.w * .03, 0); add('Same kind nearby', -Math.min(.12, a)); }
    o.sort((a, b) => Math.abs(b[1]) - Math.abs(a[1])); return { k: clamp(1 + o.reduce((a, x) => a + x[1], 0), .5, 1.75), o };
  },
  // people need a few days to change their habits, so a shop's pull moves towards its new level instead of jumping
  resite(c) { for (const b of this.S.b) if ((!c || b.c === c) && maps[b.c]) { const k = Math.round(this.site(b.t, b.s, b.c, b.id).k * 1000) / 1000; if (isShop(b.t) && b.kt != null) b.kt = k; else { b.k = k; if (isShop(b.t)) b.kt = k; } } },
  settleShops() { for (const b of this.S.b) if (b.kt != null) b.k = Math.round((b.k + (b.kt - b.k) * .3) * 1000) / 1000; },
  allowed(t, p) { return heavy(t) && p.zn < 2 ? `The city will not allow a ${lname(t)} here. Try industrial or open land.` : null; },
  // free plots ranked for one kind of building: what the place adds in a month, less what the land costs
  spots(t, n = 3, c = this.S.city) { const out = [], b = this.base(t); for (const p of maps[c].plots) { const mine = this.S.cities[c].land[p.i] != null; if ((this.taken(p.i, c) && !mine) || (mine && this.on(p.i, c)) || this.allowed(t, p)) continue; const k = this.site(t, p.i, c).k, v = mine ? 0 : this.landPrice(p.i, c); out.push({ i: p.i, k, v, s: k * b * 3 - v * .5 }); } return out.sort((a, b2) => b2.s - a.s).slice(0, n); },
  // ---------- tenants
  season(t, h = this.S.h) { const s = BLD[t].rent.season; return s ? s[dateOf(h).m] : 1; },
  fairRent(b) { const S = this.S, d = BLD[b.t].rent, ph = { r: .93, n: 1, b: 1.07 }[S.phase]; return d.rent * CITY[b.c].rent * (b.k || 1) * this.season(b.t) * (d.calm ? 1 : Math.pow(ph, d.swing || 1)) * this.w.mod(S, 'r:' + b.t) * this.w.mod(S, 'rent') * (.7 + .3 * b.v.cd); },
  full(b, r) { return clamp(1.33 - .42 * Math.pow(r / this.fairRent(b), 2.3), .03, .99); },
  bestRent(b) { const f = this.fairRent(b); let p = f, v = 0; for (let i = 0; i <= 40; i++) { const r = f * (.6 + i * .025), x = r * this.full(b, r); if (x > v) { v = x; p = r; } } return p < 1000 ? Math.round(p) : Math.round(p / 10) * 10; },
  rentDay(b, r = b.v.r, oc = b.v.oc) { return this.units(b) * oc * r; },
  units(b) { return BLD[b.t].rent.units * b.l; },
  upkeep(b) { const d = BLD[b.t].rent; return this.units(b) * d.rent * CITY[b.c].rent * d.up * (b.v.care ? 1.1 : 1) * (1 + this.admin() * .5); },
  newRent(b) { b.v = { r: 0, oc: .15, cd: 1, acc: 0, auto: 0, care: 0 }; b.v.r = this.bestRent(b); },
  rentHour(b, hh) { const S = this.S, v = b.v; if (b.up > S.h) return; const T = this.full(b, v.r); v.oc = clamp(v.oc + (T - v.oc) * (T > v.oc ? .018 : .03), 0, 1); v.cd = clamp(v.care ? v.cd + .003 : v.cd - .00016 * (.6 + .6 * v.oc), .3, 1); v.acc += this.units(b) * v.oc * v.r / 24; if (hh !== 8) return; const g = v.acc, u = this.upkeep(b) + (v.auto ? g * .04 : 0), n = lname(b.t); v.acc = 0; this.pay(g, 'rent', `Rent: ${n}`); this.pay(-u, 'upk', 'Property upkeep'); this.tally(b, g - u); S.st.rent = (S.st.rent || 0) + g; S.st.rev += g; this.emit('rent', { b: b.id, v: g }); if (v.auto) v.r = this.bestRent(b); if (v.cd < .62 && !v.care && !v.nag) { v.nag = 1; this.notify(`Tenants of your ${n} want repairs.`, 'bld', 1); } },
  rentRoll() { return this.S.b.reduce((a, b) => a + (b.v && b.up <= this.S.h ? this.units(b) * b.v.oc * b.v.r : 0), 0); },
  repairCost(b) { return Math.round(this.base(b.t) * b.l * (1 - b.v.cd) * .45); },
  repair(b) { const c = this.repairCost(b); if (c < 1) return { ok: false, m: 'It is in perfect order.' }; if (this.S.cash < c) return { ok: false, m: `Repairs cost ${this.rs(c)}.` }; this.pay(-c, 'upk', 'Property repairs'); this.tally(b, -c); b.v.cd = 1; b.v.nag = 0; return { ok: true, m: 'Fresh paint, new pipes. Tenants will pay more now.' }; },
  // what a new one would earn in a day once it has filled up
  rentPlan(t, i, c = this.S.city, k) { const b = { t, l: 1, c, k: k || this.site(t, i, c).k, v: { cd: 1 } }, r = this.bestRent(b), g = this.units(b) * r * this.full(b, r); return { r, k: b.k, g, oc: this.full(b, r), net: g - this.upkeep(b) }; },
  // ---------- opening in a city, and who is there already
  enter(id) {
    const S = this.S, m = maps[id], R = rng((S.seed ^ [...id].reduce((a, c) => Math.imul(a, 31) + c.charCodeAt(0) | 0, 7)) >>> 0), t = S.cities[id] = { li: 1, h: S.h, riv: {}, land: {}, sig: 1, eye: null, loc: [] }, C = S.W.c, shuf = (l) => { for (let i = l.length - 1; i > 0; i--) { const k = R.int(0, i); [l[i], l[k]] = [l[k], l[i]]; } return l; };
    const all = shuf(C.map((_, i) => i)); t.loc = all.filter((i) => C[i].b.some(([x]) => !PIT.includes(x))).slice(0, 40); t.dev = all.filter((i) => C[i].th.some((x) => x === 'contract' || x === 'home')).slice(0, 7); const [a, b] = m.start.map((i) => m.plots[i]), cx = (a.x + b.x) / 2, cz = (a.z + b.z) / 2, safe = new Set(m.near(cx, cz, 16).slice(0, 26).map((q) => q[0].i)); let n = Math.round(m.plots.length * .4); for (const p of shuf(m.plots.slice())) { if (!n) break; if (safe.has(p.i)) continue; const e = this.newcomer(p, t, R); if (e) { t.riv[p.i] = e; n--; } } return t;
  },
  newcomer(p, t, R) { const C = this.S.W.c, l = []; if (p.zn === 1 ? R() < .72 : p.zn === 0 && R() < .3) return [R.pick(t.dev), R.pick(p.zn ? ['flats', 'flats', 'pg', 'pg', 'villas', 'school', 'tower', 'hospital'] : ['market', 'offices', 'hotel', 'cinema', 'parking', 'market', 'mallr']), R.int(1, 4)]; for (const i of t.loc) for (const [x, n] of C[i].b) if (!PIT.includes(x) && x !== 'power' && x !== 'refinery' && zonesFor(x)[0] === p.zn || (p.zn === 1 && ['kirana', 'chemist', 'sweet'].includes(x))) l.push([i, x, Math.max(1, Math.min(8, Math.round(Math.sqrt(n))))]); return l.length ? R.pick(l) : null; },
  branchCost() { const n = Object.keys(this.S.cities).length; return 400000 * n * n; }, branchLevel() { return 6 + 4 * Object.keys(this.S.cities).length; },
  branch(id) { const S = this.S, v = this.branchCost(); if (S.cities[id]) return { ok: false, m: 'You already work here.' }; if (S.l < this.branchLevel()) return { ok: false, m: `Your next city opens at level ${this.branchLevel()}.` }; if (S.cash < v) return { ok: false, m: `Registering in a new city costs ${this.rs(v)}.` }; this.pay(-v, 'oth', `Office in ${CITY[id].city}`); this.enter(id); S.city = id; this.say(`${S.name} opens in ${CITY[id].city}`, `The new office is in ${CITY[id].area}.`, 'Company'); this.xp(60); return { ok: true, m: `Welcome to ${CITY[id].city}.` }; },
  here(c = this.S.city) { const t = this.S.cities[c]; return { own: this.S.b.filter((b) => b.c === c), land: new Set(this.empty(c)), riv: t.riv, sig: c + t.sig }; },
  // ---------- a day on the land market
  landDay() {
    const S = this.S, R = this.R; for (const id in S.cities) { const t = S.cities[id], m = maps[id]; t.li = clamp(t.li * Math.exp((R() + R() - 1) * .022 + .0022 + { r: -.006, n: 0, b: .006 }[S.phase] - this.loan() * .0012) * Math.pow(this.w.mod(S, 'land'), .03), .55, 4); if (!m) continue; const n = Object.keys(t.riv).length, max = m.plots.length * .62, C = S.W.c, free = m.plots.filter((p) => !this.taken(p.i, id)), mine = S.b.filter((b) => b.c === id).map((b) => m.plots[b.s]), beside = (p) => mine.some((q) => Math.hypot(q.x - p.x, q.z - p.z) < 5.5), an = (x) => `${/^[aeiou]/i.test(BLD[x].n) ? 'an' : 'a'} ${lname(x)}`;
      if (t.eye && S.h >= t.eye.z) { const e = t.eye; t.eye = null; if (!this.taken(e.i, id)) { t.riv[e.i] = [e.ci, e.t, 1]; t.sig++; this.notify(`${e.who} bought the plot next to you in ${m.plots[e.i].area} and will build ${an(e.t)}.`, 'map', 1); } }
      if (n < max && R() < .55 && free.length) { const p = R.pick(free), e = !beside(p) && this.newcomer(p, t, R); if (e) { t.riv[p.i] = e; e[2] = 1; t.sig++; if (R() < .4) this.say(`${C[e[0]].n} builds ${an(e[1])} ${p.road ? `on ${p.road}` : `in ${p.area}`}`, `${CITY[id].city} now has ${n + 1} rival buildings.`, 'Land'); } }
      if (!t.eye && S.st.days > 3 && R() < .22) { const l = free.filter(beside); if (l.length) { const p = R.pick(l), e = this.newcomer(p, t, R); if (e) { t.eye = { i: p.i, ci: e[0], who: C[e[0]].n, t: e[1], z: S.h + 30 }; this.notify(`${t.eye.who} wants the plot next to you in ${p.area}. They sign in 30 hours.`, 'map', 1); } } }
      if (R() < .14) { const l = Object.keys(t.riv); if (l.length > 40) { const i = R.pick(l), e = t.riv[i]; delete t.riv[i]; t.sig++; if (R() < .3) this.say(`${C[e[0]].n} leaves ${m.plots[i].road || m.plots[i].area}`, `Its ${lname(e[1])} is gone and the plot is for sale.`, 'Land'); } } if (R() < .3) { const i = R.pick(Object.keys(t.riv)); if (t.riv[i][2] < 9) { t.riv[i][2]++; t.sig++; } } this.rivalsDay(id); } this.habits(); this.resite(); this.settleShops();
  },
  // buying a rival out: building, land and all
  buyoutPrice(i, c = this.S.city) { const e = this.S.cities[c].riv[i]; return nice((this.base(e[1]) * e[2] * 1.45 + this.landPrice(i, c) * 1.7) * (1.25 - this.trustOf(this.S.W.c[e[0]].n) * .003 - this.stake(this.S.W.c[e[0]].n) * .004)); },
  buyout(i, c = this.S.city) { const S = this.S, t = S.cities[c], e = t.riv[i]; if (!e) return { ok: false }; const d = BLD[e[1]], v = this.buyoutPrice(i, c), rent = isRent(e[1]); if (S.l < 7) return { ok: false, m: 'Takeovers open at level 7.' }; if (S.l < d.lvl) return { ok: false, m: `You can run ${/^[aeiou]/i.test(d.n) ? 'an' : 'a'} ${d.n.toLowerCase()} from level ${d.lvl}.` }; if (this.busy(d.kind === 'rent' ? 'rent' : '') >= this.room(e[1])) return { ok: false, m: 'You have no room for another building at your level.' }; if (S.cash < v) return { ok: false, m: `They want ${this.rs(v)}.` }; const who = S.W.c[e[0]].n, lv = Math.min(this.landPrice(i, c), v); this.pay(-v, null, `Bought out ${who}`, 'inv'); delete t.riv[i]; t.land[i] = lv; t.sig++; const b = this.put(e[1], i, c, e[2], 2); this.cost('constr', v - lv - this.base(e[1]) * e[2]); this.trustUp(who, 3); S.st.raid = (S.st.raid || 0) + 1; if (rent) b.v.oc = .7; this.resite(c); return { ok: true, b, m: `${who} hands over the keys.` }; },
  // ---------- an older company, from before the maps, moves in: every building gets the best plot near the start
  settle(id) { const S = this.S, m = maps[id]; S.cities = {}; S.city = id; const t = this.enter(id), [a, b] = m.start.map((i) => m.plots[i]), cx = (a.x + b.x) / 2, cz = (a.z + b.z) / 2, used = new Set(), l = S.b.slice().sort((x, y) => (y.t === 'farm') - (x.t === 'farm') || (y.t === 'kirana') - (x.t === 'kirana')); for (const x of l) { x.c = id; let p = null; if (x.t === 'farm' && !used.has(m.start[0])) p = a; else if (x.t === 'kirana' && !used.has(m.start[1])) p = b; else { let s = -1e9; for (const [q, d] of m.near(cx, cz, 60)) { if (used.has(q.i) || this.allowed(x.t, q)) continue; const z = zonesFor(x.t).indexOf(q.zn), v = this.site(x.t, q.i, id).k * 2 - d / 26 + (z < 0 ? -.4 : .3 - z * .1); if (v > s) { s = v; p = q; } } } used.add(p.i); x.s = p.i; delete t.riv[p.i]; t.land[p.i] = 0; } t.sig++; this.resite(); },
};
export { WANT };
