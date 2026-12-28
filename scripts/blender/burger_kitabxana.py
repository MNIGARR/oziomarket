"""Hazır GLB-lərdən bir Blender faylı: bütün modellər adları ilə qruplar üzrə düzülür, yanında yığılmış iki burger.
blender -b --factory-startup -P scripts/blender/burger_kitabxana.py -- ÇIXIŞ.blend [SƏKİL.png]"""
import json
import os
import sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from baza import *

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
DIR = os.path.join(ROOT, "public", "modeller", "burger")
INFO = json.load(open(os.path.join(DIR, "siyahi.json"), encoding="utf-8"))
GROUPS = {"corek": "Çörəklər", "iclik": "İçliklər", "terevez": "Tərəvəzlər", "elave": "Pendir və əlavələr", "sous": "Souslar", "parca": "Kiçik parçalar"}
# ad və ya (ad, x, y, dönmə): bir qatda bir neçə dilim ola bilər
CLASSIC = ["alt-corek", "ketcup", "mal-kotlet", "cedar", ["kahi"], [("pomidor", 0, 2.6, 0), ("pomidor", 2.2, -1.6, 1), ("pomidor", -2.2, -1.6, 2)],
           [("tursu-xiyar", 3.2 * math.cos(a), 3.2 * math.sin(a), a) for a in (0.3, 1.55, 2.8, 4.1, 5.35)], [("qirmizi-sogan-halqalari", -1.6, -1.8, 0), ("qirmizi-sogan-halqalari", 1.7, -1.6, 1), ("qirmizi-sogan-halqalari", 0, 1.9, 2)], "ust-corek-kuncutlu"]
CHICKEN = ["alt-corek-brioche", "mayonez", "toyuq-xirtildayan", "cedar-erimis", [("bekon", 0, -1.8, 0.12), ("bekon-2", 0, 1.8, -0.1)], ["kahi"],
           [("tursu-xiyar", 3.0 * math.cos(a), 3.0 * math.sin(a), a) for a in (0.9, 2.4, 3.9, 5.4)], "ust-corek-brioche"]


def collection(name):
    c = bpy.data.collections.new(name)
    bpy.context.scene.collection.children.link(c)
    return c


def move(o, c):
    for x in list(o.users_collection):
        x.objects.unlink(o)
    c.objects.link(o)


def load(name, c):
    bpy.ops.import_scene.gltf(filepath=os.path.join(DIR, name + ".glb"))
    o = bpy.context.selected_objects[0]
    o.name = o.data.name = name
    o.rotation_mode = "XYZ"
    move(o, c)
    return o


def stack(title, layers, x, gap=0.0):
    c, z = collection(title), 0.0
    for layer in layers:
        for item in layer if isinstance(layer, list) else [layer]:
            name, dx, dy, turn = item if isinstance(item, tuple) else (item, 0, 0, 0)
            o = MODELS[name].copy()
            c.objects.link(o)
            o.location, o.rotation_euler = (x + dx, dy, z), (0, 0, turn)
        z += INFO[name]["qaldirma"] + gap
    return z


out, *shot = sys.argv[sys.argv.index("--") + 1:]
reset(96)
MODELS, y = {}, -16.0
text = plain("yazi", lin(60, 50, 46))
labels = collection("Yazılar")
for key, title in GROUPS.items():
    c, x = collection(title), -36.0
    names = [n for n in INFO if INFO[n]["qrup"] == key]
    pitch = 4.5 if key == "parca" else 14.0
    for n in names:
        if x + pitch > 42:
            x, y = -36.0, y - pitch
        o = MODELS[n] = load(n, c)
        o.location = (x, y, 0 if "qaldirma" in INFO[n] else INFO[n]["olcu"][2] / 2)
        t = bpy.data.objects.new("ad-" + n, bpy.data.curves.new("ad-" + n, "FONT"))
        t.data.body, t.data.size, t.data.align_x = n, 0.95 if pitch > 5 else 0.36, "CENTER"
        t.data.materials.append(text)
        t.location = (x, y - pitch * 0.5, 0.01)
        labels.objects.link(t)
        x += pitch
    y -= 14.0
stack("Klassik burger", CLASSIC, -9)
stack("Toyuqlu burger", CHICKEN, 9)
light((-34, -46, 62), (0, 0, 4), (46, 46), 5.2, (1, 0.97, 0.92))
light((52, -40, 22), (0, 0, 4), (40, 50), 2.1)
light((10, 40, 70), (0, 0, 4), (70, 40), 3.0)
camera(10, (0, 0, 4.2), ortho=36)
if shot:
    bpy.context.scene.render.film_transparent = False
    row = list(MODELS.values()) + list(labels.objects)
    for o in row:
        o.hide_render = True
    shoot(shot[0], 1400, 640)
    for o in row:
        o.hide_render = False
bpy.ops.file.pack_all()
bpy.ops.wm.save_as_mainfile(filepath=os.path.abspath(out), compress=True)
print("YAZILDI", out, os.path.getsize(out) // 1024, "KB")
