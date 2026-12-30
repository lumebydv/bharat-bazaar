# Which building outlines are below ground, or raised: a small extra read next to ov.py
import pickle, sys, time; from ov import *
def und(b):
    rows = []; seen = set()
    for it in IDX:
        if it['collection'] != 'building': continue
        q = eval(it['bbox']) if isinstance(it['bbox'], str) else it['bbox']
        if q['xmin'] > b[2] or q['xmax'] < b[0] or q['ymin'] > b[3] or q['ymax'] < b[1]: continue
        a = it['assets']; a = eval(a) if isinstance(a, str) else a; f = pf(a['aws']['href'])
        names = f.schema_arrow.names; cols = [c for c in ('bbox', 'is_underground', 'level', 'min_height', 'class') if c in names]
        for g in groups(f, b):
            t = f.read_row_group(g, columns=cols); bb = t['bbox'].combine_chunks(); k = lambda n: pc.struct_field(bb, n)
            m = pc.and_(pc.and_(pc.less_equal(k('xmin'), b[2]), pc.greater_equal(k('xmax'), b[0])), pc.and_(pc.less_equal(k('ymin'), b[3]), pc.greater_equal(k('ymax'), b[1]))); t = t.filter(m)
            for r in t.to_pylist():
                if r.get('is_underground') or r.get('level') not in (None, 0) or r.get('min_height'): bx = r['bbox']; rows.append(((bx['xmin'], bx['ymin'], bx['xmax'], bx['ymax']), bool(r.get('is_underground')), r.get('level'), r.get('min_height'), r['class']))
    return rows
if __name__ == '__main__':
    o = {}; t = time.time()
    try: o = pickle.load(open('raw/_und.pkl', 'rb'))
    except FileNotFoundError: pass
    for i, _, _, _, la, lo in C:
        if i in o: continue
        try: o[i] = und(box(la, lo, 3.4))
        except Exception as e: print(i, 'failed', e, flush=True); continue
        u = o[i]; print(i, len(u), 'below', sum(1 for x in u if x[1] or (x[2] or 0) < 0), 'raised', sum(1 for x in u if (x[2] or 0) > 0 or x[3]), [x[4] for x in u if x[4]][:8], f'{time.time() - t:.0f}s', flush=True); pickle.dump(o, open('raw/_und.pkl', 'wb'))
