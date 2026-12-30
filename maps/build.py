# Turns one square of open map data into a small game map: ground, roads, water, buildings, trees, labels and land plots.
# All lengths are metres from the centre of the square. x runs east, y runs north. The game flips y into z.
import json, math, sys, os, re, pickle, random, collections, time
import numpy as np, shapely, shapely.wkb as WKB
from shapely.geometry import Point, LineString, Polygon, MultiPolygon, box, MultiLineString
from shapely.ops import unary_union, linemerge, substring, split
from shapely import STRtree, affinity
from scipy.ndimage import gaussian_filter, distance_transform_edt
from cities import C
UND = pickle.load(open('raw/_und.pkl', 'rb'))

R = 1300; CELL = 20; NG = 2 * R // CELL; PL = 36.0; NP = 480; NB = 6400
CLIP = box(-R, -R, R, R).buffer(-90).buffer(90, quad_segs=6)
RW = {'motorway': (0, 13), 'trunk': (1, 12), 'primary': (2, 11), 'secondary': (3, 9.5), 'tertiary': (4, 8), 'residential': (5, 6.5), 'unknown': (5, 6), 'living_street': (5, 6), 'service': (6, 4.5), 'pedestrian': (7, 5.5), 'footway': (8, 2), 'path': (8, 2), 'track': (8, 2.6), 'steps': (8, 2), 'cycleway': (8, 2.2), 'bridleway': (8, 2)}
LAT = re.compile(r'^[\x20-\x7e\u00c0-\u024f\u1e00-\u1eff‘’“”–—]+$')

LOC = r"sector|market|bazaa?r|nagar|colony|\bpark\b|layout|block|phase|\bhub\b|\bcity|village|enclave|vihar|pura\b|puram|ganj|gunj|circle|square|chowk|estate|gardens?\b|hills?\b|bagh|marg|town|cantt|gate\b|wadi|chawl|street|road|links|greens|fort\b|\bpet\b|palya|kotla|mandi|\bold\b|\bnew\b"
NOL = r"depot|department|installation|facility|meteorolog|electricity|exchange|board|survey|\bbank|corporation|office|\bmint|radio|doordarshan|akashvani|directorate|assembly|reserve|residential|prestige|raheja|\bitc|bsnl|\blic\b|\bsbi\b|wework|oracle|\bdell\b|genpact|ikea|bosch|godrej|air india|tata|mahindra|\bibm\b|google|microsoft|icici|hdfc|hospital|institute|\bcentre\b|center|tech|slum|hutment|complex|mansion|\bthe\b|\bmall\b|\bclub\b|hotel|society|homes|avenue mall|storage|trader|station\b|depot|ward\b"

def name(x):
    n = x.get('names') or {}; c = dict(n.get('common') or []); s = c.get('en') or n.get('primary') or ''
    if not LAT.match(s or 'é'): s = ''
    s = re.sub(r'\s+', ' ', s.replace('–', '-').replace('—', '-').replace('’', "'").replace('‘', "'")).strip()
    s = s.split(';')[0].split(' / ')[0].strip(); s = re.sub(r'\s*\((?:Hindi|Urdu)[^)]*\)', '', s)
    if (s.isupper() and len(s) > 5) or s.islower(): s = s.title()
    s = s.strip(' .,;:-\\/'); s = re.sub(r'\s*,\s*', ', ', s); s = re.sub(r'\bIi\b', 'II', re.sub(r'\bIii\b', 'III', re.sub(r'\bDlf\b', 'DLF', re.sub(r'\bUb City\b', 'UB City', s))))
    s = re.sub(r'(?<=\w{3})\s*[-,(]\s*Sector\s*[-\s]?\w*\)?$', '', s)
    return fit(s)

HON = re.compile(r"^(His Highness The|Her Highness|Field Marshal|Lieutenant Colonel|Lieutenant General|Subedar Major|Lieutenant|Lt\.?|Major General|Major|Brigadier|Colonel|General|Captain|Capt\.?|Shaheed|Doctor|Dr\.?|Pandit|Pt\.?|Shrimant|Shree|Shri|Sri|Smt\.?|Late|Acharya|Justice|Maharshi|Sir|Saint|Barrister|Senapati|Sardar|Rajarshi|Hazrat|Sayed|Ustad)\s+(?=\S+\s+\S+)", re.I)
def fit(s, n=32):
    """A long name made to fit: brackets go first, then titles, then a last "and ..." or "of ...". Never half a name: if nothing true fits, none at all."""
    if len(s) > n or s.count('(') != s.count(')'): s = re.sub(r'\s*\(.*$', '', s).strip(' ,-') or s
    if len(s) > n: s = s.split(', ')[0]
    for u, v in ((r'\bChhatrapati Shivaji Maharaj Terminus\b.*', 'CSMT'), (r'\bGovernment\b', 'Govt'), (r'\bInternational\b', 'Intl'), (r'\bSaint\b', 'St'), (r'\bDoctor\b', 'Dr'), (r'\s+Limited$', '')):
        if len(s) > n: s = re.sub(u, v, s)
    while len(s) > n and HON.match(s): s = HON.sub('', s, count=1)
    while len(s) > n + 6:
        t = re.sub(r'\s+(?:and|of|for|&|-)\s+(?:(?!\s(?:and|of|for|&|-)\s).)*$', '', s)
        if t == s or ' ' not in t: return ''
        s = t
    return s

def polys(g):
    if g is None or g.is_empty: return []
    if g.geom_type == 'Polygon': return [g]
    if hasattr(g, 'geoms'): return [p for q in g.geoms for p in polys(q)]
    return []
def lines(g):
    if g is None or g.is_empty: return []
    if g.geom_type in ('LineString', 'LinearRing'): return [g] if g.length > .5 else []
    if hasattr(g, 'geoms'): return [p for q in g.geoms for p in lines(q)]
    return []
def ok(g):
    return g if g.is_valid else shapely.make_valid(g)

# ---- numbers packed into printable text: five bits a character, half-metre steps
def enc(v):
    v = int(v); v = ~(v << 1) if v < 0 else v << 1; o = ''
    while v >= 32: o += chr((32 | (v & 31)) + 63); v >>= 5
    return o + chr(v + 63)
class Pack:
    def __init__(s): s.o = []; s.x = s.y = 0
    def pt(s, x, y): X, Y = round(x * 2), round(-y * 2); s.o.append(enc(X - s.x) + enc(Y - s.y)); s.x, s.y = X, Y
    def n(s, v): s.o.append(enc(v))
    def __str__(s): return ''.join(s.o)
def cut(p):
    """A shape with courtyards, as simple pieces: sliced lengthways through each courtyard."""
    if not p.interiors: return [p]
    c = max(map(Polygon, p.interiors), key=lambda q: q.area).centroid; co = list(p.minimum_rotated_rectangle.exterior.coords); a = math.atan2(co[1][1] - co[0][1], co[1][0] - co[0][0]); dx, dy = math.cos(a) * 5000, math.sin(a) * 5000
    return [r for q in polys(split(p, LineString([(c.x - dx, c.y - dy), (c.x + dx, c.y + dy)]))) if q.area > 12 for r in cut(q)]
def ring(pk, r):
    p = list(r.coords)[:-1]; pk.n(len(p))
    for q in p: pk.pt(q[0], q[1])

def between(rules, L, pick):
    # split 0..1 into runs, each with the value that applies
    cut = {0., 1.}
    for r in rules or []:
        for b in (r.get('between') or [0, 1]): cut.add(float(min(1, max(0, b))))
    c = sorted(cut); out = []
    for a, b in zip(c, c[1:]):
        if (b - a) * L < .5: continue
        m = (a + b) / 2; v = [pick(r) for r in rules or [] if (r.get('between') or [0, 1])[0] <= m <= (r.get('between') or [0, 1])[1]]; out.append((a, b, v))
    return out

def city(cid):
    t0 = time.time(); c = next(x for x in C if x[0] == cid); _, cname, area, state, la0, lo0 = c; d = pickle.load(open(f'raw/{cid}.pkl', 'rb')); rnd = random.Random(cid); kx, ky = 111320 * math.cos(math.radians(la0)), 110950
    def load(x):
        g = WKB.loads(x['geometry']); return shapely.transform(g, lambda a: np.column_stack([(a[:, 0] - lo0) * kx, (a[:, 1] - la0) * ky]))
    big = box(-1700, -1700, 1700, 1700)
    # ---------- water
    wat = []; wl = []; names = []; NI = {}
    def nid(s):
        if not s: return -1
        if s not in NI: NI[s] = len(names); names.append(s)
        return NI[s]
    lab = []
    for x in d['water']:
        g = ok(load(x)); k = x['class']; n = name(x)
        if k in ('fountain',): continue
        if g.geom_type in ('Polygon', 'MultiPolygon'):
            g = g.intersection(big)
            if g.area > 60: wat.append(g)
            if n and g.intersection(CLIP).area > 9000 and k not in ('swimming_pool',): lab.append(('w', n, g.intersection(CLIP).representative_point(), g.intersection(CLIP).area))
        elif 'Line' in g.geom_type and k not in ('drain', 'ditch') or k in ('drain', 'ditch') and g.length > 150:
            wl.append((g.intersection(big), {'river': 7, 'canal': 4}.get(k, 1.5)))
    W0 = unary_union(wat) if wat else Polygon()
    for g, w in wl:
        q = g.difference(W0) if not W0.is_empty else g
        if q.length > 20: wat.append(q.buffer(w, cap_style='flat'))
    water = ok(unary_union(wat).simplify(1.6)) if wat else Polygon()
    # ---------- roads, bridges and rails
    road = []; brk = collections.defaultdict(list); rail = []; vias = []
    for x in d['segment']:
        g = load(x)
        if g.geom_type != 'LineString' or not g.intersects(big): continue
        L = g.length
        if L < 1: continue
        if x['subtype'] == 'rail':
            k = x['class']
            if k in ('funicular', 'unknown') or re.search(r'ropeway|proposed|planned|cable', (name(x) or ''), re.I): continue
            for a, b, v in between([{'between': r.get('between'), 'v': r.get('values')} for r in x.get('rail_flags') or []] + [{'between': r.get('between'), 'v': r.get('value')} for r in x.get('level_rules') or []], L, lambda r: r['v']):
                fl = {q for w in v if isinstance(w, list) for q in w}; lv = max([w for w in v if isinstance(w, int)] or [0]); lo = min([w for w in v if isinstance(w, int)] or [0])
                if 'is_tunnel' in fl or lo < 0 or fl & {'is_abandoned', 'is_disused', 'is_under_construction'}: continue
                p = substring(g, a, b, normalized=True); up = 'is_bridge' in fl or lv > 0
                (vias if up and k in ('subway', 'light_rail', 'monorail') else rail).append((p, k, name(x)))
            continue
        if x['subtype'] != 'road' or x['class'] not in RW: continue
        cl, w = RW[x['class']]; n = name(x) if cl < 7 else ''
        rules = [{'between': r.get('between'), 'v': r.get('values')} for r in x.get('road_flags') or []] + [{'between': r.get('between'), 'v': r.get('value')} for r in x.get('level_rules') or []]
        for a, b, v in between(rules, L, lambda r: r['v']):
            fl = {q for q2 in v if isinstance(q2, list) for q in q2}; lv = max([q for q in v if isinstance(q, int)] or [0]); lo = min([q for q in v if isinstance(q, int)] or [0])
            if 'is_tunnel' in fl or lo < 0 or fl & {'is_abandoned', 'is_under_construction'}: continue
            W = min(w, 7) if 'is_link' in fl else w; p = substring(g, a, b, normalized=True)
            if (lv > 0 or 'is_bridge' in fl) and cl < 6: brk[(cl, W, max(1, lv))].append(p)
            elif lv > 0 and cl >= 6: continue
            else: road.append((p, cl, W, n))
    # decks rise and fall smoothly; short bridges stay low
    decks = []
    def profile(l, H, ends=(0, 0)):
        L = l.length; n = max(2, int(L / 11)); rp = min(75, L / 2.2); H = H * min(1, .32 + L / 190); out = []
        for i in range(n + 1):
            s = L * i / n; q = l.interpolate(s); sm = lambda u: u * u * (3 - 2 * u); e = ends[0] if s < L / 2 else ends[1]; u = min(1, min(s, L - s) / rp); out.append((q.x, q.y, e + (H - e) * sm(u) if H > e else e))
        return out
    for (cl, W, lv), ps in brk.items():
        m = linemerge(MultiLineString(ps)) if len(ps) > 1 else ps[0]
        for l in lines(m):
            if l.length < 14 or not l.intersects(CLIP): road.append((l, cl, W, '')); continue
            decks.append([profile(l, 5.6 * min(2, lv)), cl, W, l])
    mv = linemerge(MultiLineString([p for p, k, n in vias])) if len(vias) > 1 else (vias[0][0] if vias else None)
    trk = []
    for l in lines(mv):
        if l.length > 60 and l.intersects(CLIP): trk.append((profile(l, 9.2 * (1 if l.length > 400 else .8)), l))
    # ---------- ground uses
    USE = {'park': 1, 'garden': 1, 'grass': 1, 'recreation_ground': 1, 'golf_course': 1, 'fairway': 1, 'green': 1, 'village_green': 1, 'nature_reserve': 3, 'pitch': 2, 'playground': 2, 'stadium': 2, 'track': 2, 'residential': 4, 'commercial': 5, 'retail': 5, 'industrial': 6, 'school': 7, 'college': 7, 'university': 7, 'kindergarten': 7, 'hospital': 7, 'clinic': 7, 'religious': 7, 'civic': 7, 'cemetery': 8, 'grave_yard': 8, 'beach': 9, 'sand': 9, 'farmland': 10, 'farm': 10, 'orchard': 10, 'plant_nursery': 10, 'allotments': 10, 'meadow': 10, 'military': 11, 'base': 11, 'barracks': 11, 'railway': 12, 'plaza': 13, 'pedestrian': 13, 'theme_park': 1, 'water_park': 1, 'zoo': 1, 'marina': 13, 'forest': 3, 'wood': 3, 'scrub': 3, 'heath': 3, 'shrub': 3, 'wetland': 14, 'grassland': 10}
    use = []; off = []; ind = []; res = []
    for x in d['land_use'] + d['land']:
        k = x['class']; u = USE.get(k)
        if x['subtype'] in ('protected',) or u is None: u = {'recreation': 2, 'medical': 7, 'education': 7, 'military': 11, 'religious': 7, 'forest': 3, 'park': 1, 'golf': 1, 'horticulture': 1, 'cemetery': 8, 'sand': 9, 'grass': 10, 'agriculture': 10}.get(x['subtype']) if x['subtype'] != 'protected' else None
        if u is None: continue
        g = load(x)
        if g.geom_type not in ('Polygon', 'MultiPolygon'): continue
        g = ok(g).intersection(big)
        if g.area < 150: continue
        n = name(x); use.append((u, g)); q = g.intersection(CLIP)
        if u in (1, 2, 3, 7, 8, 9, 11, 12, 13, 14): off.append(g)
        if u == 6: ind.append(g)
        if u == 4: res.append(g)
        if n and q.area > 2500 and u != 11 and k not in ('pitch', 'playground') and not n[0].isdigit():
            if u in (4, 5, 6):
                if re.search(LOC, n, re.I) and not re.search(NOL, n, re.I): lab.append(('a', n, q.representative_point(), q.area))
            elif u in (1, 2, 3, 8, 9): lab.append(('p', n, q.representative_point(), q.area))
            elif u == 7: lab.append(({'school': 'e', 'college': 'e', 'university': 'e', 'hospital': 'h', 'clinic': 'h', 'religious': 'r'}.get(k, 'e'), n, q.representative_point(), q.area))
    use.sort(key=lambda q: -q[1].area)
    # ---------- buildings
    B = []; SPE = {'temple': 4, 'mosque': 4, 'church': 4, 'religious': 4, 'shrine': 4, 'gurudwara': 4, 'cathedral': 4, 'hospital': 3, 'school': 3, 'university': 3, 'college': 3, 'civic': 3, 'government': 3, 'public': 3, 'industrial': 2, 'warehouse': 2, 'factory': 2, 'commercial': 1, 'retail': 1, 'office': 1, 'hotel': 1, 'supermarket': 1, 'roof': 5, 'carport': 5, 'shelter': 5, 'train_station': 5}
    HOLE = []; UN = [u for u in UND.get(cid, []) if u[1] or (u[2] or 0) < 0]
    for x in d['building']:
        bb = WKB.loads(x['geometry']).bounds
        if any(max(abs(p - q) for p, q in zip(bb, u[0])) < 4e-6 for u in UN): continue
        g = load(x)
        if g.geom_type not in ('Polygon', 'MultiPolygon'): continue
        g = max(polys(ok(g)), key=lambda p: p.area, default=None)
        if g is None or g.area < 24: continue
        if not CLIP.contains(g.centroid): continue
        HOLE += [q for q in map(Polygon, g.interiors) if q.area > 130 and q.buffer(-3).area > 15]
        n = name(x); k = SPE.get(x['class'] or '', SPE.get(x['subtype'] or '', 0)); h = x['height'] or (x['num_floors'] or 0) * 3.3; B.append([Polygon(g.exterior), h, k, n, x['class'] or ''])
    raw = len(B); T = STRtree([b[0] for b in B]); camp = set()
    for i, b in enumerate(B):
        if b[0].area < 5000 or b[4] == 'train_station': continue
        t = sum(B[j][0].area for j in T.query(b[0]) if j != i and B[j][0].area < b[0].area and B[j][0].intersection(b[0]).area > .7 * B[j][0].area)
        if t > .3 * b[0].area or b[2] == 4 and b[0].area > 20000 and t: camp.add(i); use.append((7, b[0])); off.append(b[0])
    RL = STRtree([l for l, k, n in rail] + [l for _, l in trk] or [Point(9e9, 9e9)])
    for i, b in enumerate(B):
        if b[4] == 'train_station' and not len(RL.query(b[0].buffer(35), predicate='intersects')): camp.add(i)
    B = [b for i, b in enumerate(B) if i not in camp]; use.sort(key=lambda q: -q[1].area)
    # places of worship, monuments, schools and other large or named buildings are never built over
    keep = lambda b: b[0].area > 1250 or b[2] in (3, 4, 5) or (b[3] and b[0].area > 420)
    # ---------- where the city is busy, green, dense and well connected
    F = lambda: np.zeros((NG, NG)); ij = lambda x, y: (min(NG - 1, max(0, int((y + R) // CELL))), min(NG - 1, max(0, int((x + R) // CELL))))
    XY = [((j + .5) * CELL - R, (i + .5) * CELL - R) for i in range(NG) for j in range(NG)]; cells = np.array([Point(*q) for q in XY]); 
    def cover(gs):
        o = np.zeros(NG * NG); g = [q for q in gs if not q.is_empty]
        if g: t = STRtree(g); i, j = t.query(cells, predicate='intersects'); o[i] = 1
        return o.reshape(NG, NG)
    biz = F(); PW = {'restaurant': 2, 'casual_eatery': 2, 'fast_food_restaurant': 2, 'cafe': 2, 'coffee_shop': 2, 'shopping': 2, 'shopping_mall': 8, 'fashion_and_apparel_store': 2, 'food_and_beverage_store': 2, 'electronics_store': 2, 'movie_theater': 5, 'hotel': 1.5, 'specialty_store': 2, 'pharmacy_and_drug_store': 1.5, 'bar': 1.5, 'train_station': 8, 'metro_station': 8, 'historic_site': 2, 'bus_station': 4, 'market': 4}
    for x in d['place']:
        if x['operating_status'] and x['operating_status'] != 'open' or (x['confidence'] or 0) < .5: continue
        q = load(x)
        if abs(q.x) < R and abs(q.y) < R: i, j = ij(q.x, q.y); biz[i, j] = min(biz[i, j] + PW.get(x['basic_category'], .7), 40)
    stn = {}
    for x in d['infrastructure']:
        if x['class'] in ('subway_station', 'railway_station', 'railway_halt', 'station', 'light_rail_station', 'tram_stop'):
            g = load(x).centroid; n = re.sub(r'\s*\(.*?\)', '', name(x)); n = re.sub(r'\s*(Metro Station|Railway Station|Metro)$', '', n).strip()
            if n and CLIP.contains(g) and x['class'] != 'tram_stop' and n not in stn: stn[n] = (g, 'rail' in x['class'])
    if not stn:
        for x in d['place']:
            if x['basic_category'] in ('train_station', 'metro_station') and (x['confidence'] or 0) > .8:
                g = load(x); n = re.sub(r'\s*(Metro Station|Railway Station|Metro)$', '', name(x)).strip()
                if n and CLIP.contains(g) and n not in stn and all(g.distance(q[0]) > 250 for q in stn.values()): stn[n] = (g, 1)
    # two entries for one station: keep one
    S2 = {}
    for n, (g, r) in stn.items():
        m = next((k for k, v in S2.items() if v[0].distance(g) < (300 if r else 170)), None)
        if m is None: S2[n] = (g, r)
        elif len(n) < len(m): v = S2.pop(m); S2[n] = v
    stn = S2; dist = lambda a: distance_transform_edt(1 - a) * CELL if a.any() else np.full((NG, NG), 3000.)
    foot = gaussian_filter(np.sqrt(biz), 3.2); sd = np.full((NG, NG), 3000.)
    gx = np.array([q[0] for q in XY]).reshape(NG, NG); gy = np.array([q[1] for q in XY]).reshape(NG, NG)
    for g, r in stn.values(): sd = np.minimum(sd, np.hypot(gx - g.x, gy - g.y))
    main = cover([l.buffer(9) for l, cl, w, n in road if cl <= 3] + [q[3].buffer(9) for q in decks if q[1] <= 3]); high = cover([l.buffer(10) for l, cl, w, n in road if cl <= 1] + [q[3].buffer(10) for q in decks if q[1] <= 1]); grn = cover([g for u, g in use if u in (1, 3, 10, 14)]); wtr = cover(polys(water)); idc = cover(ind); built = F()
    for b in B: i, j = ij(b[0].centroid.x, b[0].centroid.y); built[i, j] += min(b[0].area, 900) / 400
    dens = gaussian_filter(built, 3); dm, dh, dg, dw = dist(main), dist(high), dist(grn), dist(wtr); pr = lambda a: (a.ravel().argsort().argsort() / a.size).reshape(a.shape); green = gaussian_filter(np.maximum(grn, wtr * .6), 5)
    FT = pr(foot * 1 + .9 * foot.max() * np.exp(-(sd / 260) ** 2) * .45 + .16 * foot.max() * np.exp(-dm / 40)); AC = pr(np.exp(-dm / 130) + 1.3 * np.exp(-dh / 260)); GR = pr(green + .25 * np.exp(-dg / 90) - .1 * np.clip(dens / (dens.max() + 1e-9), 0, 1)); SO = pr(green * .8 + .8 * np.exp(-dw / 260) - .9 * pr(dens)); DN = pr(dens)
    # ---------- plots: walk both sides of every road and look for a square of land
    minor = unary_union([l.buffer(w / 2, cap_style='flat') for l, cl, w, n in road if cl in (5, 6)]); hard = [l.buffer(w / 2 + 1.2, cap_style='flat') for l, cl, w, n in road if cl <= 4] + [l.buffer(6) for l, k, n in rail] + [l.buffer(5.5) for _, l in trk] + [q[3].buffer(q[2] / 2 + 2) for q in decks] + polys(water.buffer(5)) + polys(unary_union(off)) + [b[0].buffer(1.5) for b in B if keep(b)]
    HT = STRtree(hard); MT = STRtree(polys(minor)); mp = polys(minor); inner = CLIP.buffer(-26); BT = STRtree([b[0] for b in B]); hw = PL / 2
    def sq(x, y, a, s=hw): ca, sa = math.cos(a) * s, math.sin(a) * s; return Polygon([(x - ca + sa, y - sa - ca), (x + ca + sa, y + sa - ca), (x + ca - sa, y + sa + ca), (x - ca - sa, y - sa + ca)])
    cand = []
    for l, cl, w, n in road:
        if cl > 5 or cl == 0 or l.length < 30 or not l.intersects(CLIP): continue
        L = l.length; ls = l.simplify(4)
        for side in (1, -1):
            s = 20.
            while s < L - 14:
                p, q = l.interpolate(s - 9), l.interpolate(s + 9); a = math.atan2(q.y - p.y, q.x - p.x); m = l.interpolate(s); o = w / 2 + 2.6 + hw; x, y = m.x - math.sin(a) * o * side, m.y + math.cos(a) * o * side
                cand.append((x, y, a + (math.pi if side > 0 else 0), cl, n)); s += 9.5
    G = np.array([sq(*q[:3]) for q in cand]); okk = shapely.contains_properly(inner, G); i, j = HT.query(G, predicate='intersects'); okk[i] = False; idx = np.nonzero(okk)[0]
    mo = np.zeros(len(cand)); i, j = MT.query(G[idx], predicate='intersects')
    if len(i): np.add.at(mo, idx[i], shapely.area(shapely.intersection(G[idx[i]], np.array(mp)[j])) / PL ** 2)
    bo = np.zeros(len(cand)); i, j = BT.query(G[idx], predicate='intersects'); bb = np.array([b[0] for b in B])
    if len(i): np.add.at(bo, idx[i], shapely.area(shapely.intersection(G[idx[i]], bb[j])) / PL ** 2)
    sc = {k: 1 - 3.2 * mo[k] - .42 * bo[k] + (.1 if cand[k][3] <= 4 else 0) + (.05 if cand[k][4] else 0) + rnd.random() * .16 for k in idx if mo[k] < .13}
    order = sorted(sc, key=lambda k: -sc[k]); got = []; gg = []; quota = collections.Counter(); near = collections.defaultdict(list); reach = PL * 1.45
    def free(k):
        x, y = cand[k][:2]; I, J = int(x // 60), int(y // 60)
        for a in range(-1, 2):
            for b in range(-1, 2):
                for m in near[(I + a, J + b)]:
                    if math.hypot(cand[m][0] - x, cand[m][1] - y) < reach and G[m].distance(G[k]) < 1.4: return False
        return True
    def take(k): got.append(k); x, y = cand[k][:2]; near[(int(x // 60), int(y // 60))].append(k); quota[(int(x // 190), int(y // 190))] += 1
    pos = STRtree([Point(cand[k][0], cand[k][1]) for k in order]); left = set(order)
    for lim in range(2, 14):
        for k in order:
            if len(got) >= NP: break
            if k not in left or quota[(int(cand[k][0] // 190), int(cand[k][1] // 190))] >= lim: continue
            left.discard(k)
            if not free(k): continue
            take(k); cur = k
            # carry on along the same frontage so that plots sit in neat rows
            for dr in (1, -1):
                cur = k
                for _ in range(2):
                    x, y, a = cand[cur][:3]; tx, ty = x + math.cos(a) * (PL + 2) * dr, y + math.sin(a) * (PL + 2) * dr; best = None
                    for z in pos.query(Point(tx, ty).buffer(5.5)):
                        m = order[z]; da = abs((cand[m][2] - a + math.pi) % (2 * math.pi) - math.pi)
                        if m in left and da < .16 and sc[m] > .38 and quota[(int(cand[m][0] // 190), int(cand[m][1] // 190))] < lim + 1 and free(m): best = m if best is None or sc[m] > sc[best] else best
                    if best is None or len(got) >= NP: break
                    left.discard(best); take(best); cur = best
        if len(got) >= NP: break
    # ---------- what each plot is good for
    at = lambda f, x, y: float(f[ij(x, y)]); P = []
    for k in got: x, y, a, cl, n = cand[k]; P.append(dict(x=x, y=y, a=a, cl=cl, n=n, f=at(FT, x, y), c=at(AC, x, y), g=at(GR, x, y), s=at(SO, x, y), d=at(DN, x, y), m=min(at(sd, x, y), 2990), i=at(idc, x, y), hm=0))
    for p in P: p['f'] = min(1, p['f'] + (.05 if p['cl'] <= 3 else 0)); q = Point(p['x'], p['y']); p['hm'] = any(g.contains(q) for g in res)
    N = len(P); rk = lambda key: {id(p): i / max(1, N - 1) for i, p in enumerate(sorted(P, key=key))}; mk = rk(lambda p: p['f'] - .1 * p['i']); op = rk(lambda p: p['s'] - .25 * p['f'] + .15 * p['g']); fc = rk(lambda p: p['c'] * .7 + p['i'] * .8 - p['g'] * .25 - .3 * p['hm'] - .2 * abs(p['f'] - .4)); Z = {}
    for p in sorted(P, key=lambda p: -mk[id(p)])[:int(N * .26)]: Z[id(p)] = 0
    for p in sorted((p for p in P if id(p) not in Z), key=lambda p: -op[id(p)])[:int(N * .2)]: Z[id(p)] = 3
    for p in sorted((p for p in P if id(p) not in Z), key=lambda p: -fc[id(p)])[:int(N * .22)]: Z[id(p)] = 2
    for p in P: p['z'] = Z.get(id(p), 1)
    # one odd plot among many of another kind follows its neighbours
    for _ in range(2):
        nz = []
        for p in P: q = sorted(P, key=lambda r: (r['x'] - p['x']) ** 2 + (r['y'] - p['y']) ** 2)[1:6]; ct = collections.Counter(r['z'] for r in q if math.hypot(r['x'] - p['x'], r['y'] - p['y']) < 170); nz.append(ct.most_common(1)[0][0] if ct and ct.most_common(1)[0][1] >= 4 else p['z'])
        for p, z in zip(P, nz): p['z'] = z
    # ---------- address of every plot: the road it faces and the locality most businesses there give
    areas = [(n, g) for t, n, g, a in [(q[0], q[1], q[2], q[3]) for q in lab] if t == 'a']; AP = []; loc = []
    for x in d['land_use']:
        if x['class'] in ('residential', 'commercial', 'industrial', 'retail') and name(x):
            g = ok(load(x))
            if g.geom_type in ('Polygon', 'MultiPolygon') and g.area > 15000 and re.search(LOC, name(x), re.I) and not re.search(NOL, name(x), re.I) and not re.search(r'pvt|ltd|limited|office|society|apartment|colony gate', name(x), re.I): AP.append((name(x), g))
    for x in pickle.load(open('raw/_div.pkl', 'rb')).get(cid, []):
        n = name(x); g = WKB.loads(x['geometry']); g = shapely.transform(g, lambda a: np.column_stack([(a[:, 0] - lo0) * kx, (a[:, 1] - la0) * ky]))
        if not n or re.search(r"meow|friend|^ward|ward$|house|quarter$|^[A-Z]/|railway station|circle plaza|corporation|zone \d|\bdepot|\bsite\b|junction$|test |[|]", n, re.I) or re.search(NOL, n, re.I) or n.lower() in (cname.lower(), state.lower()): continue
        if g.geom_type == 'Point' and CLIP.contains(g): lab.append(('a', n, g, 60000)); loc.append((n, g))
    vote = collections.defaultdict(list); bad = {cname.lower(), state.lower(), 'india', 'delhi', 'new delhi', 'up', 'uttar pradesh', 'maharashtra', 'mumbai', 'bangalore', 'bengaluru', 'calcutta', 'madras', 'near', 'floor', 'karnataka', 'ncr', 'gurgaon', 'haryana'}
    f = f'raw/_ad_{cid}.pkl'
    if os.path.exists(f):
        toks = collections.Counter(); form = collections.defaultdict(collections.Counter); rows = []; al = [(load({'geometry': g}), ad) for g, ad in pickle.load(open(f, 'rb'))]; pile = collections.Counter((round(q.x / 4), round(q.y / 4)) for q, ad in al)
        for q, ad in al:
            s = ((ad or [{}])[0] or {}).get('freeform') or ''; o = set()
            if pile[(round(q.x / 4), round(q.y / 4))] > 7: continue
            for p in re.split(r'[,\n;|]', s):
                p = re.sub(r'\s+', ' ', p).strip(' .-'); m = re.search(r'\bsec(?:tor)?[\s\-.:]*0*(\d{1,3}\s?[A-Z]?)\b', p, re.I)
                if m: o.add('Sector ' + m.group(1).replace(' ', '').upper()); continue
                if 4 <= len(p) <= 24 and re.fullmatch(r"[A-Za-z][A-Za-z .'&-]+", p) and p.lower() not in bad and not re.search(r'near|opp|shop|floor|plot|road|\brd\b|\bst\b|\bave\b|salai|sarani|expy|expressway|rasta|marg|street|lane|quarters|hospital|\bbus\b|meow|friend|basement|\bflr\b|mansion|arcade|heights|builders|lahore|residences|elite|heaven|splendor|kalyana|material recovery|wework|palace|super|\bxing\b|compound|gautam budh|greater noida|building|tower|plaza|complex|behind|beside|above|office|block|house|bank|mall|centre|center|market place|hotel|society|apartment|district|state|phase|nagar palika|po\b|dist', p, re.I): k = p.lower(); form[k][p if not (p.isupper() or p.islower()) else p.title()] += 1; o.add(k)
            if o: rows.append((q, o)); toks.update(o)
        # a locality belongs here only if the shops that give it stand together
        if rows:
            loc_xy = collections.defaultdict(list)
            for q, o in rows:
                for k in o: loc_xy[k].append((q.x, q.y))
            for k, l in loc_xy.items():
                l = np.array(l); m = np.median(l, axis=0)
                if len(l) >= 6 and (np.hypot(l[:, 0] - m[0], l[:, 1] - m[1]) < 430).mean() < .62: toks[k] = 0
            t = STRtree([r[0] for r in rows])
            for i, p in enumerate(P):
                ct = collections.Counter()
                for z in t.query(Point(p['x'], p['y']).buffer(210)):
                    w = 1 / (40 + rows[z][0].distance(Point(p['x'], p['y'])))
                    for s in rows[z][1]:
                        if toks[s] >= 6: ct[s] += w
                if ct:
                    a, w = ct.most_common(1)[0]
                    if w > .3 * sum(ct.values()) or w > .05: p['v'], p['vw'] = (form[a].most_common(1)[0][0] if a in form else a), w
    rn = [(l, n) for l, cl, w, n in road if n and cl <= 5]; RT = STRtree([q[0] for q in rn]) if rn else None
    for p in P:
        q = Point(p['x'], p['y'])
        if not p['n'] and RT is not None: z = [k for k in RT.query(q.buffer(70))]; z.sort(key=lambda k: rn[k][0].distance(q)); p['n'] = rn[z[0]][1] if z else ''
        w = [n for n, g in AP if g.contains(q)]; p['ar'] = w[-1] if w else (p.get('v') if p.get('vw', 0) > .02 else None) or (min(loc, key=lambda r: r[1].distance(q))[0] if loc and min(loc, key=lambda r: r[1].distance(q))[1].distance(q) < 500 else '') or p.get('v') or area
    # ---------- the plots replace whatever small buildings and lanes stood there
    PG = [sq(p['x'], p['y'], p['a'], hw + .8) for p in P]; PT = STRtree(PG); gone = set(); i, j = PT.query(np.array([b[0] for b in B]), predicate='intersects') if B else ([], [])
    for a, b in zip(i, j):
        if B[a][0].intersection(PG[b]).area > 6: gone.add(int(a))
    B = [b for k, b in enumerate(B) if k not in gone]
    rd2 = []; PU = unary_union(PG)
    for l, cl, w, n in road:
        if cl >= 5: l = l.difference(PU)
        l = l.intersection(CLIP)
        for q in lines(l):
            if q.length > 4: rd2.append((q.simplify(.9 if cl < 5 else 1.2), cl, w, n))
    # ---------- fewer, simpler shapes for crowded old quarters
    def merge_small(B):
        g = [b[0].buffer(.9, join_style='mitre') for b in B]; u = polys(unary_union(g)); t = STRtree([b[0] for b in B]); out = []
        for q in u:
            q = Polygon(q.exterior).buffer(-.9, join_style='mitre')
            for r in polys(q):
                if r.area < 26: continue
                ks = t.query(r, predicate='intersects'); kk = [B[k] for k in ks]
                if not kk: continue
                if len(kk) == 1 or r.area < 620: b = max(kk, key=lambda z: z[0].area); out.append([r.simplify(1.3), b[1], b[2], b[3], b[4]]); continue
                mr = r.minimum_rotated_rectangle; co = list(mr.exterior.coords); e = max(((co[i], co[i + 1]) for i in range(4)), key=lambda e: math.dist(*e)); an = math.degrees(math.atan2(e[1][1] - e[0][1], e[1][0] - e[0][0])); o = r.centroid; rr = affinity.rotate(r, -an, origin=o); x0, y0, x1, y1 = rr.bounds; st = 21 if r.area < 5000 else 27; nx, ny = max(1, round((x1 - x0) / st)), max(1, round((y1 - y0) / st))
                for ax in range(nx):
                    for ay in range(ny):
                        cell = box(x0 + (x1 - x0) * ax / nx, y0 + (y1 - y0) * ay / ny, x0 + (x1 - x0) * (ax + 1) / nx, y0 + (y1 - y0) * (ay + 1) / ny)
                        for s in polys(rr.intersection(cell)):
                            if s.area > 34: s = affinity.rotate(s, an, origin=o).simplify(1.5); out.append([s, 0, max((z[2] for z in kk if z[2] != 4), default=0) if len(kk) < 5 else 0, '', ''])
        return out
    solo = [b for b in B if keep(b)]; rest = [b for b in B if not keep(b)]
    if len(B) > NB * .8: rest = merge_small(rest)
    B = solo + rest
    for b in B: b[0] = max(polys(ok(b[0].simplify(1.0))), key=lambda p: p.area, default=None)
    B = [b for b in B if b[0] is not None and b[0].area > 24]
    if HOLE:
        HT2 = STRtree(HOLE)
        for b in B:
            if b[0].area < 350: continue
            hs = [HOLE[k].simplify(1.0) for k in HT2.query(b[0]) if HOLE[k].area < .92 * b[0].area and b[0].buffer(1).contains(HOLE[k])]
            if hs: b[0] = max(polys(ok(b[0].difference(unary_union(hs)))), key=lambda p: p.area, default=b[0])
    for b in B:
        if not CLIP.contains(b[0]): b[0] = max(polys(ok(b[0].intersection(CLIP))), key=lambda p: p.area, default=Polygon())
        elif b[0].interiors:
            hp = max(map(Polygon, b[0].interiors), key=lambda q: q.area); pi = sum(g.intersection(hp).area for u, g in use if u == 2)
            if hp.area > 5000 and (b[4] == 'stadium' or 'stadium' in b[3].lower() or pi > .4 * hp.area): b[2] = 6; b[0] = Polygon(b[0].exterior.simplify(1.5), [hp.exterior.simplify(1.5)])
        if cid == 'amritsar' and b[2] == 4 and b[0].area < 900 and water.buffer(14).contains(b[0]) and b[0].centroid.distance(Point(13, -422)) < 90: b[2] = 7
    B = [b for b in B if b[0].area > 24]
    if len(B) > NB: B.sort(key=lambda b: -(b[0].area + (4000 if b[3] else 0))); B = B[:NB]
    # nothing tall stands on a flyover or a metro line: small things go, stations stay low
    OV = STRtree([q[3].buffer(q[2] / 2 + 1) for q in decks] + [l.buffer(3.4) for _, l in trk] or [Point(9e9, 9e9)]); hit = set(OV.query(np.array([b[0] for b in B]), predicate='intersects')[0].tolist())
    for k in hit: B[k].append('low'); B[k][2] = 3 if B[k][2] == 5 else B[k][2]
    B = [b for b in B if len(b) == 5 or b[0].area > 900]
    # ---------- heights. Few are recorded, so most are guessed from size, crowding and what is nearby
    TALL = {'gurugram': 1.5, 'mumbai': 1.25, 'bandra': 1.35, 'noida': 1.15, 'hyderabad': 1.3, 'charminar': .75, 'jaipur': .7, 'varanasi': .75, 'amritsar': .75, 'panaji': .8, 'chandigarh': .7, 'patna': .85}.get(cid, 1)
    for b in B:
        g = b[0]; q = g.centroid; h = b[1]; f, dn, ho = at(FT, q.x, q.y), at(DN, q.x, q.y), rnd.random()
        if not h:
            a = g.area; cp = 4 * math.pi * a / max(1, g.length ** 2)
            if b[2] == 5: h = 7.5 if a > 3000 else 5
            elif b[2] == 6: h = 17 if a > 14000 else 12
            elif b[2] == 7: h = 12
            elif b[2] == 4: h = 8 + 5 * ho
            elif b[2] == 3: h = 9 + 7 * ho
            elif b[2] == 2: h = 8 + 4 * ho
            elif a < 70: h = 3.4 + 4 * ho
            elif a < 260: h = 6.5 + 6 * ho + 3 * f
            elif a < 1100: h = (9 + 8 * ho + 9 * f * ho) if ho < .72 or dn > .75 or cp < .5 else (24 + 34 * (ho - .72) / .28) * TALL
            elif a < 4000: h = 10 + 16 * ho * (.4 + f)
            else: h = 12 + 13 * ho * (.3 + f)
            h *= .55 + .45 * TALL if h < 24 else 1
        b[1] = 5.5 if len(b) > 5 else min(120, max(3, h))
    B.sort(key=lambda b: (int((b[0].centroid.y + R) // 130), int((b[0].centroid.x + R) // 130)))
    # ---------- trees: parks, avenues and gaps between houses
    BT = STRtree([b[0].buffer(2.2) for b in B]); RP = STRtree([l.buffer(w / 2 + 1.1) for l, cl, w, n in rd2] + [q[3].buffer(q[2] / 2 + 2) for q in decks] + [l.buffer(5) for _, l in trk] + [l.buffer(5) for l, k, n in rail]); WT = STRtree(polys(water.buffer(3)) or [Point(9e9, 9e9)]); tr = []; PL2 = STRtree([sq(p['x'], p['y'], p['a'], hw + 1.6) for p in P]); PI = STRtree([g for u, g in use if u in (2, 9)] or [Point(9e9, 9e9)])
    def tree(x, y, k):
        q = Point(x, y)
        if CLIP.buffer(-6).contains(q) and not len(BT.query(q, predicate='intersects')) and not len(RP.query(q, predicate='intersects')) and not len(WT.query(q, predicate='intersects')) and not len(PL2.query(q, predicate='intersects')) and not len(PI.query(q, predicate='intersects')): tr.append((x, y, k))
    gu = [(u, g.intersection(CLIP)) for u, g in use if u in (1, 3)]; ga = sum(g.area for u, g in gu); per = max(150, ga / 1500)
    for u, g in gu:
        n = int(g.area / (per if u == 1 else per * .7)); 
        if n < 1 and g.area > 300: n = 1
        x0, y0, x1, y1 = g.bounds if not g.is_empty else (0, 0, 0, 0); k = 0; t = 0; pg = shapely.prepare(g)
        while k < n and t < n * 6:
            t += 1; x, y = rnd.uniform(x0, x1), rnd.uniform(y0, y1)
            if g.contains(Point(x, y)): tree(x, y, 0); k += 1
    for l, cl, w, n in rd2:
        if cl in (2, 3, 4) and len(tr) < 2500:
            s = 8.
            while s < l.length - 8:
                q, q2 = l.interpolate(s), l.interpolate(min(l.length, s + 2)); a = math.atan2(q2.y - q.y, q2.x - q.x)
                for sd2 in (1, -1): tree(q.x - math.sin(a) * (w / 2 + 2.4) * sd2, q.y + math.cos(a) * (w / 2 + 2.4) * sd2, 1)
                s += 24 if cl > 2 else 19
    for _ in range(2600):
        if len(tr) >= 3000: break
        tree(rnd.uniform(-R, R), rnd.uniform(-R, R), 2)
    # ---------- road names, laid along the straightest stretches
    rl = []; byn = collections.defaultdict(list)
    for l, cl, w, n in rd2:
        if n and cl <= 5: byn[(n, cl)].append((l, w))
    for (n, cl), ls in byn.items():
        m = linemerge(MultiLineString([l for l, w in ls])) if len(ls) > 1 else ls[0][0]; need = len(n) * (7.4 if cl <= 2 else 6.2 if cl <= 4 else 4.6); best = []
        for l in lines(m):
            s = 0
            while s + need < l.length:
                a, b = l.interpolate(s), l.interpolate(s + need); mid = l.interpolate(s + need / 2); bend = need - a.distance(b)
                if bend < need * .02: best.append((bend + rnd.random() * .5, (a.x + b.x) / 2 * .5 + mid.x * .5, (a.y + b.y) / 2 * .5 + mid.y * .5, math.atan2(b.y - a.y, b.x - a.x)))
                s += need * .6
        best.sort(); us = []
        for _, x, y, a in best:
            if all(math.hypot(x - q[0], y - q[1]) > (700 if cl <= 4 else 2000) for q in us): us.append((x, y))
            else: continue
            if a > math.pi / 2: a -= math.pi
            if a <= -math.pi / 2: a += math.pi
            rl.append((cl, n, x, y, a))
            if len(us) >= (3 if cl <= 3 else 2): break
    rl.sort(key=lambda q: (q[0], len(q[1]))); rl = [q for q in rl if q[0] <= 4][:80] + [q for q in rl if q[0] == 5][:70]
    # ---------- place labels: at most one of each name, spaced out
    for b in B:
        if b[3] and (b[0].area > 1900 or b[4] in ('temple', 'mosque', 'church', 'cathedral', 'gurudwara', 'museum', 'stadium', 'train_station', 'palace', 'fort', 'monument')) and not re.search(r'pvt|ltd|limited|block|tower [a-z0-9]\b|office|staff|hostel|quarter|gate|police|army|navy|barrack', b[3], re.I): lab.append(('r' if b[2] == 4 else 'h' if b[4] == 'hospital' else 'l', b[3], b[0].centroid, b[0].area * 6))
    for n, (g, r) in stn.items(): lab.append(('s', n, g, 9e9))
    W8 = {'s': 0, 'a': 1, 'w': 1, 'p': 2, 'l': 2, 'r': 3, 'h': 3, 'e': 4}; lab.sort(key=lambda q: (W8[q[0]], -q[3])); L2 = []; seen = set()
    for t, n, g, a in lab:
        if t == 'r' or n.lower() in seen or len(n) < 3 or not CLIP.buffer(-20).contains(g) or re.search(r'pvt|ltd|limited|toilet|parking|army|navy|naval|cantonment|defence|military|staff|quarters?$|officer|police|ministry|commission|authority|election|court|intelligence|\braw\b|jail|prison|secretariat|embassy|consulate|kabrastan|cemetery|crematori|graveyard|sm[ae]sh|masjid|mosque|mandir|temple|church|gurdwara|gurudwara|cathedral|dargah|agyari|imambara', n, re.I): continue
        if t == 'l' and (not re.search(r'mall|market|bazaa?r|plaza|museum|stadium|garden|memorial|palace|mahal|fort\b|gate\b|library|theat|cinema|planetarium|\bzoo|aquarium|university|college|hotel|trade|hall|observatory|galleria|central|arena|auditorium|gymkhana|club|minar|haveli|\bplace|\bcity|convention|cultural|centre\b|center\b', n, re.I) or re.search(r'bank|insurance|hdfc|icici|\blic\b|service|medical|diagnos|coaching|training|call cent|data cent', n, re.I)): continue
        if t == 'e' and not re.search(r'university|college|institute|\bIIT|planetarium', n, re.I): continue
        if t in 'he' and sum(1 for q in L2 if q[0] in 'he') >= 6: continue
        if t == 'p' and re.search(r'burial|grave|kabr|daira|villa$|inspector|parade ground no|depot', n, re.I): continue
        if t == 'a' and re.search(r'apartments?$|rest house|towers?$|berth|house$|bhav?w?an$|press$|hostel|headquart|dormitor|school|residenc|villas?$|heights|campus|enclave office|society', n, re.I): continue
        sp = {'s': 0, 'a': 150, 'w': 200, 'p': 130, 'l': 95, 'r': 120, 'h': 120, 'e': 130}[t]
        if any(math.hypot(g.x - q[2], g.y - q[3]) < (sp if q[0] != 's' or t == 'a' else 70) for q in L2): continue
        seen.add(n.lower()); L2.append((t, n, g.x, g.y))
        if len(L2) >= 90: break
    # ---------- the first two plots: good soil beside a decent street of shops, with land around to grow into
    def st(p, q):
        ds = math.hypot(p['x'] - q['x'], p['y'] - q['y']); nb = sum(1 for r in P if math.hypot(r['x'] - (p['x'] + q['x']) / 2, r['y'] - (p['y'] + q['y']) / 2) < 170); return .9 * p['s'] - .5 * p['f'] + .5 * (1 - abs(q['f'] - .72) * 2) - max(0, ds - 60) / 260 + min(nb, 12) * .035 - max(abs(p['x']), abs(p['y'])) / 5200 - max(0, max(abs(p['x']), abs(p['y'])) - 1000) / 400
    fr = sorted(P, key=lambda p: -(p['s'] - .3 * p['f']))[:140]; ss = sorted((p for p in P if .42 < p['f'] < .93 and p['z'] in (0, 1)), key=lambda p: -p['f']); bs = max(((st(p, q), P.index(p), P.index(q)) for p in fr for q in ss if p is not q and 38 < math.hypot(p['x'] - q['x'], p['y'] - q['y']) < 330), default=(0, 0, 1))
    P[bs[1]]['z'] = 3; 
    # ---------- pack
    cx = lambda g: g.intersection(CLIP); o = dict(v=1, id=cid, city=cname, area=area, state=state, at=[la0, lo0], r=R)
    pk = Pack(); n = 0
    for u, g in use:
        for q in polys(cx(g).simplify(1.6)):
            if q.area < 200: continue
            pk.n(u); hs = [h for h in q.interiors if Polygon(h).area > 120]; pk.n(len(hs)); ring(pk, q.exterior); [ring(pk, h) for h in hs]; n += 1
    o['use'] = [n, str(pk)]; pk = Pack(); n = 0
    for q in polys(cx(water)):
        if q.area < 60: continue
        hs = [h for h in q.interiors if Polygon(h).area > 60]; pk.n(len(hs)); ring(pk, q.exterior); [ring(pk, h) for h in hs]; n += 1
    o['water'] = [n, str(pk)]; pk = Pack(); n = 0
    for l, cl, w, nm in sorted(rd2, key=lambda q: -q[1]):
        if cl == 8 and l.length < 12: continue
        c2 = list(l.coords); pk.n(cl); pk.n(round(w * 2)); pk.n(nid(nm) if cl <= 5 else -1); pk.n(len(c2)); [pk.pt(*q[:2]) for q in c2]; n += 1
    o['road'] = [n, str(pk)]; pk = Pack(); n = 0
    def runs(p):
        r = []
        for q in p:
            if CLIP.contains(Point(q[0], q[1])): r.append(q)
            elif r: yield r; r = []
        if r: yield r
    for p, cl, w, l in decks:
        for r in runs(p):
            if len(r) > 2: pk.n(cl); pk.n(round(w * 2)); pk.n(len(r)); [(pk.pt(q[0], q[1]), pk.n(round(q[2] * 2))) for q in r]; n += 1
    o['deck'] = [n, str(pk)]; pk = Pack(); n = 0
    for p, l in trk:
        for r in runs(p):
            if len(r) > 3: pk.n(1); pk.n(len(r)); [(pk.pt(q[0], q[1]), pk.n(round(q[2] * 2))) for q in r]; n += 1
    gm = linemerge(MultiLineString([p for p, k, nm in rail])) if len(rail) > 1 else (rail[0][0] if rail else None)
    for l in lines(cx(gm)) if gm is not None else []:
        if l.length > 40: c2 = list(l.simplify(1.2).coords); pk.n(0); pk.n(len(c2)); [(pk.pt(q[0], q[1]), pk.n(0)) for q in c2]; n += 1
    o['rail'] = [n, str(pk)]; pk = Pack()
    n = 0
    for b in B:
        if b[2] == 6: pk.n(round(b[1])); pk.n(6); ring(pk, b[0].exterior); ring(pk, b[0].interiors[0]); n += 1; continue
        for i, q in enumerate(cut(b[0])): pk.n(round(b[1])); pk.n(b[2] + (8 if i else 0)); ring(pk, q.exterior); n += 1
    o['bld'] = [n, str(pk)]; pk = Pack()
    for x, y, k in tr: pk.pt(x, y); 
    o['tree'] = [len(tr), str(pk)]; q8 = lambda v: round(v * 99); A = []
    for p in P: A += [round(p['x'] * 2), round(-p['y'] * 2), round(math.degrees(-p['a'])) % 360, p['z'], q8(p['f']), q8(p['c']), q8(p['g']), q8(p['s']), round(p['m'] / 10), nid(p['n']), nid(p['ar'])]
    o['plot'] = A; o['start'] = [bs[1], bs[2]]; o['lab'] = [[t, nid(n), round(x * 2), round(-y * 2)] for t, n, x, y in L2]; o['rn'] = [[cl, nid(n), round(x * 2), round(-y * 2), round(math.degrees(-a))] for cl, n, x, y, a in rl]; o['stn'] = [[nid(n), round(g.x * 2), round(-g.y * 2), int(r)] for n, (g, r) in stn.items()]; o['names'] = names
    os.makedirs('cities', exist_ok=True); s = json.dumps(o, ensure_ascii=False, separators=(',', ':')); open(f'cities/{cid}.json', 'w').write(s)
    # a tiny street plan for the city card
    th = Pack(); tn = 0
    for l, cl, w, nm in rd2 + [(q[3].intersection(CLIP), q[1], q[2], '') for q in decks]:
        if cl > 4: continue
        for q in lines(l):
            q = q.simplify(9)
            if q.length > 45: c2 = list(q.coords); th.n(cl); th.n(len(c2)); [th.pt(a / 16, b / 16) for a, b in [z[:2] for z in c2]]; tn += 1
    tw = Pack(); wn = 0
    for q in polys(cx(water).simplify(14)):
        if q.area > 4000: tw.n(0); ring(tw, affinity.scale(q, 1 / 16, 1 / 16, origin=(0, 0)).exterior); wn += 1
    for u, g in use:
        if u in (1, 3):
            for q in polys(cx(g).simplify(14)):
                if q.area > 12000: tw.n(1); ring(tw, affinity.scale(q, 1 / 16, 1 / 16, origin=(0, 0)).exterior); wn += 1
    zz = collections.Counter(p['z'] for p in P); info = dict(id=cid, city=cname, area=area, state=state, roads=[tn, str(th)], fill=[wn, str(tw)], n=len(P), z=[zz[i] for i in range(4)], stn=len(stn), wat=round(cx(water).area / CLIP.area * 100), grn=round(unary_union([cx(g) for u, g in use if u in (1, 3, 14)] or [Polygon()]).area / CLIP.area * 100), biz=len(d['place']))
    pickle.dump((B, rd2, decks, trk, use, water, P, tr, L2, rl, bs, stn, rail), open(f'raw/_v_{cid}.pkl', 'wb'))
    print(f'{cid}: {raw} buildings -> {len(B)}, roads {len(rd2)}, decks {len(decks)}, metro {len(trk)}, plots {len(P)} zones {[zz[i] for i in range(4)]}, trees {len(tr)}, labels {len(L2)}, road names {len(rl)}, stations {list(stn)[:6]}, start {bs[0]:.2f} {P[bs[1]]["n"]}, {P[bs[1]]["ar"]} / {P[bs[2]]["n"]}, {len(s) // 1024} KB, {time.time() - t0:.0f}s', flush=True); return info

if __name__ == '__main__':
    for i in sys.argv[1].split(','):
        info = city(i); json.dump(info, open(f'cities/_{i}.json', 'w'), ensure_ascii=False)
