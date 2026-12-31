# The sky over an Indian city with the sun at each height, from Blender's atmosphere (light scattered many times, haze included). Writes public/art/sky.json
import os, math, json, base64, numpy as np, bpy, addon_utils
HERE = os.path.dirname(os.path.abspath(__file__)); TO = os.path.join(HERE, '..', 'public', 'art', 'sky.json'); addon_utils.enable("cycles", default_set=True); sc = bpy.context.scene
for o in list(bpy.data.objects): bpy.data.objects.remove(o)
ELS = [-9, -5, -2, 0, 3, 7, 13, 22, 35, 52, 70, 88]; N = 16; W, H = 256, 128
w = bpy.data.worlds.new("w"); sc.world = w; w.use_nodes = True; t = w.node_tree; t.nodes.clear(); k = t.nodes.new("ShaderNodeTexSky"); b = t.nodes.new("ShaderNodeBackground"); o = t.nodes.new("ShaderNodeOutputWorld"); t.links.new(k.outputs[0], b.inputs[0]); t.links.new(b.outputs[0], o.inputs[0])
k.sky_type = "MULTIPLE_SCATTERING"; k.sun_disc = False; k.altitude = 200; k.air_density = 1.; k.aerosol_density = 2.6; k.ozone_density = 1.; k.sun_rotation = 0
cam = bpy.data.cameras.new("c"); cam.type = "PANO"; cam.panorama_type = "EQUIRECTANGULAR"; co = bpy.data.objects.new("c", cam); sc.collection.objects.link(co); sc.camera = co; co.rotation_euler = (math.pi / 2, 0, 0)
r = sc.render; r.engine = "CYCLES"; sc.cycles.samples = 4; sc.cycles.use_denoising = False; r.resolution_x, r.resolution_y = W, H; r.image_settings.file_format = "OPEN_EXR"; r.image_settings.color_depth = "32"
out = np.zeros((len(ELS), N, N, 3), np.float32); path = os.path.join(HERE, "out", "_s.exr")
for q, e in enumerate(ELS):
    k.sun_elevation = math.radians(e); r.filepath = path; bpy.ops.render.render(write_still=True); im = bpy.data.images.load(path); a = np.array(im.pixels[:], np.float32).reshape(H, W, 4)[:, :, :3]; bpy.data.images.remove(im); up = a[H // 2:]   # rows go up from the horizon
    if q == 6: sx = int(np.argmax(up[2:12].sum((0, 2)))); print("sun column", sx, "of", W)
    out[q] = 0
    globals().setdefault("raw", []).append(up)
for q, up in enumerate(raw):
    for i in range(N):
        el = 90 * (i / 15) ** 2; y = min(H // 2 - 1, el / 90 * (H / 2) - .5); y0 = int(max(0, math.floor(y))); y1 = min(H // 2 - 1, y0 + 1); fy = min(1, max(0, y - y0))
        for j in range(N):
            az = 180 * (j / 15) ** 1.5; v = 0
            for s in (1, -1): x = (sx + s * az / 360 * W) % W; x0 = int(x); fx = x - x0; v = v + sum(((1 - fx) * up[yy, x0 % W] + fx * up[yy, (x0 + 1) % W]) * f for yy, f in ((y0, 1 - fy), (y1, fy))) / 2
            out[q, i, j] = v
u = np.clip((np.log2(np.maximum(out, 2 ** -20)) + 20) / 30, 0, 1);json.dump({'d': base64.b64encode(((u * 65535 + .5).astype(np.uint16)).tobytes()).decode()}, open(TO, 'w')); print(os.path.getsize(TO), 'bytes'); 
for q, e in enumerate(ELS): print(e, 'top', np.round(out[q, 15, 0], 3), 'low by the sun', np.round(out[q, 1, 0], 3), 'low opposite', np.round(out[q, 1, 15], 3))
