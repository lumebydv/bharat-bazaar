# Photographs of building fronts, one bay by one floor each, made of real shapes and lit from each side on its own.
# The game's sun then says how much of each picture to take. Needs: pip install bpy numpy pillow.  python facade.py [cell ...]
import os, sys, math, random, numpy as np, bpy, addon_utils
HERE = os.path.dirname(os.path.abspath(__file__)); OUT = os.path.join(HERE, "out", ""); os.makedirs(OUT, exist_ok=True)
addon_utils.enable("cycles", default_set=True); sc = bpy.context.scene
for o in list(bpy.data.objects): bpy.data.objects.remove(o)
W, H, PX, OV = 3.2, 3.15, 128, 2                       # metres in a bay, points in its picture, drawn this much larger
R = random.Random(1); V, F, C, A = [], [], [], []      # points, faces, colour, (plaster, glass, lamp-lit, sign)
PL, GL, LT, SG = (1, 0, 0, 0), (0, 1, 0, 0), (0, 0, 1, 0), (0, 0, 0, 1); NO = (0, 0, 0, 0)
def quad(a, b, c, d, col, k=NO): i = len(V); V.extend([a, b, c, d]); F.append((i, i + 1, i + 2, i + 3)); C.append(col); A.append(k)
def box(x0, x1, y0, y1, z0, z1, col, k=NO):            # y: out of the wall is negative
    p = [(x0, y0, z0), (x1, y0, z0), (x1, y1, z0), (x0, y1, z0), (x0, y0, z1), (x1, y0, z1), (x1, y1, z1), (x0, y1, z1)]
    for f in ((0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7), (4, 5, 6, 7), (3, 2, 1, 0)): quad(*[p[i] for i in f], col, k)
def tube(p, q, r, col, n=6, k=NO):
    p, q = np.array(p, float), np.array(q, float); d = q - p; d /= np.linalg.norm(d); a = np.cross(d, (.31, .9, .17)); a /= np.linalg.norm(a); b = np.cross(d, a); c = [(a * math.cos(2 * math.pi * i / n) + b * math.sin(2 * math.pi * i / n)) * r for i in range(n)]
    for i in range(n): j = (i + 1) % n; quad(tuple(p + c[i]), tuple(p + c[j]), tuple(q + c[j]), tuple(q + c[i]), col, k)
def ball(x, y, z, r, col, n=6, m=4):
    for i in range(n):
        for j in range(m):
            q = [(x + r * math.sin(math.pi * v / m) * math.cos(2 * math.pi * u / n), y + r * math.sin(math.pi * v / m) * math.sin(2 * math.pi * u / n), z + r * math.cos(math.pi * v / m)) for u, v in ((i, j), (i + 1, j), (i + 1, j + 1), (i, j + 1))]; quad(*q, col)
WH, STEEL, DARK, WOOD, CONC = (.80, .78, .74), (.42, .43, .44), (.045, .05, .055), (.17, .085, .04), (.42, .40, .37)
CLOTH = [(.55, .06, .07), (.06, .16, .42), (.80, .78, .74), (.70, .38, .05), (.08, .30, .17), (.50, .10, .28), (.62, .56, .42), (.10, .10, .14)]
LEAF = [(.05, .10, .025), (.07, .14, .03), (.035, .075, .02)]
def wall(x0, x1, z0, z1, deep=.16, back=None):         # a plastered wall with one opening
    box(0, x0, 0, .25, 0, H, WH, PL); box(x1, W, 0, .25, 0, H, WH, PL)
    if z0 > 0: box(x0, x1, 0, .25, 0, z0, WH, PL)
    box(x0, x1, 0, .25, z1, H, WH, PL)
def arch(x0, x1, z0, z1, n=12):                         # the same with a round top
    box(0, x0, 0, .25, 0, H, WH, PL); box(x1, W, 0, .25, 0, H, WH, PL); box(x0, x1, 0, .25, 0, z0, WH, PL); cx, r = (x0 + x1) / 2, (x1 - x0) / 2; zs = z1 - r
    for i in range(n):
        a, b = x0 + (x1 - x0) * i / n, x0 + (x1 - x0) * (i + 1) / n; za, zb = [zs + math.sqrt(max(0, r * r - (q - cx) ** 2)) for q in (a, b)]; quad((a, 0, za), (b, 0, zb), (b, 0, H), (a, 0, H), WH, PL); quad((a, 0, za), (a, .2, za), (b, .2, zb), (b, 0, zb), WH, PL)
def glass(x0, x1, z0, z1, y=.12): quad((x0, y, z0), (x1, y, z0), (x1, y, z1), (x0, y, z1), (.05, .065, .075), GL)
def frame(x0, x1, z0, z1, col, n=2, m=1, y=.07, t=.045):
    for x in np.linspace(x0, x1, n + 1): x = min(max(x, x0 + t / 2), x1 - t / 2); box(x - t / 2, x + t / 2, y, y + .06, z0, z1, col)
    for z in np.linspace(z0, z1, m + 1): z = min(max(z, z0 + t / 2), z1 - t / 2); box(x0, x1, y, y + .06, z - t / 2, z + t / 2, col)
def grill(x0, x1, z0, z1, y=.02, gap=.13, col=(.10, .10, .11)):
    for z in np.arange(z0 + gap / 2, z1, gap): box(x0, x1, y - .008, y + .008, z - .008, z + .008, col)
    for x in np.arange(x0 + gap, x1, gap * 2.4): box(x - .008, x + .008, y - .008, y + .008, z0, z1, col)
def chajja(x0, x1, z, d=.55): quad((x0, 0, z + .09), (x1, 0, z + .09), (x1, -d, z + .04), (x0, -d, z + .04), CONC, PL); box(x0, x1, -d, 0, z, z + .045, CONC, PL)
def ac(x, z, y=-.02): box(x, x + .82, y - .30, y, z, z + .56, (.72, .71, .67)); [box(x + .06 + .07 * i, x + .085 + .07 * i, y - .315, y - .30, z + .07, z + .49, (.10, .10, .10)) for i in range(7)]; box(x + .1, x + .14, y - .3, y + .02, z - .07, z, STEEL); box(x + .68, x + .72, y - .3, y + .02, z - .07, z, STEEL); tube((x + .8, y - .05, z + .3), (x + .92, y - .03, z + 1.1), .018, (.6, .6, .56))
def curtain(x0, x1, z0, z1, col, y=.17):
    n = 10
    for i in range(n): a, b = x0 + (x1 - x0) * i / n, x0 + (x1 - x0) * (i + 1) / n; q = .03 * (i % 2); quad((a, y + q, z0), (b, y + .03 - q, z0), (b, y + .03 - q, z1), (a, y + q, z1), tuple(c * R.uniform(.85, 1.1) for c in col), GL)
def pipe(x, col=(.36, .35, .33), r=.05): tube((x, -.07, -.01), (x, -.07, H + .01), r, col, 8); box(x - .08, x + .08, -.1, 0, 1.2, 1.26, col)
def wash(x0, x1, z, y=-.55):
    tube((x0, y, z), (x1, y, z), .006, (.5, .5, .5), 3); x = x0 + .05
    while x < x1 - .2: w, h = R.uniform(.22, .5), R.uniform(.45, .95); quad((x, y - .02, z - h), (x + w, y + .03, z - h * R.uniform(.92, 1)), (x + w, y, z), (x, y, z), R.choice(CLOTH)); x += w + R.uniform(.02, .12)
def pot(x, y, z, s=1.): tube((x, y, z), (x, y, z + .18 * s), .1 * s, (.35, .13, .06), 8); [ball(x + R.uniform(-.1, .1) * s, y + R.uniform(-.08, .08) * s, z + (.25 + R.uniform(0, .25)) * s, .085 * s, R.choice(LEAF), 5, 3) for _ in range(9)]
def balcony(x0, x1, d=1.0, kind="rail", col=(.12, .12, .13)):
    box(x0, x1, -d, 0, -.02, .10, CONC, PL)
    if kind == "rail":
        box(x0, x1, -d, -d + .035, .98, 1.03, col); box(x0, x1, -d + .01, -d + .03, .2, .23, col)
        for x in np.arange(x0 + .05, x1, .105): box(x, x + .016, -d + .01, -d + .026, .1, 1., col)
        for x in (x0, x1 - .03): box(x, x + .03, -d, 0, .98, 1.02, col); [box(x, x + .015, y, y + .015, .1, 1., col) for y in np.arange(-d, 0, .12)]
    elif kind == "solid": box(x0, x1, -d, -d + .1, .1, 1.0, WH, PL); box(x0, x0 + .08, -d + .1, 0, .1, 1., WH, PL); box(x1 - .08, x1, -d + .1, 0, .1, 1., WH, PL); box(x0 - .02, x1 + .02, -d - .03, -d + .13, 1., 1.06, CONC, PL)
    else: quad((x0, -d + .02, .14), (x1, -d + .02, .14), (x1, -d + .02, 1.05), (x0, -d + .02, 1.05), (.10, .17, .18), GL); box(x0, x1, -d, -d + .05, 1.04, 1.09, (.6, .6, .6)); [box(x, x + .04, -d, -d + .05, .1, 1.05, (.5, .5, .5)) for x in (x0, (x0 + x1) / 2, x1 - .04)]
def door(x0, x1, z1, col, y=.1): glass(x0, x1, .1, z1, y + .05); frame(x0, x1, .1, z1, col, 2, 1, y, .07)
# ---- shops: a floor, side walls, a back wall with goods, light on the ceiling, and a sign above
def shop(back=(.35, .30, .24), d=1.6, sign=True, floor=(.30, .28, .26)):
    z1 = 2.42; box(0, .12, 0, d, 0, H, WH, PL); box(W - .12, W, 0, d, 0, H, WH, PL); quad((.12, d, 0), (W - .12, d, 0), (W - .12, d, z1), (.12, d, z1), back, LT); quad((.12, 0, 0), (W - .12, 0, 0), (W - .12, d, 0), (.12, d, 0), floor, LT); quad((.12, 0, z1), (.12, d, z1), (W - .12, d, z1), (W - .12, 0, z1), (.6, .6, .56), LT); quad((.121, 0, 0), (.121, d, 0), (.121, d, z1), (.121, 0, z1), back, LT); quad((W - .121, d, 0), (W - .121, 0, 0), (W - .121, 0, z1), (W - .121, d, z1), back, LT); box(.12, W - .12, 0, .25, z1, H, WH, PL)
    if sign: board()
def board(): box(.06, W - .06, -.16, 0, 2.46, 3.08, (.6, .6, .6)); quad((.09, -.17, 2.49), (W - .09, -.17, 2.49), (W - .09, -.17, 3.05), (.09, -.17, 3.05), (.7, .7, .7), SG)
def shutter(z0, y=.06, col=(.34, .37, .40)):
    z = z0
    while z < 2.42: q = min(2.42, z + .075); quad((.12, y, z), (W - .12, y, z), (W - .12, y - .03, (z + q) / 2), (.12, y - .03, (z + q) / 2), col); quad((.12, y - .03, (z + q) / 2), (W - .12, y - .03, (z + q) / 2), (W - .12, y, q), (.12, y, q), col); z = q
    if z0 > .1: box(.12, W - .12, y - .04, y + .03, z0 - .06, z0 + .02, tuple(c * .8 for c in col))
def goods(x0, x1, y, zs, cols, w=(.08, .22), h=(.12, .30), k=LT):
    for z in zs:
        box(x0, x1, y - .02, y + .30, z - .03, z, (.40, .28, .16), k); x = x0 + .02
        while x < x1 - .1: a, b = R.uniform(*w), R.uniform(*h); box(x, min(x1, x + a), y + R.uniform(0, .05), y + .22, z, z + b, tuple(q * R.uniform(.7, 1.1) for q in R.choice(cols)), k); x += a + .012
BRIGHT = [(.75, .10, .06), (.85, .55, .05), (.08, .30, .62), (.10, .45, .18), (.80, .78, .72), (.65, .12, .35), (.90, .75, .15)]
def awning(col, d=.9, z=2.4, drop=.45, stripes=True):
    n = 10
    for i in range(n): a, b = W * i / n, W * (i + 1) / n; quad((a, 0, z), (b, 0, z), (b, -d, z - drop), (a, -d, z - drop), col if i % 2 or not stripes else (.78, .74, .66)); quad((a, -d, z - drop), (b, -d, z - drop), (b, -d - .01, z - drop - .12), (a, -d - .01, z - drop - .12), col if i % 2 or not stripes else (.78, .74, .66))

def bay(n):
    if n == 0: wall(.85, 2.35, .95, 2.25); glass(.85, 2.35, .95, 2.25); frame(.85, 2.35, .95, 2.25, WH, 3); grill(.85, 2.35, .95, 2.25); chajja(.62, 2.58, 2.32); box(.8, 2.4, -.05, .1, .90, .95, CONC, PL)
    if n == 1: wall(.55, 1.95, .95, 2.25); glass(.55, 1.95, .95, 2.25); curtain(.6, 1.1, 1., 2.2, (.45, .20, .12)); frame(.55, 1.95, .95, 2.25, (.28, .16, .08), 2); grill(.55, 1.95, .95, 2.25); chajja(.35, 2.15, 2.32); ac(2.15, .55); pipe(3.05)
    if n == 2: wall(.8, 2.4, .1, 2.3); door(.8, 1.7, 2.3, WOOD); glass(1.7, 2.4, .9, 2.3); box(1.7, 2.4, 0, .2, .1, .9, WH, PL); balcony(.15, 3.05); wash(.3, 2.9, 1.95); chajja(.15, 3.05, 2.55, .9)
    if n == 3: wall(.7, 2.5, .1, 2.3); door(.7, 1.9, 2.3, WH); glass(1.9, 2.5, .1, 2.3); balcony(.15, 3.05, 1., "solid"); [pot(x, -.95, 1.06, .9) for x in (.45, .85, 1.3, 2.2, 2.7)]; chajja(.15, 3.05, 2.62, .9)
    if n == 4: wall(1.2, 1.85, 1.45, 2.15); glass(1.2, 1.85, 1.45, 2.15); [box(1.2, 1.85, .02, .1, z, z + .03, WH) for z in np.arange(1.5, 2.12, .11)]; pipe(.45, (.40, .38, .35), .055); pipe(.72, (.42, .30, .22), .045); pipe(2.55, (.36, .35, .33), .05); tube((1.5, -.05, .75), (.72, -.07, .55), .035, (.40, .38, .35)); chajja(1.05, 2., 2.2, .4)
    if n == 5:
        wall(.7, 2.5, .8, 2.3); glass(.7, 2.5, .8, 2.3); curtain(1.7, 2.45, .85, 2.25, (.12, .28, .32)); frame(.7, 2.5, .8, 2.3, WOOD, 3); c = (.16, .16, .17); d = .5; box(.62, 2.58, -d, 0, .72, .76, c)
        for x in np.arange(.62, 2.6, .14): box(x, x + .014, -d, -d + .014, .74, 2.34, c)
        for z in (.76, 1.15, 1.55, 1.95, 2.34): box(.62, 2.58, -d, -d + .016, z, z + .016, c); box(.62, .636, -d, 0, z, z + .016, c); box(2.564, 2.58, -d, 0, z, z + .016, c)
        [pot(x, -.28, .76, .75) for x in (.85, 1.2, 1.55, 2.3)]; box(.6, 2.6, -d - .04, 0, 2.36, 2.39, (.5, .5, .48))
    if n == 6: box(0, W, 0, .25, 0, H, WH, PL); pipe(.6); box(0, W, -.02, 0, 0, .07, CONC, PL)
    if n == 7: wall(.35, 2.85, .1, 2.45); glass(.35, 2.85, .1, 2.45); frame(.35, 2.85, .1, 2.45, (.10, .10, .11), 3); curtain(.45, 1.1, .15, 2.4, (.62, .58, .50)); balcony(.05, 3.15, 1.15, "glass"); pot(.45, -.9, .1, 1.3); pot(2.8, -.85, .1, 1.5)
    if n in (8, 10):   # old town: an arch with slatted shutters
        arch(.95, 2.25, .75, 2.55); quad((.95, .15, .75), (2.25, .15, .75), (2.25, .15, 2.55), (.95, .15, 2.55), (.05, .05, .055), GL); col = (.05, .20, .17) if n == 8 else (.10, .20, .33)
        for a, b in ((.97, 1.58), (1.62, 2.23)): box(a, b, .05, .09, .78, 1.92, col); [quad((a + .06, .03, z), (b - .06, .03, z), (b - .06, .06, z + .05), (a + .06, .06, z + .05), tuple(c * 1.25 for c in col)) for z in np.arange(.85, 1.85, .068)]
        for i in range(14): t0, t1 = math.pi * i / 14, math.pi * (i + 1) / 14; q = [(1.6 + math.cos(t) * r, -.05, 1.9 + math.sin(t) * r) for t, r in ((t0, .67), (t1, .67), (t1, .80), (t0, .80))]; quad(*q, CONC, PL)
        box(.85, 2.35, -.1, 0, .66, .75, CONC, PL); box(0, W, -.06, 0, 2.95, 3.10, CONC, PL); box(0, .14, -.05, 0, 0, H, WH, PL)
    if n == 9:         # a hanging balcony with a carved look
        arch(1., 2.2, .1, 2.35); glass(1., 2.2, .1, 2.3); frame(1., 2.2, .1, 1.75, WOOD, 2, 2); balcony(.55, 2.65, .8, "rail", (.05, .12, .12)); [quad((x, 0, -.02), (x + .12, 0, -.02), (x + .12, -.6, -.02), (x, -.6, -.02), CONC, PL) for x in (.7, 2.4)]; box(.5, 2.7, -.85, 0, 2.55, 2.62, CONC, PL)
        for x in (.6, 1.55, 2.55): box(x, x + .07, -.78, -.71, 1.0, 2.55, WH, PL)
        for i in range(9): a = .6 + i * .22; quad((a, -.76, 2.55), (a + .22, -.76, 2.55), (a + .22, -.76, 2.40), (a + .11, -.76, 2.30), CONC, PL); quad((a, -.76, 2.55), (a + .11, -.76, 2.30), (a + .11, -.76, 2.30), (a, -.76, 2.40), CONC, PL)
        box(0, W, -.06, 0, 2.95, 3.1, CONC, PL)
    if n == 11: wall(1.05, 2.15, .85, 2.2); quad((1.05, .15, .85), (2.15, .15, .85), (2.15, .15, 2.2), (1.05, .15, 2.2), (.05, .05, .055), GL); [box(a, b, -.05, -.01, .85, 2.2, (.12, .27, .40)) for a, b in ((.50, 1.03), (2.17, 2.70))]; [box(a + .07, b - .07, -.06, -.05, z, z + .5, (.09, .21, .32)) for a, b in ((.50, 1.03), (2.17, 2.70)) for z in (.93, 1.6)]; grill(1.05, 2.15, .85, 2.2, .04, .16, (.12, .08, .05)); box(.95, 2.25, -.09, 0, .77, .85, CONC, PL); chajja(.8, 2.4, 2.28, .4); pipe(3., (.42, .30, .22), .045)
    if n in (12, 14):  # curtain wall
        glass(0, W, 0, H, .1); c = (.30, .32, .34)
        for x in np.linspace(0, W, 3): box(x - .03, x + .03, .02, .12, 0, H, c)
        for z in (0, .85, H): box(0, W, .02, .12, z - .03, z + .03, c)
        if n == 14: [box(x - .035, x + .035, -.42, .02, 0, H, (.62, .62, .60)) for x in np.linspace(.4, 2.8, 4)]
        else: quad((0, .085, .03), (W, .085, .03), (W, .085, .82), (0, .085, .82), (.10, .13, .15), GL)
    if n == 13: box(0, W, 0, .25, 0, .95, WH, PL); box(0, W, 0, .25, 2.55, H, WH, PL); glass(0, W, .95, 2.55, .14); frame(0, W, .95, 2.55, (.14, .14, .15), 4, 1, .08, .05); [quad((x, .18, 1.6), (x + .8, .18, 1.6), (x + .8, .18, 2.5), (x, .18, 2.5), (.45, .43, .38), GL) for x in (.8, 2.4)]; box(0, W, -.04, 0, .90, .96, CONC, PL)
    if n == 15: wall(.4, 2.8, .5, 2.7); glass(.4, 2.8, .5, 2.7, .2); frame(.4, 2.8, .5, 2.7, (.12, .12, .13), 2, 1, .14, .06); [box(0, W, -.004, 0, z, z + .015, (.35, .34, .31), PL) for z in (0, 1.05, 2.1)]; [box(x, x + .015, -.004, 0, 0, H, (.35, .34, .31), PL) for x in (0,)]
    if n == 16: glass(0, W, 1., 2.6, .1); box(0, W, -.05, .2, 0, 1., (.62, .63, .64), PL); box(0, W, -.05, .2, 2.6, H, (.62, .63, .64), PL); [box(x - .02, x + .02, .02, .12, 1., 2.6, (.16, .16, .17)) for x in np.linspace(0, W, 3)]; [box(x, x + .02, -.055, -.04, 0, 1., (.22, .22, .22)) for x in (0, 1.6)]
    if n == 17: shop(); shutter(0.)
    if n == 18:        # a kirana store: packets on strings, sacks and crates in front
        shop((.30, .22, .15)); goods(.15, 3.05, 1.2, (.5, .95, 1.4, 1.85), BRIGHT); box(.3, 2.2, .1, .5, 0, .95, (.40, .25, .13), LT); goods(.32, 2.15, .12, (.95,), BRIGHT, (.10, .16), (.15, .3))
        for i in range(17): x = .25 + i * .17; tube((x, -.02, 2.42), (x, -.02, 1.55), .004, (.5, .5, .5), 3); [quad((x - .06, -.03, z), (x + .06, -.03, z), (x + .06, -.03, z + .13), (x - .06, -.03, z + .13), R.choice(BRIGHT)) for z in np.arange(1.55, 2.3, .15)]
        for x in (.35, .85, 1.4): tube((x, -.4, 0), (x, -.4, .5), .22, (.52, .44, .30), 9); ball(x, -.4, .5, .2, R.choice([(.6, .42, .16), (.55, .20, .08), (.72, .66, .50)]), 8, 4)
        for x in (2., 2.5): box(x, x + .45, -.6, -.25, 0, .3, (.10, .28, .48)); [ball(x + .08 + .1 * (i % 4), -.5 + .1 * (i // 4), .34, .06, R.choice([(.75, .30, .04), (.65, .06, .04)]), 6, 4) for i in range(12)]
    if n == 19:        # clothes: a glass front with dressed figures
        shop((.55, .50, .42)); box(.12, 1.9, 0, .1, 0, .3, (.25, .10, .08)); frame(.12, 1.9, .3, 2.42, (.5, .5, .5), 2, 1, .02, .05); 
        for i, x in enumerate((.45, .95, 1.5)): c = [(.60, .05, .10), (.75, .45, .05), (.08, .20, .45)][i]; tube((x, .35, .3), (x, .35, 1.25), .17, c, 8, LT); tube((x, .35, 1.2), (x, .35, 1.75), .13, tuple(q * .8 for q in c), 8, LT); ball(x, .35, 1.92, .1, (.55, .42, .32))
        goods(2., 3.05, 1.25, (.5, .95, 1.4, 1.85), CLOTH, (.18, .3), (.12, .3))
    if n == 20:        # sweets: a lit counter
        shop((.62, .45, .20)); box(.2, 2.6, -.1, .5, 0, .55, (.50, .10, .06)); [quad((.22, -.08 + .0, z), (2.58, -.08, z), (2.58, .4, z), (.22, .4, z), (.7, .7, .7), LT) for z in (.56, .85)]
        for z in (.56, .85): [box(.28 + i * .33, .55 + i * .33, -.02, .36, z, z + .10, [(.85, .55, .10), (.80, .30, .06), (.80, .74, .60), (.25, .45, .12), (.55, .25, .08)][(i + int(z * 10)) % 5], LT) for i in range(7)]
        box(.2, 2.6, -.12, .5, 1.2, 1.24, (.6, .6, .6)); goods(.15, 3.05, 1.25, (1.45, 1.9), [(.80, .10, .08), (.85, .60, .1), (.75, .2, .4)], (.2, .3), (.1, .25))
    if n == 21: shop((.70, .74, .72)); goods(.15, 3.05, 1.2, (.35, .7, 1.05, 1.4, 1.75, 2.1), [(.75, .78, .78), (.10, .42, .22), (.12, .35, .60), (.75, .35, .12)], (.06, .14), (.10, .22)); box(.2, 3., .1, .5, 0, 1., (.72, .76, .74)); box(1.45, 1.75, -.5, -.46, 2., 2.6, (.05, .45, .15), LT); box(1.3, 1.9, -.5, -.46, 2.2, 2.4, (.05, .45, .15), LT)
    if n == 22: shop((.16, .22, .34)); goods(.15, 3.05, 1.2, (.6, 1.0, 1.4, 1.8), [(.75, .78, .80), (.05, .05, .06), (.12, .35, .75), (.75, .12, .10)], (.10, .16), (.18, .28)); box(.2, 2.4, .05, .5, 0, .95, (.10, .16, .30)); quad((2.5, -.02, .3), (3.05, -.02, .3), (3.05, -.02, 2.2), (2.5, -.02, 2.2), (.70, .10, .10))
    if n == 23:        # tea and food: a stove, pans, a bench
        shop((.36, .22, .14)); awning((.62, .20, .05), 1.1, 2.4, .5, False); box(.2, 1.7, -.5, .1, 0, .85, (.35, .33, .30)); tube((.55, -.2, .85), (.55, -.2, 1.05), .2, (.25, .25, .26), 10); tube((1.15, -.2, .85), (1.15, -.2, .92), .3, (.12, .12, .12), 12); tube((1.5, .0, .85), (1.5, .0, 1.2), .12, (.6, .6, .62), 9); box(2., 3., -.75, -.45, .42, .47, WOOD); [box(x, x + .05, -.7, -.5, 0, .42, WOOD) for x in (2.05, 2.9)]; goods(.2, 3., 1.25, (1.2, 1.7), BRIGHT)
    if n == 24: shop((.60, .64, .68)); frame(.12, 3.08, 0, 2.42, (.55, .56, .58), 3, 1, .03, .06); box(.5, 1.1, .9, 1.3, 0, 1.6, (.10, .20, .50), LT); box(.58, 1.02, .88, .9, .95, 1.35, (.4, .65, .9), LT); box(0, W, -.02, 0, 2.30, 2.44, (.06, .16, .42))
    if n == 25:        # hardware: pipes, buckets, paint
        shop((.32, .30, .28)); goods(.15, 3.05, 1.2, (.45, .9, 1.35, 1.8), [(.70, .70, .68), (.10, .25, .50), (.65, .15, .08), (.75, .60, .12)], (.14, .22), (.18, .26)); [tube((2.5 + i * .09, -.2, 0), (2.6 + i * .09, .02, 2.35), .035, (.55, .57, .58) if i % 2 else (.62, .50, .22), 6) for i in range(6)]; [tube((.4 + i * .36, -.4, 0), (.4 + i * .36, -.4, .34), .15, [(.08, .22, .50), (.60, .10, .08), (.08, .38, .20)][i % 3], 10) for i in range(5)]
    if n == 26: shop((.62, .60, .56)); box(.12, 2., 0, .1, 0, .5, (.45, .10, .30)); quad((.3, .045, .9), (.9, .045, .9), (.9, .045, 1.9), (.3, .045, 1.9), (.65, .35, .40), GL); [box(.5 + i, 1. + i, .8, 1.2, .3, .9, (.08, .08, .09), LT) for i in range(2)]; 
    if n == 27: shop((.22, .21, .20)); goods(.15, 3.05, 1.2, (.4, .85), [(.12, .12, .12), (.45, .10, .08), (.35, .36, .38)], (.2, .3), (.2, .3)); shutter(1.35, .06, (.16, .30, .42)); [tube((.45, -.25, z), (.45, -.25, z + .17), .28, (.03, .03, .032), 12) for z in (0, .18, .36, .54)]; box(1.3, 2.9, -.5, -.1, 0, .5, (.30, .30, .30))
    if n == 28: shop((.70, .68, .64), 1.6); frame(.05, 3.15, .05, 2.42, (.12, .12, .13), 2, 1, .02, .05); [box(.4 + i * .95, 1. + i * .95, .7, 1.3, 0, .55 + .25 * (i % 2), [(.65, .62, .58), (.10, .20, .35), (.60, .12, .10)][i], LT) for i in range(3)]
    if n == 29:        # a house door behind steps and a small gate
        wall(.9, 2.1, .3, 2.45); box(.9, 2.1, .08, .14, .3, 2.45, (.22, .10, .05)); [box(a, a + .42, .06, .08, z, z + .8, (.16, .07, .035)) for a in (1., 1.55) for z in (.45, 1.45)]; box(.7, 2.3, -.35, .1, 0, .15, CONC, PL); box(.8, 2.2, -.15, .1, .15, .3, CONC, PL); chajja(.6, 2.4, 2.55, .8); quad((2.45, -.01, 1.7), (2.65, -.01, 1.7), (2.65, -.01, 1.95), (2.45, -.01, 1.95), (.75, .62, .35), LT); pot(.45, -.3, 0, 1.2); pot(2.75, -.3, 0, 1.3)
    if n == 30:        # parking under the building
        box(0, .32, -.0, .5, 0, H, WH, PL); box(.32, W, 0, .35, 2.55, H, WH, PL); quad((0, 2.6, 0), (W, 2.6, 0), (W, 2.6, 2.55), (0, 2.6, 2.55), (.10, .10, .10)); quad((0, 0, 0), (W, 0, 0), (W, 2.6, 0), (0, 2.6, 0), (.16, .16, .155)); quad((0, 0, 2.55), (0, 2.6, 2.55), (W, 2.6, 2.55), (W, 0, 2.55), (.30, .30, .29)); c = R.choice([(.55, .55, .55), (.35, .04, .04)]); box(.75, 2.5, .5, 2.4, .25, .85, c); box(.88, 2.37, .8, 2.4, .85, 1.35, (.05, .06, .07)); box(.95, 1.2, .48, .5, .55, .68, (.75, .75, .7)); box(2.05, 2.3, .48, .5, .55, .68, (.75, .75, .7)); [box(x, x + .2, .55, 1., 0, .4, (.03, .03, .03)) for x in (.85, 2.2)]
    if n == 31: wall(.8, 2.4, .9, 2.2); glass(.8, 2.4, .9, 2.2); frame(.8, 2.4, .9, 2.2, WOOD, 3); grill(.8, 2.4, .9, 2.2, .02, .11); chajja(.6, 2.6, 2.28); box(0, W, -.04, 0, 0, .5, (.33, .22, .17)); box(2.65, 2.95, -.12, 0, 1.2, 1.6, (.45, .46, .46))
    if n in (32, 33):  # a works building: ribbed sheet
        c = (.60, .62, .63); x = 0
        while x < W - .01: q = x + .2; quad((x, 0, 0), (x + .07, 0, 0), (x + .07, 0, H), (x, 0, H), c, PL); quad((x + .07, 0, 0), (x + .1, .05, 0), (x + .1, .05, H), (x + .07, 0, H), c, PL); quad((x + .1, .05, 0), (x + .17, .05, 0), (x + .17, .05, H), (x + .1, .05, H), c, PL); quad((x + .17, .05, 0), (q, 0, 0), (q, 0, H), (x + .17, .05, H), c, PL); x = q
        if n == 32: glass(0, W, 2.1, 2.75, -.02); [box(x - .02, x + .02, -.05, 0, 2.1, 2.75, STEEL) for x in np.linspace(0, W, 5)]; box(0, W, -.05, 0, 2.06, 2.1, STEEL); box(0, W, -.05, 0, 2.75, 2.8, STEEL)
        else: z = 0; box(.25, 2.95, -.06, 0, 0, 2.85, (.20, .20, .21)); [box(.32, 2.88, -.09, -.06, z, z + .085, (.14, .28, .42)) for z in np.arange(0, 2.75, .1)]; box(.1, 3.1, -.7, 0, 2.9, 2.94, STEEL)
    if n == 34:        # bare brick, as many houses are left
        bw, bh = .32, .1125; z = 0; row = 0
        while z < H - .01:
            x = -(bw / 2) * (row % 2)
            while x < W: a, b = max(0, x + .008), min(W, x + bw - .008); (b > a) and box(a, b, 0, .05, z + .008, z + bh - .004, tuple(c * R.uniform(.75, 1.2) for c in (.36, .13, .07))); x += bw
            z += bh; row += 1
        quad((0, .012, 0), (W, .012, 0), (W, .012, H), (0, .012, H), (.42, .39, .35)); box(.22, W, -.01, .1, H - .3, H, CONC); box(0, .22, -.01, .1, 0, H, CONC); box(1.1, 2.2, -.02, .1, .95, 2.1, (.40, .38, .34)); glass(1.18, 2.12, 1.03, 2.02, -.03); grill(1.18, 2.12, 1.03, 2.02, -.05, .14)
    if n == 35: wall(.5, 2.7, .7, 2.5); glass(.5, 2.7, .7, 2.5); frame(.5, 2.7, .7, 2.5, (.70, .70, .68), 4); [quad((x, .16, 1.3), (x + .5, .16, 1.3), (x + .5, .16, 2.45), (x, .16, 2.45), (.55, .52, .44), GL) for x in (.55, 1.65)]; box(.4, 2.8, -.25, 0, 2.56, 2.62, CONC, PL); box(.4, .46, -.25, 0, .6, 2.6, CONC, PL); box(2.74, 2.8, -.25, 0, .6, 2.6, CONC, PL); box(.4, 2.8, -.25, 0, .56, .62, CONC, PL)
N = 36

def build():
    n = len(F); cp = [(i, j) for i in (-1, 0, 1) for j in (-1, 0, 1)]; P = np.array(V, np.float32); allv = np.concatenate([P + np.array((i * W, 0, j * H), np.float32) for i, j in cp]); idx = np.array(F, np.int32); allf = np.concatenate([idx + k * len(P) for k in range(9)])
    me = bpy.data.meshes.new("b"); me.vertices.add(len(allv)); me.vertices.foreach_set("co", allv.ravel()); m = len(allf); me.loops.add(4 * m); me.loops.foreach_set("vertex_index", allf.ravel()); me.polygons.add(m); me.polygons.foreach_set("loop_start", np.arange(0, 4 * m, 4, dtype=np.int32)); me.update(calc_edges=True)
    for nm, src in (("col", [(*c, 1.) for c in C]), ("kind", A)): at = me.color_attributes.new(nm, "FLOAT_COLOR", "CORNER"); a = np.array(src, np.float32); at.data.foreach_set("color", np.repeat(np.tile(a, (9, 1)), 4, axis=0).ravel())
    ob = bpy.data.objects.new("b", me); sc.collection.objects.link(ob); return ob, me
def mat(kind):
    m = bpy.data.materials.new(kind); m.use_nodes = True; t = m.node_tree; t.nodes.clear(); Nn, L = t.nodes.new, t.links.new; o = Nn("ShaderNodeOutputMaterial")
    if kind == "white": d = Nn("ShaderNodeBsdfDiffuse"); d.inputs[0].default_value = (.5, .5, .5, 1); L(d.outputs[0], o.inputs[0]); return m
    a = Nn("ShaderNodeAttribute"); a.attribute_name = "col" if kind == "albedo" else "kind"; e = Nn("ShaderNodeEmission"); L(a.outputs[0], e.inputs[0]); L(e.outputs[0], o.inputs[0]); 
    if kind == "sign": L(a.outputs["Alpha"], e.inputs[0])
    return m
MATS = {k: mat(k) for k in ("white", "albedo", "kind", "sign")}
cam = bpy.data.cameras.new("c"); cam.type = "ORTHO"; cam.ortho_scale = W; co = bpy.data.objects.new("c", cam); sc.collection.objects.link(co); sc.camera = co; co.location = (W / 2, -20, H / 2); co.rotation_euler = (math.pi / 2, 0, 0); cam.clip_end = 60
sc.render.engine = "CYCLES"; sc.cycles.use_denoising = False; sc.cycles.use_adaptive_sampling = False; sc.cycles.max_bounces = 3; sc.cycles.diffuse_bounces = 2; r = sc.render; r.resolution_x = PX * OV; r.resolution_y = PX * OV; r.pixel_aspect_y = H / W; r.resolution_percentage = 100; r.image_settings.file_format = "OPEN_EXR"; r.image_settings.color_depth = "32"; r.film_transparent = False; r.threads_mode = "FIXED"; r.threads = 2; r.use_persistent_data = False
w = bpy.data.worlds.new("w"); sc.world = w; w.use_nodes = True; nt = w.node_tree; nt.nodes.clear(); bg = nt.nodes.new("ShaderNodeBackground"); wo = nt.nodes.new("ShaderNodeOutputWorld"); nt.links.new(bg.outputs[0], wo.inputs[0]); bg.inputs[0].default_value = (1, 1, 1, 1)
sun = bpy.data.lights.new("s", "SUN"); sun.angle = .03; so = bpy.data.objects.new("s", sun); sc.collection.objects.link(so)
from mathutils import Vector
SIDES = {"L": (-1, -.55, .35), "R": (1, -.55, .35), "T": (0, -.55, 1), "F": (0, -1, .25)}
def shoot(spp):
    sc.cycles.samples = spp; r.filepath = OUT + "_f.exr"; bpy.ops.render.render(write_still=True); im = bpy.data.images.load(r.filepath); a = np.array(im.pixels[:], np.float32).reshape(PX * OV, PX * OV, 4)[::-1, :, :3].copy(); bpy.data.images.remove(im); return a.reshape(PX, OV, PX, OV, 3).mean((1, 3))
if __name__ == "__main__":
    import time; want = [int(x) for x in sys.argv[1:]] or range(N)
    for n in want:
        t = time.time(); R.seed(n * 17 + 5); V.clear(); F.clear(); C.clear(); A.clear(); bay(n); ob, me = build(); out = {}
        me.materials.append(MATS["albedo"]); bg.inputs[1].default_value = 0; sun.energy = 0; out["albedo"] = shoot(8); me.materials[0] = MATS["kind"]; out["kind"] = shoot(8); me.materials[0] = MATS["sign"]; out["sign"] = shoot(8)[:, :, 0]
        me.materials[0] = MATS["white"]; bg.inputs[1].default_value = 1; out["sky"] = shoot(48)[:, :, 0] / .5; bg.inputs[1].default_value = 0; sun.energy = math.pi
        for k, d in SIDES.items(): so.rotation_euler = Vector(d).to_track_quat("Z", "Y").to_euler(); out[k] = shoot(24)[:, :, 0] / .5
        np.savez_compressed(OUT + f"bay{n:02d}.npz", **out); bpy.data.objects.remove(ob); bpy.data.meshes.remove(me); print("bay", n, len(F), "faces", round(time.time() - t, 1), "s", flush=True)
