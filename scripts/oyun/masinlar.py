"""Yoldakı maşınlar: public/oyun/masinlar.glb. Hər maşın ayrıca obyektdir, "boya" materialının rəngini oyun seçir."""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from ortaq import *

reset()
paint = mat("boya", "ffffff", 0.3, 0.2)
glass = mat("suse", "08070b", 0.06, 0.3)
dark = mat("plastik", "121014", 0.6)
rubber = mat("rezin", "0a090a", 0.9)
metal = mat("metal", "9a989e", 0.3, 0.9)
red = mat("arxa-isiq", "ff1414", 0.3, 0, 4)
lens = mat("arxa-suse", "4a0508", 0.15)
white = mat("on-isiq", "fff1d8", 0.2, 0, 6)
plate = mat("nomre", "dcdcdc", 0.5)
amber = mat("taksi", "ffb84a", 0.4, 0, 3)


def lerp(table, y):
    for (a, *va), (b, *vb) in zip(table, table[1:]):
        if y <= b:
            t = max(0, (y - a) / (b - a))
            t = t * t * (3 - 2 * t)
            return [p + (q - p) * t for p, q in zip(va, vb)]
    return list(table[-1][1:])


def shell(name, stations, table, pillars):
    """Kuzov: hər kəsikdə (en, çiyin hündürlüyü, dam eni, dam hündürlüyü, alt)"""
    bm = bmesh.new()
    rows = []
    for y in stations:
        w, h, rw, rh, low = lerp(table, y)
        cab = rh - h
        side = [(w * 0.90, low), (w * 0.985, low + 0.05), (w, low + (h - low) * 0.45), (w * 0.992, low + (h - low) * 0.74), (w * 0.955, h - 0.025), (w * 0.93, h)]
        if cab > 0.03:
            top = [(w * 0.915, h + 0.012), (rw + (w * 0.915 - rw) * 0.1, rh - cab * 0.12), (rw * 0.93, rh - 0.022), (rw * 0.5, rh), (0, rh + 0.006)]
        else:
            top = [(w * 0.90, h + 0.006), (w * 0.82, h + 0.012), (w * 0.72, h + 0.016), (w * 0.4, h + 0.022), (0, h + 0.024)]
        prof = side + top
        full = [(x, z) for x, z in prof] + [(-x, z) for x, z in reversed(prof[:-1])]
        rows.append([bm.verts.new((x, y, z)) for x, z in full])
    n = len(rows[0])
    for i in range(len(rows) - 1):
        for k in range(n - 1):
            f = bm.faces.new((rows[i][k], rows[i][k + 1], rows[i + 1][k + 1], rows[i + 1][k]))
            c = f.calc_center_median()
            m = min(k, n - 2 - k)
            zs = [v.co.z for v in f.verts]
            steep = abs(rows[i][n // 2].co.z - rows[i + 1][n // 2].co.z) / (stations[i + 1] - stations[i])
            cabin = lerp(table, c.y)
            if m == 6 and cabin[3] - cabin[1] > 0.16 and not any(a < c.y < b for a, b in pillars):
                f.material_index = 1
            if m >= 7 and steep > 0.28 and cabin[3] - cabin[1] > 0.1 and m >= 8:
                f.material_index = 1
    for r in (rows[0], rows[-1]):
        bm.faces.new(r)
    lowf = [rows[i][0] for i in range(len(rows))] + [rows[i][-1] for i in reversed(range(len(rows)))]
    bm.faces.new(lowf)
    o = obj(name, bm, [paint, glass])
    mod(o, "BEVEL", width=0.045, segments=3, limit_method="ANGLE", angle_limit=math.radians(50))
    mod(o, "WEIGHTED_NORMAL")
    return apply(o)


def wheels(ys, x, r, w):
    out = []
    for y in ys:
        for s in (-1, 1):
            out.append(disc("qovs", (s * (x + 0.004), y, r + 0.03), r + 0.055, w * 0.6, dark, 32, 0.004))
            out.append(disc("teker", (s * (x + 0.012), y, r), r, w * 0.62, rubber, 32, 0.03))
            out.append(disc("disk", (s * (x + 0.016), y, r), r * 0.66, w * 0.63, metal, 28, 0.012))
            out.append(disc("disk2", (s * (x + 0.019), y, r), r * 0.52, w * 0.63, dark, 24, 0.004))
            for i in range(5):
                a = math.tau * i / 5
                out.append(box("mil", (s * (x + w * 0.32), y + math.cos(a) * r * 0.32, r + math.sin(a) * r * 0.32), (0.02, r * 0.62, r * 0.17), metal, 0.006, 1, Matrix.Rotation(a, 3, "X")))
    return out


def common(back, front, w, light_z, plate_z, bump, led=True, tall=False):
    out = []
    for s in (-1, 1):
        if tall:
            out.append(box("al", (s * (w - 0.075), back + 0.02, light_z), (0.1, 0.09, 0.3), lens, 0.02))
            out.append(box("ai", (s * (w - 0.075), back - 0.012, light_z + 0.02), (0.05, 0.05, 0.2), red, 0.012))
        else:
            out.append(box("al", (s * (w - 0.19), back + 0.035, light_z), (0.34, 0.11, 0.13), lens, 0.025))
            out.append(box("ai", (s * (w - 0.19), back - 0.008, light_z + 0.022), (0.28, 0.05, 0.035), red, 0.01))
            out.append(box("ai", (s * (w - 0.07), back - 0.0, light_z - 0.01), (0.04, 0.06, 0.09), red, 0.01))
        out.append(box("oi", (s * (w - 0.2), front - 0.04, light_z - 0.12), (0.3, 0.14, 0.1), white, 0.03))
        out.append(box("tutqac", (s * (w - 0.24), back - 0.006, bump + 0.02), (0.14, 0.03, 0.035), lens, 0.008))
    if led and not tall:
        out.append(box("led", (0, back + 0.012, light_z + 0.022), (2 * w - 0.6, 0.05, 0.016), red, 0.005, 1))
    out.append(box("nomre", (0, back - 0.012, plate_z), (0.5, 0.02, 0.11), plate, 0.006, 1))
    out.append(box("nomre-yuva", (0, back - 0.004, plate_z + 0.01), (0.62, 0.02, 0.17), dark, 0.01, 2))
    out.append(box("bamper", (0, back + 0.05, bump - 0.05), (2 * w * 0.86, 0.16, 0.13), dark, 0.04))
    out.append(box("bamper-on", (0, front - 0.05, bump - 0.02), (2 * w * 0.8, 0.14, 0.17), dark, 0.04))
    out.append(box("barmaqliq", (0, front - 0.02, light_z - 0.2), (2 * w - 0.95, 0.12, 0.16), dark, 0.03))
    for s in (-1, 1):
        out.append(box("boru", (s * (w - 0.33), back + 0.0, bump - 0.055), (0.13, 0.09, 0.045), metal, 0.018))
    return out


def mirrors(w, y, z):
    return [ball("guzgu", (s * (w + 0.085), y, z), (0.095, 0.05, 0.065), paint, 16) for s in (-1, 1)]


grid = lambda a, b, n: [a + (b - a) * i / n for i in range(n + 1)]
cars = []

# Sedan
t = [(-2.32, .80, .72, .60, .72, .34), (-2.24, .86, .90, .62, .90, .27), (-2.0, .90, .955, .6, .955, .22), (-1.62, .915, .955, .56, .965, .2), (-0.98, .92, .95, .60, 1.37, .2), (-0.2, .92, .945, .63, 1.45, .2), (0.42, .92, .94, .61, 1.40, .2), (1.18, .915, .93, .60, .95, .2), (1.9, .89, .83, .6, .83, .22), (2.22, .82, .70, .6, .70, .26), (2.32, .72, .58, .5, .58, .32)]
cars.append(join([shell("sedan", grid(-2.32, 2.32, 34), t, [(-0.32, -0.22)])] + wheels((-1.42, 1.4), .865, .325, .2) + common(-2.30, 2.28, .88, .80, .60, .38) + mirrors(.9, .72, 1.0), "sedan"))
# Krossover
t = [(-2.26, .82, .85, .64, .85, .42), (-2.18, .89, 1.02, .66, 1.05, .34), (-2.02, .925, 1.05, .67, 1.30, .3), (-1.72, .935, 1.05, .68, 1.62, .28), (-0.3, .94, 1.04, .69, 1.70, .28), (0.5, .94, 1.03, .67, 1.64, .28), (1.22, .935, 1.02, .64, 1.06, .28), (1.95, .91, .95, .6, .95, .3), (2.2, .85, .82, .6, .82, .34), (2.28, .76, .7, .5, .7, .4)]
cars.append(join([shell("krossover", grid(-2.26, 2.28, 34), t, [(-0.4, -0.29), (-1.5, -1.36)])] + wheels((-1.36, 1.38), .872, .365, .23) + common(-2.24, 2.24, .9, .95, .68, .46) + mirrors(.92, .78, 1.12) + [box("spoyler", (0, -1.86, 1.592), (1.2, .3, .035), paint, .014), box("stop", (0, -2.015, 1.578), (.5, .03, .018), red, .005, 1)], "krossover"))
# Bakı taksisi: hündür damlı kebmen
t = [(-2.26, .78, .78, .6, .78, .38), (-2.16, .85, .98, .66, 1.12, .3), (-1.95, .875, 1.03, .68, 1.55, .26), (-1.6, .88, 1.03, .70, 1.76, .24), (-0.3, .885, 1.02, .71, 1.83, .24), (0.4, .885, 1.01, .69, 1.77, .24), (0.98, .88, 1.0, .64, 1.02, .24), (1.7, .84, .93, .55, .95, .26), (2.12, .78, .80, .5, .80, .3), (2.26, .68, .66, .4, .66, .36)]
cars.append(join([shell("taksi", grid(-2.26, 2.26, 34), t, [(-0.45, -0.33), (-1.45, -1.28), (.18, .26)])] + wheels((-1.38, 1.46), .828, .34, .2) + common(-2.24, 2.2, .84, .84, .62, .42, False) + mirrors(.87, .62, 1.12) + [box("taksi-lampa", (0, .1, 1.855), (.42, .14, .11), amber, .03)], "taksi"))
# Avtobus
W, L, H = 1.27, 11.4, 3.02
b0 = -L / 2
bus = [box("avtobus", (0, 0, .32 + (H - .32) / 2), (2 * W, L, H - .32), paint, .13, 5),
       box("arxa-suse", (0, b0 + .01, 2.05), (1.9, .06, .78), glass, .05), box("arxa-panel", (0, b0 + .005, 1.12), (1.6, .05, .72), dark, .04),
       box("on-suse", (0, -b0 - .01, 1.85), (2.2, .06, 1.35), glass, .06), box("damustu", (0, -.8, H + .11), (1.7, 5.2, .26), paint, .1),
       box("nomre", (0, b0 - .03, .62), (.5, .02, .11), plate, .006, 1), box("bamper", (0, b0 + .02, .45), (2.4, .16, .24), dark, .06),
       box("tablo", (0, b0 - .022, 2.66), (.95, .03, .2), amber, .01, 1), box("tablo-cerciv", (0, b0 - .008, 2.66), (1.1, .03, .28), dark, .02)]
for s in (-1, 1):
    bus.append(box("yan-suse", (s * W, .1, 1.95), (.04, L - 1.1, .98), glass, .05))
    for z in (.95, 1.18, 1.41):
        bus.append(disc("fara", (0, 0, 0), .078, .05, red if z != 1.18 else lens, 24, .01))
        bus[-1].data.transform(Matrix.Translation((s * 1.08, b0 - .015, z)) @ Matrix.Rotation(math.pi / 2, 4, "Z"))
    bus.append(box("on-fara", (s * .95, -b0, .78), (.34, .08, .16), white, .04))
    bus.append(box("stop", (s * .8, b0 - .02, 2.82), (.16, .03, .035), red, .008, 1))
    bus.append(ball("guzgu", (s * 1.42, -b0 + .1, 2.2), (.09, .07, .2), dark, 14))
cars.append(join(bus + wheels((-2.9, 3.0), 1.182, .47, .3), "avtobus"))

which = {"sedan": (4.7, 2.2), "krossover": (4.7, 2.2), "taksi": (4.7, 2.2), "avtobus": (9.5, 3.2)}
bpy.ops.object.select_all(action="DESELECT")
tint = {"sedan": 0, "krossover": 2.6, "taksi": 5.2, "avtobus": 8.4}
for c in cars:
    c.location.x = tint[c.name]
look(os.path.join(TMP, "masinlar.png"), (4.1, 0, .9), (2.2, -13, 3.4), (1500, 700), 42)
look(os.path.join(TMP, "masinlar-yan.png"), (3.4, 0, .9), (-6, 9, 3.0), (1500, 700), 48)
for c in cars:
    c.location.x = 0
    for d in cars:
        d.hide_render = d is not c
    bake_ao([c], 1.0)
for c in cars:
    c.hide_render = False
export(os.path.join(OUT, "masinlar.glb"), cars)
