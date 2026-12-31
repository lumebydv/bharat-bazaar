# Photographs of Indian trees from three heights, lit from six sides and by the open sky, for the game to light live. python trees.py [kind ...]
import os, sys, math, random, time, numpy as np, bpy, addon_utils; from mathutils import Vector
HERE = os.path.dirname(os.path.abspath(__file__)); OUT = os.path.join(HERE, "out", ""); os.makedirs(OUT, exist_ok=True); addon_utils.enable("cycles", default_set=True); sc = bpy.context.scene
for o in list(bpy.data.objects): bpy.data.objects.remove(o)
KINDS = ["neem", "mango", "peepal", "ashoka", "gulmohar", "eucalyptus", "coconut", "date", "amaltas", "bush", "wheat", "greens", "cane", "tea", "marigold"]; ELS = (22, 48, 76); PX, OV = 128, 3
R = random.Random(1); V, F, C = [], [], []
def rnd(): return Vector((R.gauss(0, 1), R.gauss(0, 1), R.gauss(0, 1))).normalized()
def quad(c, u, v, col): i = len(V); V.extend([c - u - v, c + u - v, c + u + v, c - u + v]); F.append((i, i + 1, i + 2, i + 3)); C.append(col)
def tube(p, q, r0, r1, col, n=6):
    d = (q - p).normalized(); a = d.cross(Vector((.3, .9, .1))).normalized(); b = a.cross(d); i = len(V)
    for k in range(n): w = a * math.cos(6.2832 * k / n) + b * math.sin(6.2832 * k / n); V.extend([p + w * r0, q + w * r1])
    for k in range(n): j = (k + 1) % n; F.append((i + 2 * k, i + 2 * j, i + 2 * j + 1, i + 2 * k + 1)); C.append(col)
def leaves(c, s, n, size, col, flat=.7, up=.7):
    for _ in range(n):
        p = c + Vector((R.gauss(0, s), R.gauss(0, s), R.gauss(0, s * flat))); m = (rnd() + Vector((0, 0, up))).normalized(); u = m.cross(rnd()).normalized(); w = m.cross(u); q = size * R.uniform(.6, 1.25); t = R.uniform(.7, 1.3); g = R.uniform(-.1, .12); quad(p, u * q, w * q * .55, (col[0] * t * (1 + g), col[1] * t, col[2] * t * (1 - g)))
BARK, PALE = (.13, .09, .065), (.36, .32, .27)
def broad(h, w, col, trunk=.24, lumps=26, dens=150, size=.13, holes=.7, bark=BARK, bloom=None, dome=1., thick=.05):
    lo = h * trunk; fork = Vector((R.uniform(-.3, .3), R.uniform(-.3, .3), lo)); tube(Vector((0, 0, -.3)), fork, thick * h ** .8 + .06, thick * .75 * h ** .8 + .04, bark, 8); limbs = []
    for i in range(8): a = i * 2.4 + R.uniform(-.4, .4); e = R.uniform(.3, 1.3); L = R.uniform(.28, .46) * h; q = fork + Vector((math.cos(a) * math.sin(e) * L * w / h, math.sin(a) * math.sin(e) * L * w / h, math.cos(e) * L)); tube(fork, q, .05 * h ** .6, .03, bark, 5); limbs.append(q)
    mid = Vector((0, 0, lo + (h - lo) * .52)); rx, rz = w * .5, (h - lo) * .52; off = [R.uniform(0, 6.28) for _ in range(6)]
    for i in range(lumps):
        d = rnd(); d.z = d.z * .8 + .12; az = math.atan2(d.y, d.x); wob = 1 + .17 * math.sin(3 * az + off[0]) + .12 * math.sin(5 * az + off[1] + 3 * d.z); k = R.uniform(.45, 1.) ** .55 * wob; p = mid + Vector((d.x * rx * k, d.y * rx * k, d.z * rz * k * (dome if d.z > 0 else .75)))
        if math.sin(2.1 * p.x + off[3]) * math.sin(1.9 * p.z + off[4]) * math.sin(1.7 * p.y + off[5]) > holes: continue
        tube(min(limbs, key=lambda q: (q - p).length), p, .035, .012, bark, 3); r = R.uniform(.45, .9) * (h / 9) ** .5; c = tuple(v * R.uniform(.8, 1.2) * (.85 + .22 * d.z) for v in col); leaves(p, r * .62, int(dens * r * r + 40), size, c)
        if bloom and R.random() < bloom[1]: leaves(p + Vector((0, 0, r * .5)), r * .55, int(dens * r * r * bloom[2]), size * .8, bloom[0], .45, 1.4)
def frond(top, a, el, L, col, wide, n=9, droop=.32):
    d = Vector((math.cos(a) * math.cos(el), math.sin(a) * math.cos(el), math.sin(el))); p = top.copy()
    for k in range(n):
        q = p + d * (L / n); side = d.cross(Vector((0, 0, 1))).normalized(); s = wide * math.sin(math.pi * (.12 + .85 * k / n)); t = R.uniform(.8, 1.2)
        for m in range(4): e, g = p.lerp(q, m / 4), p.lerp(q, (m + .55) / 4); i0 = len(V); V.extend([e, g, g + side * s + d * s * .5 - Vector((0, 0, s * .55)), e + side * s + d * s * .5 - Vector((0, 0, s * .55)), e, g, g - side * s + d * s * .5 - Vector((0, 0, s * .55)), e - side * s + d * s * .5 - Vector((0, 0, s * .55))]); F.extend([(i0, i0 + 1, i0 + 2, i0 + 3), (i0 + 4, i0 + 5, i0 + 6, i0 + 7)]); C.extend([tuple(c * t for c in col)] * 2)
        p = q; d = (d + Vector((0, 0, -droop * (k + 1) / n * 1.1))).normalized()
def palm(h, col, n, L, wide, bark, nuts=None):
    top = Vector((.5, .1, h - L * .42)); k = Vector((.0, 0, h * .4)); tube(Vector((0, 0, -.3)), k, .21, .16, bark, 8); tube(k, top, .16, .13, bark, 8)
    for i in range(n): frond(top, i * 2.4 + R.uniform(-.2, .2), R.uniform(-.45, 1.3), L * R.uniform(.85, 1.1), col, wide)
    if nuts: leaves(top - Vector((0, 0, .3)), .22, 60, .1, nuts)
def tree(k):   # returns its height in metres
    if k in ("wheat", "greens", "cane", "tea", "marigold"): return patch(k)
    if k == "neem": broad(9, 8.4, (.052, .085, .022), .26, 78, 190, .115, .72); return 9.6
    if k == "mango": broad(8, 9, (.026, .055, .016), .2, 84, 230, .13, .95); return 8.6
    if k == "peepal": broad(12, 12.5, (.060, .105, .026), .2, 104, 165, .155, .75, (.28, .24, .19), thick=.07); return 12.8
    if k == "ashoka":
        h = 9.5; tube(Vector((0, 0, -.3)), Vector((0, 0, h)), .14, .03, BARK, 6)
        for i in range(34): t = .06 + .93 * i / 33; r = (.95 * math.sin(math.pi * min(1, .28 + t * .72)) ** .7 + .08) * R.uniform(.88, 1.1); leaves(Vector((R.uniform(-.12, .12), R.uniform(-.12, .12), h * t)), r * .55, 210, .13, tuple(c * R.uniform(.85, 1.15) for c in (.030, .066, .018)), .5, -.2)
        return h + .5
    if k == "gulmohar": broad(7.5, 10.5, (.055, .10, .022), .32, 78, 130, .105, .75, dome=.62, bloom=((.62, .050, .012), .75, 1.1)); return 6.6
    if k == "eucalyptus": broad(13, 6, (.072, .098, .052), .4, 52, 105, .13, .55, PALE, thick=.032); return 13.8
    if k == "coconut": palm(11.5, (.060, .105, .028), 24, 3.4, .55, (.24, .21, .17), (.16, .15, .04)); return 12.6
    if k == "date": palm(7, (.075, .100, .050), 40, 2.6, .30, (.17, .125, .08)); return 7.8
    if k == "amaltas": broad(7.5, 7, (.060, .11, .025), .28, 60, 135, .11, .75, bloom=((.70, .48, .02), .55, .8)); return 8
    if k == "bush": [leaves(Vector((R.uniform(-.8, .8), R.uniform(-.8, .8), R.uniform(.35, .95))), .33, 160, .07, tuple(c * R.uniform(.8, 1.25) for c in (.045, .085, .022)), .8) for _ in range(20)]; return 1.7
def blade(x, y, h, w, lean, col, tip=None, n=3):
    a = R.uniform(0, 6.28); d = Vector((math.cos(a), math.sin(a), 0)); s = Vector((-d.y, d.x, 0)); p = Vector((x, y, 0))
    for k in range(n): t0, t1 = k / n, (k + 1) / n; a0, a1 = [Vector((x, y, h * t)) + d * lean * h * t * t for t in (t0, t1)]; w0, w1 = w * (1 - t0 * .6), w * (1 - t1 * .75); i = len(V); V.extend([a0 - s * w0, a0 + s * w0, a1 + s * w1, a1 - s * w1]); F.append((i, i + 1, i + 2, i + 3)); C.append(tuple(c * (.55 + .6 * t1) for c in col))
    if tip: q = Vector((x, y, h)) + d * lean * h; [quad(q + Vector((R.uniform(-.01, .01), R.uniform(-.01, .01), .025 * k)), s * .018, (Vector((0, 0, 1)) + d * .3).normalized() * .028, tuple(c * R.uniform(.8, 1.15) for c in tip)) for k in range(4)]
def patch(k):   # a round clump two metres across: fields are planted with these
    pts = [];
    while len(pts) < 4000: x, y = R.uniform(-1.1, 1.1), R.uniform(-1.1, 1.1); (x * x + y * y < 1.15) and pts.append((x, y))
    if k == "wheat": [blade(x, y, R.uniform(.72, .95), .009, R.uniform(.05, .3), (.42, .29, .085), (.60, .42, .13)) for x, y in pts[:2600]]; [blade(x, y, R.uniform(.3, .6), .012, R.uniform(.4, .9), (.30, .24, .07)) for x, y in pts[2600:3800]]; return 1.
    if k == "greens":
        for x, y in pts[:26]: [leaves(Vector((x, y, .16)), .10, 46, .10, tuple(c * R.uniform(.85, 1.2) for c in (.055, .130, .030)), .5, 1.2)]; (R.random() < .55) and leaves(Vector((x, y, .24)), .035, 26, .035, R.choice([(.62, .08, .03), (.70, .62, .42), (.50, .06, .22), (.75, .38, .04)]), .8, 1.)
        return .45
    if k == "cane": [blade(x, y, R.uniform(1.7, 2.4), .022, R.uniform(.0, .08), (.16, .20, .05), None, 3) for x, y in pts[:260]]; [blade(x, y, R.uniform(1.9, 2.8), .030, R.uniform(.25, .6), (.085, .175, .035), None, 5) for x, y in pts[260:1100]]; return 2.6
    if k == "tea": [leaves(Vector((x, y, .55 + .10 * math.sin(x * 5) * math.sin(y * 5))), .13, 62, .045, tuple(c * R.uniform(.8, 1.25) for c in (.040, .110, .022)), .35, 1.5) for x, y in pts[:85]]; return .8
    if k == "marigold": [leaves(Vector((x, y, .24)), .11, 60, .045, (.045, .10, .025), .6, .8) for x, y in pts[:60]]; [leaves(Vector((x, y, R.uniform(.34, .46))), .022, 16, .034, R.choice([(.85, .30, .01), (.88, .50, .02), (.80, .20, .01)]), .7, 1.) for x, y in pts[60:330]]; return .5
def mat(what):
    m = bpy.data.materials.new(what); m.use_nodes = True; t = m.node_tree; t.nodes.clear(); N, L = t.nodes.new, t.links.new; o = N("ShaderNodeOutputMaterial"); a = N("ShaderNodeAttribute"); a.attribute_name = "col"
    if what == "albedo": e = N("ShaderNodeEmission"); L(a.outputs[0], e.inputs[0]); L(e.outputs[0], o.inputs[0]); return m
    d, tr, s = N("ShaderNodeBsdfDiffuse"), N("ShaderNodeBsdfTranslucent"), N("ShaderNodeAddShader"); d.inputs[0].default_value = (.30,) * 3 + (1,); tr.inputs[0].default_value = (.20,) * 3 + (1,); L(d.outputs[0], s.inputs[0]); L(tr.outputs[0], s.inputs[1]); L(s.outputs[0], o.inputs[0]); return m
MA, ML = mat("albedo"), mat("lit"); r = sc.render; sc.render.engine = "CYCLES"; sc.cycles.use_denoising = False; sc.cycles.use_adaptive_sampling = False; sc.cycles.max_bounces = 5; sc.cycles.diffuse_bounces = 4; sc.cycles.transmission_bounces = 4; r.film_transparent = True; r.resolution_x = r.resolution_y = PX * OV; r.image_settings.file_format = "OPEN_EXR"; r.image_settings.color_mode = "RGBA"; r.image_settings.color_depth = "32"
cam = bpy.data.cameras.new("c"); cam.type = "ORTHO"; co = bpy.data.objects.new("c", cam); sc.collection.objects.link(co); sc.camera = co; cam.clip_end = 200
w = bpy.data.worlds.new("w"); sc.world = w; w.use_nodes = True; nt = w.node_tree; nt.nodes.clear(); bg = nt.nodes.new("ShaderNodeBackground"); wo = nt.nodes.new("ShaderNodeOutputWorld"); nt.links.new(bg.outputs[0], wo.inputs[0]); bg.inputs[0].default_value = (1, 1, 1, 1); sun = bpy.data.lights.new("s", "SUN"); sun.angle = .05; so = bpy.data.objects.new("s", sun); sc.collection.objects.link(so)
SIDES = {"L": (-1, 0, .3), "R": (1, 0, .3), "T": (0, 0, 1), "F": (0, -1, .3), "B": (0, 1, .3)}
def shoot(spp):
    sc.cycles.samples = spp; r.filepath = OUT + "_t.exr"; bpy.ops.render.render(write_still=True); im = bpy.data.images.load(r.filepath); n = PX * OV; a = np.array(im.pixels[:], np.float32).reshape(n, n, 4)[::-1].copy(); bpy.data.images.remove(im); return a.reshape(PX, OV, PX, OV, 4).mean((1, 3))  # colour times cover
if __name__ == "__main__":
    for k in sys.argv[1:] or KINDS:
        t = time.time(); R.seed(KINDS.index(k) * 31 + 7); V.clear(); F.clear(); C.clear(); h = tree(k); P = np.array([tuple(v) for v in V], np.float32); wide = max(np.abs(P[:, :2]).max() * 2, h) * 1.02
        me = bpy.data.meshes.new("t"); me.vertices.add(len(P)); me.vertices.foreach_set("co", P.ravel()); n = len(F); me.loops.add(4 * n); me.loops.foreach_set("vertex_index", np.array(F, np.int32).ravel()); me.polygons.add(n); me.polygons.foreach_set("loop_start", np.arange(0, 4 * n, 4, dtype=np.int32)); me.update(calc_edges=True); ca = me.color_attributes.new("col", "FLOAT_COLOR", "CORNER"); c4 = np.ones((n, 4, 4), np.float32); c4[:, :, :3] = np.array(C, np.float32)[:, None]; ca.data.foreach_set("color", c4.ravel()); ob = bpy.data.objects.new("t", me); sc.collection.objects.link(ob); me.materials.append(MA); out = {"h": h, "wide": wide}
        for q, el in enumerate(ELS):
            e = math.radians(el); d = Vector((0, -math.cos(e), math.sin(e))); m = Vector((0, 0, h / 2)); co.location = m + d * 60; co.rotation_euler = d.to_track_quat("Z", "Y").to_euler(); cam.ortho_scale = wide
            me.materials[0] = MA; bg.inputs[1].default_value = 0; sun.energy = 0; a = shoot(16); out[f"albedo{q}"] = a; me.materials[0] = ML; bg.inputs[1].default_value = 1; out[f"sky{q}"] = shoot(40)[:, :, 0] / .5; bg.inputs[1].default_value = 0; sun.energy = math.pi
            for s, v in SIDES.items(): so.rotation_euler = Vector(v).to_track_quat("Z", "Y").to_euler(); out[f"{s}{q}"] = shoot(20)[:, :, 0] / .5
        np.savez_compressed(OUT + f"tree_{k}.npz", **out); bpy.data.objects.remove(ob); bpy.data.meshes.remove(me); print("tree", k, n, "faces", round(time.time() - t, 1), "s", flush=True)
