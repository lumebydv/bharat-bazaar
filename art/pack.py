# Puts the photographs together as the small files the game loads: public/art/*.webp. Colour in one picture, every kind of light and cover in a grey one.
import os, glob, numpy as np; from PIL import Image
HERE = os.path.dirname(os.path.abspath(__file__)); OUT = os.path.join(HERE, 'out', ''); TO = os.path.join(HERE, '..', 'public', 'art', ''); os.makedirs(TO, exist_ok=True); P = 128
enc = lambda a: (np.clip(a, 0, 1) ** (1 / 2.2) * 255 + .5).astype(np.uint8)   # colours as the eye steps them
lin = lambda a, k=1.: (np.sqrt(np.clip(a * k, 0, 1)) * 255 + .5).astype(np.uint8)   # light, stored as its root
rng = np.random.default_rng(5)
def noise(n, beta, lo=1, hi=1e9, ax=(1, 1), seed=0):   # seamless clouds of any grain
    r = np.random.default_rng(seed); f = np.hypot(np.fft.fftfreq(n)[:, None] * n * ax[0], np.fft.fftfreq(n)[None] * n * ax[1]); f[0, 0] = 1; s = np.fft.fft2(r.normal(size=(n, n))) * f ** (-beta) * (f >= lo) * (f <= hi); s[0, 0] = 0; a = np.real(np.fft.ifft2(s)); return a / a.std()
def fronts():
    N = 36; G = 6; col = np.zeros((G * P, G * P, 3), np.uint8); ch = ['tint', 'L', 'R', 'T', 'F', 'sky', 'glass', 'light', 'sign']; grey = np.zeros((3 * G * P, 3 * G * P), np.uint8)
    for n in range(N):
        d = np.load(OUT + f'bay{n:02d}.npz'); k = d['kind']; a = d['albedo'].copy(); t, g, l = k[:, :, 0], k[:, :, 1], k[:, :, 2]
        # weather: rain runs down from sills and ledges, dust gathers low, plaster is never one colour
        run = noise(P, .9, 2, 60, (1, .12), n + 1); dark = np.clip(run - .6, 0, 2) * .055; edge = np.clip(d['sky'][:-1] - d['sky'][1:], 0, 1); drip = np.zeros((P, P))
        for y in range(1, P): drip[y] = np.maximum(drip[y - 1] * .965, (np.pad(edge, ((1, 0), (0, 0)))[y] > .05) * (.6 + .4 * run[y].clip(-1, 1)))
        stain = 1 - dark - .20 * drip * (run > -.2) - .05 * noise(P, 1.4, 1, 40, seed=n + 90).clip(-1.5, 1.5); a *= (1 + t[..., None] * (stain[..., None] - 1))
        y, x = divmod(n, G); col[y * P:(y + 1) * P, x * P:(x + 1) * P] = enc(a / np.where(t[..., None] > .5, .82, 1.))
        for i, c in enumerate(ch): v = {'tint': t, 'glass': g, 'light': l, 'sign': d['sign']}.get(c); v = d[c] / 1.6 if v is None else v; Y, X = divmod(i, 3); grey[(Y * G + y) * P:(Y * G + y + 1) * P, (X * G + x) * P:(X * G + x + 1) * P] = lin(v)
    Image.fromarray(col).save(TO + 'front_c.webp', quality=90, method=6); Image.fromarray(grey).save(TO + 'front_d.webp', quality=86, method=6)
def spread(c, a, n=24):   # colour runs on past the edge, so far-off leaves do not get dark rims
    for _ in range(n):
        s = sum(np.roll(c * (a > 0)[..., None], q, (0, 1)) for q in ((1, 0), (-1, 0), (0, 1), (0, -1))); m = sum(np.roll((a > 0) * 1., q, (0, 1)) for q in ((1, 0), (-1, 0), (0, 1), (0, -1))); f = (a <= 0) & (m > 0); c = np.where(f[..., None], s / np.maximum(m, 1)[..., None], c); a = np.where(f, 1e-6, a)
    return c
def trees():
    K = ['neem', 'mango', 'peepal', 'ashoka', 'gulmohar', 'eucalyptus', 'coconut', 'date', 'amaltas', 'bush', 'wheat', 'greens', 'cane', 'tea', 'marigold']; col = np.zeros((3 * P, len(K) * P, 3), np.uint8); ch = ['a', 'sky', 'L', 'R', 'T', 'F', 'B']; grey = np.zeros((len(ch) * 3 * P, len(K) * P), np.uint8); info = []
    for x, k in enumerate(K):
        d = np.load(OUT + f'tree_{k}.npz'); info.append([k, round(float(d['h']), 2), round(float(d['wide']), 2)])
        for q in range(3):
            A = d[f'albedo{q}']; a = A[:, :, 3]; un = lambda v: spread((v if v.ndim == 3 else v[..., None]) / np.maximum(a, .02)[..., None] * (a > .02)[..., None], np.where(a > .02, a, 0)); col[q * P:(q + 1) * P, x * P:(x + 1) * P] = enc(un(A[:, :, :3]))
            for i, c in enumerate(ch): v = a if c == 'a' else un(d[f'{c}{q}'])[:, :, 0] * (1 if c == 'sky' else 1.4); grey[(i * 3 + q) * P:(i * 3 + q + 1) * P, x * P:(x + 1) * P] = lin(v)
    Image.fromarray(col).save(TO + 'tree_c.webp', quality=90, method=6); Image.fromarray(grey).save(TO + 'tree_d.webp', quality=86, method=6); print('trees', info)
def cells(n, k, seed):   # distance to the nearest and second nearest of k points, seamless: cracks run where they are equal
    r = np.random.default_rng(seed); p = r.random((k, 2)) * n; y, x = np.mgrid[0:n, 0:n]; d = np.full((n, n, k), 0.)
    for i, (a, b) in enumerate(p): dx, dy = np.abs(x - a), np.abs(y - b); d[:, :, i] = np.hypot(np.minimum(dx, n - dx), np.minimum(dy, n - dy))
    d.sort(-1); return d[:, :, 0], d[:, :, 1]
def grounds():   # 256 points across 21 metres
    n = 256; G = 4; y, x = np.mgrid[0:n, 0:n]; m = n / 21.; N = lambda *a, **k: noise(n, *a, **k); C = lambda *c: np.array(c)[None, None] * np.ones((n, n, 1)); mul = lambda c, f: c * f[..., None]; mix = lambda a, b, t: a + (b - a) * np.clip(t, 0, 1)[..., None]; L = [None] * 16; st = lambda a, b, v: np.clip((v - a) / (b - a), 0, 1) ** 2 * (3 - 2 * np.clip((v - a) / (b - a), 0, 1))
    fine, mid, big = N(.2, 30, seed=1), N(1., 4, 60, seed=2), N(1.6, 1, 12, seed=3); q0, q1 = cells(n, 22, 4); crack = np.exp(-((q1 - q0) / 1.1) ** 2) * st(-.1, .9, N(1.5, 1, 10, seed=5)); p0 = np.zeros((n, n)); r = np.random.default_rng(6)
    for _ in range(9): a, b, w, h = r.integers(0, n), r.integers(0, n), r.integers(14, 60), r.integers(10, 34); p0[np.ix_((np.arange(b, b + h)) % n, (np.arange(a, a + w)) % n)] = r.uniform(-.24, .10)
    L[0] = mix(mul(C(.092, .090, .088), 1 + .10 * fine + .07 * mid + .10 * big + p0), C(.025, .025, .026), crack * .8)                                          # tar, mended and cracked
    j = ((x % 42) < 1.2) | ((y % 85) < 1.2); L[1] = mix(mul(C(.24, .235, .22), 1 + .07 * fine + .07 * mid + .09 * big), C(.07, .068, .064), j * .8 + crack * .4)     # a concrete road with joints
    a, b = x + (y // 8 % 2) * 8, y; j = ((a % 16) < 1) | ((b % 8) < 1); h = np.random.default_rng(8).random((64, 64))[(b // 8).astype(int) % 32, (a // 16).astype(int) % 16]; L[2] = mix(mul(mix(C(.30, .20, .15), C(.30, .28, .25), st(.35, .6, h)), 1 + .3 * (h - .5) + .05 * fine + .09 * big), C(.10, .085, .07), j * .7)   # paving blocks
    L[3] = mul(mix(C(.075, .125, .028), C(.135, .160, .045), st(-1, 1.6, big + .5 * mid)), 1 + .20 * fine + .13 * mid); L[3] = mix(L[3], C(.24, .19, .12), st(1.35, 2.3, big + .35 * mid + .2 * fine) * .8)     # a park lawn, worn in places
    dry = C(.30, .235, .150); L[4] = mul(mix(dry, C(.13, .145, .048), st(-.1, 1.3, big * .8 + mid * .7 + fine * .35)), 1 + .09 * fine + .07 * mid)       # empty land: dust and tufts
    rut = np.exp(-(((x + 10 * np.sin(y / n * 6.283)) % 128 - 40) / 5) ** 2) + np.exp(-(((x + 10 * np.sin(y / n * 6.283)) % 128 - 62) / 5) ** 2); L[5] = mul(C(.31, .235, .155), 1 + .07 * fine + .08 * mid + .09 * big - .16 * rut)     # bare soil with wheel tracks
    L[6] = mul(C(.50, .42, .29), 1 + .05 * fine + .05 * mid + .05 * np.sin((y + 5 * big) / 5.))                                                                                                                                      # sand
    row = .5 + .5 * np.sin(x / n * 6.2832 * 21); L[7] = mul(mix(C(.17, .12, .07), C(.085, .150, .030), st(.25, .7, row + .16 * fine + .12 * mid)), 1 + .10 * fine + .10 * big)                                       # crops in rows
    j = ((x % 32) < 1) | ((y % 32) < 1); h = np.random.default_rng(9).random((8, 8))[(y // 32), (x // 32)]; L[8] = mix(mul(C(.36, .335, .29), 1 + .12 * (h - .5) + .04 * fine + .09 * big), C(.15, .135, .11), j * .7)                    # stone slabs
    seam = np.exp(-(((x % 85) - 42) / 1.4) ** 2) + np.exp(-(((y % 128) - 64) / 1.4) ** 2); pud = st(.7, 1.4, big + .25 * mid); L[9] = mul(mix(C(.34, .32, .285), C(.20, .19, .17), pud * .8), 1 + .06 * fine + .11 * mid - .25 * seam * .8)                  # a concrete roof: tar seams, dried puddles
    L[10] = mul(mix(C(.56, .55, .52), C(.36, .34, .30), pud * .7 + .25 * st(0, 1.6, mid)), 1 + .04 * fine - .12 * seam)                                                                                       # whitewashed roof
    j = ((x % 6) < 1) | ((y % 6) < 1); L[11] = mix(mul(C(.33, .145, .085), 1 + .10 * fine + .12 * mid + .10 * big), C(.20, .10, .07), j * .5)                                                                      # red terrace tiles
    w = .5 + .5 * np.sin(x * 6.2832 * 48 / n); h = (y % 8) / 8.; L[12] = mul(C(.36, .13, .068), (.62 + .5 * w) * (.72 + .4 * h) * (1 + .12 * fine + .15 * mid + .08 * big))                                          # clay pantiles
    w = .5 + .5 * np.sin(x * 6.2832 * 64 / n); L[13] = mul(mix(C(.42, .43, .43), C(.30, .17, .09), st(.8, 2.2, big + .5 * mid)), (.72 + .42 * w) * (1 + .05 * fine + .05 * mid))                              # ribbed sheet, rusting
    L[14] = mul(C(.21, .185, .16), 1 + .30 * fine + .10 * mid)                                                                                                                                              # railway stones
    L[15] = mix(mul(C(.27, .255, .225), 1 + .06 * fine + .11 * mid + .12 * big), C(.06, .055, .05), st(1.2, 2.4, N(1.2, 3, 24, seed=11)) * .7 + crack * .3)                                              # a works yard with oil on it
    o = np.zeros((G * n, G * n, 3), np.uint8)
    for i, c in enumerate(L): Y, X = divmod(i, G); o[Y * n:(Y + 1) * n, X * n:(X + 1) * n] = enc(c)
    Image.fromarray(o).save(TO + 'ground.webp', quality=88, method=6)
    g = np.stack([noise(256, 1.55, 1, 90, seed=21), noise(256, .9, 6, 128, seed=22), noise(256, 1.9, 1, 20, seed=23)], -1); Image.fromarray((np.clip(.5 + g * .17, 0, 1) * 255).astype(np.uint8)).save(TO + 'noise.webp', quality=92, method=6)
if __name__ == '__main__': fronts(); trees(); grounds(); [print(f, os.path.getsize(f) // 1024, 'KB') for f in sorted(glob.glob(TO + '*'))]
