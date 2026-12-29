"""Roll və dönər modelləri: lavaş (düz, bükülən, bükülmüş), çörəklər (təndir, türk, tombik) və içliklər.
Ölçü vahidi santimetrdir. İçlik x oxu boyunca uzanır, kamera -y tərəfdədir."""
import math
import os
from functools import lru_cache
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

def shaving(L, W, T, mat, tone, seed, ripple=0.3, freq=1.0, curl=0.0, seg=60, n=120, grain=0.05):
    """Şişdən bıçaqla kəsilmiş nazik tikə: kənarı cırıq, lifi uzununa, bir üzü qızarmış"""
    a = np.linspace(0, TAU, seg, endpoint=False)[:, None]
    t = np.sin(np.linspace(-math.pi / 2, math.pi / 2, n))[None, :]
    side = np.sign(np.cos(a)) * 3.0
    e = np.clip(1 - np.abs(t) ** 2.4, 0.0004, 1) ** 0.5
    v = np.sign(np.cos(a)) * np.abs(np.cos(a)) ** 0.75
    along = np.broadcast_to(t * L / 2, (seg, n))
    q = np.stack([along * 0.55, np.broadcast_to(side, (seg, n)), along * 0 + seed * 7.3], -1)
    y = v * e * W / 2 * (1 + 0.55 * perlin(q, seed) + 0.28 * perlin(q * 3.1, seed + 5) + 0.16 * perlin(q * 8, seed + 6))
    q2 = np.stack([y * 1.9, along * 0 + np.sign(t) * 4, along * 0 + seed], -1)
    x = along * (1 + (0.22 * perlin(q2, seed + 7) + 0.10 * perlin(q2 * 3, seed + 8)) * np.abs(t))  # uclar da cırılır
    flat = np.stack([x, y, x * 0 + seed * 9.1], -1)
    thick = T * (0.75 + 0.7 * fbm(flat * 0.9, 2, seed + 11)) * (1 - 0.55 * np.abs(np.cos(a)) ** 3)
    z = np.sin(a) * e * np.maximum(thick, T * 0.25) / 2
    fib = perlin(flat * np.array([0.7, 7.5, 1]), seed + 13) + 0.5 * perlin(flat * np.array([1.4, 16, 1]), seed + 14)
    z = z + np.sin(a) * e * grain * (fib + 0.5 * perlin(flat * np.array([2.6, 13, 1]), seed + 18))
    r = perlin(np.stack([x * 0.55 * freq, y * 0.3, x * 0 + seed * 3.1], -1), seed + 15) + 0.5 * perlin(np.stack([x * 1.3 * freq, y * 0.7, x * 0 + seed], -1), seed + 16)
    z = z + ripple * 1.8 * r + curl * np.abs(y) ** 1.6 * np.sign(perlin(flat * 0.05, seed + 17) + 0.2)
    P = np.stack([x, y, z], -1)
    return mesh("tike", P, faces(seg, n, wrap_u=True), tone(flat, np.sin(a) * np.ones_like(x), fib, seed, v * np.ones_like(x)), mat)


def beef():
    m = material("et-doner", sss=0.02, sss_scale=0.08, sss_radius=(1, 0.35, 0.2), spec=0.42, coat=0.1, coat_rough=0.16, bumps=[(5, 0.45, 0.08), (17, 0.6, 0.04), (48, 0.5, 0.014)])

    def tone(P, up, fib, seed, v):
        n = fbm(P * 0.9, 4, 72)
        fine = fbm(P * np.array([2.2, 6.0, 1]), 3, 75)
        k = rng(seed + 400).random()
        c = mix(lin(210, 138, 74), lin(156, 88, 40), smooth(-0.45, 0.45, 0.6 * fib + 0.7 * n + 1.1 * (k - 0.5)))
        c = mix(c, lin(172, 88, 42), 0.25 * smooth(0.1, 0.6, fbm(P * 0.6, 2, 78)))  # içi hələ çəhrayıya çalır
        c = mix(c, lin(222, 172, 116), 0.4 * smooth(0.5, 1.0, fib - 0.4 * n))  # yağ zolaqları
        crust = smooth(0.25, 0.8, np.abs(v) * 0.9 + 0.55 * n + 0.2 * fine) + 0.9 * smooth(0.0, 0.45, n + 0.35 * fine + 0.6 * (k - 0.5)) * (up > 0)  # şişin odda qalan kənarı
        c = mix(c, mix(lin(132, 72, 30), lin(72, 36, 14), smooth(-0.2, 0.4, fine)), 0.78 * np.clip(crust, 0, 1))
        return rgba(c, np.clip(0.46 + 0.45 * fine - 0.12 * smooth(0.1, 0.4, n), 0.24, 0.8))  # yağ yer-yer parıldayır

    r = rng(1)
    return [shaving(r.uniform(1.9, 4.2), r.uniform(0.8, 1.5), r.uniform(0.16, 0.26), m, tone, i, 0.22, 1.8, r.uniform(-0.04, 0.16), grain=0.09) for i in range(20)]


def chicken():
    m = material("toyuq-doner", sss=0.12, sss_scale=0.14, sss_radius=(1, 0.55, 0.3), spec=0.45, coat=0.14, coat_rough=0.18, bumps=[(5, 0.4, 0.08), (15, 0.55, 0.045), (44, 0.5, 0.014)])

    def tone(P, up, fib, seed, v):
        n = fbm(P * 0.85, 4, 81)
        fine = fbm(P * np.array([2.2, 6.0, 1]), 3, 85)
        k = rng(seed + 300).random()
        pale = mix(lin(236, 180, 108), lin(220, 146, 72), smooth(-0.4, 0.5, fib + n))
        spice = mix(lin(216, 124, 42), lin(178, 84, 26), smooth(-0.35, 0.35, n + 0.35 * fib))
        roast = smooth(-0.2, 0.3, n + 0.9 * (k - 0.45) + 0.35 * v) * np.where(up > 0, 1.0, 0.5)
        c = mix(pale, spice, roast)
        burnt = smooth(0.6, 1.1, 0.75 * np.abs(v) + 1.1 * n + 0.45 * k + 0.3 * fine)
        c = mix(c, lin(132, 66, 18), 0.8 * burnt)
        return rgba(c, np.clip(0.4 + 0.4 * fine - 0.12 * roast, 0.2, 0.75))

    r = rng(2)
    return [shaving(r.uniform(1.8, 3.9), r.uniform(0.6, 1.2), r.uniform(0.26, 0.46), m, tone, i + 30, 0.18, 1.5, r.uniform(-0.04, 0.14), grain=0.1) for i in range(20)]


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
        c = mix(lin(236, 244, 176), lin(160, 212, 62), smooth(0.95, 0.45, u + 0.12 * w1))
        c = mix(c, lin(84, 160, 26), smooth(0.5, 0.05, u + 0.15 * w2))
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
        a = np.linspace(-1, 1, n) * (r.uniform(0.9, 1.4) if onion else r.uniform(0.35, 0.8))
        R0, w = (r.uniform(1.3, 2.0), 0.12) if onion else (r.uniform(1.6, 3.4), r.uniform(0.11, 0.22))
        end = np.sin(np.linspace(0.03, math.pi - 0.03, n)) ** 0.4
        ang = np.linspace(0, TAU, k, endpoint=False)
        rr = R0 + np.cos(ang)[None] * w * end[:, None]
        zz = np.sin(ang)[None] * (0.24 if onion else 0.05) * end[:, None] + 0.07 * np.sin(a * 2 + i)[:, None]
        P = np.stack([rr * np.sin(a)[:, None], rr * np.cos(a)[:, None] - R0 * 0.8, zz], -1)
        o = np.broadcast_to(smooth(-0.02, 0.10, np.cos(ang) * w)[None], (n, k))
        c = mix(lin(248, 232, 240), lin(158, 42, 108), o) if onion else mix(lin(250, 250, 232), lin(214, 230, 164), 0.3 * (i % 4) + 0.3 * o)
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
        c = mix(lin(130, 176, 60), lin(54, 112, 24), smooth(0.05, 0.7, t + 0.2 * perlin(np.stack([x * 3, y * 3, x * 0 + i], -1), 4)))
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
    w = wide * (1 + 0.6 * fbm(q * 0.6, 3, 7)) * np.sqrt(np.clip(np.minimum(s, 1 - s) / 0.012, 0.001, 1))
    a = np.linspace(0, TAU, 26, endpoint=False)[:, None]
    P = np.stack([p[None, :, 0] + nr[None, :, 0] * np.cos(a) * w, p[None, :, 1] + nr[None, :, 1] * np.cos(a) * w,
                  p[None, :, 2] + 0.72 * np.sin(a) * w + 0.10 * perlin(q * 0.5, 9)], -1)
    c = np.broadcast_to(mix(deep, base, 0.55 + 0.45 * np.sin(a)), P.shape)
    if kind == "ranc":  # göyərti və istiot xalları
        f1, _, cid = worley(P * 3.0, 14)
        c = mix(c, lin(92, 96, 40), 0.8 * smooth(0.22, 0.12, f1) * (cid > 0.6))
    return mesh("sous", P, faces(26, len(p), wrap_u=True)[:, ::-1], rgba(np.asarray(c), rough), m)


def zigzag(half, wide, turns, round_=False, taper=False):
    """Sousun əl ilə çəkilmiş ilan yolu. Çörəkdə eni kənara doğru daralır."""
    pts, r = [], rng(5)
    for i in range(turns * 2 + 1):
        x = -half + 2 * half * i / (turns * 2)
        w = wide * (math.sqrt(max(0.05, 1 - (x / (half * 1.08)) ** 2)) if round_ else 1 - 0.45 * (x / half) ** 2 if taper else 1)
        pts.append((x + r.uniform(-0.42, 0.42) * (0 < i < turns * 2), w * (1 if i % 2 else -1) * r.uniform(0.5, 1.12), 0.3))
    return pts


# ad: (tikələr, uzun içlikdəki sayı, yumşaqlıq: altındakının formasını nə qədər alır 0..1, x-ə düzülmə 0..1, qalağın eni)
FILL = {
    "kahi": (lettuce, 34, 0.8, 0.0, 1.0),
    "kelem": (lambda: slivers("kelem"), 190, 0.85, 0.1, 0.85),
    "goyerti": (herbs, 90, 0.8, 0.0, 0.95),
    "et-doner": (beef, 230, 0.6, 0.25, 1.0),
    "toyuq-doner": (chicken, 250, 0.58, 0.25, 1.0),
    "strips": (lambda: crumbed("strips"), 7, 0.15, 0.85, 0.8),
    "baliq": (lambda: crumbed("baliq"), 8, 0.05, 0.85, 0.8),
    "kotlet": (patty, 9, 0.1, 0.6, 0.8),
    "kartof": (hashbrown, 5, 0.05, 0.9, 0.6),
    "fri": (fries, 40, 0.12, 0.55, 0.95),
    "pendir": (melted, 22, 1.0, 0.35, 0.9),
    "ag-pendir": (feta, 46, 0.0, 0.0, 0.95),
    "pomidor": (tomato, 12, 0.3, 0.0, 0.85),
    "xiyar": (pickle, 16, 0.25, 0.0, 0.9),
    "teze-xiyar": (cucumber, 15, 0.25, 0.0, 0.9),
    "sogan": (lambda: slivers("sogan"), 60, 0.85, 0.15, 0.85),
    "zeytun": (olives, 26, 0.0, 0.0, 0.95),
    "xalapenyo": (jalapeno, 18, 0.05, 0.0, 0.95),
}
CELL = 0.09


def models_of(name):
    """İçliyin tikələri, keşdən və ya yenidən"""
    make = FILL[name][0]
    return stored(name, [make, ribbon, wavy, shaving, crumbed, slivers, burger, pizza], make)


def blur(a, s):
    """Qauss yayması, s xana ilə"""
    n = max(1, int(2.5 * s))
    k = np.exp(-0.5 * (np.arange(-n, n + 1) / s) ** 2)
    k /= k.sum()
    for _ in (0, 1):
        p = np.pad(a, [(n, n), (0, 0)], "edge")
        a = sum(w * p[i:i + len(a)] for i, w in enumerate(k)).T
    return a


class Bed:
    """Hündürlük xəritəsi: hər tikə altındakının üstünə oturur və yumşaqlığına görə onun formasını alır. Havada qalan və bir-birini deşən tikə olmur."""

    def __init__(self, H, half):
        self.H, self.half = H.astype(float), half
        self.start = self.H.copy()

    def cells(self, x, y):
        nx, ny = self.H.shape
        return np.clip(((x + self.half[0]) / CELL).astype(int), 0, nx - 1), np.clip(((y + self.half[1]) / CELL).astype(int), 0, ny - 1)

    def drop(self, V, soft, sink=0.06):
        """V: tikənin nöqtələri, x və y yerində, z öz qalınlığı ilə. Oturmuş nöqtələri qaytarır."""
        i, j = self.cells(V[:, 0], V[:, 1])
        m = 14
        i0, i1, j0, j1 = max(0, i.min() - m), i.max() + m, max(0, j.min() - m), j.max() + m
        H = self.H[i0:i1, j0:j1]
        i, j = np.minimum(i - i0, H.shape[0] - 1), np.minimum(j - j0, H.shape[1] - 1)
        low, top = np.full(H.shape, np.inf), np.full(H.shape, -np.inf)
        np.minimum.at(low, (i, j), V[:, 2])
        np.maximum.at(top, (i, j), V[:, 2])
        on = np.isfinite(low)
        # sərt tikə altındakının ümumi mailliyini, yumşaq tikə qabarıqlarını da alır
        a, b = np.nonzero(on)
        A = np.stack([a, b, np.ones(len(a))], 1)
        k = np.linalg.lstsq(A, H[on], rcond=None)[0]
        g = np.hypot(k[0], k[1]) / CELL
        k[:2] *= min(1, 0.5 / max(g, 1e-6))
        gi, gj = np.meshgrid(np.arange(H.shape[0]), np.arange(H.shape[1]), indexing="ij")
        plane = k[0] * gi + k[1] * gj
        S = plane * (1 - soft) + blur(H, 4 + 5 * (1 - soft)) * soft if soft else plane
        c = np.quantile((H - S - low)[on], 0.94 if soft > 0.4 else 0.985) - sink
        sheet = S + c
        self.H[i0:i1, j0:j1] = np.where(on, np.maximum(H, sheet + np.where(on, top, 0)), H)
        W = V.copy()
        fi, fj = (V[:, 0] + self.half[0]) / CELL - i0 - 0.5, (V[:, 1] + self.half[1]) / CELL - j0 - 0.5
        fi, fj = np.clip(fi, 0, H.shape[0] - 1.001), np.clip(fj, 0, H.shape[1] - 1.001)
        a, b = fi.astype(int), fj.astype(int)
        u, v = fi - a, fj - b
        W[:, 2] += sheet[a, b] * (1 - u) * (1 - v) + sheet[a + 1, b] * u * (1 - v) + sheet[a, b + 1] * (1 - u) * v + sheet[a + 1, b + 1] * u * v
        return W

    def rise(self):
        """Qalağın ortasının nə qədər qalxdığı: üstündəki qat bu qədər yuxarıda durur"""
        d = self.H - self.start
        return 0.48 * float(np.quantile(d[d > 0.05], 0.6))  # üstündəki qat onu basıb yastılayır


def bed(view):
    """view: uzun və kicik düz səthdir, corek və girde çörəyin çuxurudur"""
    half = (14.5, 9.0)
    nx, ny = int(2 * half[0] / CELL), int(2 * half[1] / CELL)
    if view in ("uzun", "kicik", "topa"):
        return Bed(np.zeros((nx, ny)), half)
    V, kind = half_bread(TROUGH[view], False)
    V = V[kind[:, 0] > 0.5].copy()  # yalnız içi
    H = np.full((nx, ny), -np.inf)
    b = Bed(H, half)
    np.maximum.at(b.H, b.cells(V[:, 0], V[:, 1]), V[:, 2])
    rim = float(np.median(V[kind[kind[:, 0] > 0.5][:, 1] > 0.92, 2]))
    b.H = np.where(np.isfinite(b.H), b.H, rim) - floor(TROUGH[view])  # çuxurun dibi sıfırdır, çölü kənarın hündürlüyündədir: heç nə çörəkdən aşağı sallanmır
    b.start = b.H.copy()
    return b


def dish(view):
    """Çuxurun hamar səthi: içliyin kölgəsi bunun üstünə düşür"""
    b = bed(view)
    nx, ny = b.H.shape
    x, y = np.meshgrid((np.arange(nx) + 0.5) * CELL - b.half[0], (np.arange(ny) + 0.5) * CELL - b.half[1], indexing="ij")
    A, B, _, _, p, q = BREADS[TROUGH[view]]
    inside = (np.abs(x) / A) ** p + (np.abs(y) / B) ** (1 / q) < 0.86
    P = np.stack([x, y, blur(b.H, 6) - 0.12], -1)
    F = faces(nx, ny)
    return mesh("cuxur", P, F[inside.ravel()[F].all(1)], np.ones(P.shape) * lin(250, 230, 190), plain("cuxur", lin(250, 230, 190)))


TROUGH = {"corek": "tendir", "girde": "tombik"}


# Çörəkdə dilimlər bir cərgədə, bir-birinə söykənib önə baxır, ət arxalarında görünür: (say, cərgədəki sürüşmə, önə meyl)
FLAT = {"pomidor", "xiyar", "teze-xiyar", "xalapenyo", "zeytun"}
ROW = {"pomidor": (8, 0.0, -0.9), "teze-xiyar": (7, 0.5, -1.0), "xiyar": (8, 0.5, -0.8)}


# Çox inqrediyent seçiləndə hər biri kiçik topalarla yan-yana düzülür (lib/wraps.ts, heaps): (say, topanın radiusu)
TOPA = {
    "kahi": (5, 1.3), "kelem": (30, 1.7), "goyerti": (13, 1.6), "et-doner": (26, 1.9), "toyuq-doner": (26, 1.9), "strips": (2, 0.9), "baliq": (2, 0.9), "kotlet": (2, 0.9),
    "kartof": (1, 0.0), "fri": (9, 1.1), "pendir": (5, 1.2), "ag-pendir": (10, 1.5), "pomidor": (3, 1.2), "xiyar": (5, 1.4), "teze-xiyar": (4, 1.3), "sogan": (12, 1.5), "zeytun": (8, 1.5), "xalapenyo": (6, 1.5),
}


def spots(view, n, wide, size, r, big):
    """Tikələrin yeri"""
    for i in range(n):
        if view in ("uzun", "corek"):
            half = (9.7 if view == "uzun" else 10.6) - size * (0.5 if big else 0.3)
            x = -half + 2 * half * (i + 0.5 + (0 if big else r.uniform(-0.5, 0.5))) / n
            room = 3.4 if view == "uzun" else 4.2 * max(0.3, 1 - (abs(x) / 12.6) ** 4)
            y = room * wide * (0.32 * (1 if i % 2 else -1) if big else np.clip(r.normal(-0.06, 0.52), -0.95, 0.95))
        else:
            R = wide if view == "topa" else (5.6 if view == "girde" else (1.2 if big else 2.1)) * (1 - 0.3 * big) * wide
            d, a = R * math.sqrt((i + 0.5) / n), i * 2.4 + r.uniform(-0.3, 0.3)
            x, y = d * math.cos(a), d * math.sin(a)
        yield x, y


def pile(name, view, seed=0):
    """view: uzun (lavaş), corek (uzun çörəyin çuxuru), girde (tombik), kicik (seçimin şəkli). Qalağın qalxmasını ob["qalxma"]da saxlayır."""
    b = bed(view)
    if name in SAUCES:
        path = {"uzun": zigzag(8.8, 2.1, 9), "corek": zigzag(9.6, 2.3, 7, taper=True), "girde": zigzag(4.7, 3.7, 5, True)}[view]
        ob = drizzle(name, path)
        V = points(ob).astype(float)
        # sous altındakı tikələrin qabarıqlarına yatır
        lump = 0.32 * fbm(np.stack([V[:, 0] * 0.75, V[:, 1] * 0.75, V[:, 0] * 0], -1), 2, 40)
        i, j = b.cells(V[:, 0], V[:, 1])
        V[:, 2] += lump + 0.25 + blur(b.H, 8)[i, j] * 0.6
        put(ob, V)
        ob["qalxma"] = 0.1
        return ob
    _, n, soft, align, wide = FILL[name]
    models, r, parts = models_of(name), rng(len(name) * 7 + 3 + seed), []
    n = {"uzun": n, "corek": n, "girde": round(n * (0.65 if name in ("et-doner", "toyuq-doner") else 0.92)), "kicik": 38 if name in ("et-doner", "toyuq-doner") else max(3, round(n * 0.3)), "topa": TOPA[name][0]}[view]
    big = n <= 9 or name in ("strips", "baliq", "kotlet", "kartof")
    size = max(np.ptp(points(m)[:, 0]) for m in models)
    ready = [points(m).astype(float) for m in models]
    if view == "girde":  # ət ortada, altındakı göyərti kənardan görünür
        wide *= 1.04 if name in ("kahi", "kelem") else 0.98 if name in ("et-doner", "toyuq-doner") else 0.84
    if view == "topa":
        wide = TOPA[name][1]
    elif view == "kicik" and name in ("et-doner", "toyuq-doner"):
        wide = 1.35
    where = list(spots(view, n, wide, size, r, big))
    row = ROW.get(name) if view == "corek" else None
    if row:
        n, shift, front = row
        where = [(-9.1 + 18.2 * (i + 0.25 + shift) / n + r.uniform(-0.5, 0.5), front + (0.55 if i % 2 else -0.35) + r.uniform(-0.6, 0.6)) for i in range(n)]
    if not big and not row:
        r.shuffle(where)
    for i, (x, y) in enumerate(where):
        k = (i + seed) % len(models)
        yaw = r.uniform(-1, 1) * math.pi * (1 - align) + (math.pi if r.random() < 0.5 and name != "kahi" else 0)
        if name == "fri":
            yaw = r.normal(0, 0.45)
        V = ready[k] * r.uniform(0.85, 1.1)
        if name in ("et-doner", "toyuq-doner") and r.random() < 0.3:
            V = V * np.array([1, -1, -1])  # bəzi tikələr tərs üzü üstə düşür
        c, s = math.cos(yaw), math.sin(yaw)
        V = np.stack([V[:, 0] * c - V[:, 1] * s + x, V[:, 0] * s + V[:, 1] * c + y, V[:, 2] - V[:, 2].min() * (0.4 if soft > 0.4 else 1)], 1)
        if row or (view == "topa" and name in FLAT):  # üzü kameraya: ön kənarı aşağı, bir yanı qonşusunun üstündə
            V[:, 2] += r.uniform(0.15, 0.5) * (V[:, 1] - y) + r.choice([1, 1, -1]) * r.uniform(0.05, 0.3) * (V[:, 0] - x)
        ob = models[k].copy()
        ob.data = models[k].data.copy()
        bpy.context.collection.objects.link(ob)
        put(ob, b.drop(V, soft))
        parts.append(ob)
    for m in models:
        bpy.data.objects.remove(m)
    ob = merge(name, parts)
    ob["qalxma"] = b.rise()
    return ob


def put(ob, V):
    ob.data.vertices.foreach_set("co", np.asarray(V, np.float32).ravel())
    ob.data.update()


def points(ob):
    v = np.empty(len(ob.data.vertices) * 3, np.float32)
    ob.data.vertices.foreach_get("co", v)
    return v.reshape(-1, 3)


# Lavaş -----------------------------------------------------------------------

NEAR, FAR, HALF = -10.0, 16.0, 12.8  # içliyin mərkəzi y=0-dadır
R0, LEAF = 2.75, 0.14  # rulonun radiusu və hər dolağın qalınlığı
MOUTH = -12.6  # rulonun açıq ucu


def blister(P, scale=0):
    """Sacda qabaran yerlər: iri və xırda, 0..1. Rəng və qabarıqlıq eyni yerdədir."""
    q = np.stack([P[..., 0], P[..., 1], P[..., 0] * 0], -1)
    q = q + 0.35 * np.stack([fbm(q * 0.7, 2, 91), fbm(q * 0.7, 2, 92), q[..., 0] * 0], -1)
    freq, seed, few = ((0.5, 17, 0.45), (1.15, 37, 0.62))[scale]
    f1, _, cid = worley(q * freq, seed)
    return smooth(0.62, 0.1, f1) * smooth(few, few + 0.25, cid)


def bread_color(P, side, kind):
    """P: açıq lavaşdakı yer. side 1 yuxarı (iç) üzdür, 0 bayır üz: bükülüb qrildə basılıb."""
    q = np.stack([P[..., 0], P[..., 1], P[..., 0] * 0 + side * 9], -1)
    n, fine = fbm(q * 0.3, 3, 3), fbm(q * 2.4, 4, 8)
    c = mix(lin(252, 236, 202), lin(240, 208, 156), smooth(-0.35, 0.5, n))
    flour = smooth(0.1, 0.6, fbm(q * 0.55, 3, 28))
    c = mix(c, lin(255, 248, 232), 0.55 * flour)
    c = mix(c, lin(222, 172, 108), 0.4 * smooth(0.15, 0.65, fbm(q * 0.9, 4, 29) + 0.4 * n))  # sacın açıq izi
    for scale, much in ((0, 0.9), (1, 0.8)):  # qabarcıqların başı yanır
        b = blister(P, scale)
        c = mix(c, lin(214, 150, 80), much * smooth(0.1, 0.6, b + 0.2 * fine))
        c = mix(c, lin(136, 74, 32), 0.85 * smooth(0.5, 0.95, b + 0.3 * fine))
        c = mix(c, lin(70, 36, 18), 0.6 * smooth(0.85, 1.2, b + 0.4 * fine))
    if not side:  # qril izləri
        t = (P[..., 0] + 0.45 * P[..., 1] + 0.25 * n) / 1.9
        line = smooth(0.17, 0.06, np.abs(t % 1 - 0.5)) * smooth(-0.35, 0.25, fbm(q * 0.45, 3, 51) + 0.12)
        c = mix(c, lin(232, 184, 118), 0.45 * smooth(-0.2, 0.5, fbm(q * 0.35, 2, 53)))
        c = mix(c, lin(172, 96, 30), 0.72 * line * np.clip(0.8 + 0.6 * fine, 0, 1))
    if kind == "lahmacun" and side:  # iç üzdə qiymə
        e = 1 - (np.abs(P[..., 0] / HALF) ** 2.9 + np.abs((P[..., 1] - 3) / 13) ** 2.9) ** (1 / 2.9)  # kənarda çörək açıq qalır
        thin = fbm(q * 0.5, 3, 22)
        m = smooth(0.05, 0.13, e + 0.05 * fbm(q * 1.2, 3, 9)) * (1 - 0.5 * smooth(0.25, 0.7, thin + 0.4 * fine))
        k1, k2, kid = worley(q * 1.9 + 0.3 * fine[..., None], 23)
        meat = mix(lin(206, 118, 60), lin(142, 70, 34), smooth(-0.35, 0.45, fbm(q * 1.1, 4, 24)))
        meat = mix(meat, lin(108, 52, 26), 0.55 * smooth(0.2, 0.0, k2 - k1))  # qiymə dənələrinin arası
        meat = mix(meat, lin(204, 58, 30), 0.8 * (kid > 0.84) * smooth(0.5, 0.25, k1))  # pomidor
        meat = mix(meat, lin(70, 112, 36), 0.85 * (kid < 0.12) * smooth(0.42, 0.22, k1))  # cəfəri
        c = mix(c, meat, m)
    return rgba(c, 0.62)


def lavash(kind="lavas", phi=0.0, c=0.0, spin=0.0, tuck=0.0, part=None, nu=300, nv=520):
    """phi: yaxın kənarın içliyin ətrafında qalxma bucağı. c: rulonun irəlilədiyi yer. spin: rulonun öz oxu ətrafında dönməsi.
    tuck: sağ ucun yastılanıb bağlanması. part: "alt" (masadakı hissə), "ust" (içliyin üstünə qalxan hissə) və ya hamısı."""
    u = np.linspace(-1, 1, nu)[:, None]
    v = np.linspace(-1, 1, nv)[None, :]
    k = 2.9  # superellips: əl ilə yayılmış uzunsov lavaş
    grow = np.maximum(np.abs(u) ** k + np.abs(v) ** k, 1e-9) ** (1 / k) / np.maximum(np.maximum(np.abs(u), np.abs(v)), 1e-6)
    U, V = np.broadcast_arrays(u / grow, v / grow)
    ang = np.arctan2(V, U)
    rim = np.stack([np.cos(ang), np.sin(ang), ang * 0], -1)
    ragged = 1.02 + 0.05 * perlin(rim * 1.7, 2) + 0.022 * perlin(rim * 5, 3) + 0.008 * perlin(rim * 16, 4)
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
    bump = 0.2 * np.maximum(fbm(q, 3, 4) + 0.25, 0) * (1 - 0.5 * rolled) + 0.16 * np.maximum(*(blister(np.stack([x, y, x * 0], -1), s) for s in (0, 1)))
    crease = 0.13 * rolled * perlin(np.stack([x * 0.9, th * 0.5, x * 0], -1), 6) - 0.07 * rolled * smooth(0.12, 0.0, np.abs(perlin(np.stack([x * 0.35, th * 1.3, x * 0], -1), 9)))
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


def sleeve(nu=420, nv=380):
    """Bükülmüş rulonun arxa yarısındakı yağlı kağız: qırmızı xanalı, əl ilə sıxılıb, ucu burulub"""
    ro = radius_out()
    a, t = np.meshgrid(np.linspace(0, TAU, nv, endpoint=False), np.linspace(0, 1, nu), indexing="ij")
    ring = np.stack([np.cos(a), np.sin(a), a * 0], -1)
    start = 0.2 + 1.5 * np.cos(a - 0.9) + 0.35 * perlin(ring * 2.2, 5) + 0.1 * perlin(ring * 9, 6)
    x = start + (14.6 - start) * t
    q = np.stack([np.cos(a) * 2.2, np.sin(a) * 2.2, x * 0.22], -1)
    f1, f2, cid = worley(q * 1.15 + 0.4 * fbm(q, 2, 7)[..., None], 8)
    folds = 0.16 * np.abs(perlin(q * np.array([2.4, 2.4, 1.0]), 11)) + 0.2 * (cid - 0.5) * smooth(0, 0.3, f2 - f1) + 0.03 * fbm(q * 5, 2, 12)
    r = ro + 0.2 + folds + 0.14 * smooth(0.06, 0.0, t)
    e = smooth(0.5, 13.0, x)
    end = smooth(12.6, 14.6, x)
    dy, dz = r * np.cos(a) * (1 + 0.05 * e) * (1 - 0.35 * end), r * np.sin(a) * (1 - 0.62 * e) * (1 - 0.8 * end) - 1.4 * e - 0.25 * end
    dz = np.maximum(dz, -ro + 0.03)
    P = np.stack([x, FAR + dy, ro + dz], -1)
    u, v = x / 0.95, a * ro / 0.95 / 1.0
    check = 0.5 * (smooth(0.46, 0.5, u % 1) * smooth(1.0, 0.96, u % 1)) + 0.5 * (smooth(0.46, 0.5, v % 1) * smooth(1.0, 0.96, v % 1))
    c = mix(lin(250, 246, 236), lin(206, 44, 42), 0.85 * check)
    c = mix(c, lin(214, 178, 124), 0.4 * smooth(0.2, 0.7, fbm(q * 0.9, 3, 13)) * smooth(0.6, 0.0, t))  # yağ hopub
    return mesh("kagiz", P, faces(nv, nu, wrap_u=True), rgba(c, 0.5), material("kagiz", sss=0.0, spec=0.35, translucent=0.12, bumps=[(7, 0.12, 0.03)]))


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
    models = models_of(name)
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
    "tendir": (12.5, 5.5, 2.3, 3.0, 2.6, 0.43),
    "turk": (12.4, 4.9, 2.4, 3.3, 3.0, 0.45),
    "tombik": (7.2, 7.0, 2.2, 3.1, 2.0, 0.5),
}
TURN = {"tendir": 9, "turk": 9, "tombik": 0}  # uzun çörək masada bir az çəp durur
OPEN = 74  # yığılanda qapaq bu qədər açıqdır
SHUT = (12, 19, 26)  # bağlı qapaq içliyin hündürlüyünə görə bu bucaqlardan birində durur


@lru_cache(maxsize=None)
def half_bread(kind, top):
    """Çörəyin yarısı: (nöqtələr, [içidir?, kənara yaxınlıq, bucaq]). Alt yarı masada oturur, üst yarının kəsik üzü z=0-dadır."""
    return _half(kind, top)[:2]


@lru_cache(maxsize=None)
def _half(kind, top):
    """Çörəyin hesabı uzundur, nəticəsi müvəqqəti qovluqda saxlanır. Kod dəyişəndə ad da dəyişir."""
    import hashlib, inspect, tempfile
    tag = hashlib.md5((inspect.getsource(_make_half) + repr(BREADS)).encode()).hexdigest()[:10]
    path = os.path.join(tempfile.gettempdir(), f"doner-{kind}-{int(top)}-{tag}.npz")
    try:
        with np.load(path) as f:
            return f["V"], f["info"], f["F"], f["C"]
    except (OSError, ValueError, KeyError):
        V, info, F, C = _make_half(kind, top)
        np.savez(f"{path}.{os.getpid()}.npz", V=V.astype(np.float32), info=info.astype(np.float32), F=F.astype(np.int32), C=C.astype(np.float32))
        os.replace(f"{path}.{os.getpid()}.npz", path)
        return V, info, F, C


def _make_half(kind, top):
    A, B, low, high, p, q = BREADS[kind]
    H = high if top else low
    nu, nr = 1200, 460
    a = np.linspace(0, TAU, nu, endpoint=False)[:, None]
    # kontur: |x/A|^p + |y/B|^(1/q) = 1
    ca, sa = np.cos(a), np.sin(a)
    lo, hi = np.zeros_like(a), np.full_like(a, max(A, B) * 1.6)
    for _ in range(40):
        mid = (lo + hi) / 2
        ins = np.abs(mid * ca / A) ** p + np.abs(mid * sa / B) ** (1 / q) < 1
        lo, hi = np.where(ins, mid, lo), np.where(ins, hi, mid)
    ring3 = np.stack([ca, sa, ca * 0], -1)
    R = lo * (1 + 0.035 * perlin(ring3 * 1.6, 3) + 0.02 * perlin(ring3 * 4, 4) + 0.007 * perlin(ring3 * 13, 5))
    # profil: kəsik üzün mərkəzindən kənara, sonra qabıq boyunca mərkəzə
    n1 = nr // 2
    t1 = np.linspace(0.001, 0.965, n1)
    ang = np.linspace(0, math.pi / 2, nr - n1)
    rad = np.concatenate([t1, np.maximum(np.cos(ang) ** (0.62 if top else 0.42), 0.001)])[None, :]
    hgt = np.concatenate([np.zeros(n1), np.sin(ang) ** 0.92 if top else np.sin(ang) ** 0.92 * (1 - 0.06 * np.cos(ang) ** 2)])[None, :]
    crumb = np.concatenate([np.ones(n1), np.zeros(nr - n1)])[None, :] * np.ones((nu, 1))
    x, y = R * ca * rad, R * sa * rad
    thin = np.clip(1 - (0.34 if top else 0.12) * (np.abs(x) / A) ** 3, 0.3, 1)
    P = np.stack([x, y, hgt * H * thin], -1)
    Q = P + np.array([0, 0, 20.0 * top])
    n = fbm(Q * 0.28, 3, 11)
    warp = 0.35 * np.stack([fbm(Q * 0.8, 2, s) for s in (41, 42, 43)], -1)
    f1, _, cid = worley((Q + warp) * 0.42, 19)
    g1, _, gid = worley((Q + warp) * 1.05, 20)
    bubble = smooth(0.62, 0.08, f1) * smooth(0.35, 0.8, cid)  # iri və xırda qabarcıqlar
    small = smooth(0.55, 0.1, g1) * smooth(0.45, 0.9, gid)
    rough = fbm(Q * 1.5, 4, 13)
    flat = {"tendir": 1.0, "turk": 0.25, "tombik": 0.75}[kind]
    skin = smooth(0.12, 0.75, hgt) * (1 - crumb)
    z = P[..., 2] + skin * (1.0 if top else 0.35) * (0.42 * n + flat * (0.34 * bubble + 0.13 * small) + 0.05 * rough)
    # xırda qırışlar
    wr = np.abs(perlin(Q * np.array([0.9, 2.2, 1.0]) + warp, 27))
    z = z - skin * 0.022 * smooth(0.10, 0.0, wr)
    cut = 0 * x + 9
    if kind == "turk" and top:  # çəpinə kəsiklər
        cut = np.abs(((x + 0.7 * y + 0.4 * n) / 4.2 + 0.5) % 1 - 0.5) * 4.2
        z = z - 0.34 * smooth(0.55, 0.05, cut) * smooth(0.5, 0.9, hgt) * smooth(10, 8.5, np.abs(x))
    dimple = 0 * x
    if kind == "tendir" and top:  # barmaq izləri: iki cərgə, aralarında qabıq qabarıb qızarır
        gx, gy = x / 2.7 + 0.25 * n + 0.5 * (y > 0), np.abs(y + 0.3 * n) - 1.75
        dimple = np.exp(-(((gx % 1 - 0.5) * 2.7 / 0.85) ** 2 + (gy / 0.75) ** 2)) * smooth(10.6, 8.8, np.abs(x)) * smooth(0.5, 0.8, hgt)
        z = z - 0.42 * dimple
    # məsaməli yumşaq iç: ortası çökük, kənarı qalxır
    big, _, bid = worley((Q + warp * 0.5) * 1.5, 6)
    tiny, _, tid = worley(Q * 4.2, 7)
    pores = smooth(0.42, 0.12, big) * (bid > 0.55) + 0.55 * smooth(0.45, 0.15, tiny) * (tid > 0.4)
    hollow = (0.42 if top else 0.2 if kind == "tombik" else 0.5) * H * thin * np.clip(1 - (rad / 0.93) ** (4 if not top else 5), 0, 1)
    z = z + crumb * (hollow + 0.10 * fbm(Q * 0.9, 4, 7) + 0.13 * pores * smooth(1.0, 0.85, rad))

    base, gold, brown = {"tendir": (lin(244, 206, 142), lin(222, 152, 76), lin(160, 82, 32)), "turk": (lin(238, 180, 96), lin(214, 130, 50), lin(156, 74, 24)), "tombik": (lin(246, 212, 150), lin(226, 160, 84), lin(162, 86, 34))}[kind]
    c = mix(base, gold, smooth(-0.1, 0.7, 0.75 * hgt + 0.7 * n + 0.25 * rough - 0.25 * dimple))
    if kind == "turk":
        c = mix(c, brown, 0.7 * smooth(0.5, 1.15, hgt + 0.6 * n + 0.2 * rough))
        if top:
            c = mix(c, lin(248, 214, 152), 0.8 * smooth(0.5, 0.1, cut) * smooth(0.5, 0.9, hgt) * smooth(10, 8.5, np.abs(x)))
    else:
        toast = smooth(0.2, 0.95, 0.85 * bubble + 0.55 * small + 0.55 * rough + 0.4 * n - 0.7 * dimple)
        c = mix(c, brown, 0.85 * toast * smooth(0.15, 0.55, hgt))
        c = mix(c, lin(72, 34, 15), 0.8 * smooth(0.85, 1.4, bubble + 0.6 * small + 0.6 * rough) * flat)
        flour = smooth(0.15, 0.55, fbm(Q * 0.55, 3, 33)) * smooth(-0.1, 0.4, perlin(Q * 7, 34))
        c = mix(c, lin(252, 240, 216), 0.22 * flour * (1 - toast) * skin)
    if not top:
        c = mix(c, brown, 0.45 * smooth(0.4, 1.0, hgt + 0.3 * n))
    soft = mix(lin(255, 238, 196), lin(252, 218, 154), smooth(-0.25, 0.45, fbm(Q * 0.7, 4, 31)))
    # kəsik üz sacda qızardılıb: qabarıq yerləri qızılı, məsamələri açıq qalır
    grill = smooth(-0.15, 0.55, fbm(Q * 0.42, 3, 36) + 0.35 * rough + 0.5 * (rad - 0.55)) * (1 - 0.75 * np.clip(pores, 0, 1))
    soft = mix(soft, lin(226, 156, 78), 0.62 * grill)
    soft = mix(soft, lin(176, 100, 42), 0.5 * smooth(0.75, 1.0, grill) * smooth(0.0, 0.5, fbm(Q * 1.1, 3, 38)))
    soft = mix(soft, lin(244, 206, 144), 0.35 * np.clip(pores, 0, 1))
    soft = mix(soft, lin(204, 130, 62), 0.8 * smooth(0.86, 0.965, rad + 0.04 * n + 0.02 * rough))  # kənar qızarıb
    c = mix(c, soft, crumb)
    # bütöv əyilmə: çörək heç vaxt düz oval olmur
    y = y + 0.4 * np.sin(x * 0.17 + 0.6)
    lift = 0.0014 * x * x if kind != "tombik" else 0 * x
    V = np.stack([x, y, (z + lift * 0.5) if top else (low - z + lift)], -1).reshape(-1, 3)
    F = faces(nu, nr, wrap_u=True)
    info = np.stack([crumb, np.broadcast_to(rad, crumb.shape), np.broadcast_to(sa, crumb.shape)], -1).reshape(-1, 3)
    return V, info, (F if top else F[:, ::-1]), rgba(c, 0.52 + 0.3 * crumb)


SEEDS = {"tendir": (120, 90), "turk": (230, 0), "tombik": (120, 70)}  # küncüt, çörəkotu


def seeds(kind):
    """Üst qabığa səpilmiş küncüt və çörəkotu: səthə yatır, bir az batıb"""
    V, info, _, _ = _half(kind, True)
    G = V.reshape(1200, -1, 3).astype(float)
    n = np.cross(np.roll(G, -1, 0) - np.roll(G, 1, 0), np.gradient(G, axis=1)).reshape(-1, 3)
    area = np.linalg.norm(n, axis=1)
    N = n / np.maximum(area, 1e-9)[:, None]
    a, t = np.meshgrid(np.linspace(0, TAU, 12, endpoint=False), np.linspace(0.02, math.pi - 0.02, 9), indexing="ij")
    out, r = [], rng(31)
    N *= np.sign(np.median(N[(info[:, 0] < 0.5) & (info[:, 1] < 0.3), 2]))
    p = area * (info[:, 0] < 0.5) * smooth(0.45, 0.9, N[:, 2]) * smooth(-0.35, 0.35, fbm(V * 0.5, 2, 71))
    for count, (l, w, h), light_, dark, rough in zip(SEEDS[kind], ((0.17, 0.105, 0.055), (0.115, 0.07, 0.06)), (lin(252, 228, 172), lin(46, 40, 40)), (lin(222, 168, 92), lin(18, 15, 16)), (0.42, 0.5)):
        if not count:
            continue
        E = np.stack([np.cos(t) * l, np.sin(t) * np.cos(a) * w * (1 - 0.35 * np.cos(t)), np.sin(t) * np.sin(a) * h], -1)
        P, C = [], []
        for i in r.choice(len(V), count, p=p / p.sum()):
            up, d = N[i], r.normal(size=3)
            u = np.cross(up, d)
            u /= np.linalg.norm(u)
            k = r.uniform(0.85, 1.15)
            P.append(V[i] + k * (E[..., :1] * u + E[..., 1:2] * np.cross(up, u) + (E[..., 2:] + h * 0.45) * up))
            C.append(np.broadcast_to(mix(light_, dark, r.random() ** 1.6), E.shape))
        F = np.concatenate([faces(12, 9, wrap_u=True) + i * 108 for i in range(count)])
        out.append(mesh("dene", np.array(P), F, rgba(np.array(C).reshape(-1, 9, 3), rough), material("dene", sss=0.1, sss_scale=0.05, spec=0.5)))
    return out


def bread_mesh(kind, top, keep=None):
    V, info, F, C = _half(kind, top)
    m = material(f"corek-{kind}", sss=0.14, sss_scale=0.25, sss_radius=(1, 0.6, 0.3), spec=0.35, coat=0.3 if kind == "turk" else 0.1, coat_rough=0.35, bumps=[(4, 0.2, 0.1), (16, 0.35, 0.035), (45, 0.3, 0.012)])
    ob = mesh("corek", V, F if keep is None else F[keep(info)[F].all(1)], C, m)
    return merge("corek", [ob, *seeds(kind)]) if top else ob


def floor(kind):
    """Alt yarının içindəki çuxurun dibi masadan nə qədər yuxarıdır"""
    V, info = half_bread(kind, False)
    return float(np.median(V[(info[:, 0] > 0.5) & (info[:, 1] < 0.15), 2]))


def shut(kind, z):
    """z: içliyin üstü. Qapaq onun üstünə söykənir"""
    need = math.degrees(math.atan2(max(0.0, z - BREADS[kind][2] + 0.4), 1.15 * BREADS[kind][1]))
    return min(SHUT, key=lambda d: abs(d - need))


def turned(kind, ob):
    ob.data.transform(Matrix.Rotation(math.radians(TURN[kind]), 4, "Z"))
    ob.data.update()
    return ob


def bottom(kind):
    return turned(kind, bread_mesh(kind, False))


def lip(kind):
    """Alt yarının ön kənarı: içliyin önündə durur. Qalan hissəsi görünmür, amma arxasını örtür."""
    front = lambda i: (i[:, 2] < -0.06) & ((i[:, 0] < 0.5) | (i[:, 1] > 0.925))
    turned(kind, bread_mesh(kind, False, lambda i: ~front(i))).is_holdout = True
    return turned(kind, bread_mesh(kind, False, front))


def hinge(kind, deg):
    y, z = BREADS[kind][1] * 0.95, BREADS[kind][2]
    return Matrix.Translation((0, y, z)) @ Matrix.Rotation(-math.radians(deg), 4, "X") @ Matrix.Translation((0, -y, 0))


def lid(kind, deg):
    """Üst yarı arxadakı menteşə ətrafında açılır: 180 kitab kimi açıq, 0 bağlı"""
    o = bread_mesh(kind, True)
    V = points(o).astype(float)
    # açılanda çörək menteşənin yanında bükülür, ucu isə öz ağırlığından bir az geri qalır
    V[:, 2] += 0.012 * math.sin(math.radians(min(deg, 90))) * (V[:, 1] - BREADS[kind][1]) ** 2
    put(o, V)
    o.data.transform(hinge(kind, deg))
    return turned(kind, o)


def under_lid(kind, deg):
    """İçliyin ön divarı: qapağın kölgəsi bunun üstünə düşür"""
    A, B, low = BREADS[kind][:3]
    a, t = np.meshgrid(np.linspace(math.pi * 1.02, math.pi * 1.98, 160), np.linspace(0, 1, 30), indexing="ij")
    y = 0.78 * B * np.sin(a)
    top = low + (0.95 * B - y) * math.tan(math.radians(deg)) + 0.35
    P = np.stack([0.86 * A * np.cos(a), y + 0.8 * t, low + (top - low) * t], -1)
    return turned(kind, mesh("divar", P, faces(160, 30), np.ones(P.shape) * lin(150, 100, 70), plain("divar", lin(150, 100, 70))))
