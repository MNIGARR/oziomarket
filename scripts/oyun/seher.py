"""Şəhərin hazır çəkilmiş şəkilləri: axşam işıqlı fasadlar, palma və ağac. İşıq şəklin içindədir, oyunda hesablanmır."""
import os, sys, random
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from ortaq import *

import ortaq
ortaq.FAST = True
what = sys.argv[-1]
s = reset()
s.view_settings.view_transform = "Standard"
s.render.image_settings.file_format = "PNG"
s.world = bpy.data.worlds.new("w")
s.world.use_nodes = True
sky = next(n for n in s.world.node_tree.nodes if n.type == "BACKGROUND")


def light(kind, pos, e, color, size=0.1, to=None, blend=0.6, angle=1.2):
    l = bpy.data.lights.new("l", kind)
    l.energy, l.color = e, color
    if kind == "SPOT":
        l.spot_size, l.spot_blend, l.shadow_soft_size = angle, blend, size
    elif kind == "AREA":
        l.size = size
    else:
        l.shadow_soft_size = size
    o = bpy.data.objects.new("l", l)
    o.location = pos
    if to:
        o.rotation_euler = (Vector(to) - Vector(pos)).to_track_quat("-Z", "Y").to_euler()
    bpy.context.collection.objects.link(o)


def shoot(name, center, w, h, px, clear=False):
    c = bpy.data.objects.new("goz", bpy.data.cameras.new("goz"))
    bpy.context.collection.objects.link(c)
    s.camera = c
    c.data.type = "ORTHO"
    c.data.ortho_scale = max(w, h)
    c.location = (center[0], -60, center[1])
    c.rotation_euler = (math.pi / 2, 0, 0)
    s.render.resolution_x, s.render.resolution_y = px
    s.render.film_transparent = clear
    s.render.image_settings.color_mode = "RGBA" if clear else "RGB"
    s.render.filepath = os.path.join(TMP, name + ".png")
    bpy.ops.render.render(write_still=True)


def stone(name, color, scale=1.0):
    """Bakı əhəngdaşı: daş sıraları və ləkələr"""
    m = mat(name, color, 0.9)
    nt = m.node_tree
    b = next(n for n in nt.nodes if n.type == "BSDF_PRINCIPLED")
    base = b.inputs["Base Color"].default_value[:]
    geo = nt.nodes.new("ShaderNodeNewGeometry")
    rot = nt.nodes.new("ShaderNodeVectorRotate")
    rot.rotation_type = "X_AXIS"
    rot.inputs["Angle"].default_value = -math.pi / 2
    brick = nt.nodes.new("ShaderNodeTexBrick")
    brick.inputs["Scale"].default_value = 1.0
    brick.inputs["Brick Width"].default_value = 0.8 * scale
    brick.inputs["Row Height"].default_value = 0.4 * scale
    brick.inputs["Mortar Size"].default_value = 0.008
    brick.inputs["Color1"].default_value = base
    brick.inputs["Color2"].default_value = tuple(v * 0.84 for v in base[:3]) + (1,)
    brick.inputs["Mortar"].default_value = tuple(v * 0.45 for v in base[:3]) + (1,)
    noise = nt.nodes.new("ShaderNodeTexNoise")
    noise.inputs["Scale"].default_value = 1.7
    noise.inputs["Detail"].default_value = 8
    mix = nt.nodes.new("ShaderNodeMix")
    mix.data_type = "RGBA"
    mix.blend_type = "MULTIPLY"
    mix.inputs["Factor"].default_value = 0.55
    nt.links.new(geo.outputs["Position"], rot.inputs["Vector"])
    nt.links.new(rot.outputs["Vector"], brick.inputs["Vector"])
    nt.links.new(geo.outputs["Position"], noise.inputs["Vector"])
    a = [i for i in mix.inputs if i.type == "RGBA"]
    nt.links.new(brick.outputs["Color"], a[0])
    nt.links.new(noise.outputs["Color"], a[1])
    nt.links.new([o for o in mix.outputs if o.type == "RGBA"][0], b.inputs["Base Color"])
    return m


def arch(cx, z0, w, h, depth, y, m, inner, thick=0.16):
    """Tağlı çərçivə"""
    bm = bmesh.new()
    n = 14
    r = w / 2
    pts = [(-r, 0)] + [(-r * math.cos(math.pi * i / n), h - r + r * math.sin(math.pi * i / n)) for i in range(n + 1)] + [(r, 0)]
    out = [(-(r + thick), 0)] + [(-(r + thick) * math.cos(math.pi * i / n), h - r + (r + thick) * math.sin(math.pi * i / n)) for i in range(n + 1)] + [(r + thick, 0)]
    f = [[bm.verts.new((cx + x, yy, z0 + z)) for x, z in p] for p, yy in ((pts, y), (out, y), (pts, y + depth), (out, y + depth))]
    for i in range(len(pts) - 1):
        for a, b in ((0, 1), (0, 2), (1, 3)):
            bm.faces.new((f[a][i], f[a][i + 1], f[b][i + 1], f[b][i]))
    obj("tag", bm, m, False)
    bm = bmesh.new()
    bm.faces.new([bm.verts.new((cx + x, y + depth * 0.8, z0 + z)) for x, z in pts])
    obj("suse", bm, inner, False)


def room(name, color, e, period, z0):
    """İçəridən işıq: tavan tərəf parlaq, aşağı tünd, divarda ləkələr"""
    new = name not in bpy.data.materials
    m = mat(name, color, 0.5, 0, e)
    if not new:
        return m
    nt = m.node_tree
    b = next(n for n in nt.nodes if n.type == "BSDF_PRINCIPLED")
    b.inputs["Base Color"].default_value = (0.02, 0.01, 0.01, 1)
    geo = nt.nodes.new("ShaderNodeNewGeometry")
    xyz = nt.nodes.new("ShaderNodeSeparateXYZ")
    nt.links.new(geo.outputs["Position"], xyz.inputs[0])

    def calc(op, a, c, clamp=False):
        n = nt.nodes.new("ShaderNodeMath")
        n.operation, n.use_clamp = op, clamp
        for i, v in enumerate((a, c)):
            if isinstance(v, (int, float)):
                n.inputs[i].default_value = v
            else:
                nt.links.new(v, n.inputs[i])
        return n.outputs[0]

    noise = nt.nodes.new("ShaderNodeTexNoise")
    noise.inputs["Scale"].default_value = 1.6
    noise.inputs["Detail"].default_value = 3
    nt.links.new(geo.outputs["Position"], noise.inputs["Vector"])
    v = calc("PINGPONG", calc("SUBTRACT", xyz.outputs["Z"], z0), period)
    v = calc("ADD", calc("MULTIPLY", calc("POWER", calc("DIVIDE", v, period), 1.6), 0.95), 0.12)
    fac = [o for o in noise.outputs if o.type == "VALUE"][0]
    v = calc("MULTIPLY", v, calc("ADD", calc("MULTIPLY", fac, 1.5), 0.2))
    nt.links.new(calc("MULTIPLY", v, e), b.inputs["Emission Strength"])
    return m


def lit(rnd, z0, h, warm=0.55):
    if rnd.random() < warm:
        c, e = rnd.choice([("ffa65a", 1.15), ("ffbb78", 1.0), ("ff9040", 0.8), ("ffd3a0", 0.9)])
        return room(f"pencere-{c}-{z0:.1f}", c, e, h, z0)
    return mat("pencere-qara", "0c0a14", 0.12, 0.2)


def window(cx, z0, w, h, m, rnd, warm, frame, arched):
    g = lit(rnd, z0, h, warm)
    if arched:
        arch(cx, z0, w, h, 0.28, -0.14, m, g)
    else:
        for x in (-1, 1):
            box("yan", (cx + x * (w / 2 + 0.07), -0.05, z0 + h / 2), (0.14, 0.2, h + 0.1), m, 0.015, 1)
        box("ust", (cx, -0.12, z0 + h + 0.1), (w + 0.55, 0.36, 0.16), m, 0.03, 2)
        box("suse", (cx, 0.06, z0 + h / 2), (w, 0.02, h), g, 0)
    box("alt", (cx, -0.12, z0 - 0.06), (w + 0.45, 0.34, 0.11), m, 0.02, 2)
    top = h - (w / 2 if arched else 0)
    box("cerciv", (cx, 0.0, z0 + top / 2), (0.05, 0.05, top), frame, 0)
    box("cerciv", (cx, 0.0, z0 + h * 0.62), (w, 0.05, 0.05), frame, 0)
    if "qara" not in g.name:
        a = rnd.random() * 0.25 + 0.12
        for x in (-1, 1):
            box("perde", (cx + x * w * (0.5 - a / 2), 0.045, z0 + h / 2), (w * a, 0.01, h * 0.98), mat("perde", "7a5236", 0.9, 0, 0.12), 0)


def balcony(cx, z, w):
    iron = mat("demir", "0d0c0e", 0.5, 0.5)
    box("plita", (cx, -0.45, z), (w, 0.9, 0.12), st, 0.03, 2)
    for x in (-1, 1):
        box("dayaq", (cx + x * (w / 2 - 0.25), -0.25, z - 0.2), (0.14, 0.5, 0.34), st, 0.05, 2)
    box("mehecer", (cx, -0.88, z + 0.95), (w, 0.05, 0.05), iron, 0)
    n = int(w / 0.12)
    for i in range(n + 1):
        box("cubuq", (cx - w / 2 + w * i / n, -0.88, z + 0.5), (0.022, 0.022, 0.9), iron, 0)


rnd = random.Random(7)
frame = mat("cerciv", "241a18", 0.6)
if what in ("fasad1", "fasad2", "fasad3"):
    # Kənarları birləşən fasad: solu və sağı eynidir
    W = 24.0
    floors, bays, fh, g, warm, col = {"fasad1": (4, 6, 4.1, 5.4, .5, "cdb894"), "fasad2": (5, 7, 3.6, 4.8, .45, "d8c9ae"), "fasad3": (8, 8, 3.1, 4.4, .5, "a89a92")}[what]
    H = g + floors * fh + 1.4
    st = stone("das", col)
    trim = stone("bezek", "e2d3b6" if what != "fasad3" else "8e8482", 3)
    sky.inputs[0].default_value = (0.17, 0.10, 0.20, 1)
    sky.inputs[1].default_value = 0.55
    box("divar", (0, 0.4, H / 2), (W * 3, 0.6, H), st, 0)
    bw = W / bays
    for rep in (-1, 0, 1):
        rnd.seed(7 + int(what[-1]))
        ox = rep * W
        for b in range(bays):
            cx = ox - W / 2 + bw * (b + 0.5)
            # Dükan vitrini
            glow = rnd.choice([("ffd9a8", 1.8), ("ffe9d0", 1.6), ("ffc27a", 1.6), ("ffd0c4", 1.4)])
            shop = room("vitrin-" + glow[0], glow[0], glow[1] * 0.5, g - 1.6, 0.2)
            if what == "fasad3":
                box("vitrin", (cx, 0.06, 1.9), (bw * 0.84, 0.02, 3.0), shop, 0)
                box("tente", (cx, -0.35, 3.62), (bw * 0.9, 0.9, 0.12), mat(f"tente{b % 3}", ("3a0d1f", "1d1a22", "4a3320")[b % 3], 0.8), 0.02, 1, Matrix.Rotation(0.3, 3, "X"))
            else:
                arch(cx, 0.35, bw * 0.62, g - 1.35, 0.34, -0.18, trim, shop, 0.2)
            # Rəflər və üstündəki xırda mallar
            sw = bw * (0.8 if what == "fasad3" else 0.6)
            for k in range(4):
                sz = 0.55 + k * 0.62
                box("ref", (cx, 0.02, sz), (sw, 0.03, 0.045), mat("ref", "2b1a14", 0.8), 0)
                x = -sw / 2 + 0.08
                while x < sw / 2 - 0.12:
                    ww, hh = rnd.uniform(0.07, 0.2), rnd.uniform(0.14, 0.46)
                    c = rnd.choice(["3a2018", "6b3a22", "7a2338", "2a2832", "8a6a48", "4d5a4a", "a08468"])
                    if rnd.random() < 0.82 and x + ww < sw / 2:
                        box("mal", (cx + x + ww / 2, 0.025, sz + hh / 2), (ww, 0.03, hh), mat("mal-" + c, c, 0.8, 0, 0.28), 0.015, 1)
                    x += ww + rnd.uniform(0.02, 0.09)
            box("cerciv", (cx, 0.0, 1.9), (0.06, 0.06, 3.1), frame, 0)
            for f in range(floors):
                z = g + f * fh + 0.75
                if what == "fasad3":
                    window(cx, z, bw * 0.56, fh * 0.56, trim, rnd, warm, frame, False)
                else:
                    window(cx, z, bw * 0.40, fh * (0.66 if f < floors - 1 else 0.6), trim, rnd, warm, frame, (f == floors - 1) if what == "fasad2" else f in (0, floors - 1))
                    if (b + f) % 3 == 1 and f:
                        balcony(cx, z - 0.12, bw * 0.78)
            if what != "fasad3":
                x = ox - W / 2 + bw * b
                box("pilyastr", (x, -0.02, g + floors * fh / 2), (0.42, 0.3, floors * fh), trim, 0.03, 2)
                box("kapitel", (x, -0.08, g + floors * fh - 0.2), (0.62, 0.46, 0.34), trim, 0.06, 3)
                light("SPOT", (x, -1.5, g - 0.4), 1500, (1, .62, .30), 0.05, (x, 0.05, g + 7), 1.0, 1.5)
            elif b % 2 == 0:
                light("SPOT", (ox - W / 2 + bw * b, -2.2, g - 0.6), 1800, (1, .70, .44), 0.05, (ox - W / 2 + bw * b, 0, g + 11), 1.0, 1.4)
            light("AREA", (cx, -1.6, 3.7), 45, (1, .76, .5), 1.2, (cx, -0.4, 0))
    for z, hgt, d in ((g - 0.15, 0.3, 0.55), (g + floors * fh + 0.15, 0.3, 0.7), (H - 0.75, 0.28, 1.0), (H - 0.42, 0.2, 1.2)):
        box("karniz", (0, -d / 2 + 0.15, z), (W * 3, d, hgt), trim, 0.05, 3)
    if what != "fasad3":
        for i in range(-90, 91):
            box("disli", (i * 0.4, -0.36, H - 0.98), (0.18, 0.3, 0.2), trim, 0.02, 1)
    light("AREA", (0, -14, 9), 260, (.72, .42, .75), 14, (0, 0, 9))
    s.cycles.samples = 40
    shoot(what, (0, H / 2), W, H, (1024, round(1024 * H / W)))
    print("OLCU", what, W, round(H, 2))
elif what == "palma":
    rnd = random.Random(3)
    bark = mat("qabiq", "5a4634", 0.95)
    leafm = mat("yarpaq", "3f5a2c", 0.6)
    rings = []
    for i in range(46):
        z = i * 0.14
        rings.append(((0.10 * math.sin(z * 0.45), 0, z), 0.155 - z * 0.006 + (0.022 if i % 2 else 0), 0.155 - z * 0.006 + (0.022 if i % 2 else 0)))
    tube("govde", rings, bark, 14)
    top = Vector((0.10 * math.sin(6.3 * 0.45), 0, 6.3))
    bm = bmesh.new()
    for i in range(58):
        a = i * 2.39996
        up = 1.25 - 1.9 * (i / 58) ** 0.9
        L = rnd.uniform(2.0, 2.6)
        d = Vector((math.cos(a) * math.cos(up), math.sin(a) * math.cos(up), math.sin(up)))
        p = top.copy()
        side = d.cross(Vector((0, 0, 1))).normalized()
        n = 34
        for k in range(n):
            q = p + d * (L / n)
            d = (d + Vector((0, 0, -0.052 - 0.018 * rnd.random()))).normalized()
            w = 0.62 * math.sin(math.pi * min(1, (k + 3) / (n + 1)) ** 0.8) + 0.05
            nrm = side.cross(d).normalized()
            for sd in (-1, 1):
                tip = p + side * sd * w * 0.86 + d * w * 0.62 - nrm * -0.0 + Vector((0, 0, -0.22 * w - rnd.random() * 0.08))
                bm.faces.new([bm.verts.new(v) for v in (p, p + d * 0.05, tip)])
            r = 0.014 * (1 - k / n) + 0.004
            bm.faces.new([bm.verts.new(v) for v in (p - side * r, p + side * r, q + side * r, q - side * r)])
            p = q
    obj("yarpaqlar", bm, leafm, False)
    sky.inputs[0].default_value = (0.2, 0.09, 0.2, 1)
    sky.inputs[1].default_value = 0.9
    light("SPOT", (0.7, -1.6, 0.1), 7000, (1, .75, .42), 0.1, (0, 0, 6.6), 0.8, 0.9)
    light("SPOT", (-0.9, -1.2, 0.1), 5000, (1, .7, .4), 0.1, (0, 0, 6.4), 0.8, 1.0)
    light("AREA", (-6, 3, 9), 1500, (.9, .45, .75), 4, (0, 0, 6))
    shoot("palma", (0, 4.25), 6.0, 8.6, (536, 768), True)
elif what == "agac":
    rnd = random.Random(5)
    bark = mat("qabiq", "3d3027", 0.95)
    leafm = mat("yarpaq", "35502a", 0.65)
    tube("govde", [((0, 0, 0), .2, .2), ((.03, 0, 1.2), .15, .15), ((-.02, 0, 2.4), .13, .13), ((.05, 0, 3.6), .08, .08)], bark, 12)
    blobs = []
    for i in range(26):
        a = i * 2.39996
        r = 1.55 * math.sqrt((i + .5) / 26)
        z = 4.0 + rnd.uniform(-0.75, 1.5) * (1 - r / 2.6)
        blobs.append((Vector((math.cos(a) * r, math.sin(a) * r, z)), rnd.uniform(.6, .95)))
        tube("budaq", [((0, 0, 2.2), .05, .05), ((math.cos(a) * r * .5, math.sin(a) * r * .5, 3.1), .035, .035), (blobs[-1][0], .012, .012)], bark, 6)
    bm = bmesh.new()
    for c, r in blobs:
        for _ in range(1500):
            v = Vector((rnd.gauss(0, 1), rnd.gauss(0, 1), rnd.gauss(0, 1))).normalized()
            p = c + v * r * rnd.uniform(.72, 1.06)
            u = Vector((rnd.gauss(0, 1), rnd.gauss(0, 1), rnd.gauss(0, 1))).normalized()
            t = (u.cross(v) + v * .3).normalized()
            b = t.cross(u).normalized()
            l = rnd.uniform(.09, .15)
            bm.faces.new([bm.verts.new(q) for q in (p, p + t * l * .5 + b * l * .28, p + t * l, p + t * l * .5 - b * l * .28)])
    obj("yarpaqlar", bm, leafm, False)
    sky.inputs[0].default_value = (0.2, 0.09, 0.2, 1)
    sky.inputs[1].default_value = 0.8
    light("SPOT", (0.9, -2.2, 0.1), 5200, (1, .78, .45), 0.1, (0, 0, 4.4), 0.8, 1.3)
    light("AREA", (-6, 3, 8), 1500, (.9, .45, .75), 4, (0, 0, 4))
    shoot("agac", (0, 3.1), 5.6, 6.2, (580, 642), True)
