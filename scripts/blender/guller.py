"""Buket üçün tək güllər (public/hediyye/gul). Hər gülün üç şəkli var:
  {ad}.png    saplağı ilə, seçim siyahısı üçün
  {ad}-u.png  üzdən, buketin ortası üçün
  {ad}-y.png  yandan, buketin kənarı üçün
blender -b --factory-startup -P scripts/blender/guller.py -- RENDER_QOVLUĞU [ad ...]
Sonra: node scripts/guller.mjs RENDER_QOVLUĞU"""
import os
import sys
import time
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from baza import *

ARGS = sys.argv[sys.argv.index("--") + 1:]
OUT, ONLY = ARGS[0], ARGS[1:]
GREEN, DARK = lin(92, 134, 62), lin(48, 88, 44)


def petal_mat(name, translucent=0.28, rough=1.0):
    return material(name, rough=rough, sss=0.12, sss_scale=0.12, sss_radius=(1, 0.5, 0.4), spec=0.25, bumps=[(9, 0.05, 0.03)], translucent=translucent)


def turned(P, yaw, lean=0.0, at=(0, 0, 0)):
    """Ləçək +X istiqamətində qurulur: əvvəl lean qədər qalxır (y oxu), sonra yaw qədər dönür"""
    c, s = math.cos(-lean), math.sin(-lean)
    x, y, z = P[..., 0] * c + P[..., 2] * s, P[..., 1], -P[..., 0] * s + P[..., 2] * c
    c, s = math.cos(yaw), math.sin(yaw)
    return np.stack([x * c - y * s + at[0], x * s + y * c + at[1], z + at[2]], -1)


def tube(name, pts, radius, col, mat, seg=14):
    """Əyri boyunca boru: saplaq, erkəkcik"""
    p = curve(pts, 60)
    t = np.gradient(p, axis=0)
    t /= np.linalg.norm(t, axis=1, keepdims=True)
    a = np.cross(t, [0.13, 0.98, 0.1])
    a /= np.linalg.norm(a, axis=1, keepdims=True)
    b = np.cross(t, a)
    ang = np.linspace(0, TAU, seg, endpoint=False)
    r = np.broadcast_to(np.asarray(radius, float), (60,))[:, None, None]
    P = p[:, None] + r * (np.cos(ang)[None, :, None] * a[:, None] + np.sin(ang)[None, :, None] * b[:, None])
    return mesh(name, P, faces(60, seg, wrap_v=True), np.broadcast_to(np.r_[col, 0.55], P.shape[:2] + (4,)), mat)


def leaf(mat, at, yaw, lean, L=5.0, W=1.5, base=DARK, tip=GREEN, seed=0, fold=0.35, droop=0.5):
    u, v = np.meshgrid(np.linspace(0, 1, 60), np.linspace(-1, 1, 31), indexing="ij")
    w = W * np.sin(np.pi * u**0.75) ** 0.85 * (1 - 0.1 * u)
    y = v * w
    z = np.abs(v) * w * fold - droop * L * 0.35 * u**2 + 0.05 * np.sin(u * 34 - np.abs(v) * 6) * (1 - np.abs(v) * 0.3)
    P = turned(np.stack([u * L, y, z], -1), yaw, lean, at)
    vein = np.exp(-(v / 0.06) ** 2) * 0.5 + 0.18 * (0.5 + 0.5 * np.sin(u * 34 - np.abs(v) * 6))
    C = mix(base, tip, 0.25 + vein + 0.15 * perlin(P, seed))
    return mesh("yarpaq", P, faces(60, 31), np.concatenate([C, np.full(C.shape[:2] + (1,), 0.45)], -1), mat)


def stem(mat, length=15, bend=0.6, r=0.22):
    tube("saplaq", [(0, 0, 0), (bend * 0.4, 0, -length * 0.35), (bend, 0, -length * 0.7), (bend * 0.7, 0, -length)], r, lin(84, 124, 58), mat)


def sepals(mat, n=5, L=1.8, z=-0.5, lean=0.1):
    for i in range(n):
        leaf(mat, (0, 0, z), TAU * i / n, lean, L, 0.42, droop=0.6)


# Güllər ---------------------------------------------------------------------

def rose(deep, base, edge):
    """Ləçəklər qızıl bucaqla düzülür: içəridəkilər dik və bükük, kənardakılar açıq və geri qatlanan"""
    m = petal_mat("lecek")
    r = np.random.default_rng(5)
    n = 34
    for i in range(n):
        t = i / (n - 1)
        yaw = i * 2.39996 + r.normal(0, 0.12)
        R = 0.14 + 1.75 * t**0.9                       # ləçəyin oturduğu radius
        H = 3.3 - 0.25 * t + r.normal(0, 0.05)         # hündürlük
        W = 0.75 + 1.55 * t**0.8                        # yarımen
        opened = 0.02 + 0.62 * t**2.6                    # kənara nə qədər açılır
        curl = 0.04 + 0.8 * t**1.6                     # ucunun geri qatlanması
        u, v = np.meshgrid(np.linspace(0, 1, 54), np.linspace(-1, 1, 45), indexing="ij")
        shape = np.clip(u * 3.2, 0, 1) ** 0.6 * np.sqrt(np.clip(1 - (np.clip(u - 0.55, 0, 1) / 0.47) ** 2.6, 0.0, 1))
        half = W * (0.35 + 0.65 * shape) * np.clip(shape * 1.6, 0, 1)
        arc = v * half
        rad = R * (0.35 + 0.65 * np.sin(np.clip(u * 1.9, 0, np.pi / 2))) + opened * u**1.7 * 1.3
        up = H * u * (1 - 0.16 * opened * u) - 0.5 * opened * u**3
        # ucu geri bükülür, ortasında kiçik sivri uc
        k = smooth(0.72, 1.0, u)
        rad = rad + curl * 0.75 * k**1.3 + 0.05 * k * np.sin(v * 5 + i)
        up = up - curl * 0.55 * k**2.0 + 0.16 * np.exp(-(v / 0.22) ** 2) * k * (0.4 + t)
        side = np.abs(v) ** 2.2 * smooth(0.35, 0.9, u)
        rad = rad + curl * 0.32 * side
        a = arc / np.maximum(rad + 0.25, 0.35)
        P = np.stack([rad * np.cos(a), rad * np.sin(a), up], -1)
        P[..., 2] += 0.035 * fbm(np.stack([u * 3, v * 3, u * 0 + i], -1), 2, i)
        P = turned(P, yaw)
        tone = np.clip(0.15 + 0.75 * u**1.4 + 0.12 * perlin(np.stack([u * 2, v * 9, u * 0 + i], -1), 3), 0, 1)
        C = mix(mix(deep, base, tone), edge, 0.75 * smooth(0.86, 1.0, u) + 0.25 * side)
        mesh("lecek", P, faces(54, 45), np.concatenate([C, np.full(C.shape[:2] + (1,), 0.62)], -1), m)


def rose_stem(mat):
    stem(mat)
    sepals(mat, 5, 2.3, 0.0, 0.0)
    leaf(mat, (0.4, 0, -5.5), 0.35, 0.5, 4.6, 1.5, seed=1)
    leaf(mat, (0.5, 0, -7.6), math.pi - 0.3, 0.55, 4.9, 1.6, seed=2)


def tulip():
    m = petal_mat("lecek", 0.3)
    base, tip, glow = lin(226, 78, 120), lin(247, 150, 176), lin(250, 214, 170)
    for i in range(6):
        inner = i >= 3
        yaw = TAU * (i % 3) / 3 + (math.pi / 3 if inner else 0)
        u, v = np.meshgrid(np.linspace(0, 1, 70), np.linspace(-1, 1, 51), indexing="ij")
        H, R = (5.0, 1.5) if inner else (4.8, 1.72)
        half = 1.78 * np.sin(np.pi * np.clip(u, 0, 1) ** 0.72) ** 0.62 * (1 - 0.12 * u)
        rad = R * np.sin(np.clip(u * 2.3, 0, np.pi / 2)) ** 0.8 * (1 - 0.42 * smooth(0.45, 1.05, u)) + 0.05 + (0 if inner else 0.08 * smooth(0.86, 1, u))
        a = v * half / np.maximum(rad + 0.3, 0.45)
        rr = rad + 0.07 * np.cos(v * np.pi) * u - 0.06 * np.exp(-(v / 0.07) ** 2) * u
        P = turned(np.stack([rr * np.cos(a), rr * np.sin(a), H * u], -1), yaw)
        streak = 0.5 + 0.5 * perlin(np.stack([v * 12, u * 1.6, u * 0 + i], -1), 4)
        C = mix(mix(glow, base, smooth(0.0, 0.3, u)), tip, 0.75 * smooth(0.5, 1.0, np.abs(v)) * u + 0.35 * streak * u)
        mesh("lecek", P, faces(70, 51), np.concatenate([C, np.full(C.shape[:2] + (1,), 0.42)], -1), m)
    g = petal_mat("dişicik", 0)
    tube("disicik", [(0, 0, 0), (0, 0, 1.2), (0, 0, 2.2)], 0.24, lin(190, 200, 110), g)


def tulip_stem(mat):
    stem(mat, r=0.27, bend=-0.5)
    leaf(mat, (0, 0, -12.5), 0.2, 1.25, 10, 1.25, base=lin(70, 112, 66), tip=lin(128, 164, 98), fold=0.6, droop=0.35)
    leaf(mat, (0, 0, -13), math.pi + 0.3, 1.2, 8.6, 1.15, base=lin(70, 112, 66), tip=lin(128, 164, 98), seed=3, fold=0.6, droop=0.45)


def ray(m, yaw, lean, L, W, base, tip, z=0.0, r0=0.0, cup=0.25, bow=0.25, seed=0, point=1.0, rough=0.5, notch=0.0, stripes=3):
    """Uzun ləçək: günəbaxan, çobanyastığı, zanbaq, xrizantem"""
    u, v = np.meshgrid(np.linspace(0, 1, 44), np.linspace(-1, 1, 17), indexing="ij")
    w = W * np.sin(np.pi * np.clip(u * 0.94 + 0.06, 0, 1) ** point) ** 0.7
    y = v * w
    zz = cup * w * v**2 + bow * L * (u - u**2 * 1.5) + 0.03 * np.cos(v * np.pi * stripes) * np.sin(np.pi * u)
    P = turned(np.stack([r0 + u * L - notch * u**8 * np.abs(np.sin(v * 5)), y, zz], -1), yaw, lean, (0, 0, z))
    C = mix(base, tip, smooth(0.0, 0.75, u) + 0.16 * np.cos(v * np.pi * stripes) + 0.12 * perlin(P * 0.9, seed))
    return mesh("lecek", P, faces(44, 17), np.concatenate([C, np.full(C.shape[:2] + (1,), rough)], -1), m)


def disc(m, R, n, colors, size, dome=0.35, z=0.1):
    """Fibonaççi düzülüşü ilə toxum"""
    a, t = np.linspace(0, TAU, 9, endpoint=False), np.linspace(0, np.pi / 2, 6)
    unit = np.stack([np.sin(t)[:, None] * np.cos(a)[None], np.sin(t)[:, None] * np.sin(a)[None], np.broadcast_to(np.cos(t)[:, None] * 1.7, (6, 9))], -1)
    V, F, C, f = [], [], [], faces(6, 9, wrap_v=True)
    r = np.random.default_rng(1)
    for i in range(n):
        q = math.sqrt((i + 0.5) / n)
        at = np.array([R * q * math.cos(i * 2.39996), R * q * math.sin(i * 2.39996), z + dome * R * (1 - q * q)])
        V.append(unit.reshape(-1, 3) * size * (0.75 + 0.4 * q) + at)
        F.append(f + i * 54)
        c = colors[0] * (1 - q) + colors[1] * q if q < 0.55 or len(colors) < 3 else mix(colors[1], colors[2], np.array((q - 0.55) / 0.45))
        C.append(np.broadcast_to(np.r_[np.ravel(c) * r.uniform(0.7, 1.25), 0.7], (54, 4)))
    mesh("toxum", np.concatenate(V), np.concatenate(F), np.concatenate(C), m)


def sunflower():
    m = petal_mat("lecek", 0.3)
    r = np.random.default_rng(3)
    for ring, (n, lean, L) in enumerate([(19, 0.02, 3.5), (19, 0.26, 3.3), (15, 0.5, 2.7)]):
        for i in range(n):
            ray(m, TAU * (i + ring * 0.5) / n + r.normal(0, 0.05), lean + r.normal(0, 0.08), L * r.uniform(0.9, 1.08), 0.62, lin(232, 138, 14), lin(255, 205, 36), -0.12 + ring * 0.1, 1.7, 0.3, 0.12, i + ring * 40, 0.85)
    lathe("dib", curve([(0.001, -0.3), (2.2, -0.3), (2.3, 0.0), (1.6, 0.3), (0.8, 0.44), (0.001, 0.47)], 60), 60, petal_mat("dib", 0), None, lambda P, N, d: np.concatenate([np.broadcast_to(lin(52, 30, 14), P.shape), np.full(P.shape[:2] + (1,), 0.8)], -1))
    disc(petal_mat("toxum", 0), 2.25, 620, [lin(104, 92, 34), lin(70, 38, 16), lin(124, 70, 22)], 0.1, 0.18, 0.1)


def sunflower_stem(mat):
    stem(mat, r=0.36)
    sepals(mat, 12, 3.2, -0.3, 0.05)
    leaf(mat, (0.4, 0, -6), 0.2, 0.4, 5.5, 2.4, seed=1)
    leaf(mat, (0.5, 0, -8.5), math.pi - 0.2, 0.4, 5.6, 2.4, seed=4)


def lily():
    m = petal_mat("lecek", 0.25)
    white, throat = lin(250, 248, 242), lin(206, 220, 146)
    for i in range(6):
        inner = i % 2
        ray(m, TAU * i / 6, 0.78 - 0.08 * inner, 5.4, 1.35 if inner else 1.0, throat, white, 0, 0.1, 0.42, 0.34, i, 0.82, 0.4, 0, 1)
    s = petal_mat("erkekcik", 0)
    for i in range(6):
        a = TAU * (i + 0.5) / 6
        d = np.array([math.cos(a), math.sin(a)])
        tube("sap", [(0, 0, 0.4), (*d * 0.45, 2.0), (*d * 1.25, 3.7)], 0.05, lin(196, 214, 140), s, 8)
        tube("tozluq", [(*(d * 1.25 + [-d[1] * 0.42, d[0] * 0.42]), 3.72), (*d * 1.28, 3.86), (*(d * 1.25 + [d[1] * 0.42, -d[0] * 0.42]), 3.72)], 0.13 * np.sin(np.linspace(0.25, np.pi - 0.25, 60)), lin(178, 82, 18), s, 10)
    tube("disicik", [(0, 0, 0.4), (0.1, 0, 2.4), (0.15, 0.05, 4.3)], np.r_[np.full(52, 0.08), np.linspace(0.1, 0.2, 8)], lin(170, 196, 110), s)


def lily_stem(mat):
    stem(mat, r=0.24)
    for i in range(6):
        leaf(mat, (0.4, 0, -3.5 - i * 1.5), i * 2.4, 0.55, 4.6, 0.6, seed=i, fold=0.3)


def carnation(deep, base, edge):
    """Çox büzməli, kənarı dişli ləçəklər"""
    m = petal_mat("lecek", 0.3)
    r = np.random.default_rng(8)
    n = 46
    for i in range(n):
        t = i / (n - 1)
        yaw, lean = i * 2.39996, 1.45 - 1.32 * t**0.85 + r.normal(0, 0.07)
        L, W = 2.35 + 0.75 * t, 1.05 + 0.45 * t
        u, v = np.meshgrid(np.linspace(0, 1, 56), np.linspace(-1, 1, 81), indexing="ij")
        w = W * (0.12 + 0.88 * smooth(0.15, 0.95, u))
        ph = r.random() * TAU
        ruffle = smooth(0.35, 1, u) * (0.26 * np.sin(v * 8 + ph) + 0.13 * np.sin(v * 19 + 2 * ph))
        teeth = 0.13 * np.abs(((v * 11 + ph) % 1) - 0.5) * 2 * smooth(0.85, 1, u)
        x = u * L * (1 - 0.13 * v**2) - teeth
        P = turned(np.stack([x, v * w, ruffle + 0.32 * u**2 * (1 - t) - 0.25 * t * u**3], -1), yaw, lean, (0, 0, 0.1))
        C = mix(mix(deep, base, smooth(0.25, 0.85, u) + 0.35 * ruffle), edge, 0.8 * smooth(0.93, 1.0, u))
        mesh("lecek", P, faces(56, 81), np.concatenate([C, np.full(C.shape[:2] + (1,), 0.6)], -1), m)


def carnation_stem(mat):
    g = [(0.3, -1.9), (0.62, -1.3), (0.72, -0.4), (0.62, 0.5), (0.7, 0.9)]
    lathe("kasa", curve(g, 80), 60, mat, None, lambda P, N, d: np.concatenate([np.broadcast_to(lin(112, 148, 92), P.shape), np.full(P.shape[:2] + (1,), 0.5)], -1))
    stem(mat, r=0.17)
    for i in range(4):
        leaf(mat, (0.35, 0, -5 - 2.6 * (i // 2)), math.pi * (i % 2) + 0.2, 0.95, 4.2, 0.24, base=lin(96, 132, 88), tip=lin(134, 164, 118), seed=i, droop=0.9)


def daisy():
    m = petal_mat("lecek", 0.25)
    r = np.random.default_rng(4)
    for ring, (n, lean) in enumerate([(17, 0.05), (16, 0.2)]):
        for i in range(n):
            ray(m, TAU * (i + ring * 0.5) / n + r.normal(0, 0.04), lean + r.normal(0, 0.05), 2.5 * r.uniform(0.92, 1.06), 0.42, lin(238, 236, 214), lin(252, 251, 247), ring * 0.06, 0.85, 0.25, 0.1, i + ring * 30, 0.62, 0.5, 0.08)
    disc(petal_mat("toxum", 0), 1.05, 300, [lin(226, 160, 20), lin(250, 196, 32)], 0.075, 0.42, 0.05)


def daisy_stem(mat):
    stem(mat, r=0.14)
    sepals(mat, 9, 1.0, -0.1, 0.05)
    leaf(mat, (0.3, 0, -6), 0.3, 0.7, 3.8, 0.8, seed=1)
    leaf(mat, (0.4, 0, -8.6), math.pi - 0.2, 0.7, 3.8, 0.8, seed=2)


def mum():
    """Xrizantem: içəri bükülən sıx ləçəklər"""
    m = petal_mat("lecek", 0.3)
    r = np.random.default_rng(6)
    n = 230
    for i in range(n):
        t = i / (n - 1)
        lean = 1.5 - 1.5 * t**0.75 + r.normal(0, 0.05)
        ray(m, i * 2.39996 + r.normal(0, 0.06), lean, (1.5 + 2.1 * t) * r.uniform(0.94, 1.05), 0.33 + 0.12 * t, lin(158, 88, 190), lin(226, 178, 240), 0, 0.2, 0.75, 0.26 * (1 - t) + 0.08, i, 0.6, 0.5, 0, 1)


def gyp():
    """Gipsofila: nazik budaqlarda xırda ağ güllər"""
    g, m = petal_mat("yasil", 0), petal_mat("lecek", 0.2)
    r = np.random.default_rng(12)
    root = np.array([0, 0, -7.0])
    for b in range(11):
        a, s = b * 2.39996, math.sqrt((b + 0.4) / 11)
        end = np.array([3.3 * s * math.cos(a), 3.3 * s * math.sin(a), 1.2 - 1.6 * s * s])
        mid = root * 0.45 + end * 0.55 + [0, 0, 0.4]
        tube("budaq", [root, root * 0.75 + end * 0.12, mid, end], 0.045, lin(120, 154, 92), g, 8)
        for k in range(8):
            p = end + np.array([r.normal(0, 0.72), r.normal(0, 0.72), r.uniform(-0.6, 0.9)])
            tube("budaq", [mid, (mid + p) / 2 + [0, 0, 0.15], p], 0.024, lin(132, 164, 104), g, 6)
            tilt, turn = r.uniform(0.2, 1.0), r.random() * TAU
            for j in range(16):
                o = ray(m, j * 2.39996, 1.4 - 1.3 * j / 15, 0.3, 0.13, lin(236, 238, 224), lin(253, 253, 250), 0, 0.02, 0.4, 0.2, j, 0.6)
                o.location, o.rotation_euler = p, (tilt * math.cos(turn), tilt * math.sin(turn), 0)


def euca():
    """Evkalipt: girdə boz-yaşıl yarpaqlar"""
    g = petal_mat("yarpaq", 0.15)
    pts = [(0, 0, -8), (0.3, 0, -4), (-0.1, 0, 0), (0.5, 0, 4.5)]
    tube("budaq", pts, np.linspace(0.13, 0.05, 60), lin(150, 120, 96), g)
    c = curve(pts, 60)
    r = np.random.default_rng(2)
    for i in range(18):
        t = 0.3 + 0.68 * i / 17
        L = 2.0 - 0.9 * t + r.normal(0, 0.08)
        leaf(g, tuple(c[int(t * 59)]), i * 1.62 + r.normal(0, 0.2), 0.45 + 0.3 * t, L, L * 0.5, lin(104, 138, 120), lin(164, 190, 168), i, 0.12, 0.25)


R = lambda *c: [lin(*x) for x in c]
# ad: (gül, saplaq, kadrın eni, sm)
FLOWERS = {
    "qizilgul": (lambda: rose(*R((74, 0, 10), (188, 10, 30), (214, 34, 52))), rose_stem, 9.4),
    "ag-gul": (lambda: rose(*R((222, 206, 160), (250, 243, 228), (253, 250, 243))), rose_stem, 9.4),
    "cehrayi-gul": (lambda: rose(*R((214, 92, 118), (244, 164, 180), (250, 200, 208))), rose_stem, 9.4),
    "lale": (tulip, tulip_stem, 7.2),
    "gunebaxan": (sunflower, sunflower_stem, 11.6),
    "zanbaq": (lily, lily_stem, 11.4),
    "qerenfil": (lambda: carnation(*R((120, 4, 40), (222, 34, 84), (250, 150, 178))), carnation_stem, 7.8),
    "cobanyastigi": (daisy, daisy_stem, 7.4),
    "xrizantem": (mum, rose_stem, 8.2),
    "gipsofila": (gyp, None, 9.6),
    "evkalipt": (euca, None, 13.5),
}


def lights(k=1.0):
    light((-14, -16, 26), (0, 0, 0), (14, 14), 3.4 * k, (1, 0.96, 0.9))
    light((20, -12, 12), (0, 0, 0), (12, 16), 1.1 * k, (0.92, 0.95, 1))
    light((4, 20, 16), (0, 0, 2), (16, 8), 2.4 * k, (1, 0.98, 0.95))


def main():
    for name, (make, grow, size) in FLOWERS.items():
        if ONLY and name not in ONLY:
            continue
        t0 = time.time()
        reset(64)
        lights(1.35 if name in ("ag-gul", "zanbaq", "cobanyastigi", "gipsofila") else 1.75)
        make()
        mid = {"lale": 2.4, "qizilgul": 1.4, "ag-gul": 1.4, "cehrayi-gul": 1.4, "zanbaq": 2.4}.get(name, 0.4)
        if grow is None:
            camera(12, (0, 0, -1.5 if name == "evkalipt" else -2.0), ortho=size)
            shoot(os.path.join(OUT, name + ".png"), 560, 560)
        else:
            # Üzdən lalə yalnız ağız kimi görünür, ona görə o, az əyilir
            camera({"lale": 38, "zanbaq": 66}.get(name, 70), (0, 0, mid), ortho=size)
            shoot(os.path.join(OUT, name + "-u.png"), 520, 520)
            bpy.data.objects.remove(bpy.context.scene.camera)
            g = petal_mat("yasil", 0.1)
            if grow is not rose_stem or name != "xrizantem":
                sepals(g, 5, 1.6, -0.2, 0.05)
            camera({"lale": 14}.get(name, 32), (0, 0, mid), ortho=size)
            shoot(os.path.join(OUT, name + "-y.png"), 520, 520)
            bpy.data.objects.remove(bpy.context.scene.camera)
            grow(g)
            camera(30, (0, 0, -5.2), ortho=21)
            shoot(os.path.join(OUT, name + ".png"), 640, 640)
        print(f"[{name}] {time.time() - t0:.0f} s", flush=True)


main()
