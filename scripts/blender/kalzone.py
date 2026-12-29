"""Kalzone: açıq xəmir, qatlanma kadrları və bağlı görünüş. Kamera və işıq pizza_render.py-dəki ilə eynidir, içlik kimi pizza qatları işlənir.
blender -b --factory-startup -P scripts/blender/kalzone.py -- ÇIXIŞ_QOVLUĞU [acq|alt|bagli|kadr:0-5 ...], sonra node scripts/kalzone.mjs ÇIXIŞ_QOVLUĞU
acq: bütöv açıq xəmir. alt: onun yalnız ön yarısı, qatlananda içliyin altında qalır. kadr: arxa yarının qatlanması."""
import os
import sys
import time
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from baza import *

R = 14.6      # xəmirin radiusu, sm
FRAMES = 18
BOARD = -0.06  # taxtanın üstü
TEETH = 46    # kənarın çəngəllə sıxılmış yerləri
NX, NU = 1100, 300


def thick(r):
    """Kənarı bir az qalın və yumru, ortası pizzanın xəmiri qədər"""
    t = 0.66 + 0.34 * smooth(R - 2.6, R - 1.1, r)
    return t * np.sqrt(np.clip(1 - np.clip((r - (R - 0.55)) / 0.55, 0, 1) ** 2, 0.0009, 1))


def edge_noise(x, s):
    a = np.arctan2(s, x)
    c = np.stack([np.cos(a), np.sin(a), a * 0], -1)
    return 1 + smooth(5, R, np.hypot(x, s)) * (0.012 * perlin(c * 1.7, 2) + 0.007 * perlin(c * 5, 3))


def dough_material():
    return material("kalzone", sss=0.12, sss_scale=0.3, sss_radius=(1, 0.6, 0.3), spec=0.35, coat=0.06, coat_rough=0.4, bumps=[(3, 0.12, 0.12), (14, 0.22, 0.04)])


def pale(x, s, r):
    """İçəri üz: açıq xəmir, kənarı bir az qızarıb"""
    q = np.stack([x, s, x * 0], -1)
    n = fbm(q * 0.6, 4, 21)
    c = mix(lin(246, 222, 174), lin(236, 196, 134), 0.45 + 0.5 * n)
    c = mix(c, lin(214, 150, 82), 0.65 * smooth(R - 2.8, R - 0.5, r + 0.6 * n))
    return mix(c, lin(178, 108, 50), 0.35 * smooth(0.3, 0.8, fbm(q * 1.1, 4, 31)) * smooth(R - 5, R - 1, r))


def golden(x, s, r, h):
    """Çöl üz: sobada qızarmış, qabarıq yerləri tünd"""
    q = np.stack([x, s, x * 0 + 7], -1)
    n = fbm(q * 0.5, 4, 51)
    c = mix(lin(238, 196, 130), lin(216, 152, 82), 0.5 + 0.7 * n)
    c = mix(c, lin(190, 116, 52), 0.6 * smooth(0.35, 1.0, h + 0.45 * n))
    f1, _, cid = worley(q * 0.75, 9)
    c = mix(c, lin(146, 80, 34), 0.55 * smooth(0.5, 0.1, f1) * (cid > 0.66))
    c = mix(c, lin(250, 230, 190), 0.3 * smooth(0.1, 0.7, fbm(q * 2.2, 3, 34)))
    return mix(c, lin(176, 104, 46), 0.4 * smooth(R - 1.0, R, r))


def shell(name, top, bottom, ct, cb):
    """Üst və alt səth bir torda, kənarda birləşir"""
    P = np.concatenate([top, bottom[:, ::-1]], 1)
    C = np.concatenate([ct, cb[:, ::-1]], 1)
    C = np.concatenate([C, np.full(C.shape[:2] + (1,), 0.55)], -1)
    return mesh(name, P, faces(*P.shape[:2]), C, dough_material())


def grid():
    """x və bükülmə xəttindən məsafə (s ≥ 0)"""
    v = np.linspace(0.012, math.pi - 0.012, NX)[:, None]
    u = np.linspace(0, 1, NU)[None, :]
    u = np.sin(u * math.pi / 2)  # kənarda sıx
    x = np.broadcast_to(-R * np.cos(v), (NX, NU))
    S = np.sqrt(R * R - x * x)
    return x, u * S, S, np.broadcast_to(u, (NX, NU))


def teeth(x, s, r):
    a = np.arctan2(s, x)
    return (0.5 + 0.5 * np.cos(a * TEETH * 2)) ** 1.6 * smooth(R - 1.75, R - 1.35, r)


def base(crimp=0.0, whole=False):
    """Ön yarı, taxtanın üstündə. Bükülmə xəttindən 0.7 sm arxaya keçir ki, iki yarının arasında xətt görünməsin. whole: açıq xəmirin hamısı."""
    x, s, S, _ = grid()
    if whole:
        s = S * np.sin(np.linspace(-math.pi / 2, math.pi / 2, NU))[None, :]
    else:
        s = s - 0.7 * (1 - s / np.maximum(S, 1e-6)) * np.minimum(1, S / 3)
    r = np.hypot(x, s)
    k = edge_noise(x, -s)
    t = thick(r) * (1 - 0.25 * crimp * smooth(R - 2, R - 1.2, r)) - 0.1 * crimp * teeth(x, s, r) * smooth(0, 0.3, R - r)
    q = np.stack([x, -s, x * 0], -1)
    z = t + 0.05 * fbm(q * 0.9, 3, 7) * smooth(0, 0.4, R - r)
    top = np.stack([x * k, -s * k, z], -1)
    bot = np.stack([x * k, -s * k, x * 0 + 0.0 + 0.3 * smooth(R - 0.7, R, r)], -1)
    bot[..., 2] = np.minimum(bot[..., 2], z)
    return shell("alt", top, bot, pale(x, -s, r), pale(x, -s, r))


def flap(p):
    """Arxa yarı. p: 0 açıq, 1 ön yarının üstündə, kənarı sıxılıb"""
    turn = min(1.0, p / 0.86)           # qatlanma, qalanı kənarın sıxılmasıdır
    crimp = float(smooth(0.86, 1.0, p))
    th = max(1e-4, turn * math.pi)
    x, s, S, u = grid()
    r = np.hypot(x, s)
    far = (S / R) ** 0.8
    c = 1.9 * far + 1e-3                # bükülən yerin uzunluğu
    q = np.stack([x, s, x * 0], -1)
    sl = s * (1 + c * turn / np.maximum(S, 0.3))
    phi = th * np.minimum(1, sl / c)
    rest = np.maximum(0, sl - c)
    y = c / th * np.sin(phi) + rest * math.cos(th)
    z = 0.33 + c / th * (1 - np.cos(phi)) + rest * math.sin(th)
    # çöl tərəfə qabarma: içlik xəmiri qaldırır
    f = np.clip(1 - np.abs(2 * u ** 0.85 - 1) ** 2.6, 0, 1) ** 0.7
    lumps = 0.26 * fbm(q * 0.33, 3, 61) + 0.06 * fbm(q * 0.9, 3, 62)
    puff = turn ** 1.5 * (1.55 * far * f + lumps * f)
    low = 0.33 + 2 * c / math.pi        # qabarma olmasa, qatlanmış yarının hündürlüyü
    seat = (0.98 + 0.36 - 0.52 * crimp) * np.minimum(1, S / 1.5)  # kənar ön yarının kənarında oturur
    puff = puff + turn ** 3 * (seat - low) * smooth(0.55, 0.93, r / R) * smooth(0.0, 0.5, u)
    puff = puff - (1 - turn) * (thick(r) / 2 - 0.33)
    out = np.stack([x * 0, np.sin(phi), -np.cos(phi)], -1)
    # qatlananda kənar bir anda yox, bir az geridən gəlir: xəmir yumşaqdır
    sag = 1.5 * math.sin(turn * math.pi) * (s / R) ** 2
    M = np.stack([x, y, z], -1) + out * (puff + sag)[..., None]
    k = edge_noise(x, s) * (1 - turn) + edge_noise(x, -s) * turn
    M[..., 0] *= k
    M[..., 1] *= k
    N = np.cross(np.gradient(M, axis=0), np.gradient(M, axis=1))
    N /= np.maximum(np.linalg.norm(N, axis=-1, keepdims=True), 1e-9)
    N = np.where((N * out).sum(-1, keepdims=True) < 0, -N, N)
    t = thick(r) * (1 - 0.3 * crimp * smooth(R - 2, R - 1.2, r))
    dent = 0.3 * crimp * teeth(x, s, r) * smooth(0, 0.25, R - r)
    skin = 0.05 * fbm(q * 1.2, 4, 7) * smooth(0, 0.4, R - r)
    outer = M + N * (t / 2 + skin - dent)[..., None]
    inner = M - N * (t / 2)[..., None]
    for P in (outer, inner):            # heç nə taxtadan aşağı düşmür
        P[..., 2] = np.maximum(P[..., 2], 0.0)
    o = shell("ust", inner, outer, pale(x, s, r), golden(x, s, r, f * far))
    return o


def filler():
    """İçliyin yerinə: qapağın kölgəsi bunun üstünə düşür"""
    a, d = np.meshgrid(np.linspace(math.pi, TAU, 120), np.linspace(0, 1, 60), indexing="ij")
    x, y = d * 12.2 * np.cos(a), d * 12.2 * np.sin(a) - 0.6
    o = mesh("iclik", np.stack([x, y, 0.72 + 0.55 * np.sqrt(1 - d**2) * smooth(-0.6, -2.5, y)], -1), faces(120, 60), np.broadcast_to(lin(220, 150, 90), x.shape + (3,)), plain("iclik", lin(220, 150, 90)))
    o.is_shadow_catcher = True
    return o


def scene(samples):
    s = reset(samples)
    s.render.use_persistent_data = True
    light((-70, 50, 95), (0, 0, 0), (80, 80), 5.2, (1, 0.97, 0.92))
    light((90, -30, 60), (0, 0, 0), (70, 80), 1.6, (1, 0.98, 0.96))
    light((-20, -120, 50), (0, 0, 0), (100, 50), 1.8)
    camera(31, (0, 0, 0.6), dist=105, lens=100)
    bpy.ops.mesh.primitive_plane_add(size=300, location=(0, 0, BOARD))
    b = bpy.context.object
    b.data.materials.append(plain("taxta", lin(140, 88, 52)))
    b.is_shadow_catcher = True


args = sys.argv[sys.argv.index("--") + 1:]
out = args[0]
for job in args[1:] or ["acq", "alt", "bagli", f"kadr:0-{FRAMES - 1}"]:
    t = time.time()
    if job.startswith("kadr:"):
        a, b = map(int, job[5:].split("-"))
        scene(48)
        bpy.context.scene.camera.data.shift_y = 48 / 672  # kadr yuxarıya doğru hündürdür: qalxan qapaq kəsilməsin (scripts/kalzone.mjs, TALL)
        base().is_shadow_catcher = True
        filler()
        for i in range(a, b + 1):
            o = flap(i / (FRAMES - 1))
            shoot(os.path.join(out, "kadr", f"{i:02d}.png"), 672, 544)
            bpy.data.objects.remove(o)
            print("RENDER kadr", i, round(time.time() - t, 1), flush=True)
        continue
    scene(96)
    if job == "bagli":
        base(1.0)
        flap(1.0)
    else:
        base(whole=job == "acq")
    shoot(os.path.join(out, f"{job}.png"), 1200, 800)
    print("RENDER", job, round(time.time() - t, 1), flush=True)
