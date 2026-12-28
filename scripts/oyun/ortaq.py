"""
Oyunun modelləri üçün ortaq hissələr. +Y irəli, +X sağ, +Z yuxarı, metrlə.

İşə salmaq (Blender 5.3, pəncərəsiz):
  blender -b --factory-startup -P scripts/oyun/kuryer.py -- <müvəqqəti qovluq>
  blender -b --factory-startup -P scripts/oyun/masinlar.py -- <müvəqqəti qovluq>
  blender -b --factory-startup -P scripts/oyun/seher.py -- <müvəqqəti qovluq> fasad1|fasad2|fasad3|palma|agac
Modellər birbaşa public/oyun-a yazılır. seher.py müvəqqəti qovluğa png yazır, onu webp edib public/oyun-a qoymaq lazımdır.
"""
import bpy, bmesh, math, os, sys
from mathutils import Vector, Matrix

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
OUT = os.path.join(ROOT, "public", "oyun")
TMP = sys.argv[sys.argv.index("--") + 1] if "--" in sys.argv else OUT


def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    s = bpy.context.scene
    s.render.engine = "CYCLES"
    s.cycles.samples = 48
    s.cycles.use_denoising = True
    try:
        p = bpy.context.preferences.addons["cycles"].preferences
        p.compute_device_type = "OPTIX"
        p.get_devices()
        for d in p.devices:
            d.use = d.type == "OPTIX"
        s.cycles.device = "GPU"
    except Exception as e:
        print("GPU yoxdur, CPU işləyir:", e)
    return s


def mat(name, color, rough=0.5, metal=0.0, glow=0.0, coat=0.0):
    m = bpy.data.materials.get(name)
    if m:
        return m
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    b = next(n for n in m.node_tree.nodes if n.type == "BSDF_PRINCIPLED")
    c = tuple(((v / 255) / 12.92 if v / 255 <= 0.04045 else ((v / 255 + 0.055) / 1.055) ** 2.4) for v in bytes.fromhex(color)) + (1,)
    b.inputs["Base Color"].default_value = c
    b.inputs["Roughness"].default_value = rough
    b.inputs["Metallic"].default_value = metal
    if glow:
        b.inputs["Emission Color"].default_value = c
        b.inputs["Emission Strength"].default_value = glow
    return m


def obj(name, bm, m, smooth=True):
    me = bpy.data.meshes.new(name)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(me)
    bm.free()
    o = bpy.data.objects.new(name, me)
    bpy.context.collection.objects.link(o)
    for x in m if isinstance(m, (list, tuple)) else [m]:
        me.materials.append(x)
    if smooth:
        me.polygons.foreach_set("use_smooth", [True] * len(me.polygons))
    return o


def apply(o):
    """Modifikatorları mesh-ə çevirir"""
    dg = bpy.context.evaluated_depsgraph_get()
    me = bpy.data.meshes.new_from_object(o.evaluated_get(dg))
    o.modifiers.clear()
    o.data = me
    return o


def mod(o, kind, **kw):
    m = o.modifiers.new(kind, kind)
    for k, v in kw.items():
        setattr(m, k, v)
    return o


def tube(name, rings, m, sides=16, power=2.0, cap=True):
    """rings: (mərkəz, yan radius, üst radius[, güc]). Kəsiklər yolun istiqamətinə perpendikulyardır."""
    bm = bmesh.new()
    pts = [Vector(r[0]) for r in rings]
    prev = []
    for i, r in enumerate(rings):
        d = (pts[min(i + 1, len(pts) - 1)] - pts[max(i - 1, 0)]).normalized()
        ref = Vector((0, 0, 1)) if abs(d.z) < 0.85 else Vector((0, 1, 0))
        side = d.cross(ref).normalized()
        up = side.cross(d).normalized()
        p = r[3] if len(r) > 3 else power
        ring = []
        for k in range(sides):
            a = 2 * math.pi * k / sides
            c, s = math.cos(a), math.sin(a)
            ring.append(bm.verts.new(pts[i] + side * (math.copysign(abs(c) ** (2 / p), c) * r[1]) + up * (math.copysign(abs(s) ** (2 / p), s) * r[2])))
        if prev:
            for k in range(sides):
                bm.faces.new((prev[k], prev[(k + 1) % sides], ring[(k + 1) % sides], ring[k]))
        elif cap:
            bm.faces.new(ring)
        prev = ring
    if cap:
        bm.faces.new(prev)
    return obj(name, bm, m)


#: Çoxlu xırda hissəsi olan səhnələr üçün: modifikatorsuz, düz üzlü
FAST = False


def box(name, center, size, m, bevel=0.02, seg=3, rot=None):
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1)
    bmesh.ops.scale(bm, vec=size, verts=bm.verts)
    if FAST and bevel:
        bmesh.ops.bevel(bm, geom=bm.edges[:], offset=min(bevel, min(size) * 0.45), segments=seg, profile=0.5, affect="EDGES")
    if rot:
        bmesh.ops.rotate(bm, matrix=rot, verts=bm.verts)
    bmesh.ops.translate(bm, vec=center, verts=bm.verts)
    o = obj(name, bm, m, not FAST)
    if bevel and not FAST:
        mod(o, "BEVEL", width=bevel, segments=seg, limit_method="ANGLE")
        mod(o, "WEIGHTED_NORMAL")
        apply(o)
    return o


def ball(name, center, size, m, seg=24, rot=None):
    bm = bmesh.new()
    bmesh.ops.create_uvsphere(bm, u_segments=seg, v_segments=seg * 2 // 3, radius=1)
    bmesh.ops.scale(bm, vec=size, verts=bm.verts)
    if rot:
        bmesh.ops.rotate(bm, matrix=rot, verts=bm.verts)
    bmesh.ops.translate(bm, vec=center, verts=bm.verts)
    return obj(name, bm, m)


def ring(name, center, big, small, m, seg=32, sides=10, flat=1.0):
    """Oxu X olan halqa: təkər, disk"""
    bm = bmesh.new()
    rows = []
    for i in range(seg):
        a = 2 * math.pi * i / seg
        row = []
        for k in range(sides):
            b = 2 * math.pi * k / sides
            r = big + small * math.cos(b)
            row.append(bm.verts.new((center[0] + small * flat * math.sin(b), center[1] + r * math.cos(a), center[2] + r * math.sin(a))))
        rows.append(row)
    for i in range(seg):
        for k in range(sides):
            bm.faces.new((rows[i][k], rows[(i + 1) % seg][k], rows[(i + 1) % seg][(k + 1) % sides], rows[i][(k + 1) % sides]))
    return obj(name, bm, m)


def disc(name, center, radius, depth, m, seg=28, bevel=0.0):
    """Oxu X olan silindr"""
    bm = bmesh.new()
    bmesh.ops.create_cone(bm, cap_ends=True, segments=seg, radius1=radius, radius2=radius, depth=depth)
    bmesh.ops.rotate(bm, matrix=Matrix.Rotation(math.pi / 2, 3, "Y"), verts=bm.verts)
    bmesh.ops.translate(bm, vec=center, verts=bm.verts)
    o = obj(name, bm, m)
    mod(o, "BEVEL", width=bevel or radius * 0.05, segments=2, limit_method="ANGLE")
    mod(o, "WEIGHTED_NORMAL")
    return apply(o)


def join(objs, name):
    bpy.ops.object.select_all(action="DESELECT")
    for o in objs:
        o.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]
    bpy.ops.object.join()
    o = bpy.context.view_layer.objects.active
    o.name = name
    return o


def bake_ao(objs, dist=0.6):
    """Kölgəli yerləri təpə rənginə yazır: oyunda ayrıca işıq hesablanmır"""
    s = bpy.context.scene
    w = s.world or bpy.data.worlds.new("w")
    s.world = w
    try:
        w.light_settings.distance = dist
    except Exception:
        pass
    ground = box("yer", (0, 0, -0.01), (12, 12, 0.02), mat("yer", "808080"), 0)
    for o in objs:
        bpy.ops.object.select_all(action="DESELECT")
        o.select_set(True)
        bpy.context.view_layer.objects.active = o
        a = o.data.color_attributes.get("Color") or o.data.color_attributes.new("Color", "BYTE_COLOR", "POINT")
        o.data.color_attributes.active_color = a
        o.data.color_attributes.render_color_index = o.data.color_attributes.active_color_index
        bpy.ops.object.bake(type="AO", target="VERTEX_COLORS")
        # Tam qara künc olmasın
        for c in a.data:
            v = 0.3 + 0.7 * c.color[0]
            c.color = (v, v, v, 1)
    bpy.data.objects.remove(ground)


def export(path, objs):
    bpy.ops.object.select_all(action="DESELECT")
    for o in objs:
        o.select_set(True)
    known = bpy.ops.export_scene.gltf.get_rna_type().properties.keys()
    want = dict(filepath=path, export_format="GLB", use_selection=True, export_apply=True, export_yup=True, export_texcoords=False,
                export_vertex_color="ACTIVE", export_all_vertex_colors=False, export_active_vertex_color_when_no_material=True, export_animations=False)
    bpy.ops.export_scene.gltf(**{k: v for k, v in want.items() if k in known})
    print("YAZILDI", path, os.path.getsize(path) // 1024, "KB", sum(len(o.data.polygons) for o in objs), "üz")


def look(path, at, eye, size=(900, 900), lens=50):
    """Yoxlama üçün kadr"""
    s = bpy.context.scene
    if not s.world:
        s.world = bpy.data.worlds.new("w")
    s.world.use_nodes = True
    bg = next(n for n in s.world.node_tree.nodes if n.type == "BACKGROUND")
    bg.inputs[0].default_value = (0.25, 0.2, 0.3, 1)
    if "goz" not in bpy.data.objects:
        for pos, e, c in (((-3, -4, 5), 350, (1, 0.8, 0.7)), ((4, 2, 3), 250, (0.8, 0.6, 1))):
            l = bpy.data.lights.new("isiq", "AREA")
            l.energy, l.color, l.size = e, c, 2
            lo = bpy.data.objects.new("isiq", l)
            lo.location = pos
            lo.rotation_euler = (Vector(at) - Vector(pos)).to_track_quat("-Z", "Y").to_euler()
            bpy.context.collection.objects.link(lo)
        c = bpy.data.objects.new("goz", bpy.data.cameras.new("goz"))
        bpy.context.collection.objects.link(c)
        s.camera = c
    c = s.camera
    c.data.lens = lens
    c.location = eye
    c.rotation_euler = (Vector(at) - Vector(eye)).to_track_quat("-Z", "Y").to_euler()
    s.render.resolution_x, s.render.resolution_y = size
    s.render.filepath = path
    bpy.ops.render.render(write_still=True)
