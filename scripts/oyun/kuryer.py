"""Moped və kuryer: public/oyun/kuryer.glb"""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from ortaq import *

reset()
pink = mat("boya", "a80d45", 0.28, 0.15)
dark = mat("plastik", "141216", 0.55)
rubber = mat("rezin", "0b0a0b", 0.85)
metal = mat("metal", "8d8b90", 0.3, 0.9)
cloth = mat("parca", "19161c", 0.88)
jacket = mat("godekce", "8c0f3d", 0.8)
strip = mat("zolaq", "d9d6dc", 0.45)
helmet = mat("debilqe", "1a171c", 0.18, 0.1)
visor = mat("visor", "050507", 0.05, 0.4)
bag = mat("canta", "b00f49", 0.62)
red = mat("arxa-isiq", "ff1a1a", 0.3, 0, 4)
amber = mat("donme", "c05a10", 0.3)
plate = mat("nomre", "d8d8d8", 0.5)

parts = []
add = parts.append

# Təkərlər
for y, z in ((-0.62, 0.25), (0.72, 0.25)):
    add(ring("teker", (0, y, z), 0.19, 0.062, rubber, 40, 12))
    add(ring("disk", (0, y, z), 0.135, 0.016, metal, 32, 8))
    add(disc("gobek", (0, y, z), 0.045, 0.13, metal, 20))
    for i in range(5):
        a = math.tau * i / 5
        add(tube("mil", [((0, y + 0.03 * math.cos(a), z + 0.03 * math.sin(a)), 0.02, 0.014), ((0, y + 0.135 * math.cos(a), z + 0.135 * math.sin(a)), 0.014, 0.01)], metal, 8))

# Arxa gövdə, oturacaq, ayaqaltı, ön qalxan
add(mod(tube("govde", [((0, -0.98, 0.70), 0.05, 0.04), ((0, -0.93, 0.68), 0.10, 0.075), ((0, -0.78, 0.63), 0.155, 0.125), ((0, -0.55, 0.57), 0.175, 0.17), ((0, -0.3, 0.52), 0.165, 0.19), ((0, -0.08, 0.45), 0.14, 0.17), ((0, 0.02, 0.38), 0.11, 0.1)], pink, 20, 2.6), "SUBSURF", levels=1))
add(mod(tube("oturacaq", [((0, -0.80, 0.765), 0.10, 0.025), ((0, -0.7, 0.785), 0.15, 0.045), ((0, -0.4, 0.785), 0.155, 0.055), ((0, -0.1, 0.755), 0.13, 0.05), ((0, 0.02, 0.72), 0.08, 0.03)], dark, 18, 2.6), "SUBSURF", levels=1))
add(box("ayaqalti", (0, 0.2, 0.29), (0.34, 0.56, 0.07), dark, 0.03))
add(box("alt", (0, -0.05, 0.27), (0.2, 0.7, 0.12), dark, 0.03))
add(mod(tube("qalxan", [((0, 0.40, 0.27), 0.17, 0.035), ((0, 0.47, 0.45), 0.2, 0.05), ((0, 0.50, 0.68), 0.19, 0.06), ((0, 0.44, 0.9), 0.14, 0.055), ((0, 0.40, 0.98), 0.1, 0.03)], pink, 20, 2.4), "SUBSURF", levels=1))
add(mod(tube("qanad", [((0, 0.42, 0.42), 0.05, 0.02), ((0, 0.52, 0.52), 0.078, 0.03), ((0, 0.70, 0.555), 0.08, 0.03), ((0, 0.88, 0.49), 0.07, 0.025), ((0, 0.95, 0.42), 0.04, 0.012)], pink, 14, 2.6), "SUBSURF", levels=1))
for x in (-0.075, 0.075):
    add(tube("cengel", [((x, 0.72, 0.25), 0.022, 0.022), ((x * 0.8, 0.52, 0.72), 0.022, 0.022)], metal, 10))
# Mühərrik, səsboğucu, amortizator
add(box("muherrik", (-0.13, -0.45, 0.27), (0.1, 0.5, 0.17), dark, 0.04))
add(mod(tube("sesbogucu", [((0.17, -0.25, 0.24), 0.035, 0.035), ((0.185, -0.42, 0.26), 0.06, 0.07), ((0.19, -0.85, 0.34), 0.062, 0.075), ((0.19, -0.89, 0.35), 0.03, 0.035)], dark, 16), "SUBSURF", levels=1))
add(disc("boru", (0.19, -0.88, 0.35), 0.03, 0.03, metal, 16))
for x in (-0.12, 0.12):
    add(tube("amort", [((x, -0.65, 0.28), 0.022, 0.022), ((x, -0.55, 0.55), 0.022, 0.022)], metal, 10))
# Arxa qanad, nömrə, işıqlar
add(box("arxa-qanad", (0, -0.97, 0.47), (0.17, 0.025, 0.27), dark, 0.008, 2, Matrix.Rotation(-0.35, 3, "X")))
add(box("nomre", (0, -1.0, 0.475), (0.15, 0.008, 0.11), plate, 0.004, 1, Matrix.Rotation(-0.35, 3, "X")))
add(box("fara-arxa", (0, -0.985, 0.695), (0.2, 0.05, 0.05), red, 0.018, 3))
for x in (-0.15, 0.15):
    add(ball("donme", (x, -0.95, 0.69), (0.035, 0.035, 0.022), amber, 14))
# Sükan, güzgülər
add(tube("sukan", [((-0.36, 0.36, 1.03), 0.014, 0.014), ((-0.2, 0.42, 1.03), 0.014, 0.014), ((0, 0.43, 1.0), 0.03, 0.03), ((0.2, 0.42, 1.03), 0.014, 0.014), ((0.36, 0.36, 1.03), 0.014, 0.014)], metal, 10))
add(mod(tube("bas", [((-0.12, 0.44, 1.01), 0.03, 0.03), ((0, 0.45, 1.03), 0.09, 0.07), ((0.12, 0.44, 1.01), 0.03, 0.03)], pink, 16), "SUBSURF", levels=1))
for s in (-1, 1):
    add(tube("tutacaq", [((s * 0.24, 0.405, 1.03), 0.019, 0.019), ((s * 0.38, 0.35, 1.03), 0.019, 0.019)], rubber, 12))
    add(tube("guzgu-mil", [((s * 0.22, 0.42, 1.04), 0.006, 0.006), ((s * 0.33, 0.44, 1.24), 0.006, 0.006)], dark, 8))
    add(ball("guzgu", (s * 0.36, 0.45, 1.27), (0.07, 0.018, 0.045), dark, 16))
    add(ball("guzgu-sus", (s * 0.36, 0.438, 1.27), (0.06, 0.01, 0.037), visor, 16))
# Baqaj və termoçanta
for x in (-0.12, 0.12):
    add(tube("baqaj", [((x, -0.5, 0.80), 0.01, 0.01), ((x, -1.0, 0.82), 0.01, 0.01)], metal, 8))
BX, BY, BZ = 0.47, 0.42, 0.46
cy, cz = -0.80, 0.84 + BZ / 2
b = box("canta", (0, cy, cz), (BX, BY, BZ), bag, 0.035, 4)
bm = bmesh.new()
bm.from_mesh(b.data)
for ax, c in ((0, 0), (1, cy), (2, cz)):
    for d in (-0.16, -0.08, 0, 0.08, 0.16):
        co, no = [0, 0, 0], [0, 0, 0]
        co[ax], no[ax] = c + d, 1
        bmesh.ops.bisect_plane(bm, geom=bm.verts[:] + bm.edges[:] + bm.faces[:], plane_co=co, plane_no=no)
bm.to_mesh(b.data)
bm.free()
add(b)
add(box("canta-qapaq", (0, cy, cz + BZ / 2 - 0.045), (BX + 0.014, BY + 0.014, 0.07), bag, 0.03, 4))
add(box("canta-dib", (0, cy, cz - BZ / 2 + 0.035), (BX + 0.01, BY + 0.01, 0.07), dark, 0.025, 3))
add(box("canta-zolaq", (0, cy, cz + BZ / 2 - 0.1), (BX + 0.006, BY + 0.006, 0.02), strip, 0.004, 1))
for x in (-1, 1):
    for y in (-1, 1):
        add(tube("kunc", [((x * (BX / 2 - 0.008), cy + y * (BY / 2 - 0.008), cz - BZ / 2 + 0.05), 0.017, 0.017), ((x * (BX / 2 - 0.008), cy + y * (BY / 2 - 0.008), cz + BZ / 2 - 0.09), 0.017, 0.017)], dark, 10))


def body(name, pieces, m, detail, wrinkle):
    """Ayrı hissələri bir parçaya əridir, qırışlar əlavə edir"""
    o = join([apply(mod(p, "SUBSURF", levels=1)) for p in pieces], name)
    mod(o, "REMESH", mode="VOXEL", voxel_size=0.0105, use_smooth_shade=True)
    mod(o, "SMOOTH", factor=0.6, iterations=6)
    t = bpy.data.textures.new(name, "CLOUDS")
    t.noise_scale, t.noise_depth = 0.075, 3
    mod(o, "DISPLACE", texture=t, strength=wrinkle, mid_level=0.5, texture_coords="GLOBAL")
    mod(o, "DECIMATE", ratio=detail)
    apply(o)
    o.data.materials.clear()
    for x in m:
        o.data.materials.append(x)
    return o


def cut(o, z0, z1, index, test=lambda c: True):
    """İki hündürlük arasını düz kəsib başqa materiala keçirir"""
    bm = bmesh.new()
    bm.from_mesh(o.data)
    for z in (z0, z1):
        bmesh.ops.bisect_plane(bm, geom=bm.verts[:] + bm.edges[:] + bm.faces[:], plane_co=(0, 0, z), plane_no=(0, 0, 1))
    for f in bm.faces:
        c = f.calc_center_median()
        if z0 < c.z < z1 and test(c):
            f.material_index = index
    bm.to_mesh(o.data)
    bm.free()


sh = 1.40
torso = [tube("t", [((0, -0.20, 0.80), 0.15, 0.12), ((0, -0.21, 0.92), 0.165, 0.125), ((0, -0.18, 1.08), 0.165, 0.125), ((0, -0.12, 1.25), 0.19, 0.135), ((0, -0.07, 1.37), 0.185, 0.115), ((0, -0.03, 1.45), 0.10, 0.08), ((0, 0.0, 1.50), 0.062, 0.062)], jacket, 20, 2.3)]
for s in (-1, 1):
    torso.append(tube("qol", [((s * 0.10, -0.07, sh - 0.01), 0.075, 0.075), ((s * 0.205, -0.055, sh - 0.045), 0.068, 0.072), ((s * 0.275, 0.02, sh - 0.12), 0.064, 0.068), ((s * 0.325, 0.10, sh - 0.235), 0.055, 0.058), ((s * 0.335, 0.20, sh - 0.29), 0.052, 0.052), ((s * 0.322, 0.31, sh - 0.33), 0.042, 0.042)], jacket, 16))
j = body("godekce", torso, [jacket, strip, cloth], 0.34, 0.034)
cut(j, 0.99, 1.035, 1)
cut(j, 1.30, 1.70, 2)
cut(j, 0.60, 0.99, 2)
cut(j, 1.275, 1.30, 1)
add(j)

legs = [tube("t", [((-0.13, -0.2, 0.84), 0.09, 0.1), ((0, -0.2, 0.85), 0.12, 0.125), ((0.13, -0.2, 0.84), 0.09, 0.1)], cloth, 16)]
for s in (-1, 1):
    legs.append(tube("ayaq", [((s * 0.09, -0.2, 0.85), 0.095, 0.095), ((s * 0.15, -0.02, 0.87), 0.092, 0.09), ((s * 0.19, 0.16, 0.83), 0.077, 0.077), ((s * 0.20, 0.245, 0.755), 0.068, 0.07), ((s * 0.195, 0.225, 0.62), 0.062, 0.066), ((s * 0.18, 0.18, 0.45), 0.054, 0.056)], cloth, 16))
add(body("salvar", legs, [cloth], 0.30, 0.03))

for s in (-1, 1):
    r = Matrix.Rotation(s * -0.08, 3, "Z")
    add(apply(mod(mod(tube("ayaqqabi", [((s * 0.175, 0.115, 0.385), 0.038, 0.035), ((s * 0.177, 0.165, 0.40), 0.047, 0.055), ((s * 0.183, 0.25, 0.385), 0.048, 0.045), ((s * 0.19, 0.35, 0.365), 0.046, 0.032), ((s * 0.19, 0.39, 0.36), 0.03, 0.02)], rubber, 14, 2.4), "SUBSURF", levels=1), "SMOOTH", iterations=1)))
    add(tube("boyun", [((s * 0.18, 0.175, 0.48), 0.05, 0.05), ((s * 0.178, 0.165, 0.38), 0.045, 0.05)], rubber, 14))
    add(box("altliq", (s * 0.183, 0.25, 0.336), (0.092, 0.29, 0.022), strip, 0.009, 2, r))
    # Əlcək: ovuc və sükanı tutan barmaqlar
    add(ball("elcek", (s * 0.318, 0.352, 1.062), (0.043, 0.05, 0.034), rubber, 18))
    for i in range(4):
        x = s * (0.288 + i * 0.022)
        add(tube("barmaq", [((x, 0.365, 1.075), 0.0125, 0.0125), ((x, 0.408 - i * 0.008, 1.058), 0.0125, 0.0125), ((x, 0.412 - i * 0.008, 1.022), 0.011, 0.011), ((x, 0.375, 1.008), 0.009, 0.009)], rubber, 8))

# Dəbilqə
hc = Vector((0, 0.045, 1.615))
h = ball("debilqe", hc, (0.128, 0.152, 0.142), helmet, 40)
for v in h.data.vertices:
    p = v.co - hc
    if p.z < -0.07:
        p.z = -0.07 + (p.z + 0.07) * 0.55
    if p.y > 0.05 and p.z < 0:
        p.y += 0.018 * min(1, -p.z / 0.07)
    v.co = hc + p
add(h)
v = ball("visor", hc + Vector((0, 0.006, 0.008)), (0.1295, 0.153, 0.1), visor, 40)
bm = bmesh.new()
bm.from_mesh(v.data)
for co, no in (((0, 0.045 + 0.035, 0), (0, -1, 0)), ((0, 0, hc.z + 0.055), (0, 0, 1)), ((0, 0, hc.z - 0.045), (0, 0, -1))):
    bmesh.ops.bisect_plane(bm, geom=bm.verts[:] + bm.edges[:] + bm.faces[:], plane_co=co, plane_no=no, clear_outer=True)
bm.to_mesh(v.data)
bm.free()
add(v)
add(tube("debilqe-kant", [(hc + Vector((0, 0, -0.105)), 0.098, 0.115), (hc + Vector((0, 0, -0.12)), 0.095, 0.112)], rubber, 32))
band = ball("debilqe-zolaq", hc, (0.1295, 0.1535, 0.1435), bag, 40)
bm = bmesh.new()
bm.from_mesh(band.data)
for x in (-0.028, 0.028):
    bmesh.ops.bisect_plane(bm, geom=bm.verts[:] + bm.edges[:] + bm.faces[:], plane_co=(x, 0, 0), plane_no=(1 if x > 0 else -1, 0, 0), clear_outer=True)
for co, no in (((0, 0, hc.z - 0.05), (0, 0, -1)), ((0, hc.y + 0.115, 0), (0, 1, 0))):
    bmesh.ops.bisect_plane(bm, geom=bm.verts[:] + bm.edges[:] + bm.faces[:], plane_co=co, plane_no=no, clear_outer=True)
bm.to_mesh(band.data)
bm.free()
add(band)

for p in parts:
    if p.modifiers:
        apply(p)
o = join(parts, "kuryer")
look(os.path.join(TMP, "kuryer-arxa.png"), (0, -0.2, 0.95), (0.5, -5.2, 2.3), lens=75)
look(os.path.join(TMP, "kuryer-yan.png"), (0, -0.1, 0.9), (3.6, -3.0, 1.9), lens=60)
bake_ao([o])
export(os.path.join(OUT, "kuryer.glb"), [o])
