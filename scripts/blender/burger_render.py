"""blender -b --factory-startup -P scripts/blender/burger_render.py -- ÇIXIŞ_QOVLUĞU build|layers|stack [ad ...]
build: modelləri qurub keşə yazır. layers: hər qat ayrıca şəkil. stack: yoxlama üçün yığılmış burger."""
import os
import sys
import time
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from baza import *
import burger

args = sys.argv[sys.argv.index("--") + 1:]
out, mode, names = args[0], args[1], args[2:] or list(burger.LAYERS)
cache = os.path.join(out, "cache")
ELEV = 8  # bucaq qovluğun adından: burger-22 bir az yuxarıdan baxışdır
if os.path.basename(os.path.normpath(out)).startswith("burger-"):
    ELEV = int(os.path.normpath(out).rsplit("-", 1)[1])
    cache = os.path.join(os.path.dirname(os.path.normpath(out)), "burger", "cache")


def studio(z=4):
    light((-34, -46, 62), (0, 0, z), (46, 46), 5.6, (1, 0.97, 0.92))   # əsas, sol qabaqdan yuxarı
    light((52, -40, 22), (0, 0, z), (40, 50), 2.1, (1, 0.98, 0.96))    # doldurucu
    light((10, 40, 70), (0, 0, z), (70, 40), 3.0)                      # arxadan üst
    light((0, -80, 6), (0, 0, z), (60, 24), 1.3)                       # qabaqdan yumşaq


if mode == "build":
    for n in names:
        t = time.time()
        reset()
        cached(burger.LAYERS, n, cache)
        print("QURULDU", n, round(time.time() - t, 1), flush=True)
elif mode in ("fon", "kolge", "kart"):
    # fon: boş masa. kolge: burgerin masaya kölgəsi, şəffaf şəkil; ayrıca olmasa, kiçilən burgerin altından çıxır.
    # kart: hazır burgerlə birlikdə, menyu şəkli
    reset(128)
    z = 0
    for n in names if mode != "fon" else []:
        o = cached(burger.LAYERS, n, cache)
        o.location.z = z
        o.visible_camera = mode == "kart"
        z += burger.LAYERS[n][1]
    # masa və arxa divar bir əyri səthdir, ona görə kəskin xətt yoxdur
    nx, ny = 500, 500
    x, t = np.meshgrid(np.linspace(-60, 60, nx), np.linspace(-40, 90, ny), indexing="ij")
    over = np.maximum(t - 22, 0)
    ang = np.minimum(over / 14, math.pi / 2)
    y = np.minimum(t, 22) + 14 * np.sin(ang)
    zz = 14 * (1 - np.cos(ang)) + np.maximum(over - 14 * math.pi / 2, 0)
    wall = smooth(24, 44, t)
    strip = 0.5 + 0.5 * np.sin(x * 0.55 + 0.6) * np.sin(x * 0.21 + 1.3)
    c = mix(lin(226, 220, 208), lin(236, 230, 222), smooth(-10, 20, t))
    c = mix(c, mix(lin(214, 204, 194), lin(250, 247, 242), strip), wall)
    table = mesh("masa", np.stack([x, y, zz], -1), faces(nx, ny), np.concatenate([c, np.full(c.shape[:2] + (1,), 0.35)], -1), material("masa", spec=0.4))
    table.is_shadow_catcher = mode == "kolge"
    studio()
    camera(ELEV, (0, 0, 3.9 if mode == "kart" else 4.14), ortho=17.6 if mode == "kart" else 18.6)
    shoot(os.path.join(out, mode + ".png"), *((960, 720) if mode == "kart" else (1200, 800)))
elif mode == "stack":
    reset(64)
    z = 0
    for n in names:
        cached(burger.LAYERS, n, cache).location.z = z
        z += burger.LAYERS[n][1]
    studio(z / 2)
    camera(ELEV, (0, 0, z / 2 - 0.2), ortho=16)
    shoot(os.path.join(out, "stack.png"), 1000, 750)
else:
    for n in names:
        t = time.time()
        reset(96)
        ob = cached(burger.LAYERS, n, cache)
        studio()
        # kameraya görünməyən qonşu qat yalnız altdadır. Üstdə olmamalıdır: burger addım-addım yığılanda
        # hər qatın üstü açıq görünür, üst qonşu isə onu qapqara edir. Qatlar arası kölgəni FoodStack çəkir.
        # Kahının ucları aşağı sallanır, qonşunun içində qalıb qaralmasın deyə onun altında da yoxdur.
        if not n.startswith(("alt", "kahi")):
            low = min((v.co.z for v in ob.data.vertices if v.co.xy.length < 5.1), default=0)
            bpy.ops.mesh.primitive_cylinder_add(vertices=96, radius=5.0, depth=2.5, location=(0, 0, min(low, 0) - 1.27))
            o = bpy.context.object
            o.data.materials.append(plain("qonsu", lin(190, 130, 76)))
            # yandan baxanda pendirin arxa küncü altdan görünməsin
            if ELEV < 8:
                o.is_holdout = True
            else:
                o.visible_camera = False
        camera(ELEV, (0, 0, 0), ortho=15)
        shoot(os.path.join(out, n + ".png"), 1200, 960)
        print("RENDER", n, round(time.time() - t, 1), flush=True)
