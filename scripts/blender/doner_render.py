"""blender -b --factory-startup -P scripts/blender/doner_render.py -- ÇIXIŞ_QOVLUĞU fon|corek|kadr|iclik|kicik|kart [ad ...]
fon: boş masa. corek: açıq və bağlı lavaş və çörəklər. kadr: bükülmə və bağlanma kadrları. iclik: hər içlik dörd görünüşdə
(uzun: lavaşda, corek: uzun çörəkdə, girde: tombikdə, uc: rulonun ağzında). kicik: seçimlərin şəkli. kart: hazır dönər, menyu şəkli. Bütün şəkillər eyni kadrdadır, node scripts/doner.mjs onları kəsib sayta qoyur."""
import json
import os
import sys
import time
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from baza import *
import doner

args = sys.argv[sys.argv.index("--") + 1:]
out, mode, names = args[0], args[1], args[2:]
WIDE, ELEV = 33.0, 30
LID = 1.4  # qapağın kadrları bu qədər genişdir ki, açılanda yuxarıdan kəsilməsin (lib/wraps.ts-də də var)
FULL, SMALL = (1512, 1008), (560, 374)
if os.environ.get("TEZ"):  # yoxlama üçün sürətli qaralama
    FULL, _reset = (756, 504), reset
    reset = lambda n: _reset(16)


def studio(wide=1.0):
    light((-62, 4, 70), (0, 2, 0), (52, 52), 5.4, (1, 0.95, 0.87))     # əsas, soldan
    light((-20, -90, 45), (0, 2, 0), (80, 46), 3.0, (1, 0.95, 0.88))   # qabaqdan yumşaq
    light((80, -20, 45), (0, 2, 0), (56, 66), 1.5, (1, 0.98, 0.96))
    light((8, -90, 12), (0, 5, 7), (80, 30), 1.5, (1, 0.88, 0.72))      # açıq qapağın içinə düşən isti işıq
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
    if view == "uzun":
        bpy.ops.mesh.primitive_plane_add(size=60, location=(0, 0, 0))
        o = bpy.context.object
        o.data.materials.append(plain("alt", lin(236, 214, 176)))
        return catcher(o)
    kind = doner.TROUGH[view]
    return catcher(doner.turned(kind, doner.dish(view)))


def filling(name, view, seed=0):
    o = doner.pile(name, view, seed)
    return doner.turned(doner.TROUGH[view], o) if view in doner.TROUGH else o


def table_color():
    nx, ny = 1300, 900
    x, y = np.meshgrid(np.linspace(-24, 24, nx), np.linspace(-32, 38, ny), indexing="ij")
    k = np.floor((y + 200) / 7.4)
    seam = smooth(0.035, 0.0, np.abs(((y + 200) / 7.4) % 1 - 0.5) * -1 + 0.5)
    q = np.stack([x * 0.05 + k * 9, y * 0.9, k * 3.7], -1)
    grain = fbm(q, 5, 5) + 0.6 * perlin(np.stack([x * 0.02 + k * 5, y * 0.35, k], -1), 8)
    fine = fbm(np.stack([x * 0.25, y * 7, k], -1), 3, 9)
    c = mix(lin(158, 108, 70), lin(112, 72, 44), smooth(-0.5, 0.8, grain + 0.35 * fine))
    c = mix(c, lin(58, 34, 20), 0.75 * seam)
    mesh("masa", np.stack([x, y, x * 0 - 0.03 - 0.06 * seam], -1), faces(nx, ny), np.concatenate([c, np.full(c.shape[:2] + (1,), 0.5)], -1), material("masa", spec=0.35, bumps=[(0.8, 0.05, 0.1)]))


if mode == "fon":
    reset(128)
    table_color()
    studio()
    save("fon")

elif mode == "kart":
    # names: çörək, sonra içliklər. Hamısı bir səhnədədir
    kind, *what = names or ["tendir", "kahi", "toyuq-doner", "mayonez", "pomidor", "sogan"]
    view = "girde" if kind == "tombik" else "corek"
    reset(128)
    studio(0.9 if view == "corek" else 0.66)
    table() if os.environ.get("TEZ") else table_color()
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
            studio(LID if part == "-ust" else 1.0)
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
                    roll(n, part=part, **s)
                    if part == "alt":
                        roll(n, part="ust", **s).visible_camera = False  # qatlanan hissənin masaya kölgəsi
                    if part != "ust":
                        table()
                    cell.append(f"{n}-{i:02d}{'u' if part == 'ust' else ''}")
                    save(cell[-1], SMALL)
                plan.append(cell if split else [cell[0], None] if i < 8 else [None, cell[0]])
        else:
            degs = [66, 58, 50, 42, 35, 30, 26, 22.5, 19, 15.5, 12]
            for i, deg in enumerate(degs):
                reset(40)
                studio(LID)
                doner.lid(n, deg)
                if deg > 30:  # kamera 30° yuxarıdan baxır: bundan aşağıda qapaq içliyin önünə keçir
                    table()
                name = f"{n}-{i:02d}"
                save(name, SMALL)
                plan.append([name, None] if deg > 30 else [None, name])
            plan = {"cells": plan, "degs": degs}
        json.dump(plan, open(os.path.join(out, "kadr", n + ".json"), "w"))

elif mode == "iclik":
    os.makedirs(os.path.join(out, "iclik"), exist_ok=True)
    VIEWS = ("uzun", "corek", "girde", "uc")
    views = [v for v in names if v in VIEWS] or VIEWS
    for n in fills:
        for view in views:
            for seed in (0, 50) if view != "uc" and n in ("et-doner", "toyuq-doner") else (0,):  # ikiqat ətin ikinci qatı başqa cür düzülür
                reset(72)
                studio()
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
