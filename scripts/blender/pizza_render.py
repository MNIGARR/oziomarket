"""blender -b --factory-startup -P scripts/blender/pizza_render.py -- ÇIXIŞ_QOVLUĞU build|layers|stack [ad ...]
build: modelləri qurub keşə yazır. layers: hər qat ayrıca şəkil. stack: yoxlama üçün hazır pizza."""
import os
import sys
import time
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from baza import *
from taxta import THICK, serving, table
import pizza

args = sys.argv[sys.argv.index("--") + 1:]
out, mode, names = args[0], args[1], args[2:] or list(pizza.LAYERS)
cache = os.path.join(out, "cache")


ELEV = 31  # bucaq qovluğun adından: pizza-75 yuxarıdan baxışdır
if os.path.basename(os.path.normpath(out)).startswith("pizza-"):
    ELEV = int(os.path.normpath(out).rsplit("-", 1)[1])
    cache = os.path.join(os.path.dirname(os.path.normpath(out)), "pizza", "cache")


def studio():
    light((-70, 50, 95), (0, 0, 0), (80, 80), 5.2, (1, 0.97, 0.92))   # əsas, sol arxadan: səthdə parıltı verir
    light((90, -30, 60), (0, 0, 0), (70, 80), 1.6, (1, 0.98, 0.96))
    light((-20, -120, 50), (0, 0, 0), (100, 50), 1.8)
    camera(ELEV, (0, 0, 0.6), dist=105, lens=100 if ELEV < 40 else 74)


FIT = 0.9     # pizzanın taxtanın üstündəki ölçüsü, lib/builder.ts-dəki PIZZA_FIT ilə eynidir: 35 sm-lik də taxtaya sığır
TOP = -0.06   # taxtanın üstü, pizza bunun üstündədir


if mode == "build":
    for n in names:
        t = time.time()
        reset()
        cached(pizza.LAYERS, n, cache)
        print("QURULDU", n, round(time.time() - t, 1), flush=True)
elif mode in ("fon", "kolge", "kart"):
    # fon: stolun üstündə boş pizza taxtası. kolge: xəmirin taxtaya kölgəsi, şəffaf şəkil; ayrıca olmasa, xəmir seçilməmiş tünd ləkə görünür.
    # kart: hazır pizza ilə birlikdə, menyu şəkli
    reset(128)
    for n in {"fon": [], "kolge": ["klassik"]}.get(mode, names):
        ob = cached(pizza.LAYERS, n, cache)
        ob.visible_camera = mode == "kart"
        if mode == "kart":
            ob.scale = (FIT,) * 3
    if mode != "kolge":
        serving(TOP)
    board = table(TOP if mode == "kolge" else TOP - THICK)
    board.is_shadow_catcher = mode == "kolge"
    studio()
    shoot(os.path.join(out, mode + ".png"), *((960, 720) if mode == "kart" else (1200, 800)))
elif mode == "stack":
    reset(64)
    for n in names:
        cached(pizza.LAYERS, n, cache)
    studio()
    shoot(os.path.join(out, "stack-" + names[-1] + ".png"), 1000, 750)
else:
    # Alt qatlar bir dəfə yüklənir və bütün mərhələ üçün yaddaşda qalır
    under = ["klassik", "pomidor-sousu", "mozzarella"]
    for stage in sorted({pizza.LAYERS[n][1] for n in names}):
        s = reset(96)
        s.render.use_persistent_data = True
        for u in under[:stage]:
            cached(pizza.LAYERS, u, cache).is_shadow_catcher = True
        studio()
        for n in [n for n in names if pizza.LAYERS[n][1] == stage]:
            t = time.time()
            ob = cached(pizza.LAYERS, n, cache)
            shoot(os.path.join(out, n + ".png"), 1200, 800)
            bpy.data.objects.remove(ob)
            print("RENDER", n, round(time.time() - t, 1), flush=True)
