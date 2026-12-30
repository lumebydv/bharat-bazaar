import ov, pickle, sys, os, time
from cities import C
ov.COLS['place'] = ['geometry', 'bbox', 'addresses']
want = sys.argv[1].split(',')
for c in C:
    f = f'raw/_ad_{c[0]}.pkl'
    if c[0] not in want or os.path.exists(f): continue
    t = time.time(); r = ov.theme('place', ov.box(c[4], c[5], 3.4)); pickle.dump([(x['geometry'], x['addresses']) for x in r], open(f, 'wb')); print(c[0], len(r), f'{time.time()-t:.0f}s', flush=True)
