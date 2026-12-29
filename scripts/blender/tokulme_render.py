"""Lomiozio: ağzı açıq gübrə paketi və vitamin şüşəsi dibçəyin üstündə əyilir. Kadrlar yalnız əyilmədir, gəlib-getməni lib/pouring.ts edir.
İşə salmaq: blender -b --factory-startup -P scripts/blender/tokulme_render.py -- QOVLUQ gubre|vitamin [kadr kadr ...]
Ölçü vahidi, kamera və işıq susepen_render.py-dəki kimidir. Sonra: node scripts/tokulme.mjs QOVLUQ
"""
import json
import math
import os
import sys

import bpy
import numpy as np
from mathutils import Euler, Vector

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from baza import TAU, copy, curve, faces, fbm, lathe, lin, material, mesh, plain, reset, smooth

FRAMES, TILT, YAW = 20, 122, 20
FOCAL, PITCH, CAM = 2400, math.radians(11), Vector((0, -2280, 848))
FON, SIZE = (2448, 1020), 320
CENTER = Vector((172, -26, 356))

args = sys.argv[sys.argv.index("--") + 1:]
out, kind, only = os.path.join(args[0], args[1]), args[1], [int(a) for a in args[2:]]

scene = reset(96)
PAPER, PINK, WHITE = lin(238, 182, 116), lin(222, 18, 78), lin(252, 250, 246)
LEAF, STEM, AMBER, LEMON = lin(112, 200, 44), lin(74, 116, 44), lin(250, 176, 32), lin(250, 208, 40)
rng = np.random.default_rng(4)


def leaf(u, v, base, tip, width):
    """Yarpaq: base-dən tip-ə uzanan, iki ucu iti forma"""
    d = np.subtract(tip, base)
    n = np.hypot(*d)
    s = ((u - base[0]) * d[0] + (v - base[1]) * d[1]) / n / n
    k = np.abs((u - base[0]) * d[1] - (v - base[1]) * d[0]) / n
    return (s > 0) & (s < 1) & (k < width * np.sin(np.pi * np.clip(s, 0, 1) ** 0.8))


def paint(C, where, color):
    C[..., :3] = np.where(where[..., None], color, C[..., :3])


def loft(levels, seg, mat, color):
    """levels: (z, yarımen, yarımdərinlik, künclük) aşağıdan yuxarı, sonra içəridən geri"""
    L = np.asarray(levels, float)
    # Künclü formada bərabər bucaqlar üzün ortasında seyrək düşür, ona görə nöqtələr məsafəyə görə paylanır
    a = np.linspace(0, TAU, 40001)
    q = np.c_[62 * np.sign(np.cos(a)) * np.abs(np.cos(a)) ** 0.55, 32 * np.sign(np.sin(a)) * np.abs(np.sin(a)) ** 0.55]
    way = np.r_[0, np.cumsum(np.hypot(*np.diff(q, axis=0).T))]
    a = np.interp(np.linspace(0, way[-1], seg, endpoint=False), way, a)[:, None]
    c, s = np.cos(a), np.sin(a)
    x, y = (np.sign(f) * np.abs(f) ** (2 / L[None, :, 3]) for f in (c, s))
    P = np.stack([x * L[None, :, 1], y * L[None, :, 2], np.broadcast_to(L[None, :, 0], (seg, len(L)))], -1)
    # Kağızın əzikləri
    P[..., 1] += np.sign(y) * fbm(P / 52, 2, 8) * 5 * smooth(0, 14, P[..., 2])
    P[..., 0] += fbm(P / 40, 2, 21) * 3
    return mesh("paket", P, faces(seg, len(L), wrap_u=True), color(P), mat)


def balls(n, r, spot, mat):
    """Ağızda görünən dənələr"""
    o = lathe("dene", np.c_[r * np.sin(np.linspace(0.01, math.pi - 0.01, 16)), -r * np.cos(np.linspace(0.01, math.pi - 0.01, 16))], 20, mat)
    obs = [o]
    for _ in range(n):
        obs.append(copy(o, spot(), scale=rng.uniform(0.75, 1.15)))
    bpy.data.objects.remove(obs.pop(0))
    return obs


if kind == "gubre":
    H, LABEL = 172, 72
    t = np.linspace(0, 1, 260)
    key = [0, 0.05, 0.4, 0.78, 1]
    w, d = np.interp(t, key, [56, 60, 66, 61, 61]), np.interp(t, key, [27, 31, 37, 29, 33])
    w, d = (np.convolve(np.pad(k, 20, mode="edge"), np.ones(41) / 41, "valid") for k in (w, d))
    side = np.c_[t * H, w, d, 5 - 2.2 * t]
    under = [(0, 56 * k, 27 * k, 5) for k in np.linspace(0.01, 0.98, 12)]
    inside = [(H * k, np.interp(k, t, w) - 1.6, np.interp(k, t, d) - 1.6, 5 - 2.2 * k) for k in np.linspace(1, 0.84, 40)]
    floor = [(H * 0.84, inside[-1][1] * k, inside[-1][2] * k, 3.4) for k in np.linspace(0.98, 0.01, 10)]
    outer = len(under) + len(side)

    def color(P):
        C = np.concatenate([np.broadcast_to(PAPER, P.shape), np.full((*P.shape[:2], 1), 0.62)], -1)
        x, z, front = P[..., 0], P[..., 2], P[..., 1] < 0
        band = (z > H * 0.8) & (z < H * 0.955)
        paint(C, band, PINK)
        C[..., 3] = np.where(band, 0.34, C[..., 3])
        paint(C, front & (np.hypot(x, z - LABEL) < 42), WHITE)
        for m in (-1, 1):
            paint(C, front & leaf(x, z, (m * 1, LABEL - 7), (m * 17, LABEL + 22), 7.5), LEAF)
            paint(C, front & leaf(x, z, (m * 1, LABEL - 9), (m * 29, LABEL + 11), 7), LEAF * 0.82)
        paint(C, front & (np.abs(x) < 2.1) & (z > LABEL - 25) & (z < LABEL - 2), STEM)
        C[:, outer:, :3] = PAPER * 0.55
        return C

    body = loft([*under, *side, *inside, *floor], 720, material("kagiz", spec=0.35), color)
    fill = plain("gubre", lin(74, 44, 26), 0.75)

    def spot():
        a, r = rng.uniform(0, TAU), rng.uniform(0, 0.88) ** 0.5
        return 52 * r * math.cos(a), 24 * r * math.sin(a), H * 0.9 + rng.uniform(-3, 4)
    parts = [body, *balls(260, 5.2, spot, fill)]
else:
    H, R = 156, 53
    skin = curve([(0.1, 0), (30, 0), (47, 0.6), (R, 7), (R, 30), (R, 92), (R - 1, 104), (47, 116), (38, 126), (32, 132), (30.5, 138)], 420)
    ring = curve([(30.5, 138), (34.5, 138.6), (35, 141), (34.5, 143.4), (30.5, 144)], 40)
    neck = [(30, 144.5), (30, H - 1), (29, H), (27, H), (26, H - 1), (26, 128), (0.1, 128)]
    profile = np.vstack([skin, ring, neck])

    def color(P, N, dist):
        C = np.concatenate([np.broadcast_to(AMBER, P.shape), np.full((*P.shape[:2], 1), 0.3)], -1)
        z, u = P[..., 2], np.arctan2(P[..., 0], -P[..., 1]) * R
        label = (z > 26) & (z < 94)
        paint(C, label, WHITE)
        C[..., 3] = np.where(label, 0.5, C[..., 3])
        v = (z - 54) / 20
        paint(C, label & (np.abs(v) < 1) & (np.abs(u) < 17 * np.sqrt(np.clip(1 - v * v, 0, 1)) ** np.where(v < 0, 1.35, 1)), LEMON)
        for m in (-1, 1):
            paint(C, label & leaf(u, z, (m * 1, 73), (m * 25, 84), 6.5), LEAF)
        C[:, len(skin) + 2:len(skin) + len(ring) - 2, :3] = PINK
        C[:, -3:, :3] = AMBER * 0.45
        return C

    body = lathe("suse", profile, 720, material("suse", coat=0.6, coat_rough=0.08), color=color)
    fill = plain("vitamin", LEMON, 0.22)

    def spot():
        a, r = rng.uniform(0, TAU), 21 * rng.uniform(0, 1) ** 0.5
        return r * math.cos(a), r * math.sin(a), H - 16 + rng.uniform(-3, 5)
    parts = [body, *balls(60, 5.6, spot, fill)]

root = bpy.data.objects.new("qab", None)
bpy.context.collection.objects.link(root)
for o in parts:
    o.parent = root
    o.location.z -= H / 2
root.location = CENTER

sun = bpy.data.lights.new("gunes", "SUN")
sun.energy, sun.angle, sun.color = 2.1, math.radians(5), (1, 0.93, 0.83)
so = bpy.data.objects.new("gunes", sun)
bpy.context.collection.objects.link(so)
so.rotation_euler = Vector((115, 73, -186)).to_track_quat("-Z", "Y").to_euler()
bg = next(n for n in scene.world.node_tree.nodes if n.type == "BACKGROUND")
bg.inputs[0].default_value, bg.inputs[1].default_value = (0.95, 0.96, 1, 1), 0.84

cam = bpy.data.cameras.new("kamera")
co = bpy.data.objects.new("kamera", cam)
bpy.context.collection.objects.link(co)
scene.camera = co
co.location, co.rotation_euler = CAM, (math.pi / 2 - PITCH, 0, 0)
# Qabın mərkəzi şəklin düz ortasına düşür
dy, dz = CENTER.y - CAM.y, CENTER.z - CAM.z
depth = dy * math.cos(PITCH) - dz * math.sin(PITCH)
px, py = FOCAL * CENTER.x / depth, -FOCAL * (dy * math.sin(PITCH) + dz * math.cos(PITCH)) / depth
cam.sensor_fit, cam.sensor_width, cam.clip_end = "HORIZONTAL", 36, 10000
cam.lens = 36 * FOCAL / SIZE
cam.shift_x, cam.shift_y = px / SIZE, -py / SIZE

mouth = []
os.makedirs(out, exist_ok=True)
scene.render.resolution_x = scene.render.resolution_y = SIZE
scene.render.resolution_percentage = 100
scene.render.use_persistent_data = True
for f in range(FRAMES):
    k = f / (FRAMES - 1)
    e = Euler((0, math.radians(-TILT * k), math.radians(YAW * k)), "XYZ")
    m = e.to_matrix()
    mouth.append([round(v, 3) for v in (*(m @ Vector((0, 0, H / 2))), *(m @ Vector((0, 0, 1))))])
    if only and f not in only:
        continue
    root.rotation_euler = e
    scene.render.filepath = os.path.join(out, f"{f:02d}.png")
    bpy.ops.render.render(write_still=True)
with open(os.path.join(out, "agiz.json"), "w") as fp:
    json.dump({"tilt": TILT, "center": list(CENTER), "mouth": mouth}, fp)
