// The walkthrough: a light on the thing to tap, one sentence about it, and the game waits until you have done it.
import { $, clamp } from './core.js';
import { ZONES, CITY } from './cities.js';
import { BLD } from './data.js';
import { I } from './parts.js';

const q = (s) => document.querySelector(s), key = `<div class="zk">${ZONES.map((z) => `<span><i style="background:${z[2]}"></i>${z[0]}</span>`).join('')}</div>`;
const own = (E, t) => E.S.b.find((b) => b.t === t && b.c === E.S.city), on = (E, t) => E.ui.p === 'bld' && own(E, t) && E.ui.bid === own(E, t).id;
const HAND = '<svg class="hands" viewBox="0 0 230 64" aria-hidden="true"><g class="h1"><circle cx="38" cy="32" r="9"/><path d="M12 32h13M51 32h13M17 27l-5 5 5 5M59 27l5 5-5 5"/></g><g class="h2"><circle cx="104" cy="42" r="8"/><circle cx="126" cy="22" r="8"/><path d="M96 50l-8 8M88 50v8h8M134 14l8-8M142 14V6h-8"/></g><g class="h3"><circle cx="180" cy="36" r="8"/><circle cx="208" cy="36" r="8"/><path d="M178 17a22 22 0 0 1 32 0M210 10v8h-8"/></g></svg><div class="hk"><span>drag to move</span><span>pinch to zoom</span><span>twist to turn</span></div>';
const TOURS = {
  first: (E) => [
    { t: `This is ${CITY[E.S.city].area}, ${CITY[E.S.city].city}`, b: `The roads and blocks are the real ones. The two plots with a red edge are yours: a farm and a kirana store.${HAND}`, next: 'Show me around', act: () => E.home(0) },
    { plot: () => own(E, 'farm').s, b: 'Start with the farm. Tap it.', wait: () => on(E, 'farm'), act: () => { E.ui.close(); E.town.fly(...at(E, own(E, 'farm')), 20, .5); } },
    { el: () => q('#page .tl'), b: 'Everything this field can grow. The green figure is the profit in one hour at today’s prices, and the best crop is already chosen.', next: 'Next' },
    { el: () => q('#page .ft .btn'), b: 'Seeds and wages are paid now. The harvest goes to your stock when time is up. Start it.', wait: () => own(E, 'farm').job },
    { el: () => $('spd'), b: 'Time only moves when you let it. Tap the double arrow to hurry it along.', wait: () => E.speed >= 2, act: () => { E.ui.close(); E.setSpeed(1); E.ui.clock(); }, next: 'Leave it slow' },
    { plot: () => own(E, 'kirana').s, b: 'While the crop grows, open the shop. There is atta in your stock already. Tap the kirana.', wait: () => on(E, 'kirana'), act: () => { E.ui.close(); E.town.fly(...at(E, own(E, 'kirana')), 20, .5); } },
    { el: () => q('#page svg.cv') && q('#page svg.cv').parentNode, b: 'This hill is the heart of the game: your profit at every price. Too cheap and you give money away. Too dear and nobody comes. The slider sits at the top of the hill.', next: 'I see', act: () => { E.setSpeed(0); E.ui.clock(); const c = q('#page svg.cv'); if (c) c.scrollIntoView({ block: 'center' }); } },
    { el: () => q('#page .ft .btn'), b: 'Open the counter.', wait: () => own(E, 'kirana').job },
    { el: () => $('co'), b: 'Money comes in with every sale. Tap here for your accounts whenever you want to know where it went.', next: 'Next', act: () => { E.ui.close(); E.setSpeed(2); E.ui.clock(); E.home(0); } },
    { el: () => q('#mc .bb'), b: 'Two buildings will not make you rich. Tap Build.', wait: () => E.ui.p === 'new' || E.ui.p === 'spots', act: () => { E.ui.close(); E.setSpeed(0); E.ui.clock(); } },
    { el: () => q('#page .bd'), b: 'Each one shows what it earns in a day. Your farm grows wheat, so a grain mill next door would do nicely. Choose any you like.', wait: () => E.ui.p === 'spots' },
    { el: () => q('#page .sp1'), b: 'On the map, dark blue plots suit this building best. They are ranked here, and the bars below say why: soil, footfall, roads, neighbours.', next: 'Next' },
    { el: () => q('#page .ft .btn'), b: 'The price includes the land. Build now, or do it later when you have looked around.', wait: () => E.S.st.built > 0, next: 'Later' },
    { el: () => $('goal'), b: 'Lost? This card always has the next thing to do. Tap it and it takes you there.', next: 'Next', act: () => { E.ui.close(); E.home(0); } },
    { t: 'That is the whole game', b: 'Make, sell, build, and do it better than ninety rivals. Prices move, seasons turn, and the good corners get taken. The Guide has pictures of how it all fits together.', next: 'Start playing', alt: ['Open the guide', () => { E.ui.f.gt = 'start'; E.ui.go('guide'); }], act: () => { E.setSpeed(1); E.ui.clock(); } },
  ],
  four: (E) => { const g = E.g, shop = E.S.b.find((b) => b.c === E.S.city && ['shop', 'rest'].includes(BLD[b.t].kind)), page = (n, o, set = {}) => () => { Object.assign(E.ui.f, set); if (E.ui.p !== n) E.ui.go(n, o || {}); else E.ui.draw(); }, L = [
    { t: 'The city now thinks', b: 'People choose where to shop. Rivals plan ahead. The economy runs itself. Here is where to see it.', next: 'Show me', act: () => { E.ui.close(); E.home(0); } },
    { el: () => q('#mc [data-a=layers]'), b: 'People on their way to work and to the shops fill real roads. Choose People on the move here to see where they go. Zoom in close and you can tap someone.', next: 'Next' }];
    if (shop) L.push({ el: () => q('#page .why'), b: 'Every shop has a Customers page. The bars say what brings people in and what keeps them away. The map shows where they live.', next: 'Next', act: () => { E.ui.trail = []; E.ui.act('bld', { k: shop.id }); setTimeout(() => { E.ui.f.tab = 'folk'; E.ui.draw(); }, 60); } });
    L.push({ el: () => q('#page .ln'), b: 'Five local firms run most shops here. They try moves in their heads before making them, and they learn how you react. Tap one later to see what it is thinking.', next: 'Next', act: () => { E.ui.close(); page('cos', { who: null }, { ct: 'five' })(); } },
      { el: () => q('#page .nums'), b: 'Spending, inflation and the Reserve Bank’s rate, with what is due next. Loans and building cost more when the rate goes up.', next: 'Next', act: () => { E.ui.close(); page('news', null, { nt: 'eco' })(); } },
      { t: 'The strategy room', b: 'Wherever you see “Test it in the strategy room”, the game plays the next two weeks many times over, with and without your plan, and shows you how often it pays.', next: 'Next', act: () => { E.ui.close(); E.home(0); } },
      { el: () => $('gear'), b: 'Volumes, music, graphics and your saved companies are in here.', next: 'Finish' }); return L; },
  new: (E) => [
    { t: `${CITY[E.S.city].city}, for real`, b: `Every road${E.town.city.stations.length ? ', block and metro line' : ' and block'} is where it should be. Red edges mark your plots.${HAND}`, next: 'Next', act: () => { E.ui.close(); E.home(0); } },
    { t: 'Coloured plots are for sale', b: `The colour is the district. Shops want busy streets, factories want big roads, farms want good soil.${key}`, next: 'Next', act: () => { const T = E.town; T.fly(T.x, T.z, 60, .4); } },
    { el: () => q('#mc .bb'), b: 'Tap Build, choose a building, and the map shows the best places for it.', next: 'Next' },
    { el: () => q('#mc [data-a=layers]'), b: 'See the whole city by land price, footfall, soil or road access.', next: 'Next' },
    { el: () => q('#mc .bb'), t: 'Homes, offices, hotels', b: 'There are sixteen new buildings to let, from a PG hostel to an IT park. You set the rent, tenants decide, and the money arrives every morning at eight.', next: 'Next' },
    { plot: () => { const b = E.S.b.find((x) => x.c === E.S.city); return b && b.s; }, b: 'Open any building and look under Place: it lists what helps it and what hurts it there. Neighbours count, yours and your rivals’.', next: 'Next' },
    { el: () => $('city'), b: 'From level 10 you can open in a second city. Thirty are ready, each good at different things.', next: 'Finish' },
  ],
};
const at = (E, b) => { const p = E.town.city.plots[b.s]; return [p.x, p.z]; };

export class Tour {
  constructor(E) {
    this.E = E; this.on = false; const d = this.d = document.createElement('div'); d.id = 'tour'; d.hidden = true; d.innerHTML = '<div class="hole"></div><div class="ring"></div><div class="tc"><div class="tx"></div><div class="tf"><div class="dots"></div><button class="skip" data-t="skip">Skip the tour</button><button class="sm w" data-t="alt"></button><button class="sm" data-t="next"></button></div></div>'; document.body.append(d); [this.hole, this.ring, this.card] = d.children;
    this.card.addEventListener('click', (e) => { const b = e.target.closest('[data-t]'); if (!b) return; E.snd.tap(); if (b.dataset.t === 'skip') this.end(); else if (b.dataset.t === 'alt') { const f = this.s.alt[1]; this.end(); f(); } else this.go(this.i + 1); });
    // while a step waits for one particular tap, the others do nothing
    document.addEventListener('click', (e) => { if (!this.on || this.d.contains(e.target)) return; const s = this.s, el = s.el && s.el(); if (el && s.wait && el.contains(e.target)) return; e.stopPropagation(); e.preventDefault(); this.nudge(); }, true);
  }
  nudge() { this.card.classList.remove('nd2'); void this.card.offsetWidth; this.card.classList.add('nd2'); }
  // a tap on the map counts only if it is on the plot being pointed at
  block() { if (!this.on) return false; const s = this.s; if (s.plot && s.wait) return false; this.nudge(); return true; }
  start(id) { const E = this.E; this.L = TOURS[id](E); this.on = true; this.d.hidden = false; this.was = E.speed; $('card').hidden = true; this.go(0); }
  go(i) { if (i >= this.L.length) { this.end(); return; } this.i = i; const s = this.s = this.L[i]; if (s.act) s.act(); this.at = performance.now(); this.card.querySelector('.tx').innerHTML = `${s.t ? `<h2>${s.t}</h2>` : ''}<p>${s.b}</p>`; const n = this.card.querySelector('[data-t=next]'), a = this.card.querySelector('[data-t=alt]'); n.hidden = !s.next; n.textContent = s.next || ''; n.className = s.wait ? 'sm w' : 'sm'; a.hidden = !s.alt; a.textContent = s.alt ? s.alt[0] : ''; this.card.querySelector('.skip').hidden = i === this.L.length - 1; this.card.querySelector('.dots').innerHTML = this.L.map((_, k) => `<i class="${k === i ? 'on' : k < i ? 'was' : ''}"></i>`).join(''); this.ring.hidden = !s.wait; this.card.style.opacity = 0; this.tick(1); this.E.snd.open(); }
  end() { this.on = false; this.d.hidden = true; const E = this.E; if (!E.speed) { E.setSpeed(1); E.ui.clock(); } if (E.queue.length && $('card').hidden) E.ui.next(); }
  tick(now) {
    if (!this.on) return; const s = this.s, E = this.E; if (s.wait && s.wait() && performance.now() - this.at > 200) { this.go(this.i + 1); return; } const W = innerWidth, H = innerHeight; let r = null;
    if (s.plot) { const i = s.plot(), p = i != null && E.town.city.plots[i]; if (p) { const a = E.town.px(p.x, 0, p.z, W, H), k = clamp(1.95 * H / (2 * E.town.R * .2126), 46, 220); r = [a.x - k, a.y - k * 1.05, k * 2, k * 1.75]; } } else if (s.el) { const e = s.el(); if (e) { const b = e.getBoundingClientRect(); if (b.width) r = [b.left - 7, Math.max(4, b.top - 7), b.width + 14, Math.min(H - 8, b.bottom + 7) - Math.max(4, b.top - 7)]; } }
    const h = this.hole.style, c = this.card, fresh = now === 1; if (r) { h.left = r[0] + 'px'; h.top = r[1] + 'px'; h.width = r[2] + 'px'; h.height = r[3] + 'px'; h.borderRadius = s.plot ? '44%' : Math.min(28, r[3] / 2) + 'px'; } else { h.left = W / 2 + 'px'; h.top = H * 2 + 'px'; h.width = h.height = '0px'; } this.hole.classList.toggle('mv', !s.plot);
    if (s.wait && r) { this.ring.style.left = r[0] + r[2] / 2 + 'px'; this.ring.style.top = r[1] + r[3] / 2 + 'px'; this.ring.hidden = false; } else this.ring.hidden = true;
    const cw = c.offsetWidth, ch = c.offsetHeight; let x = (W - cw) / 2, y = (H - ch) / 2; if (r) { const cx = r[0] + r[2] / 2; if (r[1] + r[3] + ch + 22 < H) { y = r[1] + r[3] + 14; x = cx - cw / 2; } else if (r[1] - ch - 18 > 0) { y = r[1] - ch - 14; x = cx - cw / 2; } else if (r[0] - cw - 20 > 0) { x = r[0] - cw - 14; y = r[1] + r[3] / 2 - ch / 2; } else if (r[0] + r[2] + cw + 20 < W) { x = r[0] + r[2] + 14; y = r[1] + r[3] / 2 - ch / 2; } else { y = r[1] + r[3] / 2 > H / 2 ? 70 : H - ch - 20; } } x = clamp(x, 8, W - cw - 8); y = clamp(y, 8, H - ch - 8); c.style.transform = `translate(${x.toFixed(0)}px,${y.toFixed(0)}px)`; if (!fresh && c.style.opacity !== '1') c.style.opacity = 1;
  }
}
export { I };
