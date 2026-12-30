"""Lomiozio kartofu: kolun pillələri, əkilməmiş kol və tək kartof.
blender -b --factory-startup -P scripts/blender/kartof.py -- RENDER_QOVLUĞU [k0 k1 k2 k3 yetisib fidan tek]
Sonra: node scripts/kartof.mjs RENDER_QOVLUĞU
Kamera, işıq və ölçü vahidi susepen_render.py-dəki ilə eynidir: (0, 0, 0) dibçəyin altı, torpaq z = 184-dədir.
Dibçək çəkilmir: kol empty.webp-in üstünə qoyulur, torpağa yalnız kölgəsi düşür.
"""
import os
import sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from baza import *

ARGS = sys.argv[sys.argv.index("--") + 1:]
OUT, ONLY = ARGS[0], ARGS[1:]
SOIL = 184
FOCAL, PITCH, CAM, FON = 2400, math.radians(11), Vector((0, -2280, 848)), (2448, 1020)
DARK, GREEN, VEIN, STEM = lin(34, 132, 14), lin(104, 204, 30), lin(196, 236, 96), lin(124, 178, 56)


def frame(points, side):
    """Əyri boyunca istiqamət və ona perpendikulyar iki ox"""
    t = np.gradient(points, axis=0)
    t /= np.linalg.norm(t, axis=1, keepdims=True)
    a = np.cross(t, side)
    a /= np.maximum(np.linalg.norm(a, axis=1, keepdims=True), 1e-6)
    return t, a, np.cross(a, t)


def tube(pts, r0, r1, mat, col, seg=12, m=40):
    p = curve(pts, m)
    _, a, b = frame(p, [0.13, 0.98, 0.1])
    w = np.linspace(0, TAU, seg, endpoint=False)
    r = np.linspace(r0, r1, m)[:, None, None]
    P = p[:, None] + r * (np.cos(w)[None, :, None] * a[:, None] + np.sin(w)[None, :, None] * b[:, None])
    mesh("saplaq", P, faces(m, seg, wrap_v=True), np.broadcast_to(np.r_[col, 0.5], P.shape[:2] + (4,)), mat)
    return p


def leaflet(at, out, up, L, mat, rng):
    """Oval yarpaqcıq: damar boyunca bükülür, ucu aşağı əyilir. out – uzandığı tərəf, up – üzü"""
    out = out / np.linalg.norm(out)
    side = np.cross(up, out)
    side /= max(np.linalg.norm(side), 1e-6)
    up = np.cross(out, side)
    u, v = np.meshgrid(np.linspace(0, 1, 30), np.linspace(-1, 1, 19), indexing="ij")
    w = 0.45 * L * np.sin(np.pi * u ** 0.72) ** 0.8 * (1 - 0.12 * u)
    ribs = np.sin(u * 26 - np.abs(v) * 5)
    z = np.abs(v) * w * 0.34 - L * 0.26 * u ** 2 + 0.012 * L * ribs * (1 - np.abs(v) * 0.4)
    P = at + (u * L)[..., None] * out + (v * w)[..., None] * side + z[..., None] * up
    tone = 0.45 + 0.4 * rng.random() + 0.12 * ribs
    C = mix(mix(DARK, GREEN, tone), VEIN, np.exp(-(v / 0.075) ** 2) * (1 - 0.5 * u))
    mesh("yarpaq", P, faces(30, 19), np.concatenate([C, np.full(C.shape[:2] + (1,), 0.42)], -1), mat)


def leaf(at, yaw, L, mats, rng, rise=0.55):
    """Kartofun mürəkkəb yarpağı: saplaqda cüt-cüt yarpaqcıqlar, ucda böyüyü"""
    d, z = np.array([math.cos(yaw), math.sin(yaw), 0]), np.array([0, 0, 1.0])
    p = tube([at, at + d * L * 0.4 + z * L * rise * 0.42, at + d * L * 0.78 + z * L * rise * 0.42, at + d * L + z * L * rise * 0.2], L * 0.022, L * 0.012, mats[1], STEM, 8, 30)
    t, side, _ = frame(p, z)
    for k, size in ((13, 0.4), (22, 0.5)):
        for s in (-1, 1):
            leaflet(p[k], t[k] * 0.55 + side[k] * s + z * rng.normal(0.12, 0.08), z + side[k] * s * -0.15 + d * 0.1, L * size * rng.uniform(0.9, 1.1), mats[0], rng)
    leaflet(p[-1], t[-1] + z * 0.12, z, L * 0.66, mats[0], rng)


def flower(at, face, R, mats, rng):
    """Ağ, beşguşəli çiçək, ortasında sarı erkəkciklər"""
    q = Vector(face).to_track_quat("Z", "Y").to_matrix()
    M = np.array(q)
    a, r = np.meshgrid(np.linspace(0, TAU, 80, endpoint=False), np.linspace(0, 1, 16), indexing="ij")
    star = 0.72 + 0.28 * np.abs(np.cos(a * 2.5)) ** 0.8
    P = np.stack([np.cos(a) * r * star * R, np.sin(a) * r * star * R, R * (0.2 * r ** 2 - 0.16 * r ** 5)], -1) @ M.T + at
    C = mix(mix(lin(250, 246, 255), lin(214, 196, 240), 1 - np.abs(np.cos(a * 2.5))), lin(196, 214, 130), np.clip(1 - r * 3.2, 0, 1))
    mesh("cicek", P, faces(80, 16, wrap_u=True), np.concatenate([C, np.full(C.shape[:2] + (1,), 0.5)], -1), mats[2])
    n = np.array(face) / np.linalg.norm(face)
    tube([at, at + n * R * 0.28, at + n * R * 0.52], R * 0.17, R * 0.07, mats[1], lin(255, 190, 20), 12, 12)


def bush(H, mats, flowers=False, stems=6, bare=0.27):
    """H – kolun hündürlüyü. Toxum eynidir: hər pillədə həmin kol böyüyür. Saplaqların dibi açıqdır ki, torpaq görünsün."""
    for i in range(stems):
        rng = np.random.default_rng(40 + i)
        yaw = i * 2.39996 + 0.4
        d = np.array([math.cos(yaw), math.sin(yaw), 0])
        top, far = H * (1 if i == 0 else rng.uniform(0.74, 0.95)), H * (0.05 if i == 0 else rng.uniform(0.26, 0.42))
        base = d * min(16, 4 + H * 0.05) + [0, 0, SOIL - 3]
        p = tube([base, base + d * far * 0.25 + [0, 0, top * 0.35], base + d * far * 0.65 + [0, 0, top * 0.7], base + d * far + [0, 0, top]], 2.2 + H * 0.013, 1.4 + H * 0.005, mats[1], STEM)
        n = 3 + round(H / 50)
        for k in range(n):
            f = bare + (0.98 - bare) * (k + 0.5) / n
            at = p[min(39, round(f * 39))]
            L = (26 + H * 0.27) * (1.05 - 0.45 * f) * rng.uniform(0.9, 1.1)
            leaf(at, yaw + k * 2.4 + rng.normal(0, 0.2), L, mats, rng, 0.45 + 0.6 * f)
        for s in range(3):
            leaflet(p[-1], np.array([math.cos(s * 2.1 + i), math.sin(s * 2.1 + i), 1.1]), np.array([-math.cos(s * 2.1 + i), -math.sin(s * 2.1 + i), 1.0]), 16 + H * 0.1, mats[0], rng)
        if flowers and i < 5:
            for s in range(4):
                w = yaw + s * TAU / 4 + 0.5
                e = np.array([math.cos(w), math.sin(w), 0])
                q = p[-1] + e * rng.uniform(13, 22) + [0, 0, rng.uniform(26, 44)]
                tube([p[-1], p[-1] + e * 4 + [0, 0, 18], q], 1.7, 1.2, mats[1], STEM, 8, 14)
                flower(q, tuple(e * 0.8 + [0, -0.75, 0.7]), 14.5, mats, rng)


def potato(at, size, turn, mat, seed, floor=None):
    """floor: bu hündürlükdən aşağısı torpaqdadır"""
    a, b = np.meshgrid(np.linspace(0, TAU, 160, endpoint=False), np.linspace(0.002, np.pi - 0.002, 90), indexing="ij")
    U = np.stack([np.sin(b) * np.cos(a), np.sin(b) * np.sin(a), np.cos(b)], -1)
    r = 1 + 0.13 * perlin(U * 1.15, seed) + 0.03 * perlin(U * 3.2, seed + 3)
    eyes = np.random.default_rng(seed).normal(size=(9, 3))
    eyes /= np.linalg.norm(eyes, axis=1, keepdims=True)
    dent = sum(np.exp(-((np.linalg.norm(U - e, axis=-1) / 0.085) ** 2)) for e in eyes)
    P = U * (r - 0.045 * dent)[..., None] * np.array([1.32, 1, 0.88]) * size
    P = P @ np.array(Vector((0, 0, 1)).to_track_quat("Z", "Y").to_matrix()).T
    ca, sa, cb, sb = math.cos(turn[0]), math.sin(turn[0]), math.cos(turn[1]), math.sin(turn[1])
    P = P @ np.array([[cb, 0, -sb], [0, 1, 0], [sb, 0, cb]]) @ np.array([[ca, sa, 0], [-sa, ca, 0], [0, 0, 1]]) + at
    if floor is not None:
        P[..., 2] = np.maximum(P[..., 2], floor)
    C = mix(lin(246, 200, 118), lin(222, 166, 84), 0.5 + 0.9 * fbm(U * 2.6, 3, seed))
    C = mix(C, lin(140, 90, 46), np.clip(dent * 0.75 + 0.5 * smooth(0.42, 0.62, perlin(U * 13, seed + 9)), 0, 1))
    mesh("kartof", P, faces(160, 90, wrap_u=True), np.concatenate([C, np.full(C.shape[:2] + (1,), 0.5)], -1), mat)


def scene(name):
    s = reset(160)
    mats = [
        material("yarpaq", sss=0.0, spec=0.45, coat=0.12, coat_rough=0.3, translucent=0.16),
        material("saplaq", spec=0.4),
        material("cicek", spec=0.3, translucent=0.2),
    ]
    skin = material("qabiq", spec=0.4, coat=0.1, coat_rough=0.35)
    earth = material("torpaq", rough=1.7, spec=0.2)
    heights = {"k0": 82, "k1": 150, "k2": 215, "k3": 268, "yetisib": 276, "fidan": 82}
    if name in heights:
        bush(heights[name], mats, flowers=name == "k3", stems=3 if name in ("k0", "fidan") else 5 if name == "k1" else 7)
    if name == "yetisib":
        for i, (x, y, size, t) in enumerate([(-64, -40, 30, 0.4), (4, -60, 32, -0.25), (70, -36, 30, 0.9), (-92, 10, 24, 1.2), (94, 14, 24, -0.7)]):
            potato(np.array([x, y, SOIL + size * 0.45]), size, (t, 0.25), skin, 60 + i, SOIL - 2)
    if name == "fidan":
        # Kökün torpağı: dibçəkdən çıxanda görünür
        a, b = np.meshgrid(np.linspace(0, TAU, 220, endpoint=False), np.linspace(0.002, np.pi - 0.002, 130), indexing="ij")
        U = np.stack([np.sin(b) * np.cos(a), np.sin(b) * np.sin(a), np.cos(b)], -1)
        lump = 1 + 0.12 * fbm(U * 3, 4, 5) + 0.05 * perlin(U * 14, 8)
        P = U * lump[..., None] * [23, 23, 21] + [0, 0, SOIL - 12]
        P[..., 2] = np.minimum(P[..., 2], SOIL + 1.2 * perlin(P / 4, 2))
        C = mix(lin(66, 46, 32), lin(116, 84, 58), 0.5 + fbm(U * 7, 3, 4))
        mesh("kok", P, faces(220, 130, wrap_u=True), np.concatenate([C, np.full(C.shape[:2] + (1,), 0.95)], -1), earth)
    if name == "tek":
        potato(np.array([0, 0, SOIL]), 40, (0.35, 0.5), skin, 61)
    if name in heights and name != "fidan":
        bpy.ops.mesh.primitive_circle_add(vertices=96, radius=132, fill_type="NGON", location=(0, 0, SOIL))
        ground = bpy.context.object
        ground.data.materials.append(plain("yer", lin(98, 73, 54), 0.95))
        ground.is_shadow_catcher = True

    sun = bpy.data.lights.new("gunes", "SUN")
    sun.energy, sun.angle, sun.color = 2.1, math.radians(5), (1, 0.93, 0.83)
    so = bpy.data.objects.new("gunes", sun)
    bpy.context.collection.objects.link(so)
    so.rotation_euler = Vector((115, 73, -186)).to_track_quat("-Z", "Y").to_euler()
    bg = next(n for n in s.world.node_tree.nodes if n.type == "BACKGROUND")
    bg.inputs[0].default_value, bg.inputs[1].default_value = (0.95, 0.96, 1, 1), 0.84

    # Fonda: soldan, yuxarıdan, en, hündürlük. Kolun çərçivəsi empty.webp, fidanınkı sapling.webp ilə üst-üstə düşür.
    (x, y, w, h), (rx, ry) = {"fidan": ((1150.4, 577.9, 147.2, 253.2), (300, 516)), "tek": ((1164, 672, 120, 120), (256, 256))}.get(name, ((926.5, 102, 595, 918), (700, 1080)))
    cam = bpy.data.cameras.new("kamera")
    co = bpy.data.objects.new("kamera", cam)
    bpy.context.collection.objects.link(co)
    s.camera = co
    co.location, co.rotation_euler = CAM, (math.pi / 2 - PITCH, 0, 0)
    cam.sensor_fit, cam.sensor_width, cam.clip_end = "HORIZONTAL", 36, 10000
    cam.lens = 36 * FOCAL / w
    cam.shift_x, cam.shift_y = (x + w / 2 - FON[0] / 2) / w, -(y + h / 2 - FON[1] / 2) / w
    shoot(os.path.join(OUT, name + ".png"), rx, ry)


for name in ONLY or ["k0", "k1", "k2", "k3", "yetisib", "fidan", "tek"]:
    scene(name)
