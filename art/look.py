# bays lit as the game would, to judge them. python look.py out.png [bay ...]
import sys, glob, numpy as np; from PIL import Image
ids = [int(x) for x in sys.argv[2:]] or [int(f[-6:-4]) for f in sorted(glob.glob('out/bay*.npz'))]; cols = min(9, len(ids)); S = 3; tiles = []
for q, n in enumerate(ids):
    d = np.load(f'out/bay{n:02d}.npz'); s = np.array([-.45, .62, .64]); s = s / np.linalg.norm(s); B = {'L': (-1, .35, .55), 'R': (1, .35, .55), 'T': (0, 1, .55), 'F': (0, .25, 1)}; w = {k: max(0, float(np.dot(s, np.array(v) / np.linalg.norm(v)))) ** 6 for k, v in B.items()}; t = sum(w.values()); sun = sum(d[k] * w[k] for k in B) / t
    wall = np.array([(.72, .50, .30), (.70, .66, .56), (.45, .55, .58), (.72, .36, .24)][q % 4]); k = d['kind']; a = d['albedo'] * (1 + k[:, :, :1] * (wall / .78 - 1)); c = a * (sun[..., None] * np.array([3.1, 2.8, 2.4]) + d['sky'][..., None] * np.array([.75, .95, 1.25])) + k[:, :, 1:2] * np.array([.10, .14, .19]) + d['sign'][..., None] * 0
    c = np.clip(c * .30, 0, None); c = (c * (2.51 * c + .03)) / (c * (2.43 * c + .59) + .14); tiles.append(Image.fromarray((np.clip(c, 0, 1) ** (1 / 2.2) * 255).astype(np.uint8)).resize((128 * S // 1, 126 * S), Image.LANCZOS))
rows = -(-len(tiles) // cols); im = Image.new('RGB', (cols * 384, rows * 378))
for i, t in enumerate(tiles): im.paste(t, ((i % cols) * 384, (i // cols) * 378))
im.thumbnail((1800, 1800)); im.save(sys.argv[1], quality=90)
