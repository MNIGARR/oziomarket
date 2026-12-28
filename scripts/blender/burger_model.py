"""Burger inqrediyentlərinin 3D modelləri: public/modeller/burger/{ad}.glb. Ölçü vahidi santimetrdir.
blender -b --factory-startup -P scripts/blender/burger_model.py -- MÜVƏQQƏTİ_QOVLUQ [ad ...]
Forması burger.py-da olan inqrediyentlər oradan götürülür, qalanları buradadır. Yığılan qatların altı z=0-dadır,
uçuşan xırda parçaların mərkəzi (0,0,0)-dır. Ölçülər və qatın hündürlüyü (qaldirma) siyahi.json-a yazılır."""
import math
import os
import sys
import time
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import model  # burger və pizza-dan əvvəl: torları yadda saxlayır
from baza import *
import burger
import pizza
from burger import polar, rng, ring

_curve = curve


def curve(pts, m=200):
    """Uzun düz hissədən əvvəl əyri öz üstünə qatlanmasın deyə araya nöqtələr əlavə edir"""
    p, out = np.asarray(pts, float), []
    d = np.linalg.norm(np.diff(p, axis=0), axis=1)
    for i in range(len(d)):
        out.append(p[i])
        near = [s for s in (d[i - 1] if i else None, d[i + 1] if i + 1 < len(d) else None) if s]
        k = int(d[i] / (1.5 * min(near)))
        out += [p[i] + (p[i + 1] - p[i]) * j / k for j in range(1, k)]
    return _curve(out + [p[-1]], m)


_denser = denser
burger.curve = curve
burger.denser = lambda pr, r0: _denser(pr, r0, 160)  # burada kotletin ortası da görünür

pizza.scatter = lambda models, *a, **k: models  # pizzaya səpmək əvəzinə tikələrin özünü qaytarır
rgba = pizza.rgba
ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
OUT = os.path.join(ROOT, "public", "modeller", "burger")


def around(a, z=0.0):
    """Çevrə üzrə təkrarlanan küy üçün nöqtə"""
    return np.stack([np.cos(a), np.sin(a), a * 0 + z], -1)


def pole(pr):
    pr = np.asarray(pr)
    pr[:, 0] = np.maximum(pr[:, 0], 0.001)
    return pr


# Çörəklər -------------------------------------------------------------------

BUNS = {
    # krem, bal, qızılı, qəhvəyi, içi; hündürlük, parıltı, un
    "brioche": (lin(246, 200, 122), lin(226, 142, 56), lin(196, 100, 30), lin(142, 62, 18), lin(250, 226, 164), 3.75, 0.7, 0.0),
    "kartof": (lin(252, 226, 146), lin(248, 206, 110), lin(238, 182, 80), lin(214, 148, 58), lin(253, 236, 176), 3.0, 0.08, 1.0),
}


def bun(kind, top):
    cream, honey, gold, brown, inside, high, gloss, flour = BUNS[kind]
    R = 5.5
    if top:
        pts = [(0.001, 0.1), (3.0, 0.1), (4.6, 0.05), (5.05, 0.12), (5.42, 0.5)]
        p, q = (0.9, 0.95) if kind == "brioche" else (0.66, 0.9)
        for s in np.linspace(0, 1, 60):
            pts.append((max(R * math.cos(s * math.pi / 2) ** p, 0.001), 1.05 + (high - 1.05) * math.sin(s * math.pi / 2) ** q))
        pr = resample(pts, 420)
    else:
        pr = pole(curve([(0.001, 0), (4.3, 0), (4.85, 0.07), (5.25, 0.36), (5.42, 0.85), (5.42, 1.35), (5.34, 1.72), (5.24, 1.86), (5.04, 1.9), (0.001, 1.88)], 420))

    def shape(P, N):
        cut = 0 if top else smooth(1.72, 1.86, P[..., 2])
        f1, _, _ = worley(P * 3.6, 6)
        d = 0.10 * fbm(P * 0.24, 2, 25) + 0.03 * fbm(P * 0.8, 2, 19)
        return d * (1 - cut) - cut * 0.08 * smooth(0.45, 0.1, f1) + cut * 0.03 * fbm(P * 3, 3, 2)

    def color(P, N, d):
        z = P[..., 2] + 0.3 * fbm(P * 0.45, 3, 23)
        if top:
            c = mix(cream, honey, smooth(0.2, 1.1, z))
            c = mix(c, gold, smooth(0.9, 2.2, z))
            c = mix(c, brown, 0.85 * smooth(1.9, high + 0.2, z))
            cut = ((N[..., 2] < -0.5) & (P[..., 2] < 0.35)) * 1.0
        else:
            c = mix(brown, gold, smooth(-0.1, 0.5, z))
            c = mix(c, honey, smooth(0.4, 1.0, z))
            c = mix(c, cream, 0.8 * smooth(1.0, 1.75, z))
            cut = smooth(1.76, 1.86, P[..., 2])
        c = mix(c, brown * 0.85, 0.12 * smooth(0.1, 0.6, fbm(P * 2.6, 4, 8)))
        c = mix(c, lin(255, 248, 226), flour * 0.4 * smooth(0.0, 0.5, fbm(P * 1.1, 4, 33)) * smooth(0.2, 0.9, N[..., 2]))
        crumb = mix(inside, honey, 0.7 * smooth(0.0, 0.7, fbm(P * 1.2, 4, 31)))
        rough = (0.24 if gloss > 0.5 else 0.55) + 0.08 * fbm(P * 1.5, 3, 2)
        return rgba(mix(c, crumb, cut), rough * (1 - cut) + 0.85 * cut)

    m = material(f"corek-{kind}", spec=0.5, coat=gloss, coat_rough=0.16 if gloss > 0.5 else 0.4, bumps=[(1.3, 0.05, 0.2), (12, 0.10, 0.03)])
    return lathe("corek", pr, 640, m, shape, color)


# Kotletlər ------------------------------------------------------------------

def patty(pts, mat, shape, color, warp, seg=1000):
    return lathe("kotlet", denser(pole(curve(pts, 700)), 4.2, 160), seg, mat, shape, color, warp)


def grilled():
    """Qril toyuq filesi: uzunsov, bir ucu nazik, üstündə çarpaz olmayan qril izləri"""
    def warp(P):
        _, a = polar(P)
        Q = P.copy()
        Q[..., :2] *= (1 + 0.05 * perlin(around(a) * 1.3, 113) + 0.02 * perlin(around(a) * 4, 118))[..., None]
        slim = 1 - 0.24 * smooth(-1, 6, Q[..., 0])
        Q[..., 0] *= 1.10
        Q[..., 1] = Q[..., 1] * 0.92 * slim + 0.35 * smooth(0, 6, Q[..., 0])
        Q[..., 2] = Q[..., 2] * (1.12 - 0.35 * smooth(-3, 6, Q[..., 0])) + 0.13 * fbm(P * np.array([0.35, 0.35, 0]), 2, 14)
        return Q

    def bars(P, N):
        s = (P[..., 0] * 0.80 + P[..., 1] * 0.60) / 1.5 + 0.05 * fbm(P * 0.7, 2, 71)
        t = np.abs(s - np.floor(s) - 0.5)
        flat = smooth(0.55, 0.9, np.abs(N[..., 2]))
        return smooth(0.17, 0.11, t) * flat * smooth(-0.75, -0.2, fbm(P * 0.6, 3, 72)), smooth(0.32, 0.12, t) * flat

    fibre = lambda P: fbm(P * np.array([0.6, 2.6, 2.6]), 4, 73)

    def shape(P, N):
        line, _ = bars(P, N)
        return 0.06 * fibre(P) + 0.03 * fbm(P * 3.5, 3, 74) - 0.09 * line

    def color(P, N, d):
        line, halo = bars(P, N)
        n = fbm(P * 0.8, 4, 75)
        c = mix(lin(240, 206, 150), lin(218, 162, 96), smooth(-0.3, 0.5, n))
        c = mix(c, lin(186, 116, 54), 0.7 * smooth(0.1, 0.7, n + 0.5 * fibre(P)))
        c = mix(c, lin(192, 122, 60), 0.5 * smooth(0.8, 0.2, np.abs(N[..., 2])))
        c = mix(c, lin(164, 92, 38), 0.6 * halo)
        c = mix(c, lin(58, 28, 14), 0.92 * line)
        f1, _, cid = worley(P * 4.2, 76)  # istiot
        c = mix(c, lin(52, 36, 24), 0.8 * smooth(0.22, 0.14, f1) * (cid > 0.82))
        return rgba(c, 0.42 + 0.2 * line)

    m = material("qril", spec=0.5, coat=0.3, coat_rough=0.2, bumps=[(9, 0.25, 0.05), (20, 0.15, 0.03)])
    return patty([(0.001, 0), (4.4, 0), (5.1, 0.14), (5.42, 0.5), (5.35, 0.92), (4.95, 1.25), (4.1, 1.42), (0.001, 1.5)], m, shape, color, warp)


def fish():
    """Balıq filesi: küncləri dəyirmi kvadrat, xırda suxarili"""
    def warp(P):
        _, a = polar(P)
        k = (np.abs(np.cos(a)) ** 5 + np.abs(np.sin(a)) ** 5) ** (-1 / 5)
        Q = P.copy()
        Q[..., :2] *= (k * (1 + 0.018 * perlin(around(a) * 1.6, 213)))[..., None]
        Q[..., 2] += 0.09 * fbm(P * np.array([0.35, 0.35, 0]), 2, 214)
        return Q

    def crumbs(P):
        q = P + 0.12 * np.stack([fbm(P * 2.2, 2, s) for s in (4, 5, 6)], -1)
        return worley(q * 3.4, 231), worley(q * 7.0, 232)

    def shape(P, N):
        (f1, f2, cid), (g1, g2, gid) = crumbs(P)
        return 0.075 * smooth(0.55, 0.1, f1) * (0.4 + cid) + 0.045 * smooth(0.5, 0.1, g1) * gid + 0.02 * fbm(P * 7, 2, 25) - 0.07

    def color(P, N, d):
        (_, _, cid), (_, _, gid) = crumbs(P)
        c = mix(lin(196, 112, 34), lin(236, 164, 68), smooth(-0.07, 0.03, d))
        c = mix(c, lin(250, 206, 124), 0.7 * smooth(0.0, 0.07, d))
        c = mix(c, lin(206, 122, 42), 0.45 * smooth(-0.1, 0.6, fbm(P * 0.7, 3, 260)))
        c = mix(c, lin(158, 80, 26), 0.5 * (gid > 0.92))
        return rgba(c, 0.55)

    m = material("baliq", spec=0.45, coat=0.05, coat_rough=0.3, bumps=[(16, 0.4, 0.04)])
    return patty([(0.001, 0), (4.0, 0), (4.4, 0.12), (4.62, 0.5), (4.62, 1.0), (4.38, 1.4), (3.95, 1.55), (0.001, 1.55)], m, shape, color, warp)


VEG = [(0.13, lin(228, 116, 30)), (0.25, lin(108, 146, 48)), (0.35, lin(246, 196, 76)), (0.43, lin(122, 40, 34)), (0.50, lin(70, 98, 40))]


def veggie():
    """Tərəvəz kotleti: kök, noxud, qarğıdalı və lobya tikələri görünür"""
    def warp(P):
        _, a = polar(P)
        Q = P.copy()
        Q[..., :2] *= (1 + 0.03 * perlin(around(a) * 1.8, 303) + 0.014 * perlin(around(a) * 5, 308))[..., None]
        Q[..., 2] += 0.09 * fbm(P * np.array([0.4, 0.4, 0]), 2, 304)
        return Q

    def bits(P):
        q = P + 0.14 * np.stack([fbm(P * 1.8, 2, s) for s in (1, 2, 3)], -1)
        f1, _, cid = worley(q * 1.45, 321)
        g1, g2, gid = worley(q * 4.6, 322)
        return smooth(0.44, 0.34, f1) * (cid < 0.5), cid, g1, g2, gid

    def shape(P, N):
        b, _, g1, g2, _ = bits(P)
        return 0.08 * b + 0.06 * smooth(0, 0.35, g2 - g1) * (1 - b) + 0.05 * fbm(P * 5, 3, 305) - 0.06

    def color(P, N, d):
        b, cid, g1, g2, gid = bits(P)
        c = mix(lin(146, 92, 42), lin(214, 162, 90), smooth(-0.08, 0.04, d))
        c = mix(c, lin(150, 134, 62), 0.3 * (gid < 0.2))
        c = mix(c, lin(88, 120, 44), 0.7 * (gid > 0.94))
        for (edge, tone), prev in zip(VEG, [0.0] + [e for e, _ in VEG]):
            c = mix(c, tone, 0.9 * b * ((cid >= prev) & (cid < edge)))
        sear = smooth(0.15, 0.7, fbm(P * 0.9, 3, 350) * 0.8 + 0.45) * smooth(0.6, 1.1, P[..., 2])
        c = mix(c, lin(110, 60, 24), 0.4 * sear)
        return rgba(c, 0.55)

    m = material("vegetarian", spec=0.45, coat=0.1, coat_rough=0.3, bumps=[(15, 0.35, 0.04)])
    return patty([(0.001, 0), (4.6, 0), (5.15, 0.12), (5.42, 0.45), (5.44, 0.85), (5.15, 1.2), (4.6, 1.32), (0.001, 1.3)], m, shape, color, warp)


# Tərəvəzlər -----------------------------------------------------------------

def leaf(R=6.3, seed=0, folds=17, torn=0.0):
    """Aysberq yarpağı: ortada ağ damar, kənara doğru sıxlaşan dalğalar. torn: cırılmış kiçik tikə"""
    k = R / 6.3
    nu, nv = (1500, 230) if not torn else (700, 130)
    a = np.linspace(0, TAU, nu, endpoint=False)[:, None]
    v = np.linspace(0.002, 1, nv)[None, :]
    base = np.abs(np.angle(np.exp(1j * (a + math.pi / 2))))  # yarpağın dibindən bucaq məsafəsi
    c1 = around(a[:, 0], seed * 3.1)
    n = lambda f, s: perlin(c1 * f, s + seed)[:, None]
    edge = R * (1 + (0.10 + 0.24 * torn) * n(1.2, 401) + (0.05 + 0.10 * torn) * n(3.4, 402)) * (1 - 0.20 * smooth(0.7, 0, base) * (1 - torn))
    edge = edge - k * 0.20 * np.abs(n(11, 403)) - k * 0.10 * np.abs(n(26, 404))
    calm = 1 - 0.8 * smooth(1.0, 0.15, base) * (1 - torn)
    w1, w2 = fbm(c1 * 2.4, 2, 410 + seed)[:, None], fbm(c1 * 5.0, 2, 420 + seed)[:, None]
    f, f3 = v**2.4 * calm * k, v**5 * calm * k
    p1, p2 = folds * a + 4.2 * w1, (folds * 2 + 9) * a + 5.0 * w2
    r = edge * v + 0.17 * f * np.cos(p1 + 1.1) + 0.07 * f3 * np.cos(p2)
    th = a + (0.032 * f * np.sin(2 * p1 + 0.6) + 0.014 * f3 * np.sin(2 * p2)) / k
    x, y = r * np.cos(th), r * np.sin(th)
    flat = np.stack([x, y, x * 0 + seed * 9], -1) / k
    # orta damar və ondan ayrılan budaqlar
    X, Y = x / k, y / k + 6.3
    bend = X - 0.35 * np.sin(Y * 0.45) + 0.25 * fbm(flat * 0.5, 2, 430)
    wide = 0.62 * smooth(11.5, 0, Y) + 0.05
    rib = smooth(wide, wide * 0.35, np.abs(bend)) * smooth(11, 7.5, Y) * (1 - torn)
    t = (Y - 0.95 * np.abs(bend) ** 1.12) / 1.75 + 0.22 * fbm(flat * 0.55, 3, 431)
    vein = smooth(0.12, 0.02, np.abs(t - np.round(t))) * smooth(6.6, 1.5, np.abs(bend))
    net = smooth(0.09, 0.0, np.abs(perlin(flat * 1.5, 432)))
    z = 0.42 * f * np.sin(p1) * (1 + 0.5 * w1) + 0.17 * f3 * np.sin(p2) + 0.2 * f * w2
    z = z + k * (0.13 * fbm(flat * 0.8, 3, 433) * smooth(0, 0.3, v) + 0.16 * rib + 0.05 * vein - 0.32 * v**2 * (1 - 1.9 * torn))
    P = np.stack(np.broadcast_arrays(x, y, z), -1)
    tone = v + 0.14 * w1 + 0.16 * fbm(flat * 0.6, 3, 434) + 0.30 * torn
    c = mix(lin(242, 246, 200), lin(196, 222, 112), smooth(0.12, 0.62, tone))
    c = mix(c, lin(134, 188, 56), smooth(0.6, 1.02, tone))
    c = mix(c, lin(96, 158, 38), 0.6 * smooth(0.92, 1.15, tone))
    c = mix(c, lin(232, 240, 172), 0.5 * np.maximum(vein * 0.9, net * 0.45) * smooth(1.05, 0.8, v))
    c = mix(c, lin(248, 250, 226), 0.9 * rib)
    m = material("kahi", spec=0.5, coat=0.15, coat_rough=0.2, bumps=[(3.2, 0.3, 0.1), (11, 0.12, 0.04)])
    P[..., 2] -= P[..., 2].min() * (0 if torn else 0.55)
    return mesh("kahi", P, faces(nu, nv, wrap_u=True), rgba(c, 0.36), m)


def cucumber(r=2.15, thick=0.32):
    pr = np.vstack([resample([(0.001, 0), (r * 0.955, 0)], 100)[:-1], curve([(r * 0.955, 0), (r, thick * 0.25), (r, thick * 0.75), (r * 0.955, thick)], 40), resample([(r * 0.955, thick), (0.001, thick)], 100)[1:]])

    def warp(P):
        _, a = polar(P)
        Q = P.copy()
        Q[..., :2] *= (1 + 0.025 * perlin(around(a) * 1.4, 503))[..., None]
        Q[..., 2] += 0.05 * perlin(P * np.array([0.5, 0.5, 0]), 504)
        return Q

    def color(P, N, d):
        rad, a = polar(P)
        q = P * np.array([1, 1, 0])
        rn, n = rad / r + 0.02 * fbm(q * 1.6, 3, 505), fbm(q * 1.4, 3, 506)
        c = mix(lin(226, 236, 178), lin(206, 224, 146), smooth(-0.2, 0.5, n))
        core = smooth(0.64, 0.56, rn)
        lobe = np.abs(np.cos(1.5 * (a + 0.3))) * smooth(0.02, 0.36, rn)  # üç toxum kamerası
        c = mix(c, mix(lin(232, 238, 196), lin(190, 212, 128), smooth(0.25, 0.7, lobe)), core)
        # toxumlar kənara doğru uzanır
        phase = a * 24 / TAU
        cell = np.floor(phase)
        off = np.modf(np.abs(np.sin(cell * 12.9898) * 43758.5453))[0]
        s = np.hypot((phase - cell - 0.5) * TAU / 24 * rad / 0.095, (rad - r * (0.36 + 0.12 * off)) / 0.21)
        seed = smooth(1.0, 0.75, s) * smooth(0.3, 0.5, lobe)
        c = mix(c, lin(250, 246, 214), 0.95 * seed)
        c = mix(c, lin(168, 188, 96), 0.7 * smooth(0.35, 0.0, np.abs(s - 1.1)) * smooth(0.3, 0.5, lobe))
        c = mix(c, lin(176, 206, 98), smooth(0.84, 0.95, rn))
        skin = smooth(0.945, 0.98, rad / r)
        return rgba(mix(c, mix(lin(44, 88, 26), lin(26, 58, 18), smooth(-0.3, 0.3, perlin(around(a) * 8, 507))), skin), 0.22)

    m = material("teze-xiyar", spec=0.5, coat=0.5, coat_rough=0.08, bumps=[(8, 0.06, 0.05)])
    return lathe("xiyar", pr, 420, m, None, color, warp)


def onion_rings(radii, white=False):
    m = material("sogan", spec=0.5, coat=0.4, coat_rough=0.1, bumps=[(6, 0.06, 0.05)])
    out = []
    for i, rr in enumerate(radii):
        def color(P, N, d, rr=rr):
            rad, a = polar(P)
            skin = smooth(rr * 0.92, rr * 0.99, rad) * smooth(0.97, 0.45, np.abs(N[..., 2]))
            streak = 0.5 + 0.5 * perlin(np.stack([a * 22, P[..., 2] * 0.6, a * 0], -1), 9)
            if white:
                c = mix(lin(252, 250, 240), lin(228, 234, 200), 0.6 * smooth(rr * 0.9, rr, rad))
                c = mix(c, lin(214, 222, 170), 0.55 * skin * streak)
            else:
                c = mix(lin(250, 238, 242), lin(214, 160, 196), 0.55 * smooth(rr * 0.88, rr, rad))
                c = mix(c, mix(lin(148, 36, 96), lin(104, 18, 66), streak), 0.94 * skin)
            return rgba(c, 0.24)

        o = ring(rr, 0.27, 0.44, m, color, seed=i + 2, wob=0.05)
        o.location = (0.05 * math.sin(i * 2.1), 0.05 * math.cos(i * 1.7), 0.02 * (i % 2))
        o.rotation_euler = (0, 0, i * 1.9)
        out.append(o)
    return burger.bake(out)


def tube(path, frame, section, mat, color):
    """Uzunsov tikə: kəsik (nu) yolun (nv) boyunca gedir. path: (nv,3), frame: iki istiqamət (nv,3), section: (nu,nv,2)"""
    A, B = frame
    P = path[None] + section[..., :1] * A[None] + section[..., 1:] * B[None]
    F = faces(*P.shape[:2], wrap_u=True)
    q = P.reshape(-1, 3)[F]
    out = np.einsum("ij,ij->i", np.cross(q[:, 1] - q[:, 0], q[:, 2] - q[:, 0]), q.mean(1) - path[np.minimum(F[:, 0] % P.shape[1], len(path) - 1)]).sum() > 0
    return mesh("tike", P, F if out else F[:, ::-1], color, mat)


def avocado():
    """Uzununa dilim: bir tərəfi çəyirdəyin yeri, o biri tərəfi tünd yaşıl kənar"""
    nu, nv, h = 160, 420, 0.62
    out = curve([(0, -4.3), (1.5, -4.05), (2.65, -3.0), (3.0, -1.5), (2.75, 0.1), (2.1, 1.7), (1.45, 3.0), (0.85, 3.9), (0, 4.3)], 600)
    t = np.linspace(-1, 1, nv)
    y = 4.28 * np.sin(t * math.pi / 2)
    far = np.interp(y, out[:, 1], out[:, 0])
    near = np.sqrt(np.maximum(1.62**2 - (y + 1.35) ** 2, 0) + 0.02) * smooth(4.2, 3.0, np.abs(y))
    far, near = far * np.sqrt(np.clip(1 - np.clip(1 - (1 - np.abs(t)) / 0.05, 0, 1) ** 2, 1e-5, 1)), np.minimum(near, far * 0.9)
    near = np.minimum(near, far * 0.9)
    mid, half = (far + near) / 2, (far - near) / 2
    ang = np.linspace(0, TAU, nu, endpoint=False)[:, None]
    sq = lambda s: np.sign(s) * np.abs(s) ** 0.42
    end = np.sqrt(np.clip(1 - np.clip(1 - half / 0.3, 0, 1) ** 2, 0.001, 1))
    u, w = sq(np.cos(ang)), sq(np.sin(ang))
    path = np.stack([mid - 1.4, y, 0.32 + 0.16 * (y / 4.3) ** 2], -1)
    X, Z = np.broadcast_to([1.0, 0, 0], (nv, 3)), np.broadcast_to([0, 0, 1.0], (nv, 3))
    sec = np.stack(np.broadcast_arrays(u * half, w * h / 2 * end), -1)
    depth = (1 - u) * half  # xarici kənardan məsafə
    q = np.stack(np.broadcast_arrays(u * half + mid, y[None], w * h), -1)
    n = fbm(q * np.array([1.1, 0.5, 1]), 4, 601)
    c = mix(lin(116, 146, 46), lin(186, 202, 86), smooth(0.03, 0.4, depth + 0.05 * n))
    c = mix(c, lin(232, 226, 138), smooth(0.35, 1.25, depth + 0.25 * n))
    c = mix(c, lin(246, 236, 164), 0.7 * smooth(1.0, 2.2, depth + 0.3 * n))
    c = mix(c, lin(200, 178, 92), 0.35 * smooth(-0.9, -1.0, u) * smooth(3.1, 2.4, np.abs(y + 1.35)))
    c = mix(c, lin(64, 88, 26), 0.8 * smooth(0.05, 0.0, depth) * smooth(0.15, 0.6, half))
    m = material("avokado", spec=0.45, coat=0.25, coat_rough=0.2, bumps=[(4, 0.08, 0.06), (14, 0.06, 0.03)])
    return tube(path, (X, Z), sec, m, rgba(c, 0.38))


def mushroom():
    return pizza.mushroom()[0]


# Pendir və əlavələr ---------------------------------------------------------

def melted():
    """Ərimiş çedar: kotletin üstünü örtür, kənardan enli axınlarla sallanır"""
    nu, nv = 1000, 280
    a = np.linspace(0, TAU, nu, endpoint=False)
    c1 = around(a)
    edge = 5.75 + 0.45 * perlin(c1 * 1.7, 701) + 0.12 * perlin(c1 * 5, 702)
    for deg, long, wide in [(-100, 1.35, 0.13), (-68, 0.8, 0.10), (-30, 1.2, 0.12), (18, 0.9, 0.14), (62, 1.4, 0.12), (105, 0.8, 0.12), (150, 1.25, 0.13), (-150, 1.0, 0.11)]:
        d = np.angle(np.exp(1j * (a - math.radians(deg))))
        edge = edge + long * np.exp(-np.abs(d / wide) ** 2)
    t = np.linspace(0.001, 1, nv) ** 0.8
    rr = edge[:, None] * t[None, :]
    x, y = rr * np.cos(a)[:, None], rr * np.sin(a)[:, None]
    dist, q = edge[:, None] - rr, np.stack([x, y, x * 0], -1)
    body = np.sqrt(np.clip(1 - (1 - np.clip(dist / 0.32, 0, 1)) ** 2, 0, 1))
    thick = 0.13 + 0.11 * smooth(6.3, 7.4, rr) + 0.05 * fbm(q * 0.7, 2, 705)
    m = material("erimis", spec=0.45, coat=0.35, coat_rough=0.18, bumps=[(1.6, 0.06, 0.1)])
    c = mix(lin(254, 178, 40), lin(240, 140, 18), 0.35 * smooth(-0.3, 0.6, fbm(q * 0.5, 3, 706)) + 0.4 * smooth(0.25, 0, dist))
    out = []
    for sign in (1, -1):
        P = burger.bend(x, y, 0.09 + (thick * body if sign > 0 else -0.09 * body) + 0.03 * fbm(q * 0.5, 2, 707), edge=5.5, rad=0.4, lean=0.05)
        F = faces(nu, nv, wrap_u=True)
        out.append(mesh("e", P, F if sign < 0 else F[:, ::-1], rgba(c, 0.28), m))
    return out


def bacon(seed=0):
    nu, nv, L = 180, 620, 12.6
    s = np.linspace(-L / 2, L / 2, nv)
    line = lambda f, k: fbm(np.stack([s * f, s * 0 + k, s * 0 + seed * 7], -1), 2, 800 + seed)
    z = 0.42 * np.sin(s * 1.75 + 1.6 * line(0.35, 1) + seed) * (0.75 + 0.5 * line(0.4, 2)) + 0.1 * line(0.9, 3)
    path = np.stack([s, 0.35 * line(0.22, 4) + 0.12 * np.sin(s * 0.5 + seed * 2), z], -1)
    t = np.gradient(path, axis=0)
    t /= np.linalg.norm(t, axis=1)[:, None]
    side = np.cross([0, 0, 1.0], t)
    side /= np.linalg.norm(side, axis=1)[:, None]
    up = np.cross(t, side)
    # zolaq uzununa bir az burulur
    roll = (0.30 * np.sin(s * 0.9 + seed * 3) + 0.25 * line(0.5, 5))[:, None]
    side, up = side * np.cos(roll) + up * np.sin(roll), up * np.cos(roll) - side * np.sin(roll)
    end = np.sqrt(np.clip(1 - np.clip(1 - (L / 2 - np.abs(s)) / 0.35, 0, 1) ** 2, 0.002, 1))
    half = (1.32 + 0.16 * line(0.5, 6) + 0.07 * line(2.2, 7)) * (0.55 + 0.45 * end)
    ang = np.linspace(0, TAU, nu, endpoint=False)[:, None]
    sq = lambda v, p: np.sign(v) * np.abs(v) ** p
    u, w = sq(np.cos(ang), 0.7), sq(np.sin(ang), 0.35)
    q = np.stack(np.broadcast_arrays(s[None] * 0.22, u * 1.35, np.sign(w) * 0.12 + seed * 5), -1)
    band = u * 5.2 + 2.4 * fbm(q, 3, 810 + seed) + seed * 1.3
    fat = smooth(0.15, 0.62, np.sin(band) + 0.35 * fbm(q * np.array([6, 2, 1]), 3, 820))
    grain = fbm(np.stack(np.broadcast_arrays(s[None] * 0.9, u * 7, w * 0.3 + seed), -1), 4, 830)
    fine = fbm(np.stack(np.broadcast_arrays(s[None] * 3.2, u * 5, w * 0.3 + seed), -1), 3, 831)
    thick = (0.10 + 0.045 * fat + 0.03 * grain + 0.025 * fine) * end
    cup = 0.16 * (u**2) * np.sin(s * 0.8 + seed)[None]
    sec = np.stack(np.broadcast_arrays(u * half, w * thick + cup), -1)
    meat = mix(lin(168, 52, 28), lin(104, 24, 14), smooth(-0.3, 0.5, grain))
    c = mix(meat, mix(lin(246, 204, 150), lin(222, 150, 84), smooth(-0.2, 0.5, fine)), fat)
    c = mix(c, lin(82, 26, 12), 0.75 * smooth(0.80, 1.0, np.abs(u) + 0.18 * fine))
    c = mix(c, lin(96, 34, 14), 0.45 * smooth(0.1, 0.6, fbm(q * np.array([3, 1, 1]), 3, 840)))
    m = material("bekon", spec=0.5, coat=0.45, coat_rough=0.14, bumps=[(7, 0.2, 0.05), (18, 0.15, 0.03)])
    return tube(path + [0, 0, 0.62], (side, up), sec, m, rgba(c, 0.32))


def crisp_mat():
    return material("qizardilmis-sogan", spec=0.45, coat=0.15, coat_rough=0.25, bumps=[(12, 0.35, 0.04)])


def crisp(i, m):
    """Un örtüklü, qıvrılmış soğan teli"""
    r, nu, nv = rng(900 + i), 60, 260
    t = np.linspace(-1, 1, nv)
    R0, span = r.uniform(0.6, 1.15), r.uniform(1.2, 2.3)
    a = t * span
    wob = lambda f, k: fbm(np.stack([t * f, t * 0 + k, t * 0 + i * 3], -1), 2, 910)
    path = np.stack([(R0 + 0.22 * wob(2, 1)) * np.cos(a), (R0 + 0.22 * wob(2, 2)) * np.sin(a), 0.30 * wob(1.6, 3)], -1)
    d = np.gradient(path, axis=0)
    d /= np.linalg.norm(d, axis=1)[:, None]
    side = np.cross([0, 0, 1.0], d)
    side /= np.linalg.norm(side, axis=1)[:, None]
    up = np.cross(d, side)
    ang = np.linspace(0, TAU, nu, endpoint=False)[:, None]
    P0 = np.stack(np.broadcast_arrays(np.cos(ang) * 0.8, np.sin(ang) * 0.8, t[None] * R0 * span * 2.2 + i * 9), -1)
    lump, fine = fbm(P0 * 1.3, 3, 920), fbm(P0 * 4, 3, 921)
    end = np.sqrt(np.clip(1 - np.clip(1 - (1 - np.abs(t)) / 0.09, 0, 1) ** 2, 0.002, 1))
    rad = (0.19 + 0.09 * lump + 0.03 * fine) * end
    sec = np.stack([rad * np.cos(ang), rad * np.sin(ang) * 1.5], -1)
    c = mix(lin(178, 100, 34), lin(232, 164, 78), smooth(-0.35, 0.25, lump + 0.4 * fine))
    c = mix(c, lin(244, 196, 118), 0.75 * smooth(0.15, 0.55, lump + 0.5 * fine))
    c = mix(c, lin(112, 50, 16), 0.3 * smooth(0.2, 0.6, fbm(P0 * 0.8, 2, 922)))
    return tube(path, (side, up), sec, m, rgba(c, 0.5))


def crispy_onions(n=70):
    """Bir qat: altı fərqli telin surətləri. Hamısı eyni teksturanı işlədir"""
    m, r = crisp_mat(), rng(31)
    ms = [crisp(i, m) for i in range(6)]
    out, spots = [], []
    for i in range(n):
        for _ in range(200):
            d, a = 4.55 * math.sqrt(r.random()), r.random() * TAU
            p = np.array([d * math.cos(a), d * math.sin(a)])
            if all(np.linalg.norm(p - q) > 0.62 for q in spots[-40:]):
                break
        spots.append(p)
        z = 0.24 + 0.62 * (i / n) * (1 - 0.5 * (d / 4.6) ** 2)
        out.append(copy(ms[i % 6], (*p, z), (r.normal(0, 0.24), r.normal(0, 0.24), r.random() * TAU), r.uniform(0.85, 1.1)))
    for o in ms:
        bpy.data.objects.remove(o)
    return burger.bake(out)


def egg():
    """Qayğanaq: qeyri-bərabər ağ, qabarıq sarı, xırtıldayan kənar"""
    nu, nv, r0 = 1000, 340, 1.75
    a = np.linspace(0, TAU, nu, endpoint=False)
    c1 = around(a)
    edge = (5.15 + 0.85 * perlin(c1 * 1.25, 1001) + 0.30 * perlin(c1 * 3.2, 1002) + 0.08 * perlin(c1 * 11, 1003))[:, None]
    t = np.linspace(0.001, 1, nv)[None, :]
    rr = edge * t
    x, y = rr * np.cos(a)[:, None], rr * np.sin(a)[:, None]
    q, dist = np.stack([x, y, x * 0], -1), edge - rr
    body = np.sqrt(np.clip(1 - (1 - np.clip(dist / 0.28, 0, 1)) ** 2, 0, 1))
    f1, _, cid = worley(q * 1.35, 1004)
    bubble = smooth(0.34, 0.05, f1) * (cid > 0.6) * smooth(2.4, 3.2, rr) * smooth(0.1, 0.5, dist)
    white = 0.17 + 0.20 * smooth(3.6, 1.8, rr) + 0.05 * fbm(q * 0.8, 3, 1005) + 0.10 * bubble
    ry = rr * (1 + 0.03 * perlin(q * 0.6, 1006)) / r0
    yolk = 0.30 + 1.05 * np.sqrt(np.clip(1 - ry**2, 0, 1)) ** 0.92
    inside = smooth(1.015, 0.985, ry)
    lift = 0.16 * smooth(1.1, 0.0, dist) * (0.4 + perlin(np.stack([x, y, x * 0], -1) * 0.7, 1007))
    top = np.maximum(white, yolk * (ry < 1)) * body + 0.05
    crust = smooth(0.75, 0.05, dist + 0.35 * fbm(q * 1.6, 3, 1008))
    c = mix(lin(253, 251, 244), lin(240, 234, 216), smooth(-0.1, 0.6, fbm(q * 0.9, 3, 1009)))
    c = mix(c, lin(226, 176, 104), 0.75 * crust)
    c = mix(c, lin(150, 84, 32), 0.75 * smooth(0.28, 0.02, dist + 0.22 * fbm(q * 2.8, 3, 1010)))
    c = mix(c, mix(lin(253, 172, 20), lin(240, 122, 6), smooth(0.45, 1.0, ry)), inside)
    m = material("yumurta", spec=0.5, coat=0.5, coat_rough=0.1, bumps=[(2.5, 0.06, 0.1)])
    out = []
    for sign in (1, -1):
        P = np.stack([x, y, (top if sign > 0 else 0.05 - 0.05 * body) + lift], -1)
        F = faces(nu, nv, wrap_u=True)
        cc = c if sign > 0 else mix(c, lin(234, 196, 132), 0.5)
        out.append(mesh("y", P, F if sign < 0 else F[:, ::-1], np.concatenate([cc, 0.32 - 0.16 * inside[..., None]], -1), m))
    return out


# Souslar --------------------------------------------------------------------

SAUCES = {
    # rəng, dərin rəng, hamarlıq, xırda dənələr: [(rəng, pay)]
    "ketcup": (*burger.SAUCES["ketcup"], []),
    "mayonez": (*burger.SAUCES["mayonez"], []),
    "burger-sousu": (lin(242, 172, 114), lin(224, 134, 78), 0.28, [(lin(134, 148, 54), 0.16), (lin(186, 52, 28), 0.30)]),
    "barbeku": (*burger.SAUCES["barbekyu"], [(lin(28, 10, 6), 0.12)]),
    "pendir-sousu": (lin(252, 184, 58), lin(240, 150, 30), 0.26, []),
    "aci-sous": (lin(206, 40, 10), lin(154, 20, 4), 0.2, [(lin(244, 190, 92), 0.14), (lin(112, 10, 4), 0.32)]),
}


def sauce(kind):
    base, deep, rough, specks = SAUCES[kind]
    burger.SAUCES[kind] = (base, deep, rough)
    obs = burger.sauce(kind)
    for o in obs:
        if not specks:
            break
        V = model.points(o).reshape(-1, 3)
        col = o.data.color_attributes["Col"].data
        C = np.empty(len(V) * 4, np.float32)
        col.foreach_get("color", C)
        C = C.reshape(-1, 4)
        f1, _, cid = worley(V * 2.6, 1101)
        dot, prev = smooth(0.24, 0.16, f1), 0.0
        for tone, upto in specks:
            C[:, :3] = mix(C[:, :3], tone, 0.85 * dot * ((cid >= prev) & (cid < upto)))
            prev = upto
        col.foreach_set("color", C.astype(np.float32).ravel())
    return obs


def drop(kind):
    """Uçan sous damcısı: bir ucu bir az uzanıb"""
    base, deep, rough, _ = SAUCES[kind]
    t = np.linspace(0.001, math.pi - 0.001, 90)
    pr = np.stack([np.sin(t), -np.cos(t)], 1)

    def warp(P):
        z = P[..., 2]
        Q = P * (1 + 0.10 * perlin(P * 0.9 + len(kind), 1201))[..., None]
        Q[..., :2] *= (1 - 0.42 * smooth(-0.1, 1.0, z))[..., None]
        Q[..., 2] = np.where(z > 0, z * 1.5, z)
        Q[..., 0] += 0.14 * np.maximum(z, 0) ** 2
        return Q * 0.36

    m = material(f"damci-{kind}", spec=0.5, coat=0.6, coat_rough=0.06)
    return lathe("damci", pr, 120, m, None, lambda P, N, d: rgba(np.broadcast_to(base * 0.85 + deep * 0.15, P.shape), rough), warp)


# Uçuşan xırda parçalar ------------------------------------------------------

def blob(size, power, lump, seed, mat, color, shape=None, bend=0.0, freq=1.0, seg=160, n=90):
    """Kürə ilə kub arasında tikə. power: 2 kürə, 14 demək olar kub"""
    t = np.linspace(0.001, math.pi - 0.001, n)

    def warp(P):
        Q = P / (np.abs(P) ** power).sum(-1, keepdims=True) ** (1 / power)
        Q = Q * (1 + lump * fbm(P * freq * 1.3 + seed * 7, 3, seed + 1300))[..., None] * np.asarray(size)
        Q[..., 2] += bend * Q[..., 0] ** 2
        return Q

    return lathe("tike", np.stack([np.sin(t), -np.cos(t)], 1), seg, mat, shape, color, warp)


def cheese_bit():
    m = material("pendir-tike", spec=0.45, coat=0.12, coat_rough=0.3, bumps=[(3, 0.06, 0.05)])
    tone = lambda P, N, d: rgba(mix(lin(252, 176, 38), lin(238, 142, 20), 0.5 * smooth(-0.3, 0.6, fbm(P * 1.5, 3, 9))), 0.36)
    return blob((0.95, 0.8, 0.12), 9, 0.10, 3, m, tone, bend=0.16)


def crumb(i):
    m = material("qirinti", spec=0.5, coat=0.1, coat_rough=0.3, bumps=[(14, 0.4, 0.04)])

    def shape(P, N):
        f1, f2, cid = worley(P * 4.2 + i * 5, 1401)
        return 0.07 * smooth(0, 0.45, f2 - f1) * (0.4 + cid) + 0.03 * fbm(P * 8, 2, 1402) - 0.05

    def color(P, N, d):
        c = mix(lin(158, 78, 22), lin(226, 146, 54), smooth(-0.05, 0.02, d))
        c = mix(c, lin(246, 194, 110), 0.65 * smooth(0.0, 0.05, d))
        return rgba(mix(c, lin(186, 96, 30), 0.35 * smooth(0, 0.6, fbm(P * 2, 3, 60))), 0.5)

    size = [(0.55, 0.40, 0.26), (0.38, 0.34, 0.30), (0.62, 0.26, 0.20)][i]
    return blob(size, 2.6, 0.5, i + 1, m, color, shape, bend=[0.2, 0, -0.35][i])


def salt():
    return blob((0.07, 0.066, 0.06), 14, 0.03, 2, material("duz", spec=0.5, coat=0.3, coat_rough=0.1), lambda P, N, d: rgba(np.broadcast_to(lin(250, 250, 248), P.shape), 0.3), seg=40, n=30)


def pepper():
    def color(P, N, d):
        n = fbm(P * 14, 3, 1501)
        return rgba(mix(mix(lin(44, 32, 24), lin(92, 68, 46), smooth(-0.2, 0.3, n)), lin(168, 142, 104), 0.7 * smooth(0.25, 0.5, n)), 0.65)

    return blob((0.13, 0.10, 0.075), 4, 0.8, 4, material("istiot", spec=0.4, bumps=[(40, 0.4, 0.01)]), color, freq=1.6)


# ad: (qrup, düzəldən, model.convert parametrləri[, qatın hündürlüyü])
SMALL = dict(centre=True, ext=0.05)
PATTY = dict(u=96, v=44, px=1536, ext=0.24)
SAUCE = dict(u=150, v=22, px=512, ext=0.06)
MODELS = {
    "ust-corek-kuncutlu": ("corek", lambda: burger.crown(), dict(u=96, v=36, px=1280, minor=(7, 5)), 3.35),
    "ust-corek-kuncutsuz": ("corek", lambda: burger.crown("sade"), dict(u=96, v=36, px=1280), 3.35),
    "alt-corek": ("corek", lambda: burger.heel(), dict(u=96, v=34, px=1280, under=0.8), 1.9),
    "ust-corek-tund": ("corek", lambda: burger.crown("tund"), dict(u=96, v=36, px=1280, minor=(7, 5)), 3.35),
    "alt-corek-tund": ("corek", lambda: burger.heel("tund"), dict(u=96, v=34, px=1280, under=0.8), 1.9),
    "ust-corek-brioche": ("corek", lambda: bun("brioche", True), dict(u=96, v=36, px=1280), 3.75),
    "alt-corek-brioche": ("corek", lambda: bun("brioche", False), dict(u=96, v=34, px=1280, under=0.8), 1.88),
    "ust-corek-kartof": ("corek", lambda: bun("kartof", True), dict(u=96, v=36, px=1280), 3.0),
    "alt-corek-kartof": ("corek", lambda: bun("kartof", False), dict(u=96, v=34, px=1280, under=0.8), 1.88),
    "kuncut": ("parca", lambda: burger.seed_mesh("ag"), dict(u=14, v=9, px=128, centre=True, ext=0.01, uv="strip")),
    "mal-kotlet": ("iclik", burger.beef, dict(PATTY, light=(1.35, 1.4, 1.25)), 1.15),
    "toyuq-xirtildayan": ("iclik", burger.chicken, dict(PATTY, ext=0.3, light=(1.55, 2.0, 1.7)), 1.5),
    "toyuq-qril": ("iclik", grilled, PATTY, 1.35),
    "baliq": ("iclik", fish, dict(PATTY, ext=0.18, light=(1.35, 1.5, 1.4)), 1.5),
    "vegetarian": ("iclik", veggie, dict(PATTY, ext=0.2), 1.28),
    "kahi": ("terevez", leaf, dict(u=230, v=26, px=1280, ext=0.10, reach=0.3, two_sided=True), 0.4),
    "pomidor": ("terevez", lambda: burger.tomato_slice(), dict(u=64, v=20, px=1024, under=1), 0.55),
    "tursu-xiyar": ("terevez", lambda: burger.pickle_slice(3), dict(u=88, v=46, px=1024, under=1, ext=0.08), 0.42),
    "teze-xiyar": ("terevez", cucumber, dict(u=56, v=18, px=1024, under=1), 0.34),
    "qirmizi-sogan-halqasi": ("terevez", lambda: onion_rings([2.6]), dict(u=72, v=14, px=1024), 0.44),
    "qirmizi-sogan-halqalari": ("terevez", lambda: onion_rings([2.75, 2.2, 1.65, 1.1]), dict(u=64, v=14, minor=(48, 12), px=1024), 0.44),
    "ag-sogan-halqasi": ("terevez", lambda: onion_rings([2.6], True), dict(u=72, v=14, px=1024), 0.44),
    "ag-sogan-halqalari": ("terevez", lambda: onion_rings([2.75, 2.2, 1.65, 1.1], True), dict(u=64, v=14, minor=(48, 12), px=1024), 0.44),
    "jalapeno": ("terevez", lambda: burger.jalapeno_ring(2), dict(u=48, v=14, minor=(10, 7), px=768, ext=0.04), 0.36),
    "avokado": ("terevez", avocado, dict(u=22, v=56, px=1024, uv="strip"), 0.6),
    "gobelek": ("terevez", mushroom, dict(u=72, v=14, px=768, ext=0.06, size=1.75), 0.55),
    "cedar": ("elave", lambda: burger.cheese("cedar", turn=45), dict(u=34, v=34, px=512, ext=0.08), 0.2),
    "cedar-erimis": ("elave", melted, dict(u=120, v=24, px=512, ext=0.08), 0.24),
    "bekon": ("elave", lambda: bacon(0), dict(u=26, v=110, px=1536, uv="strip", ext=0.06), 0.5),
    "bekon-2": ("elave", lambda: bacon(1), dict(u=26, v=110, px=1536, uv="strip", ext=0.06), 0.5),
    "qizardilmis-sogan": ("elave", crispy_onions, dict(u=8, v=16, px=768, uv="strip", ext=0.06), 0.7),
    "yumurta": ("elave", egg, dict(u=96, v=40, px=1280, ext=0.10), 0.45),
    **{k: ("sous", lambda k=k: sauce(k), SAUCE, 0.18) for k in SAUCES},
    **{f"damci-{k}": ("parca", lambda k=k: drop(k), dict(u=30, v=18, centre=True, flat=True)) for k in SAUCES},
    "kahi-parcasi": ("parca", lambda: leaf(1.7, 1, 7, 1.0), dict(SMALL, u=90, v=14, px=512, reach=0.2, two_sided=True)),
    "kahi-parcasi-2": ("parca", lambda: leaf(1.25, 5, 6, 1.0), dict(SMALL, u=80, v=12, px=512, reach=0.2, two_sided=True)),
    "pendir-parcasi": ("parca", cheese_bit, dict(SMALL, u=36, v=18, px=256)),
    "qizardilmis-sogan-parcasi": ("parca", lambda: crisp(2, crisp_mat()), dict(SMALL, u=12, v=30, px=512, uv="strip")),
    **{f"toyuq-qirintisi-{i + 1}": ("parca", lambda i=i: crumb(i), dict(SMALL, u=34, v=20, px=384, under=1, ext=0.08)) for i in range(3)},
    "duz": ("parca", salt, dict(u=12, v=8, centre=True, flat=True)),
    "istiot": ("parca", pepper, dict(u=14, v=9, px=128, centre=True, ext=0.02, under=1)),
}

if __name__ == "__main__":
    args = sys.argv[sys.argv.index("--") + 1:]
    tmp = args[0]
    os.makedirs(tmp, exist_ok=True)
    os.makedirs(OUT, exist_ok=True)
    for name in args[1:] or MODELS:
        group, make, opts, *lift = MODELS[name]
        t = time.time()
        reset(16)
        ob = model.convert(name, make(), tmp, **opts)
        info = model.export(ob, os.path.join(OUT, name + ".glb"))
        model.note(tmp, name, {"qrup": group, **({"qaldirma": lift[0]} if lift else {}), **info})
        print("MODEL", name, info, round(time.time() - t, 1), flush=True)
    model.collect(tmp, os.path.join(OUT, "siyahi.json"), list(MODELS))
