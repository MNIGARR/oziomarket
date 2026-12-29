"""Yeməklərin altındakı pizza taxtası və açıq stol: pizza_render.py və doner_render.py işlədir."""
from baza import *

THICK = 1.3  # taxtanın qalınlığı, sm


def serving(TOP, R=17.1, at=(0, 0), turn=38):
    """Pizza taxtası: yuvarlaq, sapı arxa sağ küncə baxır. TOP: üst səthinin hündürlüyü, at: mərkəzi. Ölçü sm."""
    W, L, e = 2.5, R + 11.9, 0.32
    # Kontur: dairə və sap yumşaq birləşir, hər istiqamətdə kənar ikiyə bölmə ilə tapılır
    a = np.linspace(-math.pi, math.pi, 24000, endpoint=False)
    lo, hi = np.full(a.shape, 5.0), np.full(a.shape, 40.0)
    for _ in range(40):
        r = (lo + hi) / 2
        x, y = r * np.cos(a), r * np.sin(a)
        grip = np.hypot(x - np.clip(x, 0, L - W), y) - W
        h = np.clip(0.5 + 0.5 * (grip - (r - R)) / 3.0, 0, 1)
        out_ = grip * (1 - h) + (r - R) * h - 3.0 * h * (1 - h) > 0
        lo, hi = np.where(out_, lo, r), np.where(out_, r, hi)
    o = np.stack([lo * np.cos(a), lo * np.sin(a)], 1)
    o = resample(np.vstack([o, o[:1]]), 3601)[:-1]
    t = np.roll(o, -1, 0) - np.roll(o, 1, 0)
    n = np.stack([t[:, 1], -t[:, 0]], 1) / np.linalg.norm(t, axis=1)[:, None]
    # Ortadan kənara, yuvarlaq tinlər, yan üz: (içəri məsafə, hündürlük)
    q = np.linspace(0, math.pi / 2, 9)
    rim = [(e * (1 - math.sin(k)), TOP - e * (1 - math.cos(k))) for k in q] + [(0, TOP - z) for z in np.linspace(e, THICK - e, 24)[1:]] + [(e * (1 - math.cos(k)), TOP - THICK + e * (1 - math.sin(k))) for k in q[1:]]
    flat_ = np.linspace(0.0005, 1, 620)[:-1]
    P = np.concatenate([
        np.concatenate([(o - n * e)[:, None] * flat_[None, :, None], np.full((len(o), len(flat_), 1), TOP)], -1),
        np.stack([np.concatenate([o - n * d, np.full((len(o), 1), z)], 1) for d, z in rim], 1),
    ], 1)
    # Ağac: yapışdırılmış enli zolaqlar, lifləri sap boyunca. Rəng həcmdəndir ki, yan üzdə də davam etsin.
    u, v, z = P[..., 0], P[..., 1] + 0.05 * P[..., 2], P[..., 2]
    cuts = np.array([-13.2, -8.1, -3.4, 2.9, 7.6, 12.4])
    lath = np.searchsorted(cuts, v).astype(float)
    seam = np.abs(v[..., None] - cuts).min(-1)
    warp = fbm(np.stack([u * 0.05 + lath * 11, v * 0.2, lath * 3.7 + z * 0.1], -1), 4, 5)
    line = (0.5 + 0.5 * np.sin(((v + lath * 5.3) * 0.62 + z * 0.25 + warp * 3.2) * TAU)) ** 3
    fiber = fbm(np.stack([u * 0.45, v * 9, z * 5 + lath], -1), 3, 9)
    pores = smooth(0.3, 0.6, perlin(np.stack([u * 0.9, v * 15, z * 8 + lath * 2], -1), 21))
    tone = fbm(np.stack([u * 0.04, v * 0.12, lath * 5.0], -1), 2, 31) + 0.5 * np.sin(lath * 2.4)
    c = mix(lin(172, 112, 66), lin(126, 76, 42), 0.5 + 0.55 * tone)
    c = mix(c, lin(96, 55, 30), 0.5 * line)
    c = c * (1 + 0.18 * fiber[..., None])
    c = mix(c, lin(70, 40, 23), 0.4 * pores)
    c = mix(c, lin(52, 29, 17), 0.6 * smooth(0.07, 0.02, seam))
    ob = mesh("altliq", P, faces(*P.shape[:2], wrap_u=True)[:, ::-1], np.concatenate([c, np.full(c.shape[:2] + (1,), 0.46)], -1), material("altliq", spec=0.45, bumps=[(3, 0.05, 0.05)]))
    ob.rotation_euler = (0, 0, math.radians(turn))
    ob.location = (*at, 0)


def table(z):
    """Açıq taxta stol, z: səthinin hündürlüyü"""
    nx, ny = 1100, 700
    x, y = np.meshgrid(np.linspace(-75, 75, nx), np.linspace(-50, 130, ny), indexing="ij")
    plank = np.floor((y + 200) / 13)
    seam = smooth(0.12, 0.02, np.abs(((y + 200) / 13) % 1 - 0.5) * -1 + 0.5) * 0.5
    grain = fbm(np.stack([x * 0.035 + plank * 9, y * 0.8, plank * 3.7], -1), 5, 5) + 0.5 * perlin(np.stack([x * 0.012 + plank * 5, y * 0.25, plank], -1), 8)
    c = mix(lin(246, 226, 194), lin(236, 208, 166), smooth(-0.5, 0.9, grain))
    c = mix(c, lin(200, 160, 112), seam)
    return mesh("masa", np.stack([x, y, x * 0 + z], -1), faces(nx, ny), np.concatenate([c, np.full(c.shape[:2] + (1,), 0.42)], -1), material("masa", spec=0.4, bumps=[(0.6, 0.04, 0.1)]))
