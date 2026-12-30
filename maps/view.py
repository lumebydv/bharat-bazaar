import pickle, sys, math, matplotlib; matplotlib.use('Agg'); import matplotlib.pyplot as plt
from matplotlib.collections import PolyCollection, LineCollection
import numpy as np
from build import polys, lines, CLIP, R, PL
ZC = ['#e0557a', '#4f8fd8', '#8a6fd0', '#5aa845']
def draw(cid, out, win=None, px=1100):
    B, rd, dk, trk, use, water, P, tr, L, rl, bs, stn, rail = pickle.load(open(f'raw/_v_{cid}.pkl', 'rb')); f = plt.figure(figsize=(px / 100, px / 100), dpi=100); a = f.add_axes([0, 0, 1, 1]); a.set_facecolor('#efece4')
    UC = {1: '#c9e3b0', 2: '#b8dca0', 3: '#b2d49a', 4: '#f4efe6', 5: '#f6e9e2', 6: '#e9e4ee', 7: '#f5efd6', 8: '#dfe6cf', 9: '#f3e4b8', 10: '#e3e6b4', 11: '#e4e4e4', 12: '#dcdce0', 13: '#eeeae2', 14: '#cfe3d6'}
    for u, g in use: a.add_collection(PolyCollection([np.array(p.exterior.coords) for p in polys(g.intersection(CLIP))], facecolor=UC[u], lw=0))
    a.add_collection(PolyCollection([np.array(p.exterior.coords) for p in polys(water.intersection(CLIP))], facecolor='#a5d3ee', lw=0)); s = (win or (0, 0, 2 * R))[2]; k = px / s * .72
    for q in sorted(rd, key=lambda q: -q[1]): a.plot(*q[0].xy, color='#ffffff' if q[1] > 2 else '#ffe3a0', lw=q[2] * k, solid_capstyle='round', zorder=2)
    a.add_collection(PolyCollection([np.array(b[0].exterior.coords) for b in B], facecolor='#cfc8ba', edgecolor='#b5ad9c', lw=.3, zorder=3))
    for p, cl, w, l in dk: q = np.array(p); a.plot(q[:, 0], q[:, 1], color='#f0b050', lw=w * k, zorder=4)
    for p, l in trk: a.plot(*l.xy, color='#2050b0', lw=1.6, zorder=6)
    for l, z, n in rail: a.plot(*l.xy, color='#444', lw=.8, zorder=6)
    h = PL / 2
    for i, p in enumerate(P): ca, sa = math.cos(p['a']) * h, math.sin(p['a']) * h; x, y = p['x'], p['y']; a.fill([x - ca + sa, x + ca + sa, x + ca - sa, x - ca - sa], [y - sa - ca, y + sa - ca, y + sa + ca, y - sa + ca], fc=ZC[p['z']], ec='k' if i in bs[1:] else 'w', lw=1.6 if i in bs[1:] else .4, zorder=5)
    a.scatter([t[0] for t in tr], [t[1] for t in tr], s=1.2 * k, c='#6aa84f', zorder=3)
    for t, n, x, y in L: a.text(x, y, n, fontsize=6.5, ha='center', zorder=9, color={'s': '#1040a0', 'a': '#444', 'p': '#1b6b2a', 'w': '#1868a0'}.get(t, '#802040'), weight='bold')
    for cl, n, x, y, an in rl: a.text(x, y, n, fontsize=4.6, ha='center', va='center', rotation=math.degrees(an), zorder=8, color='#555')
    cx, cy, s = win or (0, 0, 2 * R); a.set_xlim(cx - s / 2, cx + s / 2); a.set_ylim(cy - s / 2, cy + s / 2); a.axis('off'); f.savefig(out); plt.close(f)
if __name__ == '__main__':
    w = [float(v) for v in sys.argv[3].split(',')] if len(sys.argv) > 3 else None; draw(sys.argv[1], sys.argv[2], w)
