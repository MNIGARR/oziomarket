"""Pizza qatları (30 sm). Bütün qatlar eyni səhnədə, eyni kameradandır, ona görə üst-üstə olduğu kimi düşür."""
import math
import numpy as np
from baza import *
from burger import polar, bake, jalapeno_ring, tomato_slice

rng = np.random.default_rng
FLOOR = 0.75  # xəmirin içi
IN = 13.1  # üstlüyün radiusu


# Səth: əlavələr pendirin üstünə bu funksiya ilə oturur -----------------------

def flat(x, y, s=0.0):
    return np.stack([x, y, np.zeros_like(x) + s], -1)


def cheese_h(x, y, kind="mozzarella"):
    """Ərimiş pendirin qalınlığı; mənfi yerdə sous görünür"""
    r = np.hypot(x, y)
    a = np.arctan2(y, x)
    more = {"mozzarella": 0.0, "ikiqat": 0.16, "cedar": 0.05, "dord": 0.09}[kind]
    q = flat(x, y)
    n = fbm(q * 0.42, 3, 11) * 0.30 + fbm(q * 1.3, 3, 12) * 0.13
    edge = 12.85 + 0.42 * perlin(np.stack([np.cos(a) * 3, np.sin(a) * 3, a * 0], -1), 5) + 0.3 * perlin(np.stack([np.cos(a) * 9, np.sin(a) * 9, a * 0], -1), 6)
    h = 0.17 + more + n
    h = np.minimum(h, 0.30 + more + 0.25 * n)
    return h - 0.9 * smooth(-0.7, 0.45, r - edge)


def surface(x, y):
    x, y = np.asarray(x, float), np.asarray(y, float)
    return FLOOR + 0.10 + np.maximum(cheese_h(x, y), 0)


# Xəmir ----------------------------------------------------------------------

def crust(kind="klassik"):
    thin = kind == "nazik"
    if thin:
        pts = [(0.001, 0), (13.6, 0), (14.7, 0.12), (15.25, 0.55), (15.1, 1.15), (14.5, 1.5), (13.8, 1.3), (13.3, 0.92), (12.8, FLOOR), (0.001, FLOOR)]
    else:
        pts = [(0.001, 0), (13.9, 0), (14.7, 0.1), (15.2, 0.6), (15.2, 1.25), (14.75, 1.8), (14.1, 1.92), (13.5, 1.62), (13.1, 1.05), (12.8, FLOOR), (0.001, FLOOR)]
    pr = denser(curve(pts, 900), 12.0, 30)
    pr[:, 0] = np.maximum(pr[:, 0], 0.001)

    def rim(P):
        r, _ = polar(P)
        return smooth(12.9, 13.9, r)

    def warp(P):
        r, a = polar(P)
        c = np.stack([np.cos(a), np.sin(a), a * 0], -1)
        k = rim(P)
        Q = P.copy()
        Q[..., :2] *= (1 + k * (0.012 * perlin(c * 1.6, 2) + 0.010 * perlin(c * 5, 3)))[..., None]
        puff = (0.30 * perlin(c * 5, 4) + 0.22 * perlin(c * 11, 5)) if thin else (0.12 * perlin(c * 4, 4) + 0.09 * perlin(c * 10, 5))
        Q[..., 2] *= 1 + k * puff
        # səkkiz dilimin kəsik yeri
        cut = np.abs(np.angle(np.exp(1j * (a * 8 + 0.9)))) / 8 * r
        Q[..., 2] -= k * 0.22 * smooth(0.28, 0.0, cut) * smooth(0.5, 1.2, P[..., 2])
        return Q

    def bubbles(P):
        return worley(P * (0.62 if thin else 0.8), 9)

    def shape(P, N):
        f1, _, cid = bubbles(P)
        k = rim(P)
        return k * ((0.34 if thin else 0.13) * smooth(0.55, 0.1, f1) * (cid > (0.4 if thin else 0.6)) + 0.05 * fbm(P * 1.2, 4, 7) + 0.018 * fbm(P * 5, 3, 8))

    def color(P, N, d):
        r, a = polar(P)
        z = P[..., 2]
        n = fbm(P * 0.6, 4, 21)
        up = smooth(0.0, 0.9, N[..., 2] + 0.35 * n)
        f1, _, cid = bubbles(P)
        if thin:
            c = mix(lin(238, 210, 164), lin(216, 160, 96), 0.7 * up + 0.3 * n)
            spot = smooth(0.30, 0.75, 0.55 * fbm(P * 1.5, 3, 30) + 0.75 * smooth(0.6, 0.15, f1) * (cid > 0.45))
            c = mix(c, lin(116, 62, 30), 0.85 * spot)
            c = mix(c, lin(44, 28, 20), 0.85 * smooth(0.55, 0.95, spot * (0.7 + 0.8 * perlin(P * 1.1, 33) + 0.35)))
            c = mix(c, lin(246, 230, 198), 0.35 * smooth(0.0, 0.5, fbm(P * 2.5, 3, 35)))
        else:
            c = mix(lin(244, 214, 160), lin(230, 180, 112), smooth(0.2, 1.1, z + 0.3 * n))
            c = mix(c, lin(206, 138, 70), 0.75 * up * smooth(1.0, 1.8, z + 0.35 * n))
            c = mix(c, lin(160, 90, 38), 0.45 * smooth(0.25, 0.7, fbm(P * 1.1, 4, 31)) * up)
            c = mix(c, lin(250, 226, 176), 0.12 * smooth(0.0, 0.7, fbm(P * 2.0, 3, 34)))
        c = mix(c, lin(176, 60, 22), 0.6 * smooth(13.4, 12.9, r + 0.25 * n) * (N[..., 2] > 0.2))
        return np.concatenate([c, (0.55 + 0.1 * n)[..., None]], -1)

    m = material(f"xemir-{kind}", sss=0.12, sss_scale=0.3, sss_radius=(1, 0.6, 0.3), spec=0.35, coat=0.06, coat_rough=0.4, bumps=[(3, 0.12, 0.12), (14, 0.22, 0.04)])
    return lathe("xemir", pr, 1500, m, shape, color, warp)


def sauce(kind):
    base, deep, rough = {"pomidor": (lin(212, 72, 26), lin(168, 36, 12), 0.34), "ranc": (lin(250, 238, 206), lin(236, 212, 160), 0.36), "barbekyu": (lin(104, 40, 16), lin(56, 18, 8), 0.24)}[kind]
    nu, nv = 900, 330
    a = np.linspace(0, TAU, nu, endpoint=False)[:, None]
    edge = 13.0 + 0.22 * perlin(np.stack([np.cos(a) * 6, np.sin(a) * 6, a * 0], -1), 3)
    rr = edge * np.linspace(0.001, 1, nv)[None, :]
    x, y = rr * np.cos(a), rr * np.sin(a)
    q = flat(x, y)
    n = fbm(q * 1.4, 4, 41)
    z = FLOOR + 0.03 + 0.06 * n * smooth(0, 1.5, edge - rr) + 0.05 * smooth(0, 0.35, edge - rr) + 0.35 * smooth(12.7, 13.2, rr)
    c = mix(base, deep, smooth(-0.4, 0.6, fbm(q * 3.0, 4, 43)))
    m = material(f"psous-{kind}", sss=0.2, sss_scale=0.15, sss_radius=(1, 0.35, 0.15), spec=0.5, coat=0.3, coat_rough=0.15, bumps=[(5, 0.2, 0.06)])
    return mesh("sous", np.stack([x, y, z], -1), faces(nu, nv, wrap_u=True)[:, ::-1], np.concatenate([c, np.full(c.shape[:2] + (1,), rough)], -1), m)


def cheese(kind):
    nu, nv = 1500, 560
    a = np.linspace(0, TAU, nu, endpoint=False)[:, None]
    rr = 13.4 * np.linspace(0.001, 1, nv)[None, :]
    x, y = rr * np.cos(a), rr * np.sin(a)
    q = flat(x, y)
    h = cheese_h(x, y, kind)
    body = np.sqrt(np.clip(h, 0, None) / 0.3) * 0.3  # kənarı dik, ortası yastı
    f1, _, cid = worley(q * np.array([0.95, 0.95, 1]) + 2, 51)
    blister = smooth(0.42, 0.1, f1) * (cid > 0.45)
    z = FLOOR + 0.02 + body + 0.07 * blister * smooth(0.05, 0.2, h) + 0.02 * fbm(q * 3, 3, 52)
    pale, warm, brown = lin(252, 234, 186), lin(246, 204, 118), lin(196, 112, 42)
    c = mix(warm, pale, smooth(0.02, 0.28, h + 0.1 * fbm(q * 0.8, 3, 53)))
    if kind in ("cedar", "dord"):
        orange = smooth(0.0, 0.30, fbm(q * 0.75, 3, 58)) * (0.95 if kind == "cedar" else 0.6)
        c = mix(c, lin(250, 184, 84), orange)
    if kind == "dord":  # göy pendir ləkələri
        g1, _, gid = worley(q * np.array([0.7, 0.7, 1]) + 7, 59)
        c = mix(c, lin(120, 140, 128), 0.75 * smooth(0.24, 0.10, g1 + 0.06 * fbm(q * 4, 2, 5)) * (gid > 0.5))
    toast = 0.75 * smooth(0.30, 0.08, f1) * (cid > 0.5) + 0.55 * smooth(0.25, 0.7, fbm(q * 0.9, 4, 55))
    c = mix(c, lin(226, 158, 74), 0.75 * smooth(0.1, 0.6, toast))
    c = mix(c, brown, 0.85 * smooth(0.42, 0.9, toast + 0.25 * fbm(q * 4, 3, 57)))
    c = np.concatenate([c, (0.34 + 0.12 * smooth(0, 0.6, toast))[..., None]], -1)
    m = material(f"ppendir-{kind}", sss=0.3, sss_scale=0.3, sss_radius=(1, 0.7, 0.35), spec=0.5, coat=0.25, coat_rough=0.18, bumps=[(4, 0.10, 0.08)])
    return mesh("pendir", np.stack([x, y, z], -1), faces(nu, nv, wrap_u=True)[:, ::-1], c, m, keep=h > 0)


def extra_cheese():
    """Hazır pizzanın üstünə əlavə mozzarella: ərimiş ayrı-ayrı parçalar"""
    nu, nv = 1300, 480
    a = np.linspace(0, TAU, nu, endpoint=False)[:, None]
    rr = 12.4 * np.linspace(0.001, 1, nv)[None, :]
    x, y = rr * np.cos(a), rr * np.sin(a)
    q = flat(x, y)
    d = np.full(x.shape, 9.0)
    r = rng(31)
    for px, py in spots(20, 4.0, 131, 10.2):
        d = np.minimum(d, np.hypot(x - px, y - py) / r.uniform(1.5, 2.3))
    h = 1 - d + 0.42 * fbm(q * 0.55, 2, 132) + 0.05 * fbm(q * 1.8, 2, 133)
    f1, _, cid = worley(q * 1.1 + 5, 134)
    z = surface(x, y) - 0.03 + 0.17 * np.sqrt(np.clip(h, 0, 0.4) / 0.4) + 0.05 * smooth(0.4, 0.1, f1) * smooth(0.1, 0.4, h)
    c = mix(lin(250, 226, 164), lin(254, 244, 214), smooth(0.02, 0.35, h))
    c = mix(c, lin(214, 140, 62), 0.7 * smooth(0.32, 0.08, f1 + 0.1 * fbm(q * 3, 2, 135)) * (cid > 0.55))
    m = material("elave-pendir", sss=0.3, sss_scale=0.3, sss_radius=(1, 0.7, 0.35), spec=0.5, coat=0.3, coat_rough=0.15, bumps=[(4, 0.08, 0.08)])
    return mesh("pendir", np.stack([x, y, z], -1), faces(nu, nv, wrap_u=True)[:, ::-1], np.concatenate([c, np.full(c.shape[:2] + (1,), 0.32)], -1), m, keep=h > 0)


# Əlavələr -------------------------------------------------------------------

def spots(n, gap, seed, rmax=11.6, rmin=0.8):
    """Bir-birinə dəyməyən yerlər"""
    r, out = rng(seed), []
    g = gap
    while len(out) < n:
        for _ in range(500):
            d, a = math.sqrt(r.uniform((rmin / rmax) ** 2, 1)) * rmax, r.random() * TAU
            p = (d * math.cos(a), d * math.sin(a))
            if all(math.hypot(p[0] - q[0], p[1] - q[1]) > g for q in out):
                out.append(p)
                break
        else:
            g *= 0.93
    return out


SAMPLE = 0  # kiçik şəkil üçün: səpmək əvəzinə bu qədər hissəni bir yerə yığır


def heap(models, gap):
    r, out = rng(3), []
    for i in range(SAMPLE):
        a, d = i * 2.4, gap * 0.36 * math.sqrt(i + 0.3)
        out.append(copy(models[i % len(models)], (d * math.cos(a), d * math.sin(a), 0.16 * (SAMPLE - i) / SAMPLE * 3), (r.normal(0, 0.16), r.normal(0, 0.16), r.random() * TAU)))
    for m in models:
        bpy.data.objects.remove(m)
    return merge("elave", bake(out))


def scatter(models, n, gap, seed, sink=0.05, tilt=0.12, scale=(0.9, 1.1), rmax=11.6, flip=False):
    """Hazır hissələri pendirin üstünə səpir, səthin meylinə uyğun oturdur"""
    if SAMPLE:
        return heap(models, gap)
    r, out = rng(seed + 100), []
    for i, (x, y) in enumerate(spots(n, gap, seed, rmax)):
        e = 0.6
        gx = float(surface(x + e, y) - surface(x - e, y)) / (2 * e)
        gy = float(surface(x, y + e) - surface(x, y - e)) / (2 * e)
        o = copy(models[i % len(models)], (x, y, float(surface(x, y)) - sink), (gy * 0.6 + r.normal(0, tilt) + (math.pi if flip and r.random() < 0.5 else 0), -gx * 0.6 + r.normal(0, tilt), r.random() * TAU), r.uniform(*scale))
        out.append(o)
    for m in models:
        bpy.data.objects.remove(m)
    return merge("elave", bake(out))


def rgba(c, rough):
    return np.concatenate([c, np.broadcast_to(np.asarray(rough, float), c.shape[:2])[..., None]], -1)


def disc(name, r, thick, mat, color, shape=None, warp=None, seg=220, n=90):
    pr = np.vstack([resample([(0.001, 0), (r * 0.94, 0)], 20)[:-1], curve([(r * 0.94, 0), (r, thick * 0.3), (r, thick * 0.7), (r * 0.95, thick)], 20), resample([(r * 0.95, thick), (0.001, thick)], n)[1:]])
    return lathe(name, pr, seg, mat, shape, color, warp)


def pepperoni():
    m = material("pepperoni", sss=0.15, sss_scale=0.15, sss_radius=(1, 0.3, 0.15), spec=0.5, coat=0.4, coat_rough=0.14, bumps=[(6, 0.18, 0.06)])
    out = []
    for k in range(6):
        def warp(P, k=k):
            r, a = polar(P)
            Q = P.copy()
            c = np.stack([np.cos(a), np.sin(a), a * 0 + k], -1)
            Q[..., 2] += (0.16 + 0.05 * k / 5) * (r / 1.75) ** 3 + 0.12 * (r / 1.75) ** 2 * perlin(c * 1.1, k)
            return Q

        def color(P, N, d, k=k):
            r, _ = polar(P)
            q = P * 1.0
            q[..., 2] = k * 5
            n = fbm(q * 1.6, 3, 61)
            f1, _, cid = worley(q * np.array([2.7, 2.7, 1]), 62)
            c = mix(lin(196, 58, 30), lin(168, 36, 20), smooth(-0.3, 0.4, n))
            c = mix(c, lin(232, 138, 92), 0.7 * smooth(0.32, 0.12, f1 + 0.08 * n) * (cid > 0.55))
            c = mix(c, lin(112, 20, 10), 0.7 * smooth(1.45, 1.78, r + 0.1 * n))
            return rgba(c, 0.30)

        out.append(disc("p", 1.75, 0.16, m, color, None, warp))
    return scatter(out, 30, 3.55, 7, sink=0.02, tilt=0.03, scale=(0.95, 1.05), rmax=11.3)


def chunk(size, seed, mat, color, lump=0.22, box=0.0, seg=130, n=70, freq=1.0):
    """Nizamsız tikə: kürə ilə kub arasında"""
    t = np.linspace(0.001, math.pi - 0.001, n)
    pr = np.stack([np.sin(t), -np.cos(t)], 1)

    def warp(P):
        Q = P.copy()
        if box:
            Q = Q / np.maximum((np.abs(Q) ** (2 + box * 6)).sum(-1, keepdims=True) ** (1 / (2 + box * 6)), 1e-6)
        Q = Q * (1 + lump * fbm(P * freq * 1.3 + seed * 7, 3, seed + 70))[..., None]
        return Q * np.asarray(size)

    return lathe("t", pr, seg, mat, None, color, warp)


def chicken():
    m = material("ptoyuq", sss=0.25, sss_scale=0.2, sss_radius=(1, 0.6, 0.4), spec=0.45, coat=0.15, coat_rough=0.25, bumps=[(7, 0.3, 0.07), (20, 0.2, 0.03)])

    def color(P, N, d):
        n = fbm(P * 1.6, 4, 81)
        c = mix(lin(246, 222, 178), lin(228, 180, 116), smooth(-0.1, 0.5, n))
        c = mix(c, lin(182, 104, 46), 0.8 * smooth(0.25, 0.7, n + 0.5 * N[..., 2] - 0.15))
        return rgba(c, 0.42)

    r = rng(4)
    ms = [chunk((r.uniform(0.75, 1.05), r.uniform(0.5, 0.7), r.uniform(0.32, 0.42)), i, m, color, 0.38, 0.5) for i in range(7)]
    return scatter(ms, 40, 2.6, 17, sink=-0.12, tilt=0.2, rmax=11.7)


def meat():
    m = material("qiyme", sss=0.05, sss_scale=0.1, spec=0.5, coat=0.3, coat_rough=0.2, bumps=[(9, 0.5, 0.06)])

    def color(P, N, d):
        n = fbm(P * 2.4, 4, 83)
        c = mix(lin(96, 52, 32), lin(146, 88, 56), smooth(-0.3, 0.5, n))
        return rgba(mix(c, lin(56, 28, 18), 0.6 * smooth(0.1, 0.6, -n)), 0.36)

    r = rng(5)
    ms = [chunk((r.uniform(0.45, 0.75), r.uniform(0.4, 0.6), r.uniform(0.3, 0.42)), i + 20, m, color, 0.55, 0, freq=1.6) for i in range(9)]
    return scatter(ms, 70, 1.8, 27, sink=-0.12, tilt=0.4, rmax=11.9)


def pineapple():
    m = material("ananas", sss=0.4, sss_scale=0.35, sss_radius=(1, 0.8, 0.3), spec=0.5, coat=0.4, coat_rough=0.1, bumps=[(5, 0.2, 0.06)])

    def color(P, N, d):
        fib = perlin(P * np.array([9, 2.2, 2.2]), 85)
        n = fbm(P * 1.4, 3, 86)
        c = mix(lin(253, 222, 122), lin(246, 194, 74), smooth(-0.3, 0.4, fib + 0.5 * n))
        return rgba(mix(c, lin(196, 118, 34), 0.8 * smooth(0.1, 0.6, n) * smooth(0.2, 0.9, N[..., 2])), 0.3)

    r = rng(6)
    ms = [chunk((r.uniform(0.8, 1.0), r.uniform(0.65, 0.85), 0.36), i + 40, m, color, 0.14, 0.75) for i in range(6)]
    return scatter(ms, 30, 3.0, 37, sink=-0.12, tilt=0.12, rmax=11.5)


def corn():
    m = material("qargidali", sss=0.35, sss_scale=0.15, sss_radius=(1, 0.7, 0.2), spec=0.5, coat=0.5, coat_rough=0.1)

    def color(P, N, d):
        c = mix(lin(250, 206, 58), lin(240, 172, 26), smooth(-0.3, 0.4, fbm(P * 2, 2, 88)))
        return rgba(mix(c, lin(250, 236, 180), smooth(-0.24, -0.36, P[..., 0])), 0.26)

    ms = [chunk((0.42, 0.34, 0.24), i + 60, m, color, 0.16, 0.35, seg=60, n=36) for i in range(4)]
    return scatter(ms, 110, 1.35, 47, sink=-0.08, tilt=0.4, rmax=12.0)


def extrude_ring(name, outline, holes_w, h, mat, color, m=60):
    """Qapalı kontur boyunca divar: bibər halqası"""
    k = len(outline)
    o = np.asarray(outline)
    t = np.roll(o, -1, 0) - np.roll(o, 1, 0)
    nrm = np.stack([t[:, 1], -t[:, 0]], 1) / np.linalg.norm(t, axis=1)[:, None]
    ang = np.linspace(0, TAU, m, endpoint=False)
    sq = lambda v: np.sign(v) * np.abs(v) ** 0.55
    u, z = sq(np.cos(ang)) * holes_w / 2, (sq(np.sin(ang)) * 0.5 + 0.5) * h
    P = np.concatenate([(o[:, None, :] + nrm[:, None, :] * u[None, :, None]), np.broadcast_to(z[None, :, None], (k, m, 1))], -1)
    side = np.broadcast_to(u / (holes_w / 2), (k, m))
    return mesh(name, P, faces(k, m, wrap_u=True, wrap_v=True), color(P, side), mat)


def pepper(kind_seed=3):
    m = material("bibor", sss=0.3, sss_scale=0.2, sss_radius=(0.8, 0.8, 0.3), spec=0.5, coat=0.5, coat_rough=0.08, bumps=[(5, 0.05, 0.05)])
    ms = []
    r = rng(8)
    for i in range(8):
        red = i % 3 == 2
        skin, flesh = (lin(190, 24, 14), lin(232, 92, 60)) if red else (lin(58, 122, 26), lin(172, 206, 110))
        # açıq zolaq: halqanın bir hissəsi
        n = 90
        a = np.linspace(-1.1, 1.1, n) * r.uniform(0.85, 1.15)
        R0 = r.uniform(1.25, 1.6) * (1 + 0.14 * np.cos(a * 3 + r.random() * 6))
        o = np.stack([R0 * np.cos(a) - 1.1, R0 * np.sin(a)], 1)
        t = np.gradient(o, axis=0)
        nr = np.stack([t[:, 1], -t[:, 0]], 1) / np.linalg.norm(t, axis=1)[:, None]
        k = 40
        ang = np.linspace(0, TAU, k, endpoint=False)
        sq = lambda v: np.sign(v) * np.abs(v) ** 0.6
        end = np.sqrt(np.clip(1 - np.clip(1 - np.minimum(np.arange(n), n - 1 - np.arange(n)) / 5, 0, 1) ** 2, 0.0004, 1))
        u, z = sq(np.cos(ang)) * 0.15, sq(np.sin(ang)) * 0.17
        P = np.concatenate([o[:, None] + nr[:, None] * (u[None] * end[:, None])[..., None], (0.17 + z[None] * end[:, None])[..., None]], -1)
        c = mix(flesh, skin, np.broadcast_to(smooth(0.03, 0.12, u)[None], (n, k)))
        ms.append(mesh("b", P, faces(n, k, wrap_v=True), rgba(c, 0.2), m))
    return scatter(ms, 42, 2.4, 57, sink=0.0, tilt=0.16, rmax=11.6)


def olives():
    m = material("zeytun", sss=0.05, sss_scale=0.1, spec=0.5, coat=0.6, coat_rough=0.08, bumps=[(8, 0.06, 0.04)])

    def color(P, N, d):
        r, _ = polar(P)
        skin = smooth(0.72, 0.8, r)
        c = mix(lin(98, 74, 68), lin(58, 42, 42), smooth(-0.3, 0.4, fbm(P * 4, 3, 90)))
        return rgba(mix(c, lin(22, 18, 22), skin), 0.24)

    from burger import ring
    ms = [ring(0.82, 0.46, 0.38, m, color, seed=i, wob=0.07) for i in range(5)]
    return scatter(ms, 44, 2.3, 67, sink=0.02, tilt=0.2, rmax=11.8)


def onion():
    m = material("psogan", sss=0.4, sss_scale=0.2, sss_radius=(1, 0.7, 0.9), spec=0.5, coat=0.35, coat_rough=0.12)
    ms, r = [], rng(9)
    for i in range(7):
        n, k = 110, 24
        a = np.linspace(-1.5, 1.5, n) * r.uniform(0.7, 1.05)
        R0 = r.uniform(1.0, 1.7)
        end = np.sin(np.linspace(0.03, math.pi - 0.03, n)) ** 0.4
        ang = np.linspace(0, TAU, k, endpoint=False)
        u, z = np.cos(ang) * 0.10, np.sin(ang) * 0.15
        rr = R0 + u[None] * end[:, None]
        zz = 0.15 + z[None] * end[:, None] + 0.12 * np.sin(a * 2 + i)[:, None]
        P = np.stack([rr * np.cos(a)[:, None] - R0 * 0.75, rr * np.sin(a)[:, None], zz], -1)
        c = mix(lin(246, 226, 236), lin(152, 40, 104), np.broadcast_to(smooth(-0.02, 0.08, u)[None], (n, k)))
        ms.append(mesh("s", P, faces(n, k, wrap_v=True), rgba(c, 0.26), m))
    return scatter(ms, 46, 2.2, 77, sink=0.0, tilt=0.16, rmax=11.7)


def mushroom():
    """Göbələk dilimi: papaq və ayaq kəsiyi"""
    half = curve([(0, 1.0), (0.45, 0.93), (0.9, 0.62), (1.12, 0.18), (1.08, -0.12), (0.88, -0.2), (0.62, -0.05), (0.36, -0.12), (0.30, -0.45), (0.33, -0.85), (0.24, -1.0), (0, -1.02)], 120)
    out = np.vstack([half, (half * [-1, 1])[::-1][1:-1]])
    m = material("gobelek", sss=0.3, sss_scale=0.2, sss_radius=(1, 0.75, 0.5), spec=0.4, coat=0.1, coat_rough=0.3, bumps=[(6, 0.15, 0.05)])
    ms, r = [], rng(10)
    for i in range(6):
        o = out * [r.uniform(0.95, 1.2), r.uniform(0.85, 1.1)]
        k = len(o)
        t = np.linspace(0, 1, 46)
        cen = np.array([0, 0.25])
        tops = []
        for sgn in (1, -1):
            # kənardan mərkəzə: yuvarlaq kənar
            s = 1 - t[None, :] ** 1.3
            xy = cen + (o - cen)[:, None, :] * s[..., None]
            depth = 0.15 * np.sqrt(np.clip(1 - np.clip(1 - t / 0.12, 0, 1) ** 2, 0, 1))
            z = 0.16 + sgn * np.broadcast_to(depth, (k, 46)) + 0.10 * (xy[..., 0] ** 2) * 0.6 + 0.05 * perlin(flat(xy[..., 0], xy[..., 1], i), 3)
            P = np.stack([xy[..., 0], xy[..., 1], z], -1)
            n = fbm(flat(xy[..., 0] * 1.8, xy[..., 1] * 1.8, i * 3), 3, 92)
            e = smooth(0.16, 0.0, np.broadcast_to(t, (k, 46)))
            c = mix(lin(244, 228, 198), lin(222, 192, 150), smooth(-0.2, 0.5, n))
            x, y = np.abs(xy[..., 0]), xy[..., 1]
            gill = smooth(0.13, 0.03, np.abs(y - (0.12 - 0.28 * (x - 0.6) ** 2))) * smooth(0.28, 0.42, x) * smooth(1.05, 0.9, x)
            c = mix(c, lin(116, 76, 52), 0.85 * gill)
            c = mix(c, lin(158, 110, 70), 0.85 * e)
            c = mix(c, lin(176, 122, 74), 0.45 * smooth(0.15, 0.6, n))
            F = faces(k, 46, wrap_u=True)
            tops.append(mesh("g", P, F if sgn < 0 else F[:, ::-1], rgba(c, 0.42), m))
        ms.append(merge("g", tops))
    return scatter(ms, 40, 2.6, 87, sink=0.0, tilt=0.12, scale=(0.95, 1.2), rmax=11.6)


def basil():
    m = material("reyhan", sss=0.0, spec=0.5, coat=0.3, coat_rough=0.15, translucent=0.2, bumps=[(4, 0.2, 0.08)])
    ms = []
    for i in range(5):
        nu, nv = 130, 70
        u, v = np.meshgrid(np.linspace(0, 1, nu), np.linspace(-1, 1, nv), indexing="ij")
        w = 1.15 * np.sin(math.pi * np.clip(u, 0.004, 0.996) ** 0.8) ** 0.8 * (1 - 0.25 * u)
        x, y = (u - 0.5) * 3.6, v * w
        veins = np.abs(np.sin((u * 7 - np.abs(v) * 1.6) * math.pi)) ** 0.5
        mid = smooth(0.10, 0.0, np.abs(y))
        z = 0.15 + 0.35 * (np.abs(v) ** 1.6) * w * 0.7 + 0.035 * veins * (1 - np.abs(v) ** 2) + 0.35 * np.sin(u * 2.6 + i) * 0.6 - 0.08 * mid + 0.12 * perlin(flat(x, y, i), i)
        c = mix(lin(52, 108, 28), lin(74, 136, 38), 0.6 * veins + 0.2 * perlin(flat(x * 1.5, y * 1.5, i), 7))
        c = mix(lin(136, 178, 84), c, np.clip(0.55 + veins * 1.6, 0, 1) * (1 - 0.7 * mid))
        ms.append(mesh("r", np.stack([x, y, z], -1), faces(nu, nv), rgba(c, 0.34), m))
    return scatter(ms, 9, 5.2, 98, sink=0.0, tilt=0.08, rmax=9.5)


def tomato():
    ms = [tomato_slice(r=1.55, thick=0.3, seed=i) for i in range(4)]
    return scatter(ms, 20, 4.0, 108, sink=0.02, tilt=0.05, rmax=11.0)


def jalapeno():
    ms = [jalapeno_ring(i, r=0.95, thick=0.26) for i in range(5)]
    return scatter(ms, 30, 3.0, 118, sink=0.0, tilt=0.12, rmax=11.6)


# ad: (düzəldən, hansı mərhələ). Hər mərhələ özündən əvvəlkinin üstünə kölgə salır.
LAYERS = {
    "klassik": (lambda: crust(), 0),
    "nazik": (lambda: crust("nazik"), 0),
    "pomidor-sousu": (lambda: sauce("pomidor"), 1),
    "ranc": (lambda: sauce("ranc"), 1),
    "barbekyu": (lambda: sauce("barbekyu"), 1),
    "mozzarella": (lambda: cheese("mozzarella"), 2),
    "ikiqat": (lambda: cheese("ikiqat"), 2),
    "cedar": (lambda: cheese("cedar"), 2),
    "dord": (lambda: cheese("dord"), 2),
    "elave-pendir": (extra_cheese, 3),
    "pepperoni": (pepperoni, 3),
    "pomidor": (tomato, 3),
    "toyuq": (chicken, 3),
    "qiyme": (meat, 3),
    "gobelek": (mushroom, 3),
    "bibor": (pepper, 3),
    "sogan": (onion, 3),
    "ananas": (pineapple, 3),
    "zeytun": (olives, 3),
    "xalapenyo": (jalapeno, 3),
    "qargidali": (corn, 3),
    "reyhan": (basil, 3),
}
