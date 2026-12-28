"""Roll və dönər modelləri: lavaş (düz, bükülən, bükülmüş), çörəklər (təndir, türk, tombik) və içliklər.
Ölçü vahidi santimetrdir. İçlik x oxu boyunca uzanır, kamera -y tərəfdədir."""
import math
import numpy as np
from mathutils import Matrix
from baza import *
import burger
import pizza
from burger import bake, polar
from pizza import chunk, rgba

rng = np.random.default_rng

# Ümumi hissələr --------------------------------------------------------------


def ribbon(L, W, T, mat, color, seed=0, warp=None, shape=None, k=0.8, p=4.0, seg=36, n=70, edge=0.12):
    """x oxu boyunca uzanan tikə: k kiçildikcə en kəsiyi düzbucaqlıya yaxınlaşır, p böyüdükcə ucları kütləşir"""
    a = np.linspace(0, TAU, seg, endpoint=False)[:, None]
    t = np.sin(np.linspace(-math.pi / 2, math.pi / 2, n))[None, :]
    e = np.clip(1 - np.abs(t) ** p, 0.0005, 1) ** (1 / p)
    e[:, [0, -1]] = 0.001  # küt uclar da bağlı olsun
    e[:, [1, -2]] *= 0.8
    sq = lambda v: np.sign(v) * np.abs(v) ** k
    x = np.broadcast_to(t * L / 2, (seg, n))
    q = np.stack([x * 0.9, np.broadcast_to(np.sign(np.cos(a)) * 3.0, (seg, n)), x * 0 + seed * 7.3], -1)
    wob = 1 + edge * fbm(q, 3, seed)
    P = np.stack([x, sq(np.cos(a)) * e * W / 2 * wob, np.broadcast_to(sq(np.sin(a)) * e * T / 2, (seg, n))], -1)
    P0 = P.copy()
    if warp:
        P = warp(P)
    N = normals(P, True)
    d = shape(P0 + seed * 11.0, N) if shape else np.zeros(P.shape[:2])
    return mesh("tike", P + N * d[..., None], faces(seg, n, wrap_u=True), color(P0 + seed * 11.0, N, d), mat)


def wavy(seed, amp=0.35, curl=0.0, side=0.0, freq=1.0):
    """Nazik dilimin dalğası: amp yuxarı-aşağı, curl uclarının qalxması, side yana əyrilik"""
    def warp(P):
        Q, x = P.copy(), P[..., 0]
        q = np.stack([x * 0.45 * freq, P[..., 1] * 0.35, x * 0 + seed * 3.1], -1)
        Q[..., 2] += amp * 2.2 * perlin(q, seed) + curl * x * x
        Q[..., 1] += side * x * x + 0.5 * perlin(q * 0.7, seed + 50)
        return Q
    return warp


# İçliklər: hər funksiya bir neçə fərqli tikə qaytarır ------------------------

def beef():
    """Şişdən nazik kəsilmiş ət"""
    m = material("et-doner", sss=0.05, sss_scale=0.1, spec=0.5, coat=0.28, coat_rough=0.25, bumps=[(9, 0.35, 0.05), (26, 0.25, 0.02)])

    def color(P, N, d):
        fib = perlin(P * np.array([0.9, 5.0, 3.0]), 71)
        n = fbm(P * 1.1, 3, 72)
        c = mix(lin(170, 108, 68), lin(122, 68, 38), smooth(-0.35, 0.4, fib + 0.6 * n))
        c = mix(c, lin(198, 140, 98), 0.45 * smooth(0.15, 0.5, n))
        return rgba(mix(c, lin(66, 34, 18), 0.7 * smooth(0.12, 0.5, fbm(P * 0.8, 3, 75))), 0.4)

    r = rng(1)
    return [ribbon(r.uniform(3.6, 5.6), r.uniform(1.5, 2.3), 0.2, m, color, i, wavy(i, 0.42, r.uniform(0.0, 0.05), r.uniform(-0.06, 0.06), 1.5), edge=0.35, p=3) for i in range(9)]


def chicken():
    m = material("toyuq-doner", sss=0.18, sss_scale=0.18, sss_radius=(1, 0.6, 0.35), spec=0.5, coat=0.25, coat_rough=0.22, bumps=[(8, 0.35, 0.06), (22, 0.2, 0.03)])

    def color(P, N, d):
        n = fbm(P * 0.9, 4, 81)
        c = mix(lin(236, 186, 122), lin(208, 130, 60), smooth(-0.25, 0.25, n))
        c = mix(c, lin(176, 88, 34), 0.85 * smooth(0.08, 0.42, n + 0.2 * perlin(P * np.array([1, 4, 3]), 82)))
        return rgba(mix(c, lin(98, 44, 20), 0.7 * smooth(0.38, 0.62, n)), 0.38)

    r = rng(2)
    lump = lambda P, N: 0.10 * fbm(P * np.array([1.0, 2.6, 2.0]), 3, 84)
    return [ribbon(r.uniform(3.0, 5.0), r.uniform(1.2, 2.0), r.uniform(0.38, 0.6), m, color, i, wavy(i + 20, 0.3, r.uniform(-0.03, 0.07), r.uniform(-0.08, 0.08), 1.4), lump, edge=0.4, p=2.6) for i in range(9)]


def crumbed(kind):
    """Çörək qırıntısında qızardılmış: strips iri lopalı, balıq xırda qırıntılı"""
    fish = kind == "baliq"
    m = material(kind, sss=0.12, sss_scale=0.2, sss_radius=(1, 0.5, 0.2), spec=0.5, coat=0.08, coat_rough=0.3, bumps=[(14, 0.4, 0.05)])

    def flakes(P):
        q = P + 0.35 * np.stack([fbm(P * 1.1, 3, s) for s in (4, 5, 6)], -1)
        return worley(q * (3.4 if fish else 1.7), 31), worley(q * (7 if fish else 3.8), 32)

    def shape(P, N):
        (f1, f2, cid), (g1, g2, gid) = flakes(P)
        return (0.35 if fish else 1.0) * (0.2 * smooth(0, 0.5, f2 - f1) * (0.4 + 0.9 * cid) + 0.09 * smooth(0, 0.45, g2 - g1) * gid - 0.15)

    def color(P, N, d):
        (_, _, cid), (_, _, gid) = flakes(P)
        t = smooth(*((-0.05, 0.05) if fish else (-0.16, 0.12)), d)
        c = mix(lin(178, 92, 26), lin(234, 158, 62), t) if not fish else mix(lin(206, 128, 44), lin(244, 188, 92), t)
        c = mix(c, lin(250, 204, 122), 0.6 * (cid > 0.6) * t)
        return rgba(mix(c, lin(146, 68, 22), 0.35 * smooth(0.0, 0.5, fbm(P * 0.9, 3, 60))), 0.5)

    r = rng(3)
    if fish:
        return [ribbon(r.uniform(4.6, 5.6), 2.2, 1.35, m, color, i, wavy(i, 0.08), shape, k=0.45, p=8, seg=100, n=170, edge=0.05) for i in range(3)]
    return [ribbon(r.uniform(6.2, 7.6), r.uniform(2.1, 2.6), 1.5, m, color, i, wavy(i + 5, 0.4, side=r.uniform(-0.03, 0.03)), shape, k=0.9, p=2.6, seg=100, n=190, edge=0.3) for i in range(4)]


def patty():
    """Qril kotletin zolaqları"""
    m = material("kotlet", sss=0.05, sss_scale=0.15, spec=0.55, coat=0.25, coat_rough=0.22, bumps=[(16, 0.35, 0.04)])

    def cells(P):
        q = P + 0.22 * np.stack([fbm(P * 1.6, 2, s) for s in (1, 2, 3)], -1)
        return worley(q * 2.0, 21), worley(q * 4.4, 22)

    def shape(P, N):
        (f1, f2, _), (g1, g2, _) = cells(P)
        return 0.11 * smooth(0, 0.42, f2 - f1) + 0.05 * smooth(0, 0.35, g2 - g1) - 0.1

    def color(P, N, d):
        (_, _, cid), _ = cells(P)
        t = smooth(-0.1, 0.05, d)
        c = mix(lin(88, 45, 24), lin(178, 108, 64), t)
        return rgba(mix(c, lin(176, 112, 76), 0.5 * smooth(0.55, 1, cid) * t), 0.42)

    r = rng(4)
    return [ribbon(r.uniform(4.2, 5.6), r.uniform(1.9, 2.3), 1.05, m, color, i, None, shape, k=0.55, p=5, seg=110, n=190, edge=0.12) for i in range(4)]


def hashbrown():
    m = material("kartof", sss=0.2, sss_scale=0.2, sss_radius=(1, 0.7, 0.25), spec=0.5, coat=0.12, coat_rough=0.3, bumps=[(10, 0.4, 0.06)])

    def shape(P, N):
        f1, f2, cid = worley(P * np.array([1.6, 2.6, 2.6]), 41)
        return 0.13 * smooth(0, 0.4, f2 - f1) * (0.5 + cid) - 0.08

    def color(P, N, d):
        c = mix(lin(208, 126, 34), lin(248, 194, 86), smooth(-0.06, 0.08, d))
        return rgba(mix(c, lin(176, 94, 28), 0.5 * smooth(0.1, 0.5, fbm(P * 1.2, 3, 42))), 0.45)

    return [ribbon(5.4, 3.4, 1.0, m, color, i, None, shape, k=0.6, p=3.5, seg=120, n=180, edge=0.1) for i in range(3)]


def fries():
    m = material("fri", sss=0.3, sss_scale=0.25, sss_radius=(1, 0.75, 0.3), spec=0.5, coat=0.15, coat_rough=0.25, bumps=[(7, 0.15, 0.04)])

    def color(P, N, d):
        x = np.abs((P[..., 0] + 5.5) % 11.0 - 5.5)
        n = fbm(P * 1.3, 3, 51)
        c = mix(lin(252, 216, 122), lin(240, 182, 72), smooth(-0.2, 0.4, n))
        return rgba(mix(c, lin(200, 118, 38), 0.7 * smooth(1.9, 3.1, x + 0.5 * n)), 0.38)

    r = rng(5)
    return [ribbon(r.uniform(4.2, 6.2), 0.66, 0.66, m, color, i, wavy(i, 0.10, r.uniform(-0.015, 0.02)), k=0.35, p=9, seg=32, n=60, edge=0.05) for i in range(7)]


def lettuce():
    m = material("kahi-tike", sss=0.0, spec=0.5, coat=0.15, coat_rough=0.2, translucent=0.3, bumps=[(3.2, 0.35, 0.1), (11, 0.15, 0.03)])
    out, r = [], rng(6)
    for i in range(8):
        nu, nv = 110, 130
        u, v = np.meshgrid(np.linspace(0, 1, nu), np.linspace(-1, 1, nv), indexing="ij")
        W, L = r.uniform(2.2, 3.0), r.uniform(3.4, 4.6)
        q = np.stack([u * 2, v * 3, u * 0 + i * 5], -1)
        w1, w2 = fbm(q, 2, 60 + i), fbm(q * 2.6, 2, 70 + i)
        f = np.clip(np.maximum(1 - u * 1.5, np.abs(v) ** 3 * 0.8), 0, 1) ** 1.6  # saçaqlı kənar -x tərəfdədir
        ph = 9 * v + 3 * w1
        x = u * L - L / 2 - 0.25 * f * np.cos(ph + 1) - 0.14 * np.abs(perlin(q * 7, 81)) * (u < 0.1)
        y = v * W * (0.62 + 0.38 * np.sin(math.pi * np.clip(0.18 + 0.75 * (1 - u), 0, 1))) + 0.2 * f * np.sin(2 * ph)
        z = 0.42 * f * np.sin(ph) * (1 + 0.6 * w1) + 0.2 * f * np.sin(2.6 * ph + 4 * w2) + 0.5 * w1 + 0.12 * (y ** 2) * 0.5
        vein = np.abs(perlin(q * np.array([0.8, 2.2, 1]), 90))
        c = mix(lin(232, 240, 172), lin(168, 208, 76), smooth(0.95, 0.45, u + 0.12 * w1))
        c = mix(c, lin(104, 168, 40), smooth(0.5, 0.05, u + 0.15 * w2))
        c = mix(c, lin(220, 232, 150), 0.5 * smooth(0.07, 0.0, vein))
        out.append(mesh("kahi", np.stack([x, y, z], -1), faces(nu, nv), rgba(c, 0.38), m))
    return out


def tomato():
    return [burger.tomato_slice(r=1.85 + 0.12 * (i % 2), thick=0.42, seed=i) for i in range(4)]


def pickle():
    return [burger.pickle_slice(i, r=1.45, thick=0.34) for i in range(5)]


def cucumber():
    """Təzə xiyar: tünd qabıq, solğun içi"""
    m = material("teze-xiyar", sss=0.35, sss_scale=0.3, sss_radius=(0.8, 1, 0.5), spec=0.5, coat=0.4, coat_rough=0.1, bumps=[(7, 0.05, 0.04)])
    R = 1.55

    def color(P, N, d):
        rad, a = polar(P)
        rn = rad / R
        n = fbm(np.stack([P[..., 0], P[..., 1], P[..., 0] * 0], -1) * 1.5, 3, 5)
        c = mix(lin(232, 240, 192), lin(206, 226, 150), smooth(0.5, 0.95, rn + 0.06 * n))
        lob = smooth(0.4, 0.75, np.abs(np.sin(1.5 * a + 0.4 * n))) * smooth(0.1, 0.2, rn) * smooth(0.62, 0.55, rn)
        c = mix(c, lin(214, 224, 156), 0.7 * lob)
        f1, _, cid = worley(P * np.array([3.6, 3.6, 0.2]) + 2, 8)
        c = mix(c, lin(248, 244, 208), 0.9 * smooth(0.3, 0.2, f1) * lob * (cid > 0.3))
        return rgba(mix(c, mix(lin(58, 104, 32), lin(34, 72, 20), smooth(-0.3, 0.3, np.sin(a * 14))), smooth(0.93, 0.99, rn)), 0.24)

    def warp(P):
        Q = P.copy()
        Q[..., 2] += 0.05 * P[..., 0] * np.sin(P[..., 1])
        return Q

    return [pizza.disc("x", R, 0.3, m, color, None, warp, seg=160, n=60) for _ in range(2)]


def slivers(kind):
    """Doğranmış soğan və kələm: əyri nazik zolaqlar"""
    onion = kind == "sogan"
    m = material(kind, sss=0.4, sss_scale=0.2, sss_radius=(1, 0.75, 0.9) if onion else (0.9, 1, 0.6), spec=0.5, coat=0.35, coat_rough=0.12)
    out, r = [], rng(9 if onion else 10)
    for i in range(8):
        n, k = 90, 22
        a = np.linspace(-1, 1, n) * r.uniform(0.9, 1.4)
        R0, w = (r.uniform(1.3, 2.0), 0.12) if onion else (r.uniform(2.0, 3.2), 0.13)
        end = np.sin(np.linspace(0.03, math.pi - 0.03, n)) ** 0.4
        ang = np.linspace(0, TAU, k, endpoint=False)
        rr = R0 + np.cos(ang)[None] * w * end[:, None]
        zz = np.sin(ang)[None] * (0.24 if onion else 0.16) * end[:, None] + 0.25 * np.sin(a * 2 + i)[:, None]
        P = np.stack([rr * np.sin(a)[:, None], rr * np.cos(a)[:, None] - R0 * 0.8, zz], -1)
        o = np.broadcast_to(smooth(-0.02, 0.10, np.cos(ang) * w)[None], (n, k))
        c = mix(lin(248, 232, 240), lin(158, 42, 108), o) if onion else mix(lin(246, 246, 222), lin(204, 222, 150), o * (i % 3) / 2)
        out.append(mesh("z", P, faces(n, k, wrap_v=True)[:, ::-1], rgba(c, 0.26), m))
    return out


def herbs():
    """Doğranmış göyərti: dişli yarpaqcıqlar"""
    m = material("goyerti", sss=0.0, spec=0.45, coat=0.15, coat_rough=0.25, translucent=0.25, bumps=[(5, 0.25, 0.05)])
    out, r = [], rng(11)
    for i in range(7):
        nu, nv = 90, 24
        a, t = np.meshgrid(np.linspace(-2.7, 2.7, nu), np.linspace(0.001, 1, nv), indexing="ij")
        lob = 0.55 + 0.45 * np.abs(np.cos(a * 1.5)) ** 0.7 + 0.10 * np.cos(a * 13 + i)
        rad = r.uniform(0.75, 1.15) * lob * t
        x, y = rad * np.cos(a), rad * np.sin(a)
        z = 0.22 * np.sin(x * 3 + i) * t + 0.18 * t * np.cos(a * 4)
        c = mix(lin(122, 172, 62), lin(44, 108, 30), smooth(0.05, 0.7, t + 0.2 * perlin(np.stack([x * 3, y * 3, x * 0 + i], -1), 4)))
        out.append(mesh("g", np.stack([x, y, z], -1), faces(nu, nv), rgba(c, 0.4), m))
    return out


def jalapeno():
    return [burger.jalapeno_ring(i, r=0.95, thick=0.3) for i in range(5)]


def olives():
    m = material("zeytun", sss=0.05, sss_scale=0.1, spec=0.5, coat=0.6, coat_rough=0.08, bumps=[(8, 0.06, 0.04)])

    def color(P, N, d):
        skin = smooth(0.72, 0.8, polar(P)[0])
        return rgba(mix(mix(lin(98, 74, 68), lin(58, 42, 42), smooth(-0.3, 0.4, fbm(P * 4, 3, 90))), lin(22, 18, 22), skin), 0.24)

    return [burger.ring(0.82, 0.46, 0.38, m, color, seed=i, wob=0.07) for i in range(5)]


def feta():
    m = material("ag-pendir", sss=0.4, sss_scale=0.3, sss_radius=(1, 0.9, 0.7), spec=0.4, bumps=[(7, 0.35, 0.06)])
    color = lambda P, N, d: rgba(mix(lin(254, 250, 236), lin(240, 228, 196), smooth(0.0, 0.6, fbm(P * 1.6, 3, 95))), 0.5)
    r = rng(12)
    return [chunk((r.uniform(0.55, 0.75), r.uniform(0.5, 0.65), r.uniform(0.45, 0.6)), i + 80, m, color, 0.14, 0.9, seg=70, n=44) for i in range(6)]


def melted():
    """Ərimiş pendir: yayılmış enli dillər"""
    m = material("pendir", sss=0.35, sss_scale=0.3, sss_radius=(1, 0.65, 0.25), spec=0.5, coat=0.35, coat_rough=0.14, bumps=[(2.5, 0.08, 0.1)])
    color = lambda P, N, d: rgba(mix(lin(253, 214, 112), lin(246, 178, 60), smooth(-0.2, 0.45, fbm(P * 0.7, 3, 97))), 0.28)
    r = rng(13)
    return [ribbon(r.uniform(3.6, 5.6), r.uniform(1.4, 2.4), 0.3, m, color, i, wavy(i + 70, 0.32, -0.05, r.uniform(-0.05, 0.05)), k=0.9, p=2.4, edge=0.6) for i in range(6)]


SAUCES = {"mayonez": burger.SAUCES["mayonez"], "ketcup": burger.SAUCES["ketcup"], "aci": burger.SAUCES["aci"], "barbekyu": burger.SAUCES["barbekyu"],
          "ranc": (lin(250, 238, 206), lin(222, 196, 140), 0.32)}


def drizzle(kind, path, wide=0.36):
    """Sousun axını: path nöqtələrindən keçən yastı boru"""
    base, deep, rough = SAUCES[kind]
    m = material(f"sous-{kind}", sss=0.25, sss_scale=0.15, sss_radius=(1, 0.3, 0.15) if kind not in ("mayonez", "ranc") else (1, 0.85, 0.6), spec=0.5, coat=0.5, coat_rough=0.08)
    p = curve(path, 900)
    t = np.gradient(p, axis=0)
    t /= np.linalg.norm(t, axis=1)[:, None]
    nr = np.stack([-t[:, 1], t[:, 0]], 1)
    s = np.linspace(0, 1, len(p))
    q = np.stack([s * 40, s * 0, s * 0], -1)
    w = wide * (1 + 0.35 * fbm(q, 2, 7)) * np.sqrt(np.clip(np.minimum(s, 1 - s) / 0.012, 0.001, 1))
    a = np.linspace(0, TAU, 26, endpoint=False)[:, None]
    P = np.stack([p[None, :, 0] + nr[None, :, 0] * np.cos(a) * w, p[None, :, 1] + nr[None, :, 1] * np.cos(a) * w,
                  p[None, :, 2] + 0.72 * np.sin(a) * w + 0.10 * perlin(q * 0.5, 9)], -1)
    c = np.broadcast_to(mix(deep, base, 0.55 + 0.45 * np.sin(a)), P.shape)
    if kind == "ranc":  # göyərti və istiot xalları
        f1, _, cid = worley(P * 3.0, 14)
        c = mix(c, lin(92, 96, 40), 0.8 * smooth(0.22, 0.12, f1) * (cid > 0.6))
    return mesh("sous", P, faces(26, len(p), wrap_u=True)[:, ::-1], rgba(np.asarray(c), rough), m)


def zigzag(half, wide, turns, round_=False):
    """Sousun ilan yolu. Dairəvi çörəkdə eni kənara doğru daralır."""
    pts = []
    for i in range(turns * 2 + 1):
        x = -half + 2 * half * i / (turns * 2)
        w = wide * (math.sqrt(max(0.05, 1 - (x / (half * 1.08)) ** 2)) if round_ else 1)
        pts.append((x, w * (1 if i % 2 else -1), 0.3))
    return pts


# ad: (tikələr, uzun içlikdəki sayı, qalağın hündürlüyü, x-ə düzülmə 0..1, əyilmə, üstündəkini qaldırması)
FILL = {
    "kahi": (lettuce, 46, 0.9, 0.0, 0.25, 0.75),
    "kelem": (lambda: slivers("kelem"), 120, 0.9, 0.0, 0.35, 0.6),
    "goyerti": (herbs, 90, 0.5, 0.0, 0.5, 0.25),
    "et-doner": (beef, 84, 1.8, 0.45, 0.42, 1.35),
    "toyuq-doner": (chicken, 92, 1.8, 0.4, 0.4, 1.35),
    "strips": (lambda: crumbed("strips"), 7, 0.9, 0.8, 0.1, 1.5),
    "baliq": (lambda: crumbed("baliq"), 8, 0.6, 0.8, 0.08, 1.3),
    "kotlet": (patty, 9, 0.6, 0.6, 0.1, 1.1),
    "kartof": (hashbrown, 5, 0.3, 0.9, 0.06, 0.9),
    "fri": (fries, 34, 0.9, 0.6, 0.12, 0.8),
    "pendir": (melted, 20, 0.5, 0.35, 0.1, 0.3),
    "ag-pendir": (feta, 30, 0.6, 0.0, 0.4, 0.5),
    "pomidor": (tomato, 11, 0.35, 0.0, 0.14, 0.5),
    "xiyar": (pickle, 15, 0.4, 0.0, 0.16, 0.45),
    "teze-xiyar": (cucumber, 13, 0.4, 0.0, 0.16, 0.45),
    "sogan": (lambda: slivers("sogan"), 58, 0.7, 0.0, 0.3, 0.5),
    "zeytun": (olives, 24, 0.35, 0.0, 0.3, 0.3),
    "xalapenyo": (jalapeno, 18, 0.35, 0.0, 0.25, 0.3),
}


def pile(name, kind):
    """kind: uzun (lavaş və uzun çörək), girde (tombik), kicik (seçimin şəkli)"""
    if name in SAUCES:
        path = {"uzun": zigzag(8.8, 2.1, 9), "girde": zigzag(4.9, 4.2, 5, True)}[kind]
        return drizzle(name, path)
    make, n, H, align, tilt, _ = FILL[name]
    models, r, out = make(), rng(len(name) * 7 + 3), []
    n = {"uzun": n, "girde": round(n * 0.86), "kicik": max(3, round(n * 0.3))}[kind]
    big = n <= 11  # iri tikələr bərabər aralıqla düzülür
    size = max(np.ptp(points(m)[:, 0]) for m in models)
    for i in range(n):
        if kind == "uzun":
            half = 9.7 - size * (0.5 if big else 0.3)
            x = -half + 2 * half * (i + 0.5 + (0 if big else r.uniform(-0.5, 0.5))) / n
            y = (0.9 * (1 if i % 2 else -1) if big else np.clip(r.normal(0, 1.55), -3, 3))
            dome = 1 - (y / 3.8) ** 2
        else:
            R = 5.0 - (size * 0.32 if big else 0) if kind == "girde" else (1.2 if big else 2.1)
            d, a = R * math.sqrt((i + 0.5) / n), i * 2.4
            x, y = d * math.cos(a), d * math.sin(a)
            dome = 1 - 0.7 * (d / (R + 0.5)) ** 2
        yaw = r.uniform(-1, 1) * math.pi * (1 - align) + (math.pi if r.random() < 0.5 and name != "kahi" else 0)
        lift = i / n if big else r.random() ** 0.6
        out.append(copy(models[i % len(models)], (x, y, 0.2 + H * dome * lift), (r.normal(0, tilt), r.normal(0, tilt), yaw), r.uniform(0.92, 1.08)))
    for m in models:
        bpy.data.objects.remove(m)
    ob = merge(name, bake(out))
    V = points(ob)
    ob.location.z = -float(np.quantile(V[:, 2], 0.02))
    return bake([ob])[0]


def points(ob):
    v = np.empty(len(ob.data.vertices) * 3, np.float32)
    ob.data.vertices.foreach_get("co", v)
    return v.reshape(-1, 3)


# Lavaş -----------------------------------------------------------------------

NEAR, FAR, HALF = -10.0, 16.0, 12.8  # içliyin mərkəzi y=0-dadır
R0, LEAF = 2.75, 0.14  # rulonun radiusu və hər dolağın qalınlığı
MOUTH = -12.6  # rulonun açıq ucu


def bread_color(P, side, kind):
    """P: açıq lavaşdakı yer. side 1 yuxarı (iç) üzdür."""
    q = np.stack([P[..., 0], P[..., 1], P[..., 0] * 0 + side * 9], -1)
    n = fbm(q * 0.35, 3, 3)
    c = mix(lin(246, 228, 194), lin(236, 208, 160), smooth(-0.3, 0.5, n))
    f1, _, cid = worley(q * 0.62 + 0.5 * np.stack([fbm(q * 0.9, 2, s) for s in (1, 2, 3)], -1), 17 + side)
    spot = smooth(0.52, 0.08, f1) * (cid > 0.4)
    c = mix(c, lin(206, 146, 82), 0.75 * spot)
    c = mix(c, lin(158, 98, 52), 0.5 * smooth(0.6, 1.1, spot + 0.5 * fbm(q * 2.2, 3, 8)))
    if kind == "lahmacun" and side:  # iç üzdə qiymə
        e = 1 - np.maximum(np.abs(P[..., 0]) / HALF, np.abs((P[..., 1] - 3) / 13))
        m = smooth(0.02, 0.07, e + 0.03 * fbm(q * 1.2, 3, 9))
        k1, _, kid = worley(q * 2.3, 23)
        meat = mix(lin(176, 74, 34), lin(118, 44, 22), smooth(-0.3, 0.4, fbm(q * 1.6, 3, 24)))
        meat = mix(meat, lin(206, 58, 28), 0.7 * (kid > 0.75))
        meat = mix(meat, lin(74, 104, 34), 0.8 * (kid < 0.12) * smooth(0.4, 0.2, k1))
        c = mix(c, meat, m)
    return rgba(c, 0.62)


def lavash(kind="lavas", phi=0.0, c=0.0, spin=0.0, tuck=0.0, part=None, nu=300, nv=520):
    """phi: yaxın kənarın içliyin ətrafında qalxma bucağı. c: rulonun irəlilədiyi yer. spin: rulonun öz oxu ətrafında dönməsi.
    tuck: sağ ucun yastılanıb bağlanması. part: "alt" (masadakı hissə), "ust" (içliyin üstünə qalxan hissə) və ya hamısı."""
    u = np.linspace(-1, 1, nu)[:, None]
    v = np.linspace(-1, 1, nv)[None, :]
    k = 5.0  # superellips: küncləri dəyirmi lavaş
    grow = np.maximum(np.abs(u) ** k + np.abs(v) ** k, 1e-9) ** (1 / k) / np.maximum(np.maximum(np.abs(u), np.abs(v)), 1e-6)
    U, V = np.broadcast_arrays(u / grow, v / grow)
    ang = np.arctan2(V, U)
    ragged = 1 + 0.018 * perlin(np.stack([np.cos(ang) * 3, np.sin(ang) * 3, ang * 0], -1), 2)
    x, y = U * HALF * ragged, (V * (FAR - NEAR) / 2) * ragged + (FAR + NEAR) / 2
    flat = np.stack([x, y, x * 0], -1)
    d = np.maximum(c - y, 0)
    turns = max(0.0, (c - NEAR) / (TAU * R0) - 1)
    ro = R0 + LEAF * turns
    r = ro - LEAF * d / (TAU * R0)
    th = np.minimum(d / R0, phi)
    tail = np.maximum(d - phi * R0, 0)
    # yellənən kənar öz ağırlığından bir az əyilir
    sag = 0.035 * tail ** 2 * math.sin(min(phi, math.pi))
    yy = np.where(y > c, y, c - r * np.sin(th) - tail * np.cos(th) + sag * np.sin(th) * 0.6)
    zz = np.where(y > c, 0, ro - r * np.cos(th) + tail * np.sin(th) - sag)
    ny = np.where(y > c, 0, np.sin(th))   # içəriyə baxan normal
    nz = np.where(y > c, 1, np.cos(th))
    q = np.stack([x * 0.32, y * 0.32, x * 0], -1)
    rolled = smooth(0, 1.5, d) * smooth(0.5, 2.5, np.array(phi))
    bump = 0.11 * fbm(q, 3, 4) * (1 - 0.3 * rolled) + 0.05 * smooth(0.35, 0.1, worley(np.stack([x, y, x * 0], -1) * 0.62, 17)[0])
    crease = 0.10 * rolled * perlin(np.stack([x * 0.9, th * 0.5, x * 0], -1), 6)
    if spin or tuck:
        dy, dz = yy - c, zz - ro
        ca, sa = math.cos(spin), math.sin(spin)
        dy, dz = dy * ca + dz * sa, dz * ca - dy * sa  # lavaşın kənarı altdan önə, sonra yuxarı qalxır
        ny, nz = ny * ca + nz * sa, nz * ca - ny * sa
        e = tuck * smooth(0.5, 13.0, x)
        dz, dy = dz * (1 - 0.62 * e) - 1.4 * e, dy * (1 + 0.05 * e)
        yy, zz = c + dy, ro + dz
    parts = []
    m = material(kind, sss=0.12, sss_scale=0.2, sss_radius=(1, 0.65, 0.4), spec=0.3, bumps=[(2.2, 0.12, 0.08), (12, 0.15, 0.02)])
    F = faces(nu, nv)
    if part:
        cy = y.ravel()[F].mean(1)
        F = F[cy >= c] if part == "alt" else F[cy < c]
    for side in (0, 1):
        off = (bump + crease) + (0.10 if side else 0.0) + (0.12 * fbm(flat * 2.4, 3, 12) + 0.06 if side and kind == "lahmacun" else 0)
        P = np.stack([x, yy + ny * off, zz + nz * off + 0.02], -1)
        parts.append(mesh("l", P, F if side else F[:, ::-1], bread_color(flat, side, kind), m))
    return merge("lavas", parts)


def radius_out():
    return R0 + LEAF * ((FAR - NEAR) / (TAU * R0) - 1)


def pose(t):
    """Bükülmüş rulonun masadakı duruşu, t 0..1: düz yatandan açıq ucu önə baxana qədər"""
    s, a = 1 + 0.34 * t, math.radians(48 * t)
    y, x = FAR * (1 - t) + 0.5 * t, 0.8 * t
    return Matrix.Translation((x, y, 0)) @ Matrix.Rotation(a, 4, "Z") @ Matrix.Scale(s, 4) @ Matrix.Translation((0, -FAR, 0))


# Rulonun ağzındakı içlik: (mərkəz y, z), yayılma, say, nə qədər çıxır. Mərkəz rulonun oxuna görədir, +y ekranda soldur.
TIP = {
    "kahi": ((0.0, 0.0), 2.0, 18, 1.9), "kelem": ((0.2, 0.2), 1.9, 44, 1.2), "goyerti": ((0.0, 0.2), 2.0, 44, 0.9),
    "et-doner": ((0.0, -0.2), 1.75, 34, 1.2), "toyuq-doner": ((0.0, -0.2), 1.75, 36, 1.2),
    "strips": ((0.0, -0.1), 0.95, 3, 1.9), "baliq": ((0.0, -0.1), 0.95, 3, 1.7), "kotlet": ((0.0, -0.1), 1.1, 5, 1.4),
    "kartof": ((0.6, -1.0), 0.2, 1, 1.9), "fri": ((0.5, 0.1), 1.5, 13, 1.9), "pendir": ((0.2, 0.5), 1.4, 10, 1.3), "ag-pendir": ((0.0, 0.1), 1.6, 12, 1.1),
    "pomidor": ((-0.7, 0.8), 1.0, 3, 1.4), "xiyar": ((1.0, -0.6), 0.8, 4, 1.5), "teze-xiyar": ((0.5, -0.9), 0.9, 3, 1.4),
    "sogan": ((-0.2, 0.6), 1.5, 18, 1.4), "zeytun": ((0.0, 0.2), 1.5, 8, 1.5), "xalapenyo": ((0.4, 0.4), 1.3, 6, 1.6),
}
FLAT = {"pomidor", "xiyar", "teze-xiyar", "xalapenyo", "zeytun"}


def tip(name):
    """Rulonun açıq ucundan görünən hissə, rulonun öz koordinatında"""
    ro, r, out = radius_out(), rng(len(name) * 5 + 1), []
    cy, cz = FAR, ro
    if name in SAUCES:
        ob = drizzle(name, [(0, -1.3, 0.2), (0.2, -0.5, -0.2), (0, 0.1, 0.3), (0.1, 0.8, 0.0), (0, 1.3, -0.3), (0.2, 0.9, -0.9), (0.1, 0.1, -0.7), (0.2, -0.7, -1.0)], 0.42)
        V = points(ob)
        # yolu ağız müstəvisinə çevirir: (x, y, z) → (−hündürlük, y, x)
        P = np.stack([MOUTH - 1.5 - V[:, 2] * 0.8, cy + V[:, 1] * 1.05, cz + 0.35 + V[:, 0] * 1.6 + 0.55 * np.sin(V[:, 1] * 3.4)], -1)
        ob.data.vertices.foreach_set("co", P.astype(np.float32).ravel())
        ob.data.update()
        return ob
    (y0, z0), spread, n, reach = TIP[name]
    models = FILL[name][0]()
    for i in range(n):
        m = models[i % len(models)]
        L = float(np.ptp(points(m)[:, 0]))
        d, a = spread * math.sqrt((i + 0.4) / n), i * 2.4 + 0.6
        y, z = y0 + d * math.cos(a), z0 + d * math.sin(a)
        if n > 1 and math.hypot(y, z) > 2.05:
            y, z = (v * 2.05 / math.hypot(y, z) for v in (y, z))
        x = MOUTH - reach * r.uniform(0.35, 1.0) + L / 2
        if name in FLAT:  # dilimlər ağızda dik durur, üzü bayıra
            rot = (r.uniform(-0.3, 0.3), -math.pi / 2 + r.uniform(-0.45, 0.45), r.uniform(-0.5, 0.5))
            x = MOUTH - reach * r.uniform(0.3, 1.0)
        elif name == "kahi":
            rot = (a + math.pi / 2, r.uniform(-0.25, 0.1), 0)
        else:
            rot = (r.uniform(-1.2, 1.2), r.normal(0, 0.22), r.normal(0, 0.22))
        out.append(copy(m, (x, cy + y, cz + z), rot, r.uniform(0.85, 1.0) * (0.8 if name in FLAT - {"zeytun", "xalapenyo"} else 1)))
    for m in models:
        bpy.data.objects.remove(m)
    ob = merge(name, bake(out))
    # içlik lavaşın divarını deşməsin: rulonun içində dar, ağızdan bayırda bir az enli
    V = points(ob).astype(float)
    y, z = V[:, 1] - cy, V[:, 2] - cz
    d = np.maximum(np.hypot(y, z), 1e-6)
    room = 2.3 + 0.8 * smooth(MOUTH - 0.2, MOUTH - 1.4, V[:, 0])
    k = np.where(d > room * 0.8, room * (0.8 + 0.2 * np.tanh((d / room - 0.8) / 0.2)), d) / d
    V[:, 1], V[:, 2] = cy + y * k, cz + z * k
    ob.data.vertices.foreach_set("co", V.astype(np.float32).ravel())
    ob.data.update()
    return ob


# Çörəklər --------------------------------------------------------------------

# yarımuzunluq, yarımen, alt və üst yarının hündürlüyü, konturun iki üstü
BREADS = {
    "tendir": (12.9, 5.4, 1.7, 2.5, 1.9, 0.72),
    "turk": (12.4, 4.7, 2.0, 3.3, 3.6, 0.55),
    "tombik": (7.2, 7.2, 1.8, 2.7, 2.0, 0.5),
}


def half_bread(kind, top):
    """Çörəyin yarısı, kəsik üzü z=0-da: alt yarı aşağı, üst yarı yuxarı qabarır"""
    A, B, low, high, p, q = BREADS[kind]
    H = high if top else low
    nu, nr = 620, 300
    a = np.linspace(0, TAU, nu, endpoint=False)[:, None]
    # kontur: |x/A|^p + |y/B|^(1/q) = 1
    ca, sa = np.cos(a), np.sin(a)
    lo, hi = np.zeros_like(a), np.full_like(a, max(A, B) * 1.6)
    for _ in range(40):
        mid = (lo + hi) / 2
        ins = np.abs(mid * ca / A) ** p + np.abs(mid * sa / B) ** (1 / q) < 1
        lo, hi = np.where(ins, mid, lo), np.where(ins, hi, mid)
    ring3 = np.stack([ca, sa, ca * 0], -1)
    R = lo * (1 + 0.02 * perlin(ring3 * 2.2, 3) + 0.012 * perlin(ring3 * 6, 4))
    # profil: kəsik üzün mərkəzindən kənara, sonra qabıq boyunca mərkəzə
    n1 = nr // 3
    t1 = np.linspace(0.001, 0.97, n1)
    ang = np.linspace(0, math.pi / 2, nr - n1)
    rad = np.concatenate([t1, np.maximum(np.cos(ang) ** 0.7, 0.001)])
    hgt = np.concatenate([np.zeros(n1), np.sin(ang) ** 0.9 * 1.0])
    crumb = np.concatenate([np.ones(n1), np.zeros(nr - n1)])[None, :] * np.ones((nu, 1))
    x, y = R * ca * rad[None, :], R * sa * rad[None, :]
    thin = np.clip(1 - 0.45 * (np.abs(x) / A) ** 3, 0.3, 1)
    z = hgt[None, :] * H * thin
    P = np.stack([x, y, z], -1)
    n = fbm(P * 0.35, 3, 11 + top)
    f1, _, cid = worley(P * 0.55, 19)
    bubble = smooth(0.5, 0.12, f1) * (cid > 0.5)
    flat = {"tendir": 1.0, "turk": 0.35, "tombik": 0.7}[kind]
    z = z + (1 - crumb) * smooth(0.1, 0.8, hgt)[None, :] * (0.30 * n + flat * (0.22 * bubble + 0.10 * fbm(P * 1.1, 3, 13)))
    if kind == "turk" and top:  # çəpinə kəsiklər
        cut = np.abs(((x + 0.55 * y) / 4.2 + 0.5) % 1 - 0.5) * 4.2
        z = z - 0.32 * smooth(0.5, 0.05, cut) * smooth(0.55, 0.9, hgt[None, :]) * smooth(9.5, 8.5, np.abs(x))
    # yumşaq içi: kənara doğru qalxan çuxur
    w1, _, _ = worley(P * 2.6, 6)
    hollow = 0.55 * np.clip(1 - (rad[None, :] / 0.9) ** 4, 0, 1)
    z = z + crumb * (hollow * (0.8 if not top else 0.6) - 0.02 + 0.10 * fbm(P * 1.5, 3, 7) + 0.10 * smooth(0.4, 0.1, w1))
    gold = {"tendir": (lin(240, 200, 140), lin(214, 150, 84), lin(150, 80, 36)), "turk": (lin(238, 184, 104), lin(218, 140, 60), lin(172, 92, 34)), "tombik": (lin(242, 208, 152), lin(222, 164, 96), lin(160, 90, 42))}[kind]
    c = mix(gold[0], gold[1], smooth(0.05, 0.75, hgt[None, :] + 0.5 * n))
    if kind == "turk":
        c = mix(c, gold[2], 0.55 * smooth(0.5, 1.1, hgt[None, :] + 0.6 * n))
        c = mix(c, lin(248, 218, 160), (0.8 * smooth(0.45, 0.1, cut) * smooth(0.55, 0.9, hgt[None, :]) * smooth(9.5, 8.5, np.abs(x))) if top else 0 * x)
    else:
        toast = smooth(0.15, 0.6, 0.7 * fbm(P * 0.7, 4, 23) + 0.55 * bubble)
        c = mix(c, gold[2], 0.75 * toast * smooth(0.2, 0.6, hgt[None, :]))
        c = mix(c, lin(70, 38, 22), 0.55 * smooth(0.6, 1.0, toast * (0.6 + bubble)) * flat)
    soft = mix(lin(252, 238, 206), lin(243, 218, 172), smooth(-0.1, 0.6, fbm(P * 0.9, 4, 31) + 0.6 * smooth(0.75, 1, rad)[None, :]))
    c = mix(c, soft, crumb)
    m = material(f"corek-{kind}", sss=0.12, sss_scale=0.25, sss_radius=(1, 0.6, 0.3), spec=0.35, coat=0.25 if kind == "turk" else 0.04, coat_rough=0.35, bumps=[(3, 0.12, 0.1), (13, 0.18, 0.03)])
    F = faces(nu, nr, wrap_u=True)
    return mesh("corek", np.stack([x, y, z if top else -z], -1), F if top else F[:, ::-1], rgba(c, 0.55 + 0.25 * crumb), m)


def bottom(kind):
    o = half_bread(kind, False)
    o.location.z = BREADS[kind][2]
    return bake([o])[0]


def lid(kind, deg):
    """Üst yarı arxadakı menteşə ətrafında açılır: 180 kitab kimi açıq, 0 bağlı"""
    o = half_bread(kind, True)
    y, low, high = BREADS[kind][1] * 0.94, *BREADS[kind][2:4]
    z = low + (high - low + 0.2) * (1 - math.cos(math.radians(deg))) / 2  # açıq qapaq masaya girməsin
    o.data.transform(Matrix.Translation((0, y, z)) @ Matrix.Rotation(-math.radians(deg), 4, "X") @ Matrix.Translation((0, -y, 0)))
    o.data.update()
    return o
