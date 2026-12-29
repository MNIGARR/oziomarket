"""Alsovve hədiyyə qutusu (/hediyye/qutu): açıq qutu, içinə düzülən məhsullar, içlik kağızı və lent.
Hər şey eyni kamera istiqaməti və eyni işıqla çəkilir ki, sayt məhsulları qutunun şəklinə üst-üstə qoya bilsin.
  sehne-{ölçü}-{kağız}.png   açıq qutu, fonu ilə
  lent-{ölçü}-{rəng}.png     qutunun qabağındakı bant, şəffaf
  ic-{məhsul}.png            qutunun içində görünən məhsul, şəffaf
  topa-{kağız}-{1,2}.png     məhsulun dibini örtən kağız topası, şəffaf
  mehsul-{məhsul}.png        siyahıdakı kart üçün
  bagli-{ölçü}.png           ölçü seçimindəki bağlı qutu
  kagiz-{kağız}.png, bant-{rəng}.png, kunc.png   rəng nümunələri və səhifənin küncü
  olcu.json                  proyeksiya: santimetrdən şəklin nöqtəsinə (lib/boxStage.json)
blender -b --factory-startup -P scripts/blender/qutu.py -- RENDER_QOVLUĞU [--test] [ad ...]
Sonra: node scripts/qutu.mjs RENDER_QOVLUĞU"""
import json
import os
import sys
import time
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
from baza import *

ARGS = sys.argv[sys.argv.index("--") + 1:]
TEST = "--test" in ARGS
ARGS = [a for a in ARGS if a != "--test"]
OUT, ONLY = ARGS[0], ARGS[1:]
TEX = os.path.join(HERE, "teksturalar", "qutu")

# Ölçülər, sm: en, dərinlik, hündürlük, kameranın məsafəsi
SIZES = {"kicik": (20, 15, 8, 48.5), "orta": (25, 20, 10, 58), "boyuk": (30, 25, 12, 68)}
PAPERS = {"cehrayi": (253, 176, 200), "krem": (253, 238, 206), "bordo": (150, 20, 56), "benovseyi": (222, 192, 236)}
RIBBONS = {"bordo": (138, 4, 48), "cehrayi": (240, 150, 172), "qizili": (238, 212, 160), "qara": (12, 10, 12)}
PINK = lin(250, 196, 208)
ELEV, TURN, LENS = 31, 14, 42
FRAME = (1440, 1016)


# Material və kiçik hissələr --------------------------------------------------

def bsdf_of(m):
    return next(n for n in m.node_tree.nodes if n.type == "BSDF_PRINCIPLED")


def solid(name, rgb, rough=0.5, **inputs):
    m = plain(name, rgb, rough)
    for k, v in inputs.items():
        bsdf_of(m).inputs[k.replace("_", " ")].default_value = v
    return m


def satin(rgb):
    rgb = np.asarray(rgb)
    m = solid("atlas", rgb, 0.27, Anisotropic=0.6, Specular_IOR_Level=0.8)
    # Boyanmış sap: əks olunan işıq da lentin rəngindədir, tünd atlas bozarmır
    bsdf_of(m).inputs["Specular Tint"].default_value = (*(0.16 + 0.84 * rgb / max(rgb.max(), 1e-3)), 1)
    return m


def clear(tint=(1, 1, 1), haze=0.03):
    """Nazik şəffaf plastik və şüşə: arxasını sındırmır, kənarları parlayır"""
    m = bpy.data.materials.new("seffaf")
    m.use_nodes = True
    t = m.node_tree
    out = next(n for n in t.nodes if n.type == "OUTPUT_MATERIAL")
    tr, gl, df = (t.nodes.new(f"ShaderNodeBsdf{k}") for k in ("Transparent", "Glossy", "Diffuse"))
    tr.inputs[0].default_value = (*tint, 1)
    gl.inputs["Roughness"].default_value = 0.06
    df.inputs[0].default_value = (1, 0.97, 0.95, 1)
    lw = t.nodes.new("ShaderNodeLayerWeight")
    lw.inputs["Blend"].default_value = 0.22
    fr = t.nodes.new("ShaderNodeMath")
    fr.operation = "MULTIPLY_ADD"
    fr.inputs[1].default_value, fr.inputs[2].default_value = 0.42, 0.035
    t.links.new(lw.outputs["Facing"], fr.inputs[0])
    a, b = t.nodes.new("ShaderNodeMixShader"), t.nodes.new("ShaderNodeMixShader")
    a.inputs[0].default_value = haze
    t.links.new(tr.outputs[0], a.inputs[1])
    t.links.new(df.outputs[0], a.inputs[2])
    t.links.new(fr.outputs[0], b.inputs[0])
    t.links.new(a.outputs[0], b.inputs[1])
    t.links.new(gl.outputs[0], b.inputs[2])
    t.links.new(b.outputs[0], out.inputs["Surface"])
    return m


def glow(rgb, power):
    m = bpy.data.materials.new("isiqli")
    m.use_nodes = True
    b = bsdf_of(m)
    b.inputs["Base Color"].default_value = (0, 0, 0, 1)
    b.inputs["Emission Color"].default_value = (*rgb, 1)
    b.inputs["Emission Strength"].default_value = power
    return m


def grid(name, P, mat, wrap_u=False, wrap_v=False, color=(1, 1, 1), flat=False):
    P = np.asarray(P, float)
    C = np.broadcast_to(np.asarray(color, float), P.shape) if np.ndim(color) == 1 else color
    ob = mesh(name, P, faces(*P.shape[:2], wrap_u, wrap_v), C, mat)
    if flat:
        ob.data.shade_flat()
    return ob


def print_on(P, image, rough=0.45):
    """P: (sütun, sətir, 3) toru, soldan sağa və aşağıdan yuxarı. Üstünə şəffaf fonlu yazı çap olunur."""
    P = np.asarray(P, float)
    nu, nv = P.shape[:2]
    m = bpy.data.materials.new("cap")
    m.use_nodes = True
    t = m.node_tree
    b = bsdf_of(m)
    img = t.nodes.new("ShaderNodeTexImage")
    img.image = bpy.data.images.load(os.path.join(TEX, image + ".png"), check_existing=True)
    t.links.new(img.outputs["Color"], b.inputs["Base Color"])
    t.links.new(img.outputs["Alpha"], b.inputs["Alpha"])
    b.inputs["Roughness"].default_value = rough
    ob = grid("cap", P, m)
    uv = ob.data.uv_layers.new(name="UV")
    idx = np.empty(len(ob.data.loops), np.int32)
    ob.data.loops.foreach_get("vertex_index", idx)
    uv.data.foreach_set("uv", np.stack([(idx // nv) / (nu - 1), (idx % nv) / (nv - 1)], 1).astype(np.float32).ravel())
    ob.visible_shadow = False
    return ob


def flat_grid(w, h, at=(0, 0, 0), up=(0, 0, 1), n=2):
    u, v = np.meshgrid(np.linspace(-0.5, 0.5, n), np.linspace(-0.5, 0.5, n), indexing="ij")
    return np.asarray(at) + u[..., None] * w * np.array([1, 0, 0]) + v[..., None] * h * np.asarray(up, float)


def block(w, d, h, at, mat, bevel=0.12, seg=4):
    """at: altının mərkəzi"""
    bpy.ops.mesh.primitive_cube_add(size=1)
    o = bpy.context.object
    o.data.transform(__import__("mathutils").Matrix.Diagonal((w, d, h, 1)))
    o.location = (at[0], at[1], at[2] + h / 2)
    if bevel:
        b = o.modifiers.new("kenar", "BEVEL")
        b.width, b.segments, b.limit_method = bevel, seg, "NONE"
    o.data.shade_smooth()
    o.modifiers.new("n", "WEIGHTED_NORMAL")
    o.data.materials.append(mat)
    return o


def turnery(name, pts, mat, seg=96, m=120, smooth_curve=True):
    pr = curve(pts, m) if smooth_curve else resample(pts, m)
    pr = np.c_[np.maximum(pr[:, 0], 0.001), pr[:, 1]]
    return lathe(name, pr, seg, mat)


def ball(name, r, at, mat, seg=48, shape=None, color=None):
    """r: ədəd və ya üç ox"""
    a, t = np.linspace(0, TAU, seg, endpoint=False), np.linspace(0.001, np.pi - 0.001, seg // 2 + 1)
    U = np.stack([np.cos(a)[:, None] * np.sin(t)[None], np.sin(a)[:, None] * np.sin(t)[None], np.broadcast_to(-np.cos(t), (seg, len(t)))], -1)
    k = 1 + (shape(U) if shape else 0)
    P = U * (np.asarray(k)[..., None] if np.ndim(k) else k) * np.broadcast_to(r, 3) + np.asarray(at, float)
    return grid(name, P, mat, wrap_u=True, color=color(U) if color else (1, 1, 1))


def gather(make):
    """make() yaratdığı hər şeyi bir boş obyektə bağlayır"""
    old = set(bpy.data.objects)
    make()
    new = [o for o in bpy.data.objects if o not in old]
    root = bpy.data.objects.new("kok", None)
    bpy.context.collection.objects.link(root)
    for o in new:
        if o.parent is None:
            o.parent = root
    return root


# Lent və bant ---------------------------------------------------------------

def strip(C, W, width, mat, ruffle=None, nv=25):
    """C: orta xətt, W: eninə istiqamət, ruffle(t, v): səthə perpendikulyar qırış"""
    n = len(C)
    v = np.linspace(-1, 1, nv)
    t = np.linspace(0, 1, n)
    W = W / np.linalg.norm(W, axis=1, keepdims=True)
    T = np.gradient(C, axis=0)
    N = np.cross(T, W)
    N /= np.maximum(np.linalg.norm(N, axis=1, keepdims=True), 1e-9)
    P = C[:, None] + v[None, :, None] * (np.broadcast_to(width, n)[:, None, None] / 2) * W[:, None]
    if ruffle is not None:
        P = P + ruffle(t[:, None], v[None]) [..., None] * N[:, None]
    return grid("lent", P, mat)


def bow(rgb, s=1.0, tail=1.0, spread=0.62, droop=0.0, mat=None):
    """Bant xz müstəvisindədir, üzü -y tərəfə baxır, arxası y=0-dadır. s=1 olanda eni 12 sm-dir."""
    m = mat or satin(rgb)
    r = np.random.default_rng(3)

    def make():
        for side in (-1, 1):
            t = np.linspace(0, 1, 120)
            q = np.sin(np.pi * t)
            L, D = 5.9 * s, 1.45 * s
            tilt = 0.12 - droop
            x, y = L * q**0.86, -D * np.sin(TAU * t) * (0.55 + 0.45 * q)
            C = np.stack([side * x, y - 1.7 * s, x * tilt - 0.5 * s * q**3], 1)
            # Üst kənar bir az qabağa əyilir: ilgəyin içi yuxarıdan görünür
            W = np.stack([-side * 0.16 * np.ones_like(t), 0.10 + 0.0 * t, np.ones_like(t)], 1)
            width = 3.7 * s * (0.27 + 0.73 * smooth(0.0, 0.62, q))
            ph = r.random(3) * TAU
            strip(C, W, width, m, lambda t, v: s * ((1 - np.sin(np.pi * t)) ** 1.6 * 0.24 * np.sin(v * 7 + ph[0]) + 0.10 * np.sin(np.pi * t) * np.sin(v * 2.6 + ph[1] + t * 5)), 41)
            # Ucu
            u = np.linspace(0, 1, 90)
            T = 7.4 * s * tail
            C = np.stack([side * (0.25 * s + T * spread * u**1.08), -0.85 * s - 0.55 * s * np.sin(u * 3.4 + side * 0.5) * u, -0.3 * s - T * u], 1)
            d = np.gradient(C, axis=0)
            W = np.stack([d[:, 2], 0 * u + 0.002 * side, -d[:, 0]], 1) * -1
            w = 3.1 * s * (0.3 + 0.7 * smooth(0.0, 0.55, u))
            ph2 = r.random() * TAU
            ob = strip(C, W, w, m, lambda t, v: s * ((1 - t) ** 2 * 0.2 * np.sin(v * 6 + ph2) + 0.16 * np.sin(t * 6 + v * 1.4 + ph2) * t), 33)
            # Ucu maili kəsilib
            co = np.empty(len(ob.data.vertices) * 3, np.float32)
            ob.data.vertices.foreach_get("co", co)
            P = co.reshape(90, 33, 3)
            v = np.linspace(-1, 1, 33)
            cut = 1 - 0.17 * (0.5 + 0.5 * v * side)
            idx = u[:, None] * cut[None] * 89
            i0 = np.clip(idx.astype(int), 0, 88)
            f = (idx - i0)[..., None]
            Q = P[i0, np.arange(33)[None]] * (1 - f) + P[i0 + 1, np.arange(33)[None]] * f
            ob.data.vertices.foreach_set("co", Q.astype(np.float32).ravel())
            ob.data.update()
        # Düyün
        ball("duyun", (0.98 * s, 0.85 * s, 1.18 * s), (0, -1.7 * s, 0), m, 96,
             lambda U: 0.12 * (1 - np.abs(U[..., 2]) ** 4) * np.abs(U[..., 0]) + 0.045 * np.sin(U[..., 0] * 11 + U[..., 2] * 1.5) * (1 - U[..., 2] ** 2))
    return gather(make)


# İçlik kağızı ---------------------------------------------------------------

def shreds(rgb, n, place, seed=0, lift=0.5, longest=7.0):
    """Qırçınlı kağız zolaqları. place(r, n) → (n, 3) mərkəzlər. Qayıdan obyekt bir tordur."""
    r = np.random.default_rng(seed)
    k = 30
    at = place(r, n)
    L = r.uniform(longest * 0.45, longest, n)
    yaw = r.uniform(0, TAU, n)
    pitch = r.normal(0, 0.26 * lift * 2, n)
    bend = r.normal(0, 0.16, n)
    t = np.linspace(-0.5, 0.5, k)
    ang = yaw[:, None] + bend[:, None] * t * L[:, None]
    ds = L[:, None] / k
    x = np.cumsum(np.cos(ang) * ds, 1)
    y = np.cumsum(np.sin(ang) * ds, 1)
    x -= x.mean(1, keepdims=True)
    y -= y.mean(1, keepdims=True)
    arch = r.normal(0, 0.05, n)
    z = np.sin(pitch)[:, None] * t * L[:, None] - (arch[:, None] * (t * L[:, None]) ** 2)
    C = np.stack([x, y, z], -1) + at[:, None]
    # Qırçın: növbə ilə yuxarı-aşağı, hər ikinci nöqtədə bükülür
    roll = r.uniform(-1.0, 1.0, n) + np.where(r.random(n) < 0.25, np.pi / 2, 0)
    side = np.stack([-np.sin(ang), np.cos(ang), np.zeros_like(ang)], -1)
    up = np.array([0, 0, 1.0])
    W = side * np.cos(roll)[:, None, None] + up * np.sin(roll)[:, None, None]
    N = up * np.cos(roll)[:, None, None] - side * np.sin(roll)[:, None, None]
    zig = np.where(np.arange(k) % 2, 1, -1)[None, :, None] * r.uniform(0.07, 0.15, n)[:, None, None]
    C = C + N * zig
    w = r.uniform(0.17, 0.25, n)[:, None, None]
    P = np.stack([C - W * w, C + W * w], 2)
    base = lin(*rgb)
    tone = r.uniform(0.82, 1.14, n)[:, None, None, None]
    col = np.clip(np.broadcast_to(base, P.shape) * tone + 0.012 * r.normal(size=(n, 1, 1, 3)), 0, 1)
    f0 = faces(k, 2)
    F = (f0[None] + (np.arange(n) * k * 2)[:, None, None]).reshape(-1, 4)
    return P, col, F


def shred_mesh(P, col, F, translucent=0.22):
    m = material("kagiz", rough=1.1, spec=0.35, translucent=translucent)
    ob = mesh("kagiz", P, F, col.reshape(-1, 3), m)
    ob.data.shade_flat()
    return ob


def filling(w, d, level, rgb, floor=True):
    """Qutunun içi: kənarlarda bir az qalxan yığın"""
    hw, hd = w / 2 - 0.35, d / 2 - 0.35

    def place(r, n):
        x, y = r.uniform(-hw, hw, n), r.uniform(-hd, hd, n)
        edge = np.maximum(np.abs(x) / hw, np.abs(y) / hd) ** 5
        bump = 0.5 * perlin(np.stack([x * 0.3, y * 0.3, x * 0], -1), 7)
        return np.stack([x, y, level - 0.4 + 0.9 * edge + bump - r.random(n) ** 1.6 * 1.7], 1)
    P, col, F = shreds(rgb, int(w * d * 5.6), place, 2)
    P[..., 0] = np.clip(P[..., 0], -hw - 0.15, hw + 0.15)
    P[..., 1] = np.clip(P[..., 1], -hd - 0.15, hd + 0.15)
    shred_mesh(P, col, F)
    if floor:
        block(w - 0.3, d - 0.3, 0.1, (0, 0, level - 2.0), solid("dib", lin(*rgb) * 0.55, 0.9), 0)


def tuft(rgb, seed):
    """Məhsulun dibini örtən alçaq topa, eni 9 sm"""
    def place(r, n):
        x = r.normal(0, 2.1, n).clip(-3.6, 3.6)
        return np.stack([x, r.uniform(-1.2, 0.4, n), 0.1 + r.random(n) * 1.1 * np.exp(-(x / 3.4) ** 2)], 1)
    shred_mesh(*shreds(rgb, 120, place, seed, 0.42, 4.2))


# Qutu -----------------------------------------------------------------------

def board():
    return material("karton", rough=1.0, spec=0.35, bumps=[(60, 0.06, 0.02)])


def carton(name, *a, bevel=0.07, **k):
    m = solid("karton", PINK, 0.52, Specular_IOR_Level=0.4)
    return block(*a, m, bevel=bevel, **k)


def logo_at(w, at, up=(0, 0, 1)):
    return print_on(flat_grid(w, w * 850 / 1350, at, up), "logo", 0.4)


def open_box(size):
    w, d, h, _ = SIZES[size]
    T = 0.32
    carton("dib", w, d, T, (0, 0, 0))
    for s in (-1, 1):
        carton("yan", T, d, h, (s * (w - T) / 2, 0, 0))
        carton("on", w, T, h, (0, s * (d - T) / 2, 0))

    def lid():
        carton("qapaq", w + 0.5, d + 0.5, T, (0, d / 2, 0))
        lip = 2.3
        for s in (-1, 1):
            carton("dodaq", T, d + 0.5, lip, (s * (w + 0.5 - T) / 2, d / 2, 0))
        carton("dodaq", w + 0.5, T, lip, (0, d + 0.25 - T / 2, 0))
        # Loqo qapağın iç üzündədir
        lw = w * 0.35
        logo_at(lw, (w * 0.05, d * 0.47, T + 0.02), (0, 1, 0))
    lid_ob = gather(lid)
    lid_ob.location = (0, d / 2 + 0.1, h - 0.1)
    lid_ob.rotation_euler = (math.radians(62), 0, 0)


def closed_box(size):
    w, d, h, _ = SIZES[size]
    carton("govde", w, d, h, (0, 0, 0), bevel=0.12)
    carton("qapaq", w + 0.5, d + 0.5, h * 0.36, (0, 0, h * 0.66), bevel=0.14)
    top = h * 1.02
    m = satin(lin(214, 92, 124))
    R = 1.7
    bx = -w * 0.14
    block(R, 0.05, h * 0.66, (bx, -d / 2 - 0.03, 0), m, 0)
    block(R, d + 0.62, h * 0.37, (bx, 0, h * 0.66), m, 0.03)
    block(w + 0.62, R, h * 0.37, (0, 0, h * 0.66), m, 0.03)
    block(0.05, R, h * 0.66, (w / 2 + 0.03, 0, 0), m, 0)
    b = bow(None, 0.72, 0.55, 0.95, mat=m)
    b.location = (bx, 0.4, top + 0.65)
    b.rotation_euler = (math.radians(-48), 0, math.radians(12))
    lw = min(w * 0.36, h * 0.9)
    logo_at(lw, (w * 0.18, -d / 2 - 0.02, h * 0.33))
    return top


# Məhsullar ------------------------------------------------------------------
# Hər biri z=0-da, üzü -y tərəfə qurulur. Yastı məhsul arxası üstə uzanıb, başı +y-dədir.

def rocher():
    gold = solid("folqa", lin(236, 182, 74), 0.27, Metallic=1.0)
    cup = material("kagizqab", rough=1.2, spec=0.2)
    w, d, step = 7.5, 11.0, 3.5
    first = None
    for i in range(2):
        for j in range(3):
            x, y = (i - 0.5) * step, (j - 1) * step
            if first is None:
                def foil(U):
                    a = np.arctan2(U[..., 1], U[..., 0])
                    pole = np.abs(U[..., 2])
                    f1, f2, _ = worley(U * 5.5, 3)
                    pleat = 0.035 * np.abs(np.sin(a * 13 + 2.4 * perlin(U * 3, 2))) * (1 - pole**3)
                    return pleat + 0.045 * (f2 - f1) - 0.02 + 0.03 * fbm(U * 6, 3, 5)
                first = [ball("top", 1.62, (0, 0, 0), gold, 220, foil)]
                a = np.linspace(0, TAU, 192, endpoint=False)
                t = np.linspace(0, 1, 14)
                rr = (0.9 + 0.86 * t[None]) * (1 + 0.045 * np.sin(a * 32)[:, None] * t[None])
                P = np.stack([rr * np.cos(a)[:, None], rr * np.sin(a)[:, None], np.broadcast_to(-1.65 + 1.55 * t[None], rr.shape)], -1)
                first.append(grid("qab", P, cup, wrap_u=True, color=lin(74, 40, 22)))
                g = np.linspace(0, 1, 9)
                tag = np.stack(np.meshgrid(g - 0.5, g - 0.5, indexing="ij"), -1) * 1.5
                z = np.sqrt(np.maximum(1.76**2 - (tag**2).sum(-1), 0))
                first.append(print_on(np.stack([tag[..., 0], tag[..., 1], z], -1), "rocher"))
                parts = first
            else:
                parts = [copy(o) for o in first]
            for o in parts:
                o.location = (x, y, 1.85)
                o.rotation_euler = (0.10 * math.sin(i * 5 + j * 3), 0.12 * math.cos(i * 3 + j * 7), 0.5 * i + 1.1 * j if o is parts[0] or o is parts[1] else 0)
    # Qəhvəyi altlıq və şəffaf qutu
    block(w, d, 0.35, (0, 0, 0), solid("altliq", lin(92, 52, 30), 0.35), 0.15)
    shell = block(w + 0.2, d + 0.2, 3.7, (0, 0, 0.05), clear(), 0.45, 8)
    shell.visible_shadow = False
    m = satin(lin(238, 142, 166))
    for span, turn in ((d, math.pi / 2), (w, 0)):
        e = span / 2 + 0.16
        path = resample([(-e, 0.1), (-e, 3.3), (-e + 0.12, 3.62), (-e + 0.42, 3.8), (e - 0.42, 3.8), (e - 0.12, 3.62), (e, 3.3), (e, 0.1)], 90)
        band = np.stack([np.stack([path[:, 0], path[:, 0] * 0 + s, path[:, 1]], -1) for s in (-0.42, 0.42)], 1)
        grid("lent", band, m).rotation_euler = (0, 0, turn)
    b = bow(None, 0.42, 0.62, 0.9, mat=m)
    b.rotation_euler = (math.radians(-90), 0, 0)
    b.location = (0, 0, 3.86)


def curved(r, half, z0, z1, n=40):
    a = np.linspace(-half, half, n)
    z = np.linspace(z0, z1, 2)
    return np.stack([np.broadcast_to((r * np.sin(a))[:, None], (n, 2)), np.broadcast_to((-r * np.cos(a))[:, None], (n, 2)), np.broadcast_to(z, (n, 2))], -1)


def flame(at, s=1.0):
    pr = curve([(0.001, 0), (0.22, 0.18), (0.31, 0.55), (0.2, 1.1), (0.07, 1.6), (0.001, 1.95)], 50) * s
    o = lathe("alov", np.c_[np.maximum(pr[:, 0], 0.001), pr[:, 1]], 32, glow((1, 0.62, 0.22), 7))
    o.location = at
    i = lathe("alov-ic", np.c_[np.maximum(pr[:, 0] * 1.03, 0.001), pr[:, 1] * 0.62 + 0.25 * s], 32, glow((1, 0.86, 0.58), 13))
    i.location = at
    l = bpy.data.lights.new("sam", "POINT")
    l.energy, l.color, l.shadow_soft_size = 900 * s, (1, 0.62, 0.3), 0.4
    lo = bpy.data.objects.new("sam", l)
    bpy.context.collection.objects.link(lo)
    lo.location = (at[0], at[1], at[2] + 1.2 * s)


def candle():
    R, H = 3.75, 7.9
    g = turnery("stekan", [(0.001, 0), (R - 0.35, 0), (R - 0.05, 0.12), (R, 0.5), (R, H - 0.1), (R - 0.08, H), (R - 0.16, H - 0.1), (R - 0.18, 0.7), (0.001, 0.6)], clear(haze=0.05), smooth_curve=False, m=200)
    g.visible_shadow = False
    wax = solid("mum", lin(250, 236, 216), 0.42, Subsurface_Weight=0.6, Subsurface_Scale=1.2)
    turnery("mum", [(0.001, 0.65), (R - 0.25, 0.65), (R - 0.22, 1.0), (R - 0.22, 6.1), (R - 0.3, 6.28), (R - 0.7, 6.2), (0.001, 6.12)], wax, smooth_curve=False, m=140)
    turnery("fitil", [(0.001, 6.0), (0.07, 6.0), (0.07, 6.75), (0.001, 6.8)], solid("fitil", (0.01, 0.008, 0.006), 0.9), 12, 20, False)
    print_on(curved(R + 0.02, 0.72, 1.2, 5.4), "sam", 0.6)
    flame((0, 0, 6.62), 1.15)


def cream():
    tube_m = solid("tub", lin(248, 206, 214), 0.33, Subsurface_Weight=0.15, Subsurface_Scale=0.4, Coat_Weight=0.25)
    a = np.linspace(0, TAU, 128, endpoint=False)
    z = np.r_[np.linspace(0, 0.25, 8), np.linspace(0.3, 9.6, 90)]
    k = np.clip((z - 0.25) / 9.0, 0, 1)
    rx = np.where(z < 0.25, 1.75 + 0.2 * np.sqrt(np.clip(z / 0.25, 0, 1)), 1.95 + 1.05 * k)
    ry = np.where(z < 0.25, 1.75 + 0.2 * np.sqrt(np.clip(z / 0.25, 0, 1)), 1.95 * (1 - k**1.5) + 0.07)
    crimp = smooth(8.8, 8.95, z)
    P = np.stack([rx[None] * np.cos(a)[:, None], ry[None] * np.sin(a)[:, None] * (1 + 0), np.broadcast_to(z + 1.7, (128, len(z)))], -1)
    P[..., 1] += crimp[None] * 0.035 * np.sin(P[..., 0] * 26)
    P = np.concatenate([P, np.broadcast_to(P[:, -1:].mean(0, keepdims=True), (128, 1, 3))], 1)
    grid("tub", P, tube_m, wrap_u=True)
    turnery("qapaq", [(0.001, 0), (1.62, 0), (1.75, 0.1), (1.78, 1.55), (1.7, 1.72), (0.001, 1.74)], solid("qapaq", lin(226, 160, 150), 0.25, Metallic=0.85), smooth_curve=False)
    x, zz = np.meshgrid(np.linspace(-1.75, 1.75, 40), np.linspace(3.0, 7.0, 40), indexing="ij")
    kk = np.clip((zz - 0.25) / 9.0, 0, 1)
    ex, ey = 1.95 + 1.05 * kk, 1.95 * (1 - kk**1.5) + 0.07
    y = -ey * np.sqrt(np.clip(1 - (x / ex) ** 2, 0, 1)) - 0.03
    print_on(np.stack([x, y, zz + 1.7], -1), "krem", 0.35)


def perfume():
    glass = solid("suse", (1, 0.97, 0.97), 0.02, Transmission_Weight=1.0, IOR=1.45)
    juice = solid("maye", (0.98, 0.52, 0.60), 0.0, Transmission_Weight=1.0, IOR=1.33)
    block(5.4, 2.7, 6.0, (0, 0, 0), glass, 0.42, 8)
    block(4.6, 1.9, 4.5, (0, 0, 0.55), juice, 0.25, 6)
    gold = solid("qizil", lin(222, 176, 106), 0.2, Metallic=1.0)
    turnery("boyun", [(0.001, 5.95), (1.0, 5.95), (1.02, 6.05), (1.02, 6.3), (0.8, 6.36), (0.78, 6.6), (0.001, 6.6)], gold, smooth_curve=False)
    turnery("qapaq", [(0.001, 6.5), (1.12, 6.5), (1.2, 6.6), (1.2, 8.75), (1.1, 8.88), (0.001, 8.9)], gold, smooth_curve=False)
    turnery("boru", [(0.001, 0.9), (0.09, 0.9), (0.09, 6), (0.001, 6)], solid("boru", (0.9, 0.8, 0.8), 0.3), 12, 20, False)
    print_on(flat_grid(3.9, 3.9 * 500 / 800, (0, -1.37, 2.75)), "parfum", 0.3)


def fur(parts, density, length, colors, seed=1, comb=(0, -0.05, -0.35)):
    """parts: [(mərkəz, radiuslar, rəng indeksi)]. Ellipsoidlərin üstünə tük əkir, başqasının içinə düşənləri atır."""
    r = np.random.default_rng(seed)
    roots, dirs, cols = [], [], []
    for i, (c, R, ci) in enumerate(parts):
        c, R = np.asarray(c, float), np.broadcast_to(np.asarray(R, float), 3)
        n = int(density * 4 * np.pi * (R[0] * R[1] * R[2]) ** (2 / 3))
        u = r.normal(size=(n, 3))
        u /= np.linalg.norm(u, axis=1, keepdims=True)
        p = c + u * R
        keep = np.ones(n, bool)
        for j, (c2, R2, _) in enumerate(parts):
            if j != i:
                keep &= (((p - np.asarray(c2)) / np.broadcast_to(np.asarray(R2, float), 3)) ** 2).sum(1) > 0.96
        nrm = u / R
        nrm /= np.linalg.norm(nrm, axis=1, keepdims=True)
        roots.append(p[keep])
        dirs.append(nrm[keep])
        cols.append(np.broadcast_to(colors[ci], (keep.sum(), 3)))
    p, d, col = map(np.concatenate, (roots, dirs, cols))
    n, k = len(p), 5
    clump = np.stack([fbm(p * 1.6, 2, 11 + q) for q in range(3)], 1)
    d = d + np.asarray(comb) + 0.5 * clump + 0.3 * r.normal(size=(n, 3))
    d /= np.linalg.norm(d, axis=1, keepdims=True)
    L = length * r.uniform(0.65, 1.15, n)
    t = np.linspace(0, 1, k)
    curl = 0.22 * r.normal(size=(n, 3))
    P = p[:, None] + (d[:, None] * t[None, :, None] + curl[:, None] * (t[None, :, None] ** 2)) * L[:, None, None]
    cu = bpy.data.hair_curves.new("tuk")
    cu.add_curves([k] * n)
    cu.attributes["position"].data.foreach_set("vector", P.astype(np.float32).ravel())
    ra = cu.attributes.get("radius") or cu.attributes.new("radius", "FLOAT", "POINT")
    ra.data.foreach_set("value", np.tile(0.013 * (1 - 0.7 * t), n).astype(np.float32))
    ca = cu.attributes.new("Col", "FLOAT_COLOR", "POINT")
    tone = r.uniform(0.82, 1.12, n)[:, None, None] * (0.72 + 0.32 * t)[None, :, None]
    ca.data.foreach_set("color", np.concatenate([np.clip(col[:, None] * tone, 0, 1), np.full((n, k, 1), 0.7)], -1).astype(np.float32).ravel())
    ob = bpy.data.objects.new("tuk", cu)
    bpy.context.collection.objects.link(ob)
    cu.materials.append(material("tuk", rough=1.0, spec=0.2, translucent=0.4))
    return ob


def teddy():
    tan, pale = lin(255, 232, 200), lin(255, 246, 232)
    parts = [
        ((0, 0, 3.1), (2.75, 2.35, 3.1), 0), ((0, -0.15, 7.9), (2.75, 2.45, 2.5), 0),
        ((-2.15, 0.1, 9.9), (0.98, 0.55, 0.98), 0), ((2.15, 0.1, 9.9), (0.98, 0.55, 0.98), 0),
        ((0, -2.2, 7.25), (1.28, 0.95, 1.0), 1),
        ((-2.75, -0.9, 3.9), (0.95, 1.05, 1.9), 0), ((2.75, -0.9, 3.9), (0.95, 1.05, 1.9), 0),
        ((-1.95, -2.6, 1.1), (1.15, 1.95, 1.15), 0), ((1.95, -2.6, 1.1), (1.15, 1.95, 1.15), 0),
        ((-2.0, -4.32, 1.2), (0.86, 0.3, 0.9), 1), ((2.0, -4.32, 1.2), (0.86, 0.3, 0.9), 1),
        ((-2.15, -0.35, 9.85), (0.55, 0.25, 0.58), 1), ((2.15, -0.35, 9.85), (0.55, 0.25, 0.58), 1),
    ]
    skin = [solid("deri", tan * 0.7, 0.9), solid("deri", pale * 0.75, 0.9)]
    for c, R, i in parts:
        ball("hisse", R, c, skin[i], 40)
    fur(parts, 700 if TEST else 1700, 0.4, [tan, pale])
    dark = solid("goz", (0.012, 0.007, 0.005), 0.08)
    for s in (-1, 1):
        ball("goz", 0.36, (s * 1.08, -2.6, 8.45), dark, 32)
    ball("burun", (0.52, 0.33, 0.36), (0, -3.36, 7.66), solid("burun", lin(70, 36, 24), 0.3), 32)
    b = bow(lin(196, 40, 84), 0.4, 0.55, 0.7)
    b.location = (0, -2.1, 5.45)
    b.rotation_euler = (math.radians(-12), 0, 0)


def chocolate():
    dark = solid("sokolad", lin(84, 44, 26), 0.34, Subsurface_Weight=0.1, Subsurface_Scale=0.2, Coat_Weight=0.15)
    ruby = solid("yaqut", lin(238, 160, 172), 0.36, Subsurface_Weight=0.25, Subsurface_Scale=0.4)
    w, d = 2.15, 2.25
    r = np.random.default_rng(9)
    for j in range(5):
        m = ruby if j < 3 else dark
        block(w * 3, d, 0.62, (0, (j - 2) * d, 0), m, 0.05)
        for i in range(3):
            block(w - 0.12, d - 0.12, 0.6, ((i - 1) * w, (j - 2) * d, 0.42), m, 0.2, 5)
    nut, petal = solid("badam", lin(206, 150, 92), 0.6), solid("lecek", lin(196, 46, 88), 0.6, Sheen_Weight=0.3)
    leafm = solid("piste", lin(150, 168, 84), 0.6)
    for i in range(54):
        a, q = r.random() * TAU, math.sqrt(r.random())
        x, y = 2.7 * q * math.cos(a), -0.9 + 3.3 * q * math.sin(a)
        kind = r.choice(3, p=[0.42, 0.40, 0.18])
        L, W = [(0.95, 0.42), (0.85, 0.6), (0.4, 0.3)][kind]
        u, v = np.meshgrid(np.linspace(0, 1, 14), np.linspace(-1, 1, 9), indexing="ij")
        ww = W / 2 * np.sin(np.pi * np.clip(u * 0.96 + 0.02, 0, 1)) ** 0.6
        P = np.stack([(u - 0.5) * L, v * ww, 0.18 * (v**2) + 0.22 * (u - 0.5) ** 2 * (1 + kind)], -1)
        o = grid("ustu", P, [nut, petal, leafm][kind])
        s = o.modifiers.new("q", "SOLIDIFY")
        s.thickness = [0.1, 0.03, 0.14][kind]
        o.location = (x, y, 1.08 + r.random() * 0.14)
        o.rotation_euler = (r.normal(0, 0.35), r.normal(0, 0.35), r.random() * TAU)


def bomb():
    m = material("duz", rough=1.6, spec=0.15, bumps=[(9, 0.35, 0.08), (34, 0.3, 0.03)])
    pink, white, mint = lin(240, 142, 176), lin(252, 240, 238), lin(196, 224, 214)

    def color(U):
        n = fbm(U * 2.2 + [0, 0, 2], 5, 4, 0.6)
        band = np.exp(-((U[..., 2] * 0.94 + U[..., 0] * 0.34 + 0.22 * n + 0.08) / 0.24) ** 2)
        C = mix(pink, white, 0.25 + 0.55 * fbm(U * 7, 4, 8, 0.7))
        C = mix(C, mix(white, mint, smooth(-0.1, 0.35, fbm(U * 2.4, 3, 9))), smooth(0.25, 0.7, band))
        return np.clip(C * (1 + 0.12 * perlin(U * 24, 6))[..., None], 0, 1)
    seam = lambda U: 0.022 * np.exp(-(U[..., 2] / 0.035) ** 2) + 0.012 * fbm(U * 7, 4, 2) - 0.03 * np.clip(perlin(U * 11, 3) - 0.35, 0, 1)
    o = ball("bomba", 3.15, (0, 0, 0), m, 300, seam, color)
    o.location, o.rotation_euler = (0, 0, 3.1), (0.25, -0.2, 0)


def masks():
    for i, (rot, x, tone) in enumerate([(0.24, -1.5, 0.9), (0.06, -0.3, 0.96), (-0.14, 1.1, 1.04)]):
        m = solid("paket", np.clip(lin(238, 206, 194) * tone, 0, 1), 0.36, Sheen_Weight=0.15)

        def one():
            w, h = 7.2, 9.6
            u, v = np.meshgrid(np.linspace(-1, 1, 90), np.linspace(-1, 1, 120), indexing="ij")
            edge = np.minimum((1 - np.abs(u)) * w / 2, (1 - np.abs(v)) * h / 2)
            puff = 0.34 * smooth(0.45, 2.4, edge) + 0.03 * smooth(0.45, 1, edge) * fbm(np.stack([u * 3, v * 4, u * 0 + i], -1), 3, i)
            puff = puff + 0.014 * np.sin(v * h * 13) * (edge < 0.45) * (np.abs(v) > 0.9)
            for s in (1, -1):
                grid("paket", np.stack([u * w / 2, v * h / 2, s * (puff + 0.02)], -1), m)
            q = np.stack([u * 2.6, v * 3.25 + 0.1, u * 0], -1)
            uu, vv = q[..., 0] / (w / 2), q[..., 1] / (h / 2)
            e2 = np.minimum((1 - np.abs(uu)) * w / 2, (1 - np.abs(vv)) * h / 2)
            q[..., 2] = 0.34 * smooth(0.45, 2.4, e2) + 0.03 * smooth(0.45, 1, e2) * fbm(np.stack([uu * 3, vv * 4, uu * 0 + i], -1), 3, i) + 0.05
            print_on(q, "maska", 0.4)
        o = gather(one)
        o.location = (x, 0, 0.4 + i * 0.42)
        o.rotation_euler = (0, 0, rot)


def scrunchie():
    rgb = lin(128, 14, 52)
    m = material("mexmer", rough=1.5, spec=0.2, bumps=[(26, 0.1, 0.03)])
    b = bsdf_of(m)
    b.inputs["Sheen Weight"].default_value = 1.0
    b.inputs["Sheen Roughness"].default_value = 0.35
    b.inputs["Sheen Tint"].default_value = (*lin(232, 92, 130), 1)
    na, nb = 720, 72
    a, q = np.meshgrid(np.linspace(0, TAU, na, endpoint=False), np.linspace(0, TAU, nb, endpoint=False), indexing="ij")
    out = 0.5 + 0.5 * np.cos(q)                     # 1: xarici kənar
    ph = a * 15 + 1.7 * np.sin(a * 2 + 1) + 1.3 * np.sin(a * 5 + 2) + 1.5 * np.sin(q + a * 3) + 0.8 * np.sin(2 * q + a * 4)
    deep = 0.62 + 0.38 * np.sin(a * 9 + 1.3 * np.sin(a * 4))
    fold = 1 - deep * (1 - np.abs(np.sin(ph / 2)) ** 0.6)
    rr = 1.62 * (0.62 + 0.42 * fold * (0.45 + 0.55 * out)) + 0.075 * np.abs(np.sin(ph * 1.5 + 3 * np.sin(q + a))) + 0.045 * np.sin(a * 47 + 3 * np.sin(q * 2 + a * 3)) * (1.1 - out) + 0.11 * np.sin(a * 6 + q * 2) * out
    R = 3.0 + 0.12 * np.sin(a * 5)
    lift = 0.22 * np.sin(ph / 2 + 1) * out
    P = np.stack([(R + rr * np.cos(q)) * np.cos(a), (R + rr * np.cos(q)) * np.sin(a), 1.25 + 0.86 * rr * np.sin(q) + lift], -1)
    C = np.clip(np.broadcast_to(rgb, P.shape) * (0.55 + 0.6 * fold)[..., None], 0, 1)
    grid("rezin", P, m, True, True, color=np.concatenate([C, np.full(C.shape[:2] + (1,), 0.6)], -1))


def card():
    m = solid("kart", lin(252, 238, 226), 0.7)
    block(9.4, 6.9, 0.07, (0, 0, 0), m, 0.02, 2)
    o = block(9.4, 6.9, 0.07, (0, 0, 0.08), m, 0.02, 2)
    o.rotation_euler = (math.radians(1.2), 0, 0)
    print_on(flat_grid(3.6, 3.6, (0, 0, 0.27), (0, 1, 0)), "urek", 0.6)


# ad: (model, qutudakı duruş (x, y, z dərəcə), z qaldırma, vitrindəki duruş, vitrinin eni sm, mərkəzi)
ITEMS = {
    "rocher": (rocher, (52, 0, -5), 0.0, (30, 0, -20), 19.0, 3.0),
    "sam": (candle, (-14, 0, 4), -1.0, (0, 0, 8), 14.0, 4.6),
    "krem": (cream, (-28, 0, 7), -1.0, (0, 0, 9), 15.0, 5.7),
    "parfum": (perfume, (-20, 0, -6), -0.6, (0, 0, -9), 13.0, 4.2),
    "ayi": (teddy, (-14, 0, 5), -0.4, (0, 0, 7), 16.5, 5.4),
    "sokolad": (chocolate, (50, 0, 7), 0.0, (42, 0, -22), 15.0, 4.0),
    "bomba": (bomb, (0, 0, 0), -0.8, (0, 0, 0), 10.5, 3.0),
    "maska": (masks, (54, 0, 0), 0.6, (62, 0, 0), 16.0, 4.6),
    "rezin": (scrunchie, (13, 0, 0), 0.5, (48, 0, 0), 13.5, 3.8),
    "kart": (card, (37, 0, -8), 0.0, (64, 0, -8), 13.5, 3.2),
}
FLAT = {"rocher": 5.6, "sokolad": 5.6, "maska": 4.75, "kart": 3.45, "rezin": 4.0}


def posed(name, shop=False):
    make, pose, dz, pose2, _, _ = ITEMS[name]
    root = gather(make)
    rx, ry, rz = pose2 if shop else pose
    root.rotation_mode = "XYZ"
    root.rotation_euler = tuple(math.radians(v) for v in (rx, ry, rz))
    # Yastı məhsul alt kənarı üstündə dayanır
    up = FLAT.get(name, 0) * math.sin(math.radians(rx)) if name in FLAT else 0
    root.location = (0, 0, up + (0 if shop else dz))
    return root


# Səhnə ----------------------------------------------------------------------

def studio(samples, exposure=0.2):
    s = reset(24 if TEST else samples)
    s.cycles.adaptive_threshold = 0.05 if TEST else 0.012
    s.cycles.max_bounces, s.cycles.transparent_max_bounces, s.cycles.transmission_bounces = 10, 24, 10
    s.view_settings.view_transform = "Standard"
    s.view_settings.exposure = exposure
    bg = next(n for n in s.world.node_tree.nodes if n.type == "BACKGROUND")
    bg.inputs[0].default_value = (1, 0.93, 0.91, 1)
    bg.inputs[1].default_value = 0.55
    return s


def lamps(k=1.0):
    light((-52, -34, 62), (0, 0, 4), (34, 34), 5.2 * k, (1, 0.96, 0.92))
    light((58, -30, 34), (0, 0, 4), (26, 40), 1.9 * k, (1, 0.93, 0.93))
    light((10, 60, 58), (0, 0, 6), (60, 18), 2.4 * k, (1, 0.95, 0.92))


def catcher(w, d, at=(0, 0, 0), up=False):
    P = flat_grid(w, d, at, (0, 0, 1) if up else (0, 1, 0))
    if not up:
        P = P[:, :]
    o = grid("kolge", P, solid("kolge", (0.8, 0.72, 0.72), 0.9))
    o.is_shadow_catcher = True
    return o


def view(target, dist, lens=LENS, elev=ELEV, turn=TURN):
    return camera(elev, target, dist=dist, lens=lens, turn=turn)


def matrix(cam, w, h):
    """[u·k, v·k, k] = M · [x, y, z, 1]; u, v kadrın 0–1 payı, v aşağı artır, k kameradan məsafə (sm)"""
    bpy.context.view_layer.update()
    V = np.array(cam.matrix_world.inverted())
    f = cam.data.lens / 36
    X, Y, Z = V[0], V[1], -V[2]
    return np.stack([f * X + 0.5 * Z, -f * w / h * Y + 0.5 * Z, Z])


def roses():
    """guller.py-dakı qızılgül və qərənfil: arxada güldanda"""
    src = open(os.path.join(HERE, "guller.py"), encoding="utf-8").read()
    src = src[src.index("GREEN, DARK"):src.rindex("\nmain()")]
    ns = dict(globals())
    exec(compile(src, "guller", "exec"), ns)
    c = lambda *x: [lin(*v) for v in x]

    def one(make):
        old = set(bpy.data.objects)
        make()
        o = merge("gul", [x for x in bpy.data.objects if x not in old])
        o.hide_render = True
        return o
    pink = one(lambda: ns["rose"](*c((226, 128, 146), (248, 190, 196), (252, 214, 216))))
    small = one(lambda: ns["carnation"](*c((190, 70, 104), (236, 130, 158), (250, 186, 200))))
    green = one(lambda: [ns["leaf"](ns["petal_mat"]("yarpaq", 0.1), (0, 0, 0), a, 0.3, 6, 2.0, seed=int(a * 9)) for a in (0, 2.1, 4.2)])
    return pink, small, green


def scenery(d):
    """Mərmər masa, divar, arxada güldan və şamdan. Fokus qutudadır, bunlar bulanıq görünür."""
    t = np.linspace(-1, 1, 400)
    X, Y = np.meshgrid(t * 150, t * 110 + 10, indexing="ij")
    p = np.stack([X * 0.02, Y * 0.02, X * 0], -1)
    n = fbm(p * 1.3, 5, 3)
    vein = np.exp(-(np.abs(fbm(p * 1.1 + 5, 5, 8)) / 0.035) ** 1.2)
    C = mix(lin(232, 214, 209), lin(214, 192, 188), 0.5 + 0.7 * n)
    C = mix(C, lin(182, 156, 154), 0.42 * vein)
    grid("masa", np.stack([X, Y, X * 0], -1), material("mermer", rough=0.6, spec=0.5), color=np.concatenate([C, np.full(C.shape[:2] + (1,), 0.42)], -1))
    wall = grid("divar", flat_grid(420, 220, (0, 118, 80)), solid("divar", lin(214, 186, 182), 0.9))
    pink, small, green = roses()
    r = np.random.default_rng(4)
    vx, vy = -d * 0.92, d * 0.92

    def vase():
        g = clear(haze=0.07)
        turnery("guldan", [(0.001, 0.2), (4.4, 0.2), (4.8, 0.6), (4.8, 13), (4.4, 15), (4.7, 17), (4.5, 17), (4.2, 15), (4.6, 13), (4.6, 1.2), (0.001, 1.0)], g, m=160)
        w = turnery("su", [(0.001, 1.1), (4.5, 1.1), (4.5, 10.4), (0.001, 10.4)], clear((0.93, 0.95, 0.93), 0.05), smooth_curve=False)
        w.visible_shadow = False
        st = solid("saplaq", lin(92, 124, 66), 0.6)
        heads = [(0, 0, 25, 1.45, 0), (-6, 2, 23, 1.35, 0), (6.2, -1, 22.6, 1.4, 0), (1, -5.5, 21.6, 1.3, 0), (-4.5, -4.5, 20.4, 1.3, 1), (5, 4, 26.6, 1.3, 1), (-2, 4, 28.4, 1.3, 1), (9, 2, 25.4, 1.2, 1), (-9.5, 0, 26, 1.2, 1), (3.5, -4, 27, 1.1, 1), (-6, -1, 28.5, 1.15, 0)]
        for x, y, z, k, kind in heads:
            out = np.array([x, y, 9.0])
            q = Vector(out).to_track_quat("Z", "Y").to_euler()
            o = copy([pink, small][kind], (x, y, z), q, k)
            o.hide_render = False
            pts = curve([(-x * 0.25, -y * 0.25, 1.4), (x * 0.18, y * 0.18, 13), (x, y, z)], 30)
            a = np.linspace(0, TAU, 8, endpoint=False)
            grid("sap", pts[:, None] + 0.24 * np.stack([np.cos(a), np.sin(a), a * 0], -1)[None], st, wrap_v=True)
        for i in range(12):
            a = i * 2.39996
            o = copy(green, (5.5 * math.cos(a), 5.5 * math.sin(a), 18 + r.uniform(-1, 6)), (r.normal(0, 0.5), r.normal(0, 0.5), a), 1.1)
            o.hide_render = False
    v = gather(vase)
    v.location, v.scale = (vx, vy, 0), (0.6 + 0.007 * d,) * 3

    def lantern():
        a = np.linspace(0, TAU, 192, endpoint=False)
        z = np.r_[0, np.linspace(0, 8.4, 20)]
        rr = np.r_[0.001, np.full(20, 4.0)][None] * (1 + 0.035 * np.cos(a * 16))[:, None]
        g = clear((1, 0.86, 0.66), 0.10)
        grid("qab", np.stack([rr * np.cos(a)[:, None], rr * np.sin(a)[:, None], np.broadcast_to(z, rr.shape)], -1), g, wrap_u=True)
        gold = solid("qizil", lin(226, 172, 92), 0.22, Metallic=1.0)
        for zz in (0.1, 8.4):
            bpy.ops.mesh.primitive_torus_add(major_radius=4.05, minor_radius=0.16, major_segments=96, location=(0, 0, zz))
            bpy.context.object.data.materials.append(gold)
        turnery("mum", [(0.001, 0.4), (2.5, 0.4), (2.5, 4.2), (0.001, 4.2)], solid("mum", lin(252, 226, 190), 0.5, Subsurface_Weight=0.7, Subsurface_Scale=1.5), smooth_curve=False)
        flame((0, 0, 4.4), 1.2)
    gather(lantern).location = (d * 0.98, d * 0.66, 0)


def want(name):
    return not ONLY or any(name.startswith(o) for o in ONLY)


def done(name, t0):
    print(f"[{name}] {time.time() - t0:.0f} s", flush=True)


def aim(size):
    w, d, h, dist = SIZES[size]
    return (-w * 0.035, d * 0.19, h * 0.84), dist


def level_of(size):
    """Məhsulların oturduğu səviyyə: kağızın üstü"""
    return SIZES[size][2] - 3.4


def main():
    out = lambda n: os.path.join(OUT, n + ".png")
    k = 0.5 if TEST else 1
    fw, fh = (int(v * k) for v in FRAME)
    info = {"kadr": FRAME, "olcu": {}}

    for size, (w, d, h, _) in SIZES.items():
        target, dist = aim(size)
        for paper, rgb in PAPERS.items():
            name = f"sehne-{size}-{paper}"
            if not want(name):
                continue
            t0 = time.time()
            s = studio(220)
            s.render.film_transparent = False
            lamps()
            open_box(size)
            filling(w - 0.6, d - 0.6, level_of(size), rgb)
            scenery(d + 6)
            cam = view(target, dist)
            cam.data.dof.use_dof = True
            cam.data.dof.focus_distance = dist - d * 0.1
            cam.data.dof.aperture_fstop = 0.034
            shoot(out(name), fw, fh)
            done(name, t0)
        for rib, rgb in RIBBONS.items():
            name = f"lent-{size}-{rib}"
            if not want(name):
                continue
            t0 = time.time()
            studio(160)
            lamps()
            b = bow(lin(*rgb), {"kicik": 0.86, "orta": 1.0, "boyuk": 1.14}[size], 0.86, 0.72)
            b.location = (-w * 0.06, -d / 2 - 0.05, h - 1.1)
            catcher(w, h, (0, -d / 2 - 0.02, h / 2), up=True)
            view(target, dist)
            shoot(out(name), fw, fh)
            done(name, t0)
        # Proyeksiya render olunmasa da yazılır
        cam = view(target, dist)
        info["olcu"][size] = {"en": w, "der": d, "hun": h, "sev": level_of(size), "m": np.round(matrix(cam, *FRAME), 5).tolist()}
        bpy.data.objects.remove(cam)

    # Məhsul qutunun içində: kadr 18 sm, nöqtə (0, 0, 0) məhsulun oturduğu yerdir
    side, dist = 18.0, 56
    lens = 36 * dist / side
    cam = view((0, 0, 4.2), dist, lens)
    M = matrix(cam, 1, 1)
    q = M @ [0, 0, 0, 1]
    info["ic"] = {"kadr": side, "x": round(float(q[0] / q[2]), 4), "y": round(float(q[1] / q[2]), 4)}
    cam = view((0, 0, 0.6), dist, 36 * dist / 12)
    q = matrix(cam, 1, 0.5) @ [0, 0, 0, 1]
    info["topa"] = {"kadr": 12, "x": round(float(q[0] / q[2]), 4), "y": round(float(q[1] / q[2]), 4)}
    for name in ITEMS:
        if want("ic-" + name):
            t0 = time.time()
            studio(200)
            lamps()
            posed(name)
            catcher(17, 13)
            view((0, 0, 4.2), dist, lens)
            shoot(out("ic-" + name), int(760 * k), int(760 * k))
            done("ic-" + name, t0)
        if want("mehsul-" + name):
            t0 = time.time()
            studio(200)
            lamps(1.12)
            posed(name, True)
            catcher(60, 60)
            wide, mid = ITEMS[name][4:]
            view((0, 0, mid), 90, 36 * 90 / wide, 17, 0)
            shoot(out("mehsul-" + name), int(720 * k), int(600 * k))
            done("mehsul-" + name, t0)

    for paper, rgb in PAPERS.items():
        for i in (1, 2):
            if want(f"topa-{paper}"):
                studio(120)
                lamps()
                tuft(rgb, 10 + i)
                view((0, 0, 0.6), dist, 36 * dist / 12)
                shoot(out(f"topa-{paper}-{i}"), int(560 * k), int(280 * k))
        if want(f"kagiz-{paper}"):
            studio(120).render.film_transparent = False
            lamps(1.05)
            filling(18, 18, 2.4, rgb)
            camera(88, (0, 0, 2), ortho=9.5)
            shoot(out(f"kagiz-{paper}"), 260, 260)
    for rib, rgb in RIBBONS.items():
        if want(f"bant-{rib}"):
            studio(140)
            lamps(1.1)
            bow(lin(*rgb), 1.0, 0.86, 0.72)
            camera(8, (0, 0, -1.9), ortho=14)
            shoot(out(f"bant-{rib}"), 320, 280)
    for size, (w, d, h, _) in SIZES.items():
        if want(f"bagli-{size}"):
            t0 = time.time()
            studio(180)
            lamps(1.1)
            closed_box(size)
            catcher(140, 140)
            view((0, 0, h * 0.62), 150, 36 * 150 / 46, 20, 24)
            shoot(out(f"bagli-{size}"), int(760 * k), int(520 * k))
            done(f"bagli-{size}", t0)
    if want("kunc"):
        studio(200)
        lamps(1.1)
        m = satin(lin(*RIBBONS["bordo"]))
        b = bow(None, 1.0, 0.95, 0.75, mat=m)
        b.rotation_euler = (0, math.radians(-24), 0)
        for (x0, z0), (x1, z1) in (((-19, 9.5), (0.2, 0)), ((-0.2, 0), (13, -7.5))):
            t = np.linspace(0, 1, 120)
            C = np.stack([x0 + (x1 - x0) * t, -0.5 - 0.5 * np.sin(np.pi * t), z0 + (z1 - z0) * t + 0.7 * np.sin(np.pi * t)], 1)
            dd = np.gradient(C, axis=0)
            knot = t if x1 == 0.2 else 1 - t
            strip(C, np.stack([-dd[:, 2], 0 * t, dd[:, 0]], 1), 3.4 * (1 - 0.66 * smooth(0.72, 1.0, knot)), m, lambda t, v: 0.14 * np.sin(v * 3 + t * 7) + 0.05 * np.sin(v * 9 + t * 3), 41)
        camera(4, (-2.0, 0, 0), ortho=25)
        shoot(out("kunc"), int(1100 * k), int(880 * k))

    os.makedirs(OUT, exist_ok=True)
    with open(os.path.join(OUT, "olcu.json"), "w") as f:
        json.dump(info, f)


main()
