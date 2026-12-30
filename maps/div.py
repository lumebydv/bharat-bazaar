import ov, pickle
from cities import C
ov.COLS['division'] = ['geometry', 'bbox', 'names', 'subtype', 'class']; out = {}
for c in C:
    b = ov.box(c[4], c[5], 3.4); r = ov.theme('division', b); out[c[0]] = r; print(c[0], len(r), [(x['names'] or {}).get('primary') for x in r][:9], flush=True)
pickle.dump(out, open('raw/_div.pkl', 'wb'))
