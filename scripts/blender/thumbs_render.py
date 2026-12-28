"""Seçimlərin kiçik şəkilləri: eyni modellər, yuxarıdan baxış.
blender -b --factory-startup -P scripts/blender/thumbs_render.py -- RENDER_QOVLUĞU [ad ...]
RENDER_QOVLUĞU içində burger/ və pizza/ olan ümumi qovluqdur, şəkillər thumbs/ altına yazılır."""
import os
import sys
import time
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from baza import *
import burger
import pizza

ROOT = sys.argv[sys.argv.index("--") + 1]
BURGER, PIZZA = os.path.join(ROOT, "burger", "cache"), os.path.join(ROOT, "pizza", "cache")


def cup(base, deep, rough):
    """Ağ qabda sous"""
    white = lambda P, N, d: np.concatenate([np.broadcast_to(lin(246, 244, 240), P.shape), np.full(P.shape[:2] + (1,), 0.2)], -1)
    pr = curve([(0.001, 0), (2.2, 0), (2.5, 0.15), (3.0, 1.9), (3.1, 2.05), (2.95, 2.08), (2.85, 1.9), (2.6, 1.0), (0.001, 1.0)], 200)
    pr[:, 0] = np.maximum(pr[:, 0], 0.001)
    lathe("qab", pr, 200, material("qab", spec=0.5), None, white)
    n = 220
    a = np.linspace(0, TAU, n, endpoint=False)[:, None]
    r = 2.86 * np.linspace(0.001, 1, 160)[None, :]
    x, y = r * np.cos(a), r * np.sin(a)
    # qaşıq izi: spiral
    z = 1.72 + 0.10 * np.cos(r * 4.2 - a * 1.0) * smooth(2.6, 1.6, r) + 0.03 * fbm(np.stack([x, y, x * 0], -1), 2, 3) + 0.05 * smooth(2.6, 2.86, r)
    c = mix(base, deep, 0.25 + 0.2 * perlin(np.stack([x, y, x * 0], -1), 4))
    mesh("sous", np.stack([x, y, z], -1), faces(n, 160, wrap_u=True)[:, ::-1], np.concatenate([c, np.full(c.shape[:2] + (1,), rough)], -1), material("sous", sss=0.2, sss_scale=0.15, spec=0.5, coat=0.4, coat_rough=0.1))


def shreds(colors, n=130):
    """Rəndələnmiş pendir qalağı"""
    m = material("rende", sss=0.35, sss_scale=0.15, sss_radius=(1, 0.8, 0.5), spec=0.4, bumps=[(8, 0.1, 0.03)])
    r, out = np.random.default_rng(2), []
    for k in range(10):
        col = colors[k % len(colors)]
        L, bow = r.uniform(1.0, 1.8), r.uniform(-0.5, 0.5)
        t, a = np.linspace(-1, 1, 30)[:, None], np.linspace(0, TAU, 16, endpoint=False)[None, :]
        w = 0.12 * np.sqrt(np.clip(1 - np.abs(t) ** 6, 0.0004, 1))
        P = np.stack(np.broadcast_arrays(t * L, bow * t**2 + w * 1.3 * np.cos(a), 0.12 + w * np.sin(a) + 0.15 * np.sin(t * 2 + k)), -1)
        o = mesh("r", P, faces(30, 16, wrap_v=True), np.broadcast_to(np.r_[col, 0.4], P.shape[:2] + (4,)), m)
        out.append(o)
    obs = []
    for i in range(n):
        d, a = 2.9 * math.sqrt(r.random()), r.random() * TAU
        obs.append(copy(out[i % 10], (d * math.cos(a), d * math.sin(a), 1.5 * (1 - (d / 3.1) ** 2) * r.random() ** 0.5), (r.normal(0, 0.3), r.normal(0, 0.3), r.random() * TAU)))
    for o in out:
        bpy.data.objects.remove(o)


def pile(make, spots):
    for i, (x, y, z, rx, ry) in enumerate(spots):
        o = make(i)
        o.location, o.rotation_euler = (x, y, z), (rx, ry, i * 1.3)


def co(o):
    v = np.empty(len(o.data.vertices) * 3, np.float32)
    o.data.vertices.foreach_get("co", v)
    return v.reshape(-1, 3)


def stacked(*names):
    z = 0
    for n in names:
        cached(burger.LAYERS, n, BURGER).location.z = z
        z += burger.LAYERS[n][1]


def leaves():
    a = cached(burger.LAYERS, "kahi", BURGER)
    for k, (s, z) in enumerate([(0.68, 0.45), (0.42, 0.8), (0.2, 1.1)]):
        copy(a, (0, 0, z), (0, 0, 0.7 * (k + 1)), s)


def sample(name, n):
    def run():
        pizza.SAMPLE = n
        pizza.LAYERS[name][0]()
    return run


def pieces(n, gap, size, light_c, deep_c, lump=0.12, box=0.8, rough=0.4):
    """Pizza üstlüyünün bir ovuc tikəsi: menu_layers.py-dakı qatların kiçik şəkli"""
    def run():
        m = material("tike", sss=0.2, sss_scale=0.15, sss_radius=(1, 0.6, 0.4), spec=0.45, coat=0.15, coat_rough=0.25, bumps=[(7, 0.25, 0.06)])
        color = lambda P, N, d: pizza.rgba(mix(light_c, deep_c, smooth(-0.3, 0.45, fbm(P * 1.8, 4, 91))), rough)
        pizza.SAMPLE = n
        pizza.heap([pizza.chunk(size, i + 80, m, color, lump, box) for i in range(5)], gap)
    return run


moz, ced = lin(252, 240, 208), lin(250, 176, 58)
three = [(-1.5, 0.3, 0, 0, 0), (1.5, 0.6, 0.1, 0.1, -0.05), (0.1, -1.4, 0.35, 0.12, 0)]
THUMBS = {
    "bulka-kuncut": lambda: stacked("alt-kuncut", "qapaq-kuncut"),
    "bulka-sade": lambda: stacked("alt-kuncut", "qapaq-sade"),
    "bulka-tund": lambda: stacked("alt-tund", "qapaq-tund"),
    "mal": lambda: stacked("mal"),
    "mal-2": lambda: stacked("mal", "mal"),
    "toyuq": lambda: stacked("toyuq"),
    "cedar": lambda: stacked("cedar"),
    "ag-pendir": lambda: stacked("ag-pendir"),
    "xiyar": lambda: pile(burger.pickle_slice, three),
    "xalapenyo": lambda: pile(burger.jalapeno_ring, [(x * 0.65, y * 0.65, z, a, b) for x, y, z, a, b in three]),
    "pomidor": lambda: pile(lambda i: burger.tomato_slice(seed=i), [(-1.6, 0.8, 0, 0, 0), (1.5, -0.8, 0.5, 0.05, -0.08)]),
    "sogan": lambda: stacked("sogan"),
    "kahi": leaves,
    "sous-ketcup": lambda: cup(*burger.SAUCES["ketcup"]),
    "sous-mayonez": lambda: cup(*burger.SAUCES["mayonez"]),
    "sous-barbekyu": lambda: cup(*burger.SAUCES["barbekyu"]),
    "sous-aci": lambda: cup(*burger.SAUCES["aci"]),
    "sous-pomidor": lambda: cup(lin(212, 72, 26), lin(168, 36, 12), 0.34),
    "sous-ranc": lambda: cup(lin(250, 238, 206), lin(236, 212, 160), 0.36),
    "klassik": lambda: cached(pizza.LAYERS, "klassik", PIZZA),
    "nazik": lambda: cached(pizza.LAYERS, "nazik", PIZZA),
    "mozzarella": lambda: shreds([moz]),
    "mozzarella-2": lambda: shreds([moz], 260),
    "mozzarella-cedar": lambda: shreds([moz, ced]),
    "dord-pendir": lambda: shreds([moz, ced, lin(246, 214, 130), lin(232, 232, 216)]),
    "pepperoni": sample("pepperoni", 5),
    "p-toyuq": sample("toyuq", 8),
    "qiyme": sample("qiyme", 12),
    "gobelek": sample("gobelek", 6),
    "bibor": sample("bibor", 9),
    "p-sogan": sample("sogan", 9),
    "ananas": sample("ananas", 7),
    "zeytun": sample("zeytun", 8),
    "qargidali": sample("qargidali", 22),
    "reyhan": sample("reyhan", 4),
    "sous-sari": lambda: cup(lin(240, 178, 60), lin(206, 128, 26), 0.34),
    "sous-baffalo": lambda: cup(lin(222, 92, 34), lin(178, 48, 14), 0.32),
    "sous-cili": lambda: cup(lin(200, 44, 20), lin(140, 18, 8), 0.26),
    "sosis": pieces(8, 2.6, (0.95, 0.95, 0.24), lin(206, 98, 66), lin(166, 58, 36), 0.05, 0.12),
    "hinduska": pieces(7, 3.0, (1.3, 0.95, 0.16), lin(244, 188, 172), lin(226, 146, 130), 0.10, 0.8),
    "tuna": pieces(12, 2.3, (0.85, 0.5, 0.36), lin(222, 172, 146), lin(178, 118, 94), 0.42, 0.3),
    "enginar": pieces(7, 2.8, (1.05, 0.7, 0.42), lin(206, 204, 134), lin(150, 152, 74), 0.30, 0.3),
    "parmezan": pieces(14, 2.4, (0.95, 0.5, 0.07), lin(255, 238, 190), lin(240, 212, 140), 0.18, 0.7),
    "p-ag-pendir": pieces(8, 2.5, (0.68, 0.62, 0.5), lin(255, 251, 238), lin(242, 234, 212), 0.08, 0.95),
}

if __name__ == "__main__":
    args = sys.argv[sys.argv.index("--") + 1:]
    out = os.path.join(args[0], "thumbs")
    for n in args[1:] or THUMBS:
        t = time.time()
        reset(64)
        THUMBS[n]()
        bpy.context.view_layer.update()
        e = math.radians(38)
        # kadr modelin görünən ölçüsünə uyğunlaşır
        V = np.vstack([np.c_[co(o)[::7], np.ones(len(co(o)[::7]))] @ np.array(o.matrix_world).T for o in bpy.context.scene.objects if o.type == "MESH"])[:, :3]
        sx, sy = V[:, 0], V[:, 1] * math.sin(e) + V[:, 2] * math.cos(e)
        cx, cy = (sx.min() + sx.max()) / 2, (sy.min() + sy.max()) / 2
        size = float(max(np.ptp(sx), np.ptp(sy))) * 1.06
        k = size / 12
        light((-34 * k, -30 * k, 62 * k), (0, 0, 0), (46 * k, 46 * k), 5.2, (1, 0.97, 0.92))
        light((52 * k, -40 * k, 22 * k), (0, 0, 0), (40 * k, 50 * k), 2.0)
        light((10 * k, 40 * k, 60 * k), (0, 0, 0), (60 * k, 40 * k), 2.8)
        camera(38, (float(cx), 0, float(cy) / math.cos(e)), ortho=size, dist=100 * max(1, k))
        shoot(os.path.join(out, n + ".png"), 320, 320)
        print("RENDER", n, round(time.time() - t, 1), flush=True)
