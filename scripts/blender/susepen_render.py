"""Lomiozio susəpəni: masadan qalxır, dibçəyə tərəf dönür, əyilir. Kadrlar geriyə oxudulanda yerinə qayıdır.
İşə salmaq: blender -b --factory-startup -P scripts/blender/susepen_render.py -- QOVLUQ qab|kolge [kadr kadr ...]
qab – susəpən kölgəsiz, kolge – yalnız masadakı kölgə: susəpəni əllə aparanda kölgə ayrıca yerləşir (lib/watering.ts).
Ölçü vahidi fon.webp-in dibçək müstəvisindəki pikselidir, (0, 0, 0) dibçəyin altıdır. Kamera fondakı ilə eynidir.
"""
import json
import math
import os
import sys

import bpy
import numpy as np
from mathutils import Euler, Vector

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from baza import TAU, copy, lathe, lin, plain, reset

FRAMES = 64
# Əldə tutulanda susəpən bu kadrda dayanır, ona görə o, hərəkət bulanıqlığı olmadan bir də çəkilir (64.png)
HELD = 44
FOCAL, PITCH, CAM = 2400, math.radians(11), Vector((0, -2280, 848))
FON = (2448, 1020)
CROP = (1290, 270, 740, 660)  # fonda: soldan, yuxarıdan, en, hündürlük
REST, POUR = Vector((443, 82, 0)), Vector((298, 34, 330))
YAW, TILT = 170, 57
PIVOT = Vector((0, 0, 75))

args = sys.argv[sys.argv.index("--") + 1:]
out, shadow, only = os.path.join(args[0], args[1]), args[1] == "kolge", [int(a) for a in args[2:]]


def ease(a, b, u):
    t = min(1, max(0, (u - a) / (b - a)))
    return t * t * t * (t * (6 * t - 15) + 10)


def pose(f):
    """Kadrın mövqeyi, dönməsi, əyilməsi. Əvvəl qalxır, sonra dönə-dönə yaxınlaşır, axırda əyilir."""
    u = f / (FRAMES - 1)
    up, go = ease(0, 0.62, u), ease(0.12, 0.8, u)
    p = Vector((REST.x + (POUR.x - REST.x) * go + 34 * math.sin(math.pi * go), REST.y + (POUR.y - REST.y) * go, REST.z + (POUR.z - REST.z) * up))
    # qalxanda ağır lülə bir az aşağı sallanır, dönəndə isə geri qalır
    sag = 7 * ease(0, 0.2, u) * (1 - ease(0.3, 0.62, u))
    lean = -7 * math.sin(math.pi * ease(0.15, 0.78, u))
    return p, Euler((math.radians(lean), math.radians(sag + TILT * ease(0.58, 1, u)), -math.radians(YAW * ease(0.14, 0.76, u))), "XYZ")


scene = reset(96)
cream, pink = plain("mine", lin(252, 236, 214), 0.38), plain("qirmizi", lin(222, 18, 78), 0.32)
dark = plain("desik", lin(70, 6, 26), 0.8)
for m in (cream, pink):
    b = next(n for n in m.node_tree.nodes if n.type == "BSDF_PRINCIPLED")
    b.inputs["Coat Weight"].default_value = 0.35
    b.inputs["Coat Roughness"].default_value = 0.18

root = bpy.data.objects.new("susepen", None)
bpy.context.collection.objects.link(root)
parts = []


def ring(r, z, w):
    a = np.linspace(-math.pi / 2, 1.5 * math.pi, 25)
    return lathe("halqa", np.c_[r + w * np.cos(a), z + w * np.sin(a)], 128, pink)


def tube(points, radii, mat):
    c = bpy.data.curves.new("boru", "CURVE")
    c.dimensions, c.bevel_depth, c.bevel_resolution, c.use_fill_caps, c.resolution_u = "3D", 1, 10, True, 24
    s = c.splines.new("BEZIER")
    s.bezier_points.add(len(points) - 1)
    for b, (x, z), r in zip(s.bezier_points, points, radii):
        b.co, b.radius, b.handle_left_type, b.handle_right_type = (x, 0, z), r, "AUTO", "AUTO"
    o = bpy.data.objects.new("boru", c)
    bpy.context.collection.objects.link(o)
    c.materials.append(mat)
    return o


# Gövdə: xaricdən yuxarı, haşiyədən içəri, dibinə qədər
parts.append(lathe("govde", [(0.1, 2), (83, 2), (84, 6), (82.5, 50), (81, 100), (79.5, 141), (77, 143), (75.5, 140), (77, 100), (79, 12), (0.1, 9)], 160, cream))
parts += [ring(84, 6, 6.5), ring(80, 141, 7)]
parts.append(tube([(72, 30), (104, 45), (140, 88), (166, 134), (190, 174)], [19, 18, 13.5, 11, 9.5], cream))
parts.append(tube([(-80, 141), (-104, 164), (-131, 140), (-127, 98), (-108, 68), (-80, 52)], [7.5] * 6, pink))
parts.append(tube([(-92, 156), (-62, 166), (-20, 189), (20, 187), (52, 162), (76, 139)], [7.5] * 6, pink))
AXIS = Vector((24, 0, 40)).normalized()
rose = lathe("basliq", [(0.1, -6), (10, -6), (12, 0), (20, 14), (28, 25), (30, 28), (29, 31), (20, 33.5), (0.1, 35)], 96, pink)
rose.location, rose.rotation_euler = (187, 0, 169), AXIS.to_track_quat("Z", "Y").to_euler()
parts.append(rose)
FACE = Vector((187, 0, 169)) + AXIS * 34
dot = lathe("desik", [(0.1, 0), (1.7, 0), (1.7, 0.8), (0.1, 0.8)], 16, dark)
for r, n in ((0, 1), (9, 6), (18, 12)):
    for i in range(n):
        a = i / n * TAU
        d = copy(dot, (r * math.cos(a), r * math.sin(a), 34.6 - r * r / 260))
        d.parent = rose
bpy.data.objects.remove(dot)
for o in parts:
    o.parent = root
    o.matrix_parent_inverse.identity()
    o.location = o.location - PIVOT

# Masa yalnız kölgəni tutur. Arxa kənarı fondakı kimi y = 254-dədir.
bpy.ops.mesh.primitive_plane_add(size=1, location=(400, -173, 0))
table = bpy.context.object
table.scale = (2400, 854, 1)
table.data.materials.append(plain("masa", lin(226, 168, 108), 0.7))
table.is_shadow_catcher = True
# Masa görünməyəndə də işığı susəpənə əks etdirir
table.visible_camera = shadow
for o in root.children_recursive:
    o.visible_camera = not shadow

sun = bpy.data.lights.new("gunes", "SUN")
sun.energy, sun.angle, sun.color = 2.1, math.radians(5), (1, 0.93, 0.83)
so = bpy.data.objects.new("gunes", sun)
bpy.context.collection.objects.link(so)
so.rotation_euler = Vector((115, 73, -186)).to_track_quat("-Z", "Y").to_euler()
bg = next(n for n in scene.world.node_tree.nodes if n.type == "BACKGROUND")
bg.inputs[0].default_value, bg.inputs[1].default_value = (0.95, 0.96, 1, 1), 0.84

cam = bpy.data.cameras.new("kamera")
co = bpy.data.objects.new("kamera", cam)
bpy.context.collection.objects.link(co)
scene.camera = co
co.location, co.rotation_euler = CAM, (math.pi / 2 - PITCH, 0, 0)
x, y, w, h = CROP
cam.sensor_fit, cam.sensor_width, cam.clip_end = "HORIZONTAL", 36, 10000
cam.lens = 36 * FOCAL / w
cam.shift_x, cam.shift_y = (x + w / 2 - FON[0] / 2) / w, -(y + h / 2 - FON[1] / 2) / w

info = []
for f in range(FRAMES):
    p, e = pose(f)
    root.location, root.rotation_euler = p + PIVOT, e
    root.keyframe_insert("location", frame=f)
    root.keyframe_insert("rotation_euler", frame=f)
    m = e.to_matrix()
    at, to = m @ (FACE - PIVOT) + p + PIVOT, m @ AXIS
    info.append([round(v, 3) for v in (*at, *to, *p)])
os.makedirs(out, exist_ok=True)
with open(os.path.join(out, "basliq.json"), "w") as fp:
    json.dump(info, fp)

scene.render.resolution_x, scene.render.resolution_y, scene.render.resolution_percentage = w, h, 100
scene.render.use_motion_blur, scene.render.motion_blur_shutter = True, 0.45
scene.render.use_persistent_data = True
for f in only or range(FRAMES + (not shadow)):
    # Bulanıqlıq dəyişəndə saxlanmış səhnə qara çıxır, ona görə son kadr sıfırdan qurulur
    scene.render.use_motion_blur = scene.render.use_persistent_data = f < FRAMES
    scene.frame_set(f if f < FRAMES else HELD)
    scene.render.filepath = os.path.join(out, f"{f:02d}.png")
    bpy.ops.render.render(write_still=True)
