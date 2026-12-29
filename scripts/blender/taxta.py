"""Yeməklərin altındakı pizza taxtası və açıq stol: pizza_render.py və doner_render.py işlədir."""
from baza import *

THICK = 1.3  # taxtanın qalınlığı, sm


def serving(TOP, R=17.1, at=(0, 0), turn=38):
    return stored("taxta", [_serving, TOP, R, at, turn], lambda: [_serving(TOP, R, at, turn)])[0]


def _serving(TOP, R, at, turn):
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
    return ob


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


def photo_table(z, tile=52.0):
    """Stol: real taxta teksturası (Poly Haven, hinoki_planks, CC0), tile: teksturanın eni, sm"""
    here = os.path.join(os.path.dirname(os.path.abspath(__file__)), "teksturalar")
    bpy.ops.mesh.primitive_plane_add(size=400, location=(0, 0, z))
    o = bpy.context.object
    m = plain("stol", (1, 1, 1), 0.5)
    t = m.node_tree
    b = next(n for n in t.nodes if n.type == "BSDF_PRINCIPLED")
    geo, mp = t.nodes.new("ShaderNodeTexCoord"), t.nodes.new("ShaderNodeMapping")
    mp.inputs["Scale"].default_value = (1 / tile,) * 3
    mp.inputs["Location"].default_value = (0.31, 0.12, 0)
    mp.inputs["Rotation"].default_value = (0, 0, math.radians(-4))
    t.links.new(geo.outputs["Object"], mp.inputs["Vector"])

    def image(name, raw=False):
        n = t.nodes.new("ShaderNodeTexImage")
        n.image = bpy.data.images.load(os.path.join(here, name))
        if raw:
            n.image.colorspace_settings.name = "Non-Color"
        t.links.new(mp.outputs[0], n.inputs[0])
        return n.outputs[0]

    hue = t.nodes.new("ShaderNodeHueSaturation")
    hue.inputs["Saturation"].default_value, hue.inputs["Value"].default_value = 0.82, 1.62
    t.links.new(image("stol-reng.jpg"), hue.inputs["Color"])
    t.links.new(hue.outputs[0], b.inputs["Base Color"])
    nm = t.nodes.new("ShaderNodeNormalMap")
    nm.inputs["Strength"].default_value = 0.8
    t.links.new(image("stol-normal.jpg", True), nm.inputs["Color"])
    t.links.new(nm.outputs[0], b.inputs["Normal"])
    o.data.materials.append(m)
    return o


def napkin(z, at, turn, size=(17, 15), seed=5):
    """Kətan dəsmal: iki büküm, toxunuşu görünür, kənarında qırmızı zolaq"""
    nx, ny = 700, 620
    x, y = np.meshgrid(np.linspace(-1, 1, nx), np.linspace(-1, 1, ny), indexing="ij")
    X, Y = x * size[0] / 2, y * size[1] / 2
    q = np.stack([X, Y, X * 0], -1)
    wave = np.sin(X * 0.55 + 1.4 * fbm(q * 0.09, 2, seed) + 0.12 * Y)
    Z = 0.9 * (0.5 + 0.5 * wave) ** 2 * (0.5 + 0.5 * smooth(-1, 1, y)) + 0.35 * fbm(q * 0.12, 3, seed + 1) + 0.03 * np.sin(X * 26) * np.sin(Y * 26) + 0.4
    X = X + 0.35 * fbm(q * 0.14 + 7, 2, seed + 2)
    Y = Y + 0.35 * fbm(q * 0.14 + 3, 2, seed + 3)
    weave = 0.5 + 0.25 * np.sin(q[..., 0] * 26) + 0.25 * np.sin(q[..., 1] * 26) + 0.4 * perlin(q * np.array([0.4, 9, 1]), seed)
    c = mix(lin(226, 214, 194), lin(246, 238, 224), weave)
    u = np.minimum(size[1] / 2 - np.abs(q[..., 1]), 99)
    c = mix(c, lin(176, 36, 40), 0.88 * (smooth(1.0, 1.1, u) * smooth(1.9, 1.8, u) + smooth(2.2, 2.28, u) * smooth(2.5, 2.42, u)))
    a = math.radians(turn)
    P = np.stack([X * math.cos(a) - Y * math.sin(a) + at[0], X * math.sin(a) + Y * math.cos(a) + at[1], Z + z], -1)
    return mesh("desmal", P, faces(nx, ny), np.concatenate([c, np.full(c.shape[:2] + (1,), 0.9)], -1), material("desmal", spec=0.15, translucent=0.1))


def bowl(z, at, R=3.0, H=2.3):
    """Ağ saxsı kasa, içində mayonezli sous"""
    out = curve([(0.001, 0), (R * 0.5, 0), (R * 0.72, H * 0.22), (R * 0.95, H * 0.7), (R, H), (R - 0.12, H + 0.09), (R - 0.24, H)], 160)
    inn = curve([(R - 0.24, H), (R * 0.86, H * 0.66), (R * 0.6, H * 0.3), (0.001, H * 0.2)], 90)
    o = lathe("kasa", np.vstack([out, inn[1:]]), 220, material("kasa", spec=0.5, coat=0.6, coat_rough=0.06),
              color=lambda P, N, d: np.concatenate([mix(lin(244, 240, 232), lin(96, 64, 44), 0.8 * smooth(0.13, 0.04, np.abs(P[..., 2] - H - 0.03)))] + [np.full(P.shape[:2] + (1,), 0.2)], -1))
    r, h = R * 0.93, H * 0.8
    prof = np.stack([np.linspace(r, 0.001, 200), np.full(200, h)], 1)

    def swirl(P, N):
        rr, a = np.hypot(P[..., 0], P[..., 1]), np.arctan2(P[..., 1], P[..., 0])
        return np.sign(N[..., 2]) * (0.16 * np.sin(a + rr * 3.6) * smooth(r, r * 0.6, rr) + 0.08 * fbm(P * 0.8, 2, 4))

    def tint(P, N, d):
        f1, _, cid = worley(P * 2.6, 5)
        c = mix(lin(252, 246, 226), lin(240, 226, 190), smooth(0.05, -0.15, d * np.sign(N[..., 2])))
        c = mix(c, lin(70, 118, 34), 0.9 * smooth(0.24, 0.17, f1) * (cid > 0.72))
        return np.concatenate([c, np.full(P.shape[:2] + (1,), 0.25)], -1)

    s = lathe("kasa-sous", prof, 260, material("kasa-sous", sss=0.3, sss_scale=0.2, spec=0.5, coat=0.4, coat_rough=0.12), swirl, tint)
    for k in (o, s):
        k.location = (*at, z)


def cherry(z, at, r=1.25, seed=0):
    """Çerri pomidor, saplağı ilə"""
    rng = np.random.default_rng(seed)
    a = np.linspace(-math.pi / 2, math.pi / 2, 90)
    pr = np.stack([np.maximum(np.cos(a), 0.001) * r, np.sin(a) * r * 0.93 - 0.16 * r * np.exp(-((a - math.pi / 2) / 0.3) ** 2) + r * 0.93], 1)
    red = lambda P, N, d: np.concatenate([mix(lin(214, 26, 14), lin(232, 78, 24), smooth(0.2, 0.9, P[..., 2] / (2 * r) + 0.25 * fbm(P * 0.8, 2, seed))), np.full(P.shape[:2] + (1,), 0.2)], -1)
    o = lathe("cerri", pr, 120, material("cerri", sss=0.2, sss_scale=0.3, sss_radius=(1, 0.2, 0.1), spec=0.5, coat=0.6, coat_rough=0.05), color=red)
    t, w = np.meshgrid(np.linspace(0, 1, 24), np.linspace(-1, 1, 7), indexing="ij")
    leaves = [o]
    for i in range(5):
        b, l = i * TAU / 5 + rng.uniform(-0.2, 0.2), r * rng.uniform(0.75, 1.0)
        W = w * 0.16 * r * np.sin(math.pi * np.clip(t * 0.92 + 0.08, 0, 1)) ** 0.8
        x, y = t * l, W
        zz = r * 1.72 + 0.16 * r * np.sin(t * 3) - 0.35 * r * t ** 2 + 0.3 * r * rng.uniform(0, 1) * t ** 3 + 0.05 * np.abs(w)
        P = np.stack([x * math.cos(b) - y * math.sin(b), x * math.sin(b) + y * math.cos(b), zz], -1)
        leaves.append(mesh("yarpaq", P, faces(24, 7), np.broadcast_to(np.array([*lin(74, 122, 36), 0.5]), P.shape[:2] + (4,)), material("saplaq", spec=0.4, translucent=0.1)))
    o = merge("cerri", leaves)
    o.location = (*at, z)
    o.rotation_euler = (rng.uniform(-0.5, 0.1), rng.uniform(-0.4, 0.4), rng.uniform(0, 6))
    return o


def crumbs(z, n=70, seed=4):
    """Taxtaya düşmüş çörək qırıntısı, küncüt və istiot"""
    r = np.random.default_rng(seed)
    a, t = np.meshgrid(np.linspace(0, TAU, 14, endpoint=False), np.linspace(0.02, math.pi - 0.02, 9), indexing="ij")
    S = np.stack([np.sin(t) * np.cos(a), np.sin(t) * np.sin(a), np.cos(t)], -1)
    P, C = [], []
    kinds = ((lin(236, 186, 116), 0.2, 0.5), (lin(250, 226, 170), 0.13, 0.4), (lin(46, 34, 28), 0.08, 0.9), (lin(178, 40, 20), 0.09, 0.3))
    for i in range(n):
        c, k, flat = kinds[r.choice(4, p=(0.4, 0.28, 0.2, 0.12))]
        b, d = r.uniform(0, TAU), 8.5 + 6.2 * math.sqrt(r.random())
        k *= r.uniform(0.6, 1.3)
        E = S * (1 + 0.5 * perlin(S * 1.6 + i, 3))[..., None] * k * np.array([1, r.uniform(0.6, 1), flat])
        P.append(E + np.array([d * math.cos(b), d * math.sin(b) * 0.98 + 2.7, z + k * flat * 0.8]))
        C.append(np.broadcast_to(np.array([*c, 0.7]), E.shape[:2] + (4,)))
    F = np.concatenate([faces(14, 9, wrap_u=True) + i * 126 for i in range(n)])
    return mesh("qirinti", np.array(P), F, np.array(C), material("qirinti", sss=0.1, sss_scale=0.05, spec=0.3))
