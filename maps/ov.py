# Reads one city square out of the open Overture dataset with ranged requests: only the row groups that touch the square.
import io, sys, json, os, math, time, pickle, urllib.request, pyarrow.parquet as pq, pyarrow as pa, pyarrow.compute as pc
from concurrent.futures import ThreadPoolExecutor
from cities import C
IDX = pq.read_table('idx.parquet', columns=['collection', 'assets', 'bbox']).to_pylist()
def box(lat, lon, km): dy = km / 2 / 110.95; dx = km / 2 / (111.32 * math.cos(math.radians(lat))); return lon - dx, lat - dy, lon + dx, lat + dy
class Http(io.RawIOBase):
    def __init__(s, url):
        s.u = url; s.p = 0; s.cache = {}
        r = urllib.request.urlopen(urllib.request.Request(url, method='HEAD'), timeout=60); s.n = int(r.headers['Content-Length'])
    def readable(s): return True
    def seekable(s): return True
    def tell(s): return s.p
    def seek(s, o, w=0): s.p = o if w == 0 else s.p + o if w == 1 else s.n + o; return s.p
    def get(s, a, b):
        for t in range(5):
            try: return urllib.request.urlopen(urllib.request.Request(s.u, headers={'Range': f'bytes={a}-{b - 1}'}), timeout=120).read()
            except Exception as e: err = e; time.sleep(1.5 * (t + 1))
        raise err
    def read(s, n=-1):
        if n < 0: n = s.n - s.p
        n = min(n, s.n - s.p); a = s.p; k = (a, n)
        if k not in s.cache: s.cache[k] = s.get(a, a + n)
        s.p += n; return s.cache[k]
    def readinto(s, b): d = s.read(len(b)); b[:len(d)] = d; return len(d)
FILES = {}
def pf(url):
    if url not in FILES:
        h = Http(url); FILES[url] = pq.ParquetFile(h, pre_buffer=False)
    return FILES[url]
COLS = {'building': ['geometry', 'bbox', 'height', 'num_floors', 'class', 'subtype', 'names'], 'segment': ['geometry', 'bbox', 'subtype', 'class', 'names', 'road_flags', 'rail_flags', 'level_rules', 'subclass'], 'land_use': ['geometry', 'bbox', 'subtype', 'class', 'names'], 'water': ['geometry', 'bbox', 'subtype', 'class', 'names'], 'land': ['geometry', 'bbox', 'subtype', 'class'], 'infrastructure': ['geometry', 'bbox', 'subtype', 'class', 'names'], 'place': ['geometry', 'bbox', 'names', 'basic_category', 'confidence', 'operating_status']}
def groups(f, b):
    m = f.metadata; ix = {m.schema.column(i).path: i for i in range(m.num_columns)}; out = []
    for i in range(m.num_row_groups):
        g = m.row_group(i); s = {k: g.column(ix['bbox.' + k]).statistics for k in ('xmin', 'xmax', 'ymin', 'ymax')}
        if any(v is None or not v.has_min_max for v in s.values()): out.append(i); continue
        if s['xmin'].min <= b[2] and s['xmax'].max >= b[0] and s['ymin'].min <= b[3] and s['ymax'].max >= b[1]: out.append(i)
    return out
def theme(kind, b):
    rows = []
    for it in IDX:
        if it['collection'] != kind: continue
        q = eval(it['bbox']) if isinstance(it['bbox'], str) else it['bbox']
        if q['xmin'] > b[2] or q['xmax'] < b[0] or q['ymin'] > b[3] or q['ymax'] < b[1]: continue
        a = it['assets']; a = eval(a) if isinstance(a, str) else a; f = pf(a['aws']['href']); gs = groups(f, b)
        for g in gs:
            t = f.read_row_group(g, columns=COLS[kind]); bb = t['bbox'].combine_chunks(); k = lambda n: pc.struct_field(bb, n)
            m = pc.and_(pc.and_(pc.less_equal(k('xmin'), b[2]), pc.greater_equal(k('xmax'), b[0])), pc.and_(pc.less_equal(k('ymin'), b[3]), pc.greater_equal(k('ymax'), b[1]))); t = t.filter(m).drop_columns(['bbox'])
            if t.num_rows: rows += t.to_pylist()
    return rows
def city(c, km=3.4):
    i, _, _, _, la, lo = c; f = f'raw/{i}.pkl'
    if os.path.exists(f): return pickle.load(open(f, 'rb'))
    b = box(la, lo, km); d = {k: theme(k, b) for k in COLS}; pickle.dump(d, open(f, 'wb')); return d
if __name__ == '__main__':
    want = sys.argv[1].split(',') if len(sys.argv) > 1 else [c[0] for c in C]
    for c in C:
        if c[0] not in want: continue
        t = time.time()
        try: d = city(c); print(c[0], {k: len(v) for k, v in d.items()}, f'{time.time() - t:.0f}s', flush=True)
        except Exception as e: print(c[0], 'FAILED', repr(e)[:300], flush=True)
