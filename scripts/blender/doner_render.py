"""blender -b --factory-startup -P scripts/blender/doner_render.py -- ÇIXIŞ_QOVLUĞU fon|corek|kadr|iclik|kagiz|kicik|kart [ad ...]
fon: stolun üstündə boş pizza taxtası. corek: açıq və bağlı lavaş və çörəklər. kadr: bükülmə və bağlanma kadrları. iclik: hər içlik dörd görünüşdə
(uzun: lavaşda, corek: uzun çörəkdə, girde: tombikdə, uc: rulonun ağzında, topa: kiçik topa). kagiz: rulonun kağızı. kicik: seçimlərin şəkli. kart: hazır dönər, menyu şəkli. Bütün şəkillər eyni kadrdadır, node scripts/doner.mjs onları kəsib sayta qoyur."""
import json
import os
import sys
import time
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from baza import *
import doner
import taxta

args = sys.argv[sys.argv.index("--") + 1:]
out, mode, names = args[0], args[1], args[2:]
WIDE, ELEV = 33.0, 30
LID = 1.4  # qapağın kadrları bu qədər genişdir ki, açılanda yuxarıdan kəsilməsin (lib/wraps.ts-də də var)
FULL, SMALL = (1512, 1008), (560, 374)
TALL = 60  # lavaşın bükülmə kadrları yuxarıya doğru bu qədər hündürdür: rulon arxaya diyirlənəndə kəsilməsin (scripts/doner.mjs-də də var)
if os.environ.get("TEZ"):  # yoxlama üçün sürətli qaralama
    FULL, _reset = (756, 504), reset
    reset = lambda n: _reset(16)


def studio(wide=1.0, inside=0.0):
    """inside: açıq qapağın içini nə qədər işıqlandırmaq, 0..1"""
    if inside:
        light((-10, -80, 6), (0, 6, 9), (60, 26), 3.2 * inside, (1, 0.93, 0.8))
    light((-58, 26, 62), (0, 2, 0), (34, 34), 14.5, (1, 0.95, 0.87))   # əsas: soldan, bir az arxadan, pəncərə işığı kimi
    light((-16, -90, 52), (0, 2, 0), (80, 46), 3.1, (1, 0.95, 0.89))   # qabaqdan yumşaq
    light((70, 46, 40), (0, 2, 0), (40, 40), 3.6, (1, 0.93, 0.82))      # sağ arxadan: kənarları işıqlandırır
    light((8, -90, 12), (0, 5, 7), (80, 30), 1.7, (1, 0.86, 0.68))      # açıq qapağın içinə düşən isti işıq
    camera(ELEV, (0, 2.6, 0.9), ortho=WIDE * wide)


def table():
    bpy.ops.mesh.primitive_plane_add(size=300, location=(0, 0, -0.03))
    o = bpy.context.object
    o.data.materials.append(plain("masa", lin(120, 80, 52)))
    o.is_shadow_catcher = True
    return o


def save(name, size=FULL):
    t = time.time()
    shoot(os.path.join(out, mode, name + ".png"), *size)
    print("RENDER", name, round(time.time() - t, 1), flush=True)


def roll(kind, phi=99.0, c=doner.FAR, spin=0.0, tuck=0.0, t=0.0, part=None):
    o = doner.lavash(kind, phi, c, spin, tuck, part)
    o.data.transform(doner.pose(t))
    o.data.update()
    return o


SPIN = math.radians(112)
closed = lambda kind: roll(kind, spin=SPIN, tuck=1.0, t=1.0)
WRAPS, FLOOR = ("lavas", "lahmacun"), 0.2
fills = [n for n in names if n in doner.FILL or n in doner.SAUCES] or [*doner.FILL, *doner.SAUCES]
breads = [n for n in names if n in doner.BREADS or n in WRAPS] or [*WRAPS, *doner.BREADS]
ease = lambda x: x * x * (3 - 2 * x)


def catcher(o):
    """Özü görünmür, üstünə düşən kölgə qalır"""
    o.is_shadow_catcher = True
    return o


def trough(view):
    """İçliyin altındakı səth, dibi z=0-dadır"""
    if view in ("uzun", "topa"):
        bpy.ops.mesh.primitive_plane_add(size=60, location=(0, 0, 0))
        o = bpy.context.object
        o.data.materials.append(plain("alt", lin(236, 214, 176)))
        return catcher(o)
    kind = doner.TROUGH[view]
    return catcher(doner.turned(kind, doner.dish(view)))


def filling(name, view, seed=0):
    o = doner.pile(name, view, seed)
    return doner.turned(doner.TROUGH[view], o) if view in doner.TROUGH else o


def wooden():
    """Açıq stol və üstündə pizza taxtası. Saytda yemək taxtaya sığsın deyə kiçilir (lib/wraps.ts, FIT)."""
    top, low = -0.03, -0.03 - taxta.THICK
    taxta.photo_table(low)
    taxta.serving(top, R=15.8, at=(0, 2.7))
    taxta.napkin(low, (-15.5, -14.5), 24)
    taxta.bowl(low, (-12.8, 19.5))
    for at, r, seed in (((-7.6, 21.6), 1.3, 1), ((-5.0, 20.6), 1.15, 2), ((14.6, -14.2), 1.3, 3)):
        taxta.cherry(low, at, r, seed)
    taxta.crumbs(top)
    greens = doner.herbs()
    for i, (x, y) in enumerate([(-9.3, 21.0), (-8.2, 19.4), (12.4, -13.0), (13.0, -15.6), (16.0, -12.6), (-11.4, -5.6), (11.8, -4.4)]):
        copy(greens[i], (x, y, (top if abs(y) < 6 else low) + 0.25), (0.2, 0.1, i * 1.7), 1.25)
    for g in greens:
        bpy.data.objects.remove(g)


if mode == "fon":
    reset(128)
    wooden()
    studio()
    save("fon")
    save("fon-kart", (1200, 900))  # menyu şəkli üçün hündür kadr

elif mode == "kart":
    # names: çörək, sonra içliklər. Hamısı bir səhnədədir
    kind, *what = names or ["tendir", "kahi", "et-doner", "pomidor", "teze-xiyar", "mayonez"]
    view = "girde" if kind == "tombik" else "corek"
    reset(128)
    studio(0.94)
    wooden()
    doner.bottom(kind)
    z = doner.floor(kind)
    for f in what:
        o = filling(f, view)
        o.location.z = z
        z += o["qalxma"]
    deg = doner.shut(kind, z)
    print("RENDER bucaq", deg, round(z, 2))
    doner.lid(kind, deg)
    save("doner" if not names else kind, (960, 720))

elif mode == "corek":
    for n in breads:
        for part in ("", "-son") if n in WRAPS else ("", "-ust", "-on", *(f"-qapaq{d}" for d in doner.SHUT)):
            reset(96)
            studio(LID if part == "-ust" else 1.0, float(part == "-ust"))
            if part == "-son":
                closed(n)
                bpy.ops.mesh.primitive_uv_sphere_add(radius=2.6, location=(-14.4, 0, 0))  # ağızdakı içliyin masaya kölgəsi
                b = bpy.context.object
                b.location = doner.pose(1.0) @ Vector((doner.MOUTH - 0.4, doner.FAR, doner.radius_out()))
                b.visible_camera = False
            elif n in WRAPS:
                roll(n, 0.0, doner.NEAR - 1)
            elif part == "":
                doner.bottom(n)
            elif part == "-on":
                doner.lip(n)
            elif part == "-ust":
                doner.lid(n, doner.OPEN)
            else:
                deg = int(part[6:])
                doner.lid(n, deg)
                catcher(doner.under_lid(n, deg))
            if part in ("", "-ust", "-son"):
                table()
            save(n + part, tuple(round(v * LID) for v in FULL) if part == "-ust" else FULL)

elif mode == "kadr":
    # hər kadr: içliyin altındakı şəkil və üstündəki şəkil
    os.makedirs(os.path.join(out, "kadr"), exist_ok=True)
    for n in breads:
        plan = []
        if n in WRAPS:
            steps = [dict(phi=p, c=0.0) for p in np.linspace(0.45, 3.66, 8)]
            steps += [dict(c=float(c), tuck=float(c) / 16) for c in np.linspace(2, 16, 8)]
            steps += [dict(spin=SPIN * ease(i / 8), tuck=1.0, t=ease(i / 8)) for i in range(1, 8)]
            for i, s in enumerate(steps):
                split = 0.9 < s.get("phi", 0)
                cell = []
                for part in ("alt", "ust") if split else (None,):
                    reset(40)
                    studio()
                    bpy.context.scene.camera.data.shift_y = TALL / 2 / SMALL[0]
                    roll(n, part=part, **s)
                    if part == "alt":
                        roll(n, part="ust", **s).visible_camera = False  # qatlanan hissənin masaya kölgəsi
                    if part != "ust":
                        table()
                    cell.append(f"{n}-{i:02d}{'u' if part == 'ust' else ''}")
                    save(cell[-1], (SMALL[0], SMALL[1] + TALL))
                plan.append(cell if split else [cell[0], None] if i < 8 else [None, cell[0]])
        else:
            degs = [66, 58, 50, 42, 35, 30, 26, 22.5, 19, 15.5, 12]
            for i, deg in enumerate(degs):
                reset(40)
                studio(LID, max(0.0, (deg - 26) / 48))
                doner.lid(n, deg)
                if deg > 30:  # kamera 30° yuxarıdan baxır: bundan aşağıda qapaq içliyin önünə keçir
                    table()
                name = f"{n}-{i:02d}"
                save(name, SMALL)
                plan.append([name, None] if deg > 30 else [None, name])
            plan = {"cells": plan, "degs": degs}
        json.dump(plan, open(os.path.join(out, "kadr", n + ".json"), "w"))

elif mode == "kagiz":
    # bükülmüş rulonun kağızı, saytda rulonun üstünə çəkilir
    reset(96)
    studio()
    closed("lavas").is_holdout = True
    o = doner.sleeve()
    o.data.transform(doner.pose(1.0))
    o.data.update()
    mode = "corek"
    save("kagiz")

elif mode == "iclik":
    os.makedirs(os.path.join(out, "iclik"), exist_ok=True)
    VIEWS = ("uzun", "corek", "girde", "uc", "topa")
    views = [v for v in names if v in VIEWS] or VIEWS
    for n in fills:
        for view in views:
            for seed in (0, 50) if view == "topa" or view != "uc" and n in ("et-doner", "toyuq-doner") else (0,):  # ikiqat ətin ikinci qatı başqa cür düzülür
                reset(72)
                studio()
                if view == "topa" and n in doner.SAUCES:
                    continue
                if view == "uc":
                    closed("lavas").is_holdout = True
                    o = doner.tip(n)
                    o.data.transform(doner.pose(1.0))
                    o.data.update()
                else:
                    o = filling(n, view, seed)
                    json.dump(round(o["qalxma"], 3), open(os.path.join(out, "iclik", f"{view}-{n}.json"), "w"))
                    trough(view)
                save(f"{view}-{n}" + ("-2" if seed else ""))

elif mode == "kicik":
    def bread(n):
        doner.bottom(n)
        doner.lid(n, 0)

    todo = {n: (lambda n=n: doner.pile(n, "kicik")) for n in doner.FILL}
    todo |= {n: (lambda n=n: roll(n, 0.0, doner.NEAR - 1)) for n in WRAPS} | {n: (lambda n=n: bread(n)) for n in doner.BREADS}
    for n in names or todo:
        reset(64)
        todo[n]()
        V = np.vstack([doner.points(o) for o in bpy.context.scene.objects if o.type == "MESH"])
        e = math.radians(38)
        sx, sy = V[:, 0], V[:, 1] * math.sin(e) + V[:, 2] * math.cos(e)
        cx, cy = (sx.min() + sx.max()) / 2, (sy.min() + sy.max()) / 2
        size = float(max(np.ptp(sx), np.ptp(sy))) * 1.06
        k = size / 12
        light((-34 * k, -30 * k, 62 * k), (0, 0, 0), (46 * k, 46 * k), 5.2, (1, 0.97, 0.92))
        light((52 * k, -40 * k, 22 * k), (0, 0, 0), (40 * k, 50 * k), 2.0)
        light((10 * k, 40 * k, 60 * k), (0, 0, 0), (60 * k, 40 * k), 2.8)
        camera(38, (float(cx), 0, float(cy) / math.cos(e)), ortho=size, dist=100 * max(1, k))
        save(n, (320, 320))
