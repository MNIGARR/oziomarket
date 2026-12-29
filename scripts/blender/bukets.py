"""Buketin bağlama kağızı (public/hediyye/kagiz): güllərin arxasında və önündə qalan iki qat, eyni kamera ilə.
blender -b --factory-startup -P scripts/blender/bukets.py -- RENDER_QOVLUĞU [rəng ...]
Güllər bu qatların arasına saytda düzülür (lib/bouquet.ts)."""
import os
import sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from baza import *

ARGS = sys.argv[sys.argv.index("--") + 1:]
OUT, ONLY = ARGS[0], ARGS[1:]
ALPHA = math.radians(27)
# ad: (kağız, içəri üzü, lent)
PAPERS = {
    "kraft": ((196, 152, 104), (214, 176, 132), (250, 244, 234)),
    "cehrayi": ((244, 184, 198), (250, 212, 220), (204, 16, 83)),
    "ag": ((248, 244, 238), (252, 250, 246), (222, 150, 166)),
    "qara": ((44, 38, 42), (72, 62, 68), (214, 172, 96)),
    "yasil": ((158, 180, 150), (190, 206, 180), (252, 248, 240)),
}


def rgba(c, rough, shape):
    return np.broadcast_to(np.r_[lin(*c), rough], shape + (4,))


def sheet(mat, col, turn, L, gap, seed, flare=0.0):
    """Kvadrat kağız, bir küncü düyündə: konusa bükülür, ona görə kənarları əsl kağız kimi düz qalır"""
    n = 150
    s, t = np.meshgrid(np.linspace(0.02, 1, n), np.linspace(0.02, 1, n), indexing="ij")
    x, y = (s - t) / math.sqrt(2) * L, (s + t) / math.sqrt(2) * L
    rho, phi = np.hypot(x, y), np.arctan2(x, y)
    a = phi / math.sin(ALPHA) * 0.86 + math.radians(turn)
    k = rho / (L * 1.41)
    fold = 0.36 * k * (np.abs(((phi * 5.5 + seed * 0.37) % 1) - 0.5) * 2 - 0.5) + 0.22 * k * perlin(np.stack([phi * 7, rho * 0.35, rho * 0 + seed], -1), seed)
    r = 0.95 + gap + rho * math.sin(ALPHA) * (1 + flare * k**2) + fold
    z = rho * math.cos(ALPHA) * (1 - flare * 0.35 * k**2) + 0.12 * k * perlin(np.stack([x * 0.6, y * 0.6, x * 0 + 9], -1), seed)
    P = np.stack([r * np.cos(a), r * np.sin(a), z], -1)
    edge = np.minimum(np.minimum(s, 1 - s), np.minimum(t, 1 - t))
    C = np.array(rgba(col, 0.62, (n, n)))
    C[..., :3] *= (1 + 0.1 * smooth(0.03, 0.0, edge) + 0.05 * perlin(np.stack([x * 1.4, y * 1.4, x * 0], -1), 3))[..., None]
    mesh("vereq", P, faces(n, n), C, mat)


def skirt(mat, col):
    """Düyünün altında büzülən hissə"""
    n, m = 360, 50
    a, u = np.meshgrid(np.linspace(0, TAU, n, endpoint=False), np.linspace(0, 1, m), indexing="ij")
    ph = a * 13 + 1.5 * np.sin(a * 3)
    r = 0.98 + 1.55 * u**1.2 + 0.34 * u * np.sin(ph) + 0.14 * u * np.sin(a * 29)
    z = -u * (3.5 + 0.5 * np.sin(a * 4 + 1) + 0.3 * np.sin(a * 9))
    mesh("etek", np.stack([r * np.cos(a), r * np.sin(a), z], -1), faces(n, m, wrap_u=True), rgba(col, 0.62, (n, m)), mat)


def strip(mat, col, pts, width, normal=(0, -1, 0)):
    """Lent parçası: əyri boyunca zolaq"""
    p = curve(pts, 120)
    t = np.gradient(p, axis=0)
    t /= np.linalg.norm(t, axis=1, keepdims=True)
    side = np.cross(t, normal)
    side /= np.linalg.norm(side, axis=1, keepdims=True)
    v = np.linspace(-1, 1, 15)
    w = np.broadcast_to(np.asarray(width, float), (120,))
    P = p[:, None] + side[:, None] * (v[None, :, None] * w[:, None, None] / 2)
    P[..., 1] -= 0.12 * (1 - v[None] ** 2)
    mesh("lent", P, faces(120, 15), rgba(col, 0.3, (120, 15)), mat)


def ribbon(mat, col):
    n = 120
    a, h = np.meshgrid(np.linspace(0, TAU, n, endpoint=False), np.linspace(-0.62, 0.62, 13), indexing="ij")
    r = 1.24 + 0.05 * np.sin(h * 14) + 0.08 * (h / 0.62) ** 2
    mesh("qursaq", np.stack([r * np.cos(a), r * np.sin(a), h], -1), faces(n, 13, wrap_u=True), rgba(col, 0.3, (n, 13)), mat)
    for k in (-1, 1):
        # ilgək: önə çıxır, yana gedir, arxadan düyünə qayıdır
        strip(mat, col, [(0.1 * k, -1.5, 0), (1.3 * k, -2.3, 0.75), (2.9 * k, -2.2, 0.95), (3.35 * k, -1.8, 0.25), (2.6 * k, -1.55, -0.3), (1.2 * k, -1.5, -0.2), (0.1 * k, -1.5, 0)], 0.35 + 0.95 * np.sin(np.linspace(0.1, np.pi - 0.1, 120)) ** 0.7, (0, -0.35, 1))
        strip(mat, col, [(0.1 * k, -1.6, -0.1), (0.8 * k, -2.4, -1.4), (1.15 * k, -2.55, -3.1), (1.9 * k, -2.7, -4.9)], np.linspace(0.45, 1.05, 120), (0, -1, 0))
    lathe("duyun", curve([(0.001, -0.5), (0.42, -0.4), (0.52, 0), (0.42, 0.4), (0.001, 0.5)], 40), 40, mat, None, lambda P, N, d: rgba(col, 0.3, P.shape[:2]), warp=lambda P: P + np.array([0, -1.72, 0]))


def stems(mat):
    r = np.random.default_rng(3)
    for i in range(15):
        a, q = i * 2.39996, math.sqrt((i + 0.5) / 15)
        x, y = math.cos(a) * q, math.sin(a) * q
        c, m = rgba([(92, 134, 62), (74, 116, 56), (118, 150, 84)][i % 3], 0.5, (40, 12)), 12
        t, b = np.linspace(0, 1, 40), np.linspace(0, TAU, m, endpoint=False)
        d = 1 + 0.95 * t
        P = np.stack([(x * 0.75 * d)[:, None] + 0.17 * np.cos(b), (y * 0.75 * d)[:, None] + 0.17 * np.sin(b), np.broadcast_to((-0.5 - t * (5.9 + r.uniform(-0.5, 0.4)))[:, None], (40, m))], -1)
        mesh("saplaq", P, faces(40, m, wrap_v=True), c, mat)


def scene():
    s = reset(64)
    # Rəng çox parlaq olmasın deyə, gül renderindən bir az zəif işıq
    light((-14, -20, 24), (0, 0, 4), (16, 16), 3.6, (1, 0.96, 0.9))
    light((20, -16, 10), (0, 0, 4), (12, 16), 1.3, (0.94, 0.96, 1))
    light((0, 18, 22), (0, 0, 6), (16, 8), 2.0)
    camera(9, (0, 0, 4.1), ortho=23)
    return s


for name, (col, inside, tie) in PAPERS.items():
    if ONLY and name not in ONLY:
        continue
    paper = lambda: material("kagiz", spec=0.2, bumps=[(2.2, 0.25, 0.12), (30, 0.06, 0.02)], translucent=0.18)
    scene()
    m = paper()
    for i, (turn, L) in enumerate([(38, 10.2), (142, 10.2), (90, 11.0), (4, 8.6), (176, 8.6)]):
        sheet(m, inside, turn, L, 0.1 + 0.1 * i, i + 1, 0.12)
    stems(material("saplaq", spec=0.3))
    shoot(os.path.join(OUT, name + "-arxa.png"), 880, 1100)
    scene()
    m = paper()
    sheet(m, col, -142, 8.3, 0.34, 11, 0.1)
    sheet(m, col, -40, 8.3, 0.56, 14, 0.1)
    skirt(m, col)
    ribbon(material("lent", spec=0.5, coat=0.25, coat_rough=0.3, sss=0.05), tie)
    shoot(os.path.join(OUT, name + "-on.png"), 880, 1100)
