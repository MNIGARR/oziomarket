"""blender -b --factory-startup -P scripts/blender/menu_layers.py -- /tmp/menu-layers"""
import math
import os
import random
import sys

import bpy

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from baza import camera, light, lin, plain, reset, shoot

out = sys.argv[sys.argv.index("--") + 1]
rng = random.Random(417)


def surface(name, rgb):
    mat = plain(name, lin(*rgb), .39)
    tree = mat.node_tree
    shader = next(n for n in tree.nodes if n.type == "BSDF_PRINCIPLED")
    noise = tree.nodes.new("ShaderNodeTexNoise")
    noise.inputs["Scale"].default_value = 7
    noise.inputs["Detail"].default_value = 5
    coords = tree.nodes.new("ShaderNodeTexCoord")
    tree.links.new(coords.outputs["Object"], noise.inputs["Vector"])
    ramp = tree.nodes.new("ShaderNodeValToRGB")
    for node, pos, factor in zip(ramp.color_ramp.elements, (.27, .7), (.38, 1.25)):
        node.position = pos
        node.color = (*[c * factor for c in lin(*rgb)], 1)
    tree.links.new(noise.outputs["Fac"], ramp.inputs[0])
    tree.links.new(ramp.outputs[0], shader.inputs["Base Color"])
    bump = tree.nodes.new("ShaderNodeBump")
    bump.inputs["Strength"].default_value = .6
    bump.inputs["Distance"].default_value = .09
    tree.links.new(noise.outputs["Fac"], bump.inputs["Height"])
    tree.links.new(bump.outputs[0], shader.inputs["Normal"])
    return mat


def piece(shape, size, loc, angle, mat):
    if shape == "ring":
        bpy.ops.mesh.primitive_torus_add(major_radius=size[0], minor_radius=size[1])
    elif shape == "disc":
        bpy.ops.mesh.primitive_cylinder_add(vertices=48, radius=size[0], depth=size[2])
    else:
        bpy.ops.mesh.primitive_cube_add(size=1)
        bpy.context.object.dimensions = size
        bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    obj = bpy.context.object
    if shape != "ring":
        bevel = obj.modifiers.new("Soft edges", "BEVEL")
        bevel.width = min(size) * .34
        bevel.segments = 5
    obj.location = loc
    obj.rotation_euler = (rng.uniform(-.08, .08), 0, angle)
    obj.data.materials.append(mat)


def render(kind, name, rgb, shape, size, count):
    reset(6)
    scene = bpy.context.scene
    scene.cycles.device = "CPU"
    scene.cycles.use_denoising = False
    mat = surface(name, rgb)
    pizza = kind == "pizza"
    for i in range(count):
        angle = i * 2.4
        r = (11.6 if pizza else 4.1) * math.sqrt(i / count)
        z = 1.45 if pizza else size[2] / 2
        if name == "kruassan":
            r, angle, z = 14.2, i * math.tau / count, 1.35
        piece(shape, size, (r * math.cos(angle), r * math.sin(angle), z + (i % 3) * .04),
              angle + .68 if name == "kruassan" else rng.uniform(-.24, .24) if count == 1 else rng.uniform(0, math.tau), mat)
    light((-34, -46, 62), (0, 0, 1), (46, 46), 5.6, (1, .97, .92))
    light((52, -40, 22), (0, 0, 1), (40, 50), 2.1)
    light((10, 40, 70), (0, 0, 1), (70, 40), 3)
    if pizza:
        camera(31, (0, 0, .6), dist=105, lens=100)
    else:
        camera(8, (0, 0, 4.14), ortho=18.6)
    shoot(os.path.join(out, kind, name + ".png"), 1120, 747)


for row in [
    ("baliq", (220, 133, 48), "box", (9.2, 8.9, 1.55), 1),
    ("kartof", (241, 164, 51), "disc", (5, 5, .98), 1),
    ("halqa", (199, 109, 32), "ring", (1.72, .38, .76), 6),
    ("fri", (252, 187, 65), "box", (3.7, .32, .32), 32),
    ("tiftik", (131, 59, 29), "box", (2.55, .46, .48), 86),
]:
    render("burger", *row)

for row in [
    ("sosis", (187, 75, 46), "disc", (.86, .86, .38), 25),
    ("ag-pendir", (255, 248, 221), "box", (1.26, 1.09, .92), 30),
    ("xiyar", (130, 153, 52), "disc", (1.12, 1.12, .23), 16),
    ("fri", (255, 185, 67), "box", (4, .53, .48), 32),
    ("hinduska", (233, 152, 137), "box", (2.28, 1.45, .34), 24),
    ("tuna", (195, 130, 108), "box", (1.46, .72, .54), 64),
    ("enginar", (182, 178, 101), "box", (2, 1.33, .78), 14),
    ("tiftik", (144, 65, 36), "box", (2.7, .49, .49), 58),
    ("kruassan", (217, 131, 51), "box", (2.35, 2.75, 1.44), 46),
    ("parmezan", (255, 233, 175), "box", (1.54, .53, .13), 65),
]:
    render("pizza", *row)

# Additional sauces and a folded, crimped calzone.
for name, rgb in [("sari", (235, 166, 47)), ("baffalo", (210, 70, 21)),
                  ("cili", (192, 42, 16)), ("avokado", (137, 177, 51)),
                  ("bagli", (218, 139, 61))]:
    reset(6)
    bpy.context.scene.cycles.device = "CPU"
    bpy.context.scene.cycles.use_denoising = False
    mat = surface(name, rgb)
    burger = name == "avokado"
    if name == "bagli":
        bpy.ops.mesh.primitive_uv_sphere_add(segments=150, ring_count=72)
        dough = bpy.context.object
        dough.data.materials.append(mat)
        for v in dough.data.vertices:
            x, y, z = v.co
            v.co = (14*x, 9*y + 5*x*x, 2.45 + z*2.4 + .12*math.cos(24*x)*math.sin(17*y))
        for i in range(41):
            a = math.pi * i / 40
            piece("box", (1.6, 1.8, .8), (14*math.cos(a), 5*math.cos(a)**2-9*math.sin(a), 1.65), a+.55, mat)
    else:
        bpy.ops.mesh.primitive_cylinder_add(vertices=200, radius=1, depth=.2)
        ob = bpy.context.object
        ob.data.materials.append(mat)
        for v in ob.data.vertices:
            a = math.atan2(v.co.y, v.co.x)
            r = (5.65 if burger else 12.85) + .13*math.cos(13*a) + .1*math.sin(23*a)
            v.co.x *= r
            v.co.y *= r
            v.co.z += .11 if burger else .9
    light((-34, -46, 62), (0, 0, 1), (46, 46), 5.6)
    light((52, -40, 22), (0, 0, 1), (40, 50), 2.1)
    if burger:
        camera(8, (0, 0, 4.14), ortho=18.6)
    else:
        camera(31, (0, 0, .6), dist=105, lens=100)
    shoot(os.path.join(out, "burger" if burger else "pizza", name + ".png"), 1120, 747)

# A plate covers the round pizza shadow below the folded dough.
reset(5)
bpy.context.scene.cycles.device = "CPU"
bpy.context.scene.cycles.use_denoising = False
light((-40, -40, 65), (0, 0, 1), (50, 50), 5.6)
light((40, 50, 65), (0, 0, 1), (40, 50), 3)
camera(31, (0, 0, .6), dist=105, lens=100)
bpy.ops.mesh.primitive_cylinder_add(vertices=160, radius=16.8, depth=.52)
plate = bpy.context.object
plate.data.materials.append(plain("ceramic", lin(240, 235, 220)))
bevel = plate.modifiers.new("rim", "BEVEL")
bevel.width = .25
bevel.segments = 5
bpy.ops.mesh.primitive_torus_add(major_radius=16.3, minor_radius=.32, location=(0, 0, .45))
bpy.context.object.data.materials.append(plain("rim", lin(239, 236, 221)))
shoot(os.path.join(out, "pizza", "qab.png"), 1120, 747)

# A fillet used as the lid needs direct light without the bun's occlusion.
import burger as burger_model
reset(10)
bpy.context.scene.cycles.device = "CPU"
bpy.context.scene.cycles.use_denoising = False
burger_model.chicken()
light((-34, -46, 62), (0, 0, 1), (46, 46), 5.6)
light((52, -40, 22), (0, 0, 1), (40, 50), 2.1)
light((10, 40, 70), (0, 0, 1), (70, 40), 3)
camera(8, (0, 0, 4.14), ortho=18.6)
shoot(os.path.join(out, "burger", "file.png"), 1120, 747)
