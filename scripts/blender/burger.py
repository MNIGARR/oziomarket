"""Burger qatları. Hər qatın altı z=0-dadır, HEIGHT qatın üstündəki qatı nə qədər qaldırdığını deyir."""
import math
import numpy as np
from baza import *

rng = np.random.default_rng
R = 5.5  # kotletin radiusu


def polar(P):
    return np.hypot(P[..., 0], P[..., 1]), np.arctan2(P[..., 1], P[..., 0])


def bun_mat():
    return material("bulka", sss=0.12, sss_scale=0.25, sss_radius=(1, 0.55, 0.25), spec=0.5, coat=0.25, coat_rough=0.28, bumps=[(1.3, 0.05, 0.2), (12, 0.10, 0.03)])


def seed_mesh(kind):
    """Bir küncüt dənəsi: damla forması"""
    u, v = np.meshgrid(np.linspace(0, TAU, 20, endpoint=False), np.linspace(0, math.pi, 12), indexing="ij")
    x = -np.cos(v)
    w = np.sin(v) * (1 - 0.32 * x)
    P = np.stack([x * 0.19, w * np.cos(u) * 0.108, w * np.sin(u) * 0.062], -1)
    pale, dark = (lin(247, 226, 180), lin(228, 190, 128)) if kind == "ag" else (lin(70, 48, 38), lin(38, 26, 22))
    C = np.c_[mix(pale, dark, smooth(0.5, 1, x)).reshape(-1, 3), np.full(P[..., 0].size, 0.42)]
    return mesh("dene", P, faces(20, 12, wrap_u=True), C, material(f"kuncut-{kind}", sss=0.2, sss_scale=0.06, spec=0.5))


def crown(kind="kuncut"):
    a, top, zw = R + 0.02, 3.35, 0.95
    t = np.linspace(0, 1, 60)
    pts = [(0.001, 0.12), (3.0, 0.1), (4.5, 0.06), (4.95, 0.12), (5.3, 0.42)]
    for s in t:
        ang = s * math.pi / 2
        pts.append((max(a * math.cos(ang) ** 0.86, 0.001), zw + (top - zw) * math.sin(ang) ** 0.98))
    pr = resample(pts, 420)
    dark = kind == "tund"
    lump = lambda P: 0.10 * fbm(P * 0.22, 2, 5) + 0.035 * fbm(P * 0.7, 2, 9)

    def shape(P, N):
        wr = np.abs(perlin(P * np.array([1.1, 1.1, 3.0]), 41))
        return lump(P) - 0.008 * smooth(0.10, 0, wr) * smooth(1.8, 0.8, P[..., 2])

    def color(P, N, d):
        z = P[..., 2] + 0.35 * fbm(P * 0.45, 3, 3)
        cream, honey, gold, brown = (lin(244, 204, 140), lin(228, 160, 82), lin(208, 126, 58), lin(176, 92, 38)) if not dark else (lin(214, 160, 100), lin(170, 96, 48), lin(126, 62, 28), lin(92, 42, 20))
        c = mix(cream, honey, smooth(0.2, 1.0, z))
        c = mix(c, gold, smooth(0.8, 2.1, z))
        c = mix(c, brown, 0.75 * smooth(1.9, 3.9, z))
        c = mix(c, brown * 0.8, 0.10 * smooth(0.1, 0.6, fbm(P * 2.6, 4, 8)))
        f1, _, cid = worley(P * 3.2, 4)
        c = mix(c, cream, 0.20 * smooth(0.28, 0.05, f1) * (cid > 0.6))
        under = (N[..., 2] < -0.5) & (P[..., 2] < 0.35)
        c = mix(c, lin(240, 214, 164), under * 1.0)
        return np.concatenate([c, (0.40 + 0.12 * fbm(P * 1.5, 3, 2))[..., None]], -1)

    b = lathe("qapaq", pr, 640, bun_mat(), shape, color)
    if kind == "sade":
        return b
    # küncüt: yuxarıda sıx, kənara doğru seyrək
    r = rng(12)
    seeds = [seed_mesh("ag")] + ([seed_mesh("tund")] if dark else [])
    first = np.argmax(pr[:, 1] > 1.3)
    placed, obs, tries = [], [], 0
    while len(placed) < (170 if not dark else 200) and tries < 9000:
        tries += 1
        rad, phi = 5.1 * math.sqrt(r.random()), r.random() * TAU
        if r.random() < smooth(3.4, 5.2, np.array(rad)) * 0.85:
            continue
        i = first + np.argmin(np.abs(pr[first:, 0] - rad))
        p = np.array([pr[i, 0] * math.cos(phi), pr[i, 0] * math.sin(phi), pr[i, 1]])
        if any(np.linalg.norm(p - q) < 0.5 for q in placed):
            continue
        placed.append(p)
        tan = pr[min(i + 3, len(pr) - 1)] - pr[i - 3]
        n = np.array([tan[1] * math.cos(phi), tan[1] * math.sin(phi), -tan[0]])
        n /= np.linalg.norm(n)
        q = Vector(n).to_track_quat("Z", "Y")
        s = seeds[int(r.random() < 0.65)] if dark else seeds[0]
        o = copy(s, p + n * (float(lump(p[None])[0]) + 0.02), scale=r.uniform(0.85, 1.12))
        o.rotation_mode = "QUATERNION"
        from mathutils import Quaternion
        o.rotation_quaternion = q @ Quaternion((0, 0, 1), r.random() * TAU)
        obs.append(o)
    for s in seeds:
        bpy.data.objects.remove(s)
    for o in obs:
        o.data = o.data.copy()
    return merge("qapaq", [b] + obs)


def heel(kind="kuncut"):
    pts = [(0.001, 0), (4.2, 0), (4.75, 0.06), (5.15, 0.35), (5.36, 0.85), (5.36, 1.35), (5.28, 1.75), (5.2, 1.88), (5.0, 1.93), (0.001, 1.9)]
    pr = curve(pts, 420)
    pr[:, 0] = np.maximum(pr[:, 0], 0.001)
    dark = kind == "tund"

    def shape(P, N):
        cut = smooth(1.75, 1.88, P[..., 2])
        f1, _, _ = worley(P * 3.4, 6)
        return 0.07 * fbm(P * 0.3, 2, 15) * smooth(0.1, 0.8, P[..., 2]) - cut * 0.09 * smooth(0.45, 0.1, f1) + cut * 0.03 * fbm(P * 3, 3, 2)

    def color(P, N, d):
        z = P[..., 2] + 0.22 * fbm(P * 0.5, 3, 7)
        cream, gold, brown = (lin(246, 204, 138), lin(224, 154, 76), lin(192, 108, 44)) if not dark else (lin(214, 160, 100), lin(150, 82, 40), lin(104, 50, 24))
        c = mix(brown, gold, smooth(-0.1, 0.6, z))
        c = mix(c, cream, 0.85 * smooth(0.9, 1.75, z))
        c = mix(c, brown, 0.10 * smooth(0.1, 0.7, fbm(P * 2.4, 4, 18)))
        cut = smooth(1.78, 1.88, P[..., 2])
        crumb = mix(lin(246, 224, 178), lin(206, 146, 78), smooth(-0.2, 0.6, fbm(P * 1.2, 4, 31)))
        return np.concatenate([mix(c, crumb, cut), (0.44 + 0.4 * cut)[..., None]], -1)

    return lathe("alt", pr, 640, bun_mat(), shape, color)


def beef():
    pr = curve([(0.001, 0), (4.6, 0), (5.15, 0.1), (5.45, 0.42), (5.48, 0.78), (5.2, 1.12), (4.7, 1.22), (0.001, 1.2)], 700)
    pr = denser(pr, 4.3)
    pr[:, 0] = np.maximum(pr[:, 0], 0.001)

    def warp(P):
        r, a = polar(P)
        k = 1 + 0.028 * perlin(np.stack([np.cos(a) * 1.7, np.sin(a) * 1.7, a * 0], -1), 3) + 0.012 * perlin(np.stack([np.cos(a) * 5, np.sin(a) * 5, a * 0], -1), 8)
        Q = P.copy()
        Q[..., :2] *= k[..., None]
        Q[..., 2] += 0.08 * fbm(np.stack([P[..., 0] * 0.4, P[..., 1] * 0.4, P[..., 2] * 0], -1), 2, 4) * smooth(0.2, 1, P[..., 2])
        return Q

    def cells(P):
        q = P + 0.22 * np.stack([fbm(P * 1.6, 2, s) for s in (1, 2, 3)], -1)
        a = worley(q * 1.9, 21)
        b = worley(q * 4.3, 22)
        return a, b

    def shape(P, N):
        (f1, f2, _), (g1, g2, _) = cells(P)
        return 0.11 * smooth(0, 0.42, f2 - f1) + 0.05 * smooth(0, 0.35, g2 - g1) + 0.04 * fbm(P * 7, 3, 5) - 0.12

    def color(P, N, d):
        (f1, f2, cid), (g1, g2, gid) = cells(P)
        t = smooth(-0.13, 0.05, d)
        c = mix(lin(62, 30, 18), lin(150, 88, 57), t)
        c = mix(c, lin(172, 108, 74), 0.5 * smooth(0.55, 1, cid) * t)
        c = mix(c, lin(88, 42, 28), 0.45 * (gid < 0.35))
        char = smooth(0.25, 0.75, fbm(P * 0.9, 3, 50) * 0.8 + 0.5) * smooth(0.5, 1.1, P[..., 2])
        c = mix(c, lin(52, 27, 18), 0.55 * char)
        return np.concatenate([c, (0.46 - 0.18 * smooth(0, 0.5, fbm(P * 1.4, 3, 77)))[..., None]], -1)

    m = material("mal-eti", sss=0.05, sss_scale=0.15, spec=0.55, coat=0.25, coat_rough=0.22, bumps=[(16, 0.35, 0.04)])
    return lathe("mal", pr, 1000, m, shape, color, warp)


def chicken():
    pr = curve([(0.001, 0.05), (4.6, 0), (5.3, 0.2), (5.7, 0.7), (5.6, 1.15), (5.1, 1.5), (4.3, 1.62), (0.001, 1.6)], 700)
    pr = denser(pr, 4.2)
    pr[:, 0] = np.maximum(pr[:, 0], 0.001)

    def warp(P):
        r, a = polar(P)
        c = np.stack([np.cos(a), np.sin(a), a * 0], -1)
        Q = P.copy()
        Q[..., :2] *= (1 + 0.07 * perlin(c * 1.3, 13) + 0.03 * perlin(c * 4, 18))[..., None]
        Q[..., 2] += 0.16 * fbm(P * 0.35, 2, 14)
        return Q

    def flakes(P):
        q = P + 0.35 * np.stack([fbm(P * 1.1, 3, s) for s in (4, 5, 6)], -1)
        return worley(q * 1.5, 31), worley(q * 3.6, 32)

    def shape(P, N):
        (f1, f2, cid), (g1, g2, gid) = flakes(P)
        return 0.17 * smooth(0, 0.5, f2 - f1) * (0.5 + 0.8 * cid) + 0.09 * smooth(0, 0.45, g2 - g1) * gid + 0.05 * fbm(P * 6, 3, 25) - 0.2

    def color(P, N, d):
        (_, _, cid), (_, _, gid) = flakes(P)
        t = smooth(-0.2, 0.16, d)
        c = mix(lin(150, 70, 18), lin(222, 140, 50), t)
        c = mix(c, lin(242, 184, 98), 0.65 * smooth(0.05, 0.22, d))
        c = mix(c, lin(176, 86, 26), 0.4 * smooth(0.0, 0.6, fbm(P * 0.9, 3, 60)))
        c = mix(c, lin(120, 52, 18), 0.4 * (gid > 0.9))
        return np.concatenate([c, np.full(P.shape[:2] + (1,), 0.5)], -1)

    m = material("toyuq", sss=0.12, sss_scale=0.2, sss_radius=(1, 0.5, 0.2), spec=0.5, coat=0.1, coat_rough=0.3, bumps=[(14, 0.4, 0.05)])
    return lathe("toyuq", pr, 1000, m, shape, color, warp)


def bend(x, y, z, edge=5.45, rad=0.42, lean=0.10):
    """Düz qatı kotletin kənarından aşağı əyir"""
    r, a = np.hypot(x, y), np.arctan2(y, x)
    over = np.maximum(r - edge, 0)
    turn = np.minimum(over / rad, math.pi / 2 - lean)
    down = np.maximum(over - rad * (math.pi / 2 - lean), 0)
    br = np.minimum(r, edge) + rad * np.sin(turn) + down * math.sin(lean)
    bz = -(rad * (1 - np.cos(turn))) - down * math.cos(lean)
    # qalınlıq səthə perpendikulyardır
    br = br + z * np.sin(turn)
    bz = bz + z * np.cos(turn)
    return np.stack([br * np.cos(a), br * np.sin(a), bz], -1)


def cheese(kind="cedar", half=5.45, turn=33):
    n = 420
    s = np.linspace(-1, 1, n)
    # künclər bir az dəyirmi, kənar nazik yastıq kimi
    u, v = np.meshgrid(s, s, indexing="ij")
    k = 1 - 0.035 * (u**2 * v**2) ** 2
    x, y = u * half * k, v * half * k
    edge = np.minimum(1 - np.abs(u), 1 - np.abs(v)) * half
    pill = np.sqrt(np.clip(1 - (1 - np.clip(edge / 0.12, 0, 1)) ** 2, 0, 1))
    a = math.radians(turn)
    X, Y = x * math.cos(a) - y * math.sin(a), x * math.sin(a) + y * math.cos(a)
    q = np.stack([X, Y, X * 0], -1)
    wave = 0.05 * fbm(q * 0.45, 2, 3)
    r = np.hypot(X, Y)
    sag = 1 + 0.05 * perlin(q * 0.5, 6)
    parts = []
    for sign in (1, -1):
        z = 0.12 + sign * 0.11 * pill + wave
        P = bend(X * sag, Y * sag, z)
        P[..., 0] += 0.10 * smooth(5.5, 7.5, r) * perlin(q * 0.9, 12)
        P[..., 1] += 0.10 * smooth(5.5, 7.5, r) * perlin(q * 0.9, 13)
        base, deep = (lin(252, 176, 38), lin(238, 142, 20)) if kind == "cedar" else (lin(250, 236, 200), lin(240, 216, 160))
        C = mix(base, deep, 0.35 * smooth(-0.3, 0.6, fbm(q * 0.6, 3, 9)) + 0.35 * (1 - pill))
        C = np.concatenate([C, np.full(C.shape[:2] + (1,), 0.36)], -1)
        F = faces(n, n)
        parts.append(mesh("p", P, F if sign > 0 else F[:, ::-1], C, None or parts_mat(kind)))
    return merge("pendir", parts)


_mats = {}


def parts_mat(kind):
    if kind not in _mats or _mats[kind] not in list(bpy.data.materials):
        _mats[kind] = material(f"pendir-{kind}", sss=0.35, sss_scale=0.35, sss_radius=(1, 0.6, 0.25), spec=0.45, coat=0.12, coat_rough=0.3, bumps=[(2.2, 0.05, 0.1)])
    return _mats[kind]


SAUCES = {
    "ketcup": (lin(176, 18, 8), lin(120, 8, 4), 0.2),
    "mayonez": (lin(252, 240, 208), lin(244, 222, 170), 0.3),
    "barbekyu": (lin(78, 24, 10), lin(40, 11, 5), 0.18),
    "aci": (lin(226, 84, 16), lin(186, 48, 8), 0.2),
}


def sauce(kind):
    nu, nv = 1000, 260
    a = np.linspace(0, TAU, nu, endpoint=False)
    c = np.stack([np.cos(a), np.sin(a), a * 0], -1)
    edge = 5.05 + 0.4 * perlin(c * 2.2, 7) + 0.18 * perlin(c * 6, 8)
    # axınlar: kameranın qarşısında üç-dörd dənə
    for deg, long, wide in [(-128, 1.25, 0.065), (-116, 0.75, 0.05), (-83, 0.95, 0.05), (-66, 1.55, 0.06), (-38, 0.9, 0.06), (-158, 0.9, 0.06), (20, 1.0, 0.1), (100, 1.2, 0.1)]:
        d = np.angle(np.exp(1j * (a - math.radians(deg))))
        edge = np.maximum(edge, 4.75 + (long + 0.5) * np.exp(-np.abs(d / wide) ** 2))
    t = np.linspace(0.001, 1, nv) ** 0.8
    rr = edge[:, None] * t[None, :]
    x, y = rr * np.cos(a)[:, None], rr * np.sin(a)[:, None]
    dist = (edge[:, None] - rr)
    # damlanın ucunda qalınlıq artır
    body = np.sqrt(np.clip(1 - (1 - np.clip(dist / 0.3, 0, 1)) ** 2, 0, 1))
    thick = 0.11 + 0.10 * smooth(5.9, 7.0, rr) + 0.04 * fbm(np.stack([x, y, x * 0], -1) * 0.8, 2, 5)
    base, deep, rough = SAUCES[kind]
    m = material(f"sous-{kind}", sss=0.25, sss_scale=0.15, sss_radius=(1, 0.3, 0.15), spec=0.5, coat=0.5, coat_rough=0.08, bumps=[(1.5, 0.04, 0.1)])
    parts = []
    for sign in (1, -1):
        P = bend(x, y, 0.10 + (thick * body if sign > 0 else -0.1 * body), edge=5.55, rad=0.35, lean=0.05)
        C = mix(deep, base, smooth(0, 0.35, dist) * 0.8 + 0.2)
        C = np.concatenate([C, np.full(C.shape[:2] + (1,), rough)], -1)
        F = faces(nu, nv, wrap_u=True)
        parts.append(mesh("s", P, F if sign < 0 else F[:, ::-1], C, m))
    return merge("sous", parts)


def lettuce(seed=0):
    """Kahı: kənara getdikcə uzanan və buna görə qatlanan vərəqlər"""
    m = material("kahi", sss=0.0, spec=0.5, coat=0.15, coat_rough=0.2, translucent=0.32, bumps=[(3.2, 0.35, 0.12), (11, 0.15, 0.04)])
    r0 = rng(seed + 5)
    parts = []
    for ring, (inner, outer, z0) in enumerate([(2.5, 6.25, 0.02), (2.8, 6.0, 0.24), (0.1, 3.7, 0.12)]):  # üçüncü halqa ortanı örtür
        leaves = 6
        for k in range(leaves):
            nu, nv = 760, 110
            span = TAU / leaves * 1.35
            u = np.linspace(-0.5, 0.5, nu)[:, None]
            v = np.linspace(0, 1, nv)[None, :]
            mid = TAU * (k + 0.5 * ring) / leaves + r0.uniform(-0.15, 0.15)
            s = u * span
            ph = r0.random() * 50
            q = np.stack(np.broadcast_arrays(u * 7 + ph, v * 1.2, u * 0 + ring), -1)
            w1, w2 = fbm(q, 2, 60 + k), fbm(q * 2.6, 2, 70 + k)
            reach = outer * r0.uniform(0.95, 1.05) + 0.55 * fbm(np.stack([u[:, 0] * 5 + ph, u[:, 0] * 0, u[:, 0] * 0], -1), 3, 80)[:, None]
            # dişli kənar
            jag = 0.16 * np.abs(perlin(np.stack([u[:, 0] * 34 + ph, u[:, 0] * 0, u[:, 0] * 0 + 3], -1), 81))[:, None]
            taper = smooth(0.5, 0.36, np.abs(u))
            rad = inner + (reach - jag - inner) * v * (0.62 + 0.38 * taper)
            f = v**2.2
            f3 = v**5
            phase = 24 * s + 3.2 * w1
            phase2 = 61 * s + 4.0 * w2
            z = z0 + 0.36 * f * np.sin(phase) * (1 + 0.5 * w1) + 0.15 * f3 * np.sin(phase2) - 0.34 * f + 0.22 * f * w2
            ang = mid + s + (0.030 * f * np.sin(2 * phase + 0.6) + 0.014 * f3 * np.sin(2 * phase2))
            rad = rad + 0.16 * f * np.cos(phase * 1.0 + 1.1) + 0.07 * f3 * np.cos(phase2)
            P = np.stack([rad * np.cos(ang), rad * np.sin(ang), z], -1)
            q2 = np.stack(np.broadcast_arrays(s * 5, v * 4, s * 0 + ph), -1)
            vein = np.abs(perlin(q2 * np.array([1.8, 0.7, 1]), 90))
            c = mix(lin(238, 244, 184), lin(180, 214, 84), smooth(0.25, 0.72, v + 0.12 * w1))
            c = mix(c, lin(118, 178, 44), smooth(0.72, 1.05, v + 0.12 * w2))
            c = mix(c, lin(214, 226, 140), 0.5 * smooth(0.07, 0.0, vein) * smooth(1.05, 0.7, v))
            c = np.concatenate([c, np.full(c.shape[:2] + (1,), 0.38)], -1)
            parts.append(mesh("v", P, faces(nu, nv), c, m))
    return merge("kahi", parts)


def tomato_slice(r=3.05, thick=0.55, seed=0):
    # üz: divar, toxum kameraları, orta
    ang = np.linspace(0, TAU, 720, endpoint=False)
    pr = np.vstack([resample([(0.001, 0), (r * 0.955, 0)], 40)[:-1], curve([(r * 0.955, 0), (r * 0.99, 0.05), (r * 1.02, thick / 2), (r * 0.99, thick - 0.05), (r * 0.955, thick)], 60), resample([(r * 0.955, thick), (0.001, thick)], 170)[1:]])
    lob = 6
    off = seed * 1.7

    def fields(P):
        rr, a = polar(P)
        q = np.stack([P[..., 0], P[..., 1], P[..., 0] * 0 + seed * 9], -1)
        n = fbm(q * 0.9, 3, 5)
        rn = rr / r + 0.03 * n
        ph = lob * (a + off) + 0.9 * n
        wall = np.abs(np.sin(ph / 2))  # 0 arakəsmədə
        cham = smooth(0.24, 0.40, wall * np.clip(rn * 1.5, 0, 1)) * smooth(0.30, 0.38, rn) * smooth(0.82, 0.75, rn)
        f1, _, cid = worley(q * np.array([2.6, 2.6, 1]) + 3, 44 + seed)
        seedm = smooth(0.30, 0.20, f1) * cham * (cid > 0.35)
        return rn, cham, seedm, n

    def shape(P, N):
        rn, cham, sd, n = fields(P)
        flat = smooth(0.8, 0.98, np.abs(N[..., 2]))
        return flat * (-0.05 * cham + 0.07 * sd + 0.012 * n)

    def color(P, N, d):
        rn, cham, sd, n = fields(P)
        flesh = mix(lin(224, 70, 40), lin(206, 36, 20), smooth(0.7, 0.97, rn))
        flesh = mix(flesh, lin(240, 140, 100), 0.6 * smooth(0.3, 0.05, rn))
        c = mix(flesh, lin(216, 78, 22), cham)
        c = mix(c, lin(240, 196, 110), sd)
        skin = smooth(0.8, 0.45, np.abs(N[..., 2]))
        c = mix(c, lin(196, 16, 10), skin)
        return np.concatenate([c, (0.26 - 0.08 * skin)[..., None]], -1)

    m = material("pomidor", sss=0.3, sss_scale=0.25, sss_radius=(1, 0.25, 0.12), spec=0.5, coat=0.45, coat_rough=0.08, bumps=[(9, 0.06, 0.05)])
    warp = lambda P: P * np.array([1, 0.96, 1])
    return lathe("pomidor", pr, 720, m, shape, color, warp)


def tomato():
    out = []
    for i, (deg, d, z, tilt) in enumerate([(90, 2.6, 0, 0), (-38, 2.75, 0.03, 0.05), (-140, 2.8, 0.05, -0.05)]):
        o = tomato_slice(seed=i)
        a = math.radians(deg)
        o.location, o.rotation_euler = (d * math.cos(a), d * math.sin(a), z), (0, tilt, i * 1.3)
        out.append(o)
    return merge("pomidor", bake(out))


def bake(obs):
    """Yerdəyişməni tora yazır"""
    bpy.context.view_layer.update()
    for o in obs:
        if o.data.users > 1:
            o.data = o.data.copy()
        o.data.transform(o.matrix_basis)
        o.matrix_basis.identity()
    return obs


def ring(r, wall, h, mat, color, seed=0, wob=0.06):
    pr = curve([(r - wall, h / 2), (r - wall * 0.95, 0.03), (r - wall / 2, 0), (r - 0.03, 0.04), (r, h / 2), (r - 0.03, h - 0.04), (r - wall / 2, h), (r - wall * 0.95, h - 0.03), (r - wall, h / 2)], 90)

    def warp(P):
        _, a = polar(P)
        c = np.stack([np.cos(a), np.sin(a), a * 0 + seed * 5], -1)
        Q = P.copy()
        Q[..., :2] *= (1 + wob * perlin(c * 1.2, seed + 3))[..., None]
        Q[..., 2] += 0.10 * r * 0.3 * perlin(c * 1.1, seed + 9)
        return Q

    return lathe("halqa", pr, 360, mat, None, color, warp)


def onion():
    m = material("sogan", sss=0.45, sss_scale=0.3, sss_radius=(1, 0.8, 0.9), spec=0.5, coat=0.35, coat_rough=0.1, bumps=[(6, 0.06, 0.05)])
    out, r = [], rng(3)
    for i, (deg, d, big) in enumerate([(-60, 2.9, 2.9), (-125, 3.0, 2.7), (180, 2.7, 2.8), (35, 2.8, 2.8), (95, 2.8, 2.7), (-92, 4.0, 1.9)]):
        a = math.radians(deg)
        for j, k in enumerate((1.0, 0.76)):
            rr = big * k
            wall, h = 0.26, 0.42

            def color(P, N, dd, rr=rr):
                rad, _ = polar(P)
                skin = smooth(rr * 0.93, rr * 1.0, rad) * smooth(0.95, 0.4, np.abs(N[..., 2]))
                c = mix(lin(250, 240, 240), lin(222, 180, 205), 0.4 * smooth(rr * 0.9, rr, rad))
                c = mix(c, lin(140, 34, 92), 0.92 * skin)
                return np.concatenate([c, np.full(P.shape[:2] + (1,), 0.24)], -1)

            o = ring(rr, wall, h, m, color, seed=i * 3 + j)
            o.location = (d * math.cos(a) + r.uniform(-0.1, 0.1), d * math.sin(a) + r.uniform(-0.1, 0.1), 0.05 * (i % 3) + r.uniform(0, 0.05))
            o.rotation_euler = (r.uniform(-0.05, 0.05), r.uniform(-0.05, 0.05), r.random() * 6)
            out.append(o)
    return merge("sogan", bake(out))


def pickle_slice(seed=0, r=1.75, thick=0.36):
    pr = np.vstack([resample([(0.001, 0), (r * 0.94, 0)], 90)[:-1], curve([(r * 0.94, 0), (r, thick * 0.3), (r, thick * 0.7), (r * 0.94, thick)], 40), resample([(r * 0.94, thick), (0.001, thick)], 90)[1:]])

    def warp(P):
        _, a = polar(P)
        c = np.stack([np.cos(a), np.sin(a), a * 0 + seed], -1)
        Q = P.copy()
        Q[..., :2] *= (1 + 0.05 * perlin(c * 1.5, seed))[..., None]
        Q[..., 2] += 0.075 * np.sin(P[..., 0] * 9.5)
        return Q

    def color(P, N, d):
        rad, a = polar(P)
        rn = rad / r
        q = np.stack([P[..., 0], P[..., 1], P[..., 0] * 0 + seed], -1)
        n = fbm(q * 1.5, 3, seed)
        c = mix(lin(206, 200, 104), lin(168, 172, 62), smooth(0.35, 0.85, rn + 0.08 * n))
        lob = smooth(0.35, 0.7, np.abs(np.sin(1.5 * a + 0.5 * n + seed))) * smooth(0.12, 0.2, rn) * smooth(0.62, 0.55, rn)
        c = mix(c, lin(178, 170, 70), 0.6 * lob)
        f1, _, cid = worley(q * np.array([3.4, 3.4, 1]), seed + 8)
        c = mix(c, lin(236, 226, 160), 0.85 * smooth(0.3, 0.2, f1) * lob * (cid > 0.4))
        skin = smooth(0.92, 0.99, rn)
        c = mix(c, mix(lin(74, 92, 24), lin(48, 64, 16), smooth(-0.2, 0.4, perlin(np.stack([np.cos(a) * 9, np.sin(a) * 9, a * 0], -1), 4))), skin)
        return np.concatenate([c, np.full(P.shape[:2] + (1,), 0.25)], -1)

    m = material("xiyar", sss=0.35, sss_scale=0.3, sss_radius=(0.8, 1, 0.3), spec=0.5, coat=0.5, coat_rough=0.08, bumps=[(8, 0.08, 0.05)])
    return lathe("xiyar", pr, 420, m, None, color, warp)


def pickles():
    out = []
    for i, (deg, d) in enumerate([(-64, 3.95), (-112, 3.9), (-160, 3.8), (160, 3.8), (112, 3.8), (62, 3.8), (12, 3.8), (-20, 4.0), (-88, 3.6)]):
        o = pickle_slice(i)
        a = math.radians(deg)
        o.location = (d * math.cos(a), d * math.sin(a), 0.10 + 0.13 * (i % 2) + (0.2 if i == 8 else 0))
        o.rotation_euler = (0.06 * math.sin(i * 2), 0.07 * math.cos(i * 3), i * 1.1)
        out.append(o)
    return merge("xiyar", bake(out))


def jalapeno_ring(seed=0, r=1.05, thick=0.34):
    skin_m = material("xalapenyo", sss=0.3, sss_scale=0.2, sss_radius=(0.7, 1, 0.3), spec=0.5, coat=0.6, coat_rough=0.06, bumps=[(7, 0.05, 0.05)])

    def color(P, N, d):
        rad, _ = polar(P)
        c = mix(lin(206, 216, 128), lin(140, 176, 50), smooth(r * 0.75, r * 0.97, rad))
        skin = smooth(r * 0.93, r * 0.99, rad) * smooth(0.95, 0.5, np.abs(N[..., 2]))
        return np.concatenate([mix(c, lin(52, 104, 18), skin), np.full(P.shape[:2] + (1,), 0.22)], -1)

    out = [ring(r, 0.27, thick, skin_m, color, seed, 0.05)]
    rr = rng(seed + 40)
    # arakəsmə və toxumlar
    pale = lambda P, N, d: np.concatenate([np.broadcast_to(lin(226, 226, 160), P.shape), np.full(P.shape[:2] + (1,), 0.35)], -1)
    for k in range(3):
        a = k * TAU / 3 + rr.uniform(-0.3, 0.3)
        o = lathe("a", curve([(0.001, 0), (0.09, 0.05), (0.10, 0.14), (0.001, 0.2)], 24), 20, skin_m, None, pale)
        o.scale = (4.6 * r / 1.05, 1, 1)
        o.location = (0.42 * r * math.cos(a), 0.42 * r * math.sin(a), 0.06)
        o.rotation_euler = (0, 0, a)
        out.append(o)
    seedc = lambda P, N, d: np.concatenate([np.broadcast_to(lin(244, 222, 156), P.shape), np.full(P.shape[:2] + (1,), 0.35)], -1)
    for k in range(9):
        a, d = rr.random() * TAU, rr.uniform(0.2, 0.62) * r
        o = lathe("t", curve([(0.001, 0), (0.09, 0.02), (0.1, 0.05), (0.001, 0.08)], 16), 18, skin_m, None, seedc)
        o.location, o.rotation_euler = (d * math.cos(a), d * math.sin(a), 0.15 + rr.uniform(0, 0.08)), (rr.uniform(-0.5, 0.5), rr.uniform(-0.5, 0.5), 0)
        out.append(o)
    return merge("xalapenyo", bake(out))


def jalapenos():
    out = []
    for i, (deg, d) in enumerate([(-50, 4.6), (-78, 4.75), (-103, 4.65), (-131, 4.7), (-160, 4.4), (-20, 4.5), (15, 4.3), (50, 4.3), (90, 4.3), (130, 4.3), (170, 4.3), (-90, 2.6)]):
        o = jalapeno_ring(i, r=1.05 + 0.12 * math.sin(i * 2.3))
        a = math.radians(deg)
        o.location = (d * math.cos(a), d * math.sin(a), 0.03 + 0.05 * (i % 2))
        o.rotation_euler = (0.10 * math.sin(i * 2) + 0.05, 0.10 * math.cos(i * 3), i * 1.1)
        out.append(o)
    return merge("xalapenyo", bake(out))


# ad: (düzəldən, hündürlük, altındakı qatın radiusu)
LAYERS = {
    "alt-kuncut": (lambda: heel(), 1.9),
    "alt-tund": (lambda: heel("tund"), 1.9),
    "mal": (beef, 1.15),
    "toyuq": (chicken, 1.5),
    "cedar": (lambda: cheese("cedar"), 0.2),
    "ag-pendir": (lambda: cheese("ag", turn=57), 0.2),
    "ketcup": (lambda: sauce("ketcup"), 0.18),
    "mayonez": (lambda: sauce("mayonez"), 0.18),
    "barbekyu": (lambda: sauce("barbekyu"), 0.18),
    "aci": (lambda: sauce("aci"), 0.18),
    "xiyar": (pickles, 0.42),
    "xalapenyo": (jalapenos, 0.36),
    "pomidor": (tomato, 0.55),
    "sogan": (onion, 0.42),
    "kahi": (lettuce, 0.4),
    "qapaq-kuncut": (lambda: crown(), 3.35),
    "qapaq-sade": (lambda: crown("sade"), 3.35),
    "qapaq-tund": (lambda: crown("tund"), 3.35),
}

