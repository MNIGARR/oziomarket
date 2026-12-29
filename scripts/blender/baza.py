"""Yemək modelləri üçün ortaq alətlər: küy, tor, material, işıq, render. Ölçü vahidi santimetrdir."""
import math
import os
from concurrent.futures import ThreadPoolExecutor
import bpy
import numpy as np
from mathutils import Vector

TAU = math.tau


def lin(r, g, b):
    """0–255 sRGB → xətti rəng"""
    c = np.array([r, g, b], float) / 255
    return np.where(c <= 0.04045, c / 12.92, ((c + 0.055) / 1.055) ** 2.4)


def mix(a, b, t):
    t = np.clip(np.asarray(t, float), 0, 1)[..., None]
    return np.asarray(a) * (1 - t) + np.asarray(b) * t


def smooth(a, b, x):
    t = np.clip((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


# Küy ------------------------------------------------------------------------

_pool = ThreadPoolExecutor(6)


def chunked(fn):
    """Nöqtələri kiçik hissələrə bölüb paralel hesablayır: numpy keşə sığır, nəticə eynidir"""
    def run(p, seed=0):
        q = np.asarray(p, float).reshape(-1, 3)
        res = list(_pool.map(lambda k: fn(q[k:k + 16384], seed), range(0, len(q), 16384)))
        shape = np.shape(p)[:-1]
        if isinstance(res[0], tuple):
            return tuple(np.concatenate(r).reshape(shape) for r in zip(*res))
        return np.concatenate(res).reshape(shape)
    return run


def _hash(i, seed):
    h = (i[..., 0].astype(np.int64) * 374761393 + i[..., 1].astype(np.int64) * 668265263 + i[..., 2].astype(np.int64) * 2147483647 + seed * 974634777) & 0xFFFFFFFF
    h = ((h ^ (h >> 13)) * 1274126177) & 0xFFFFFFFF
    return (h ^ (h >> 16)) & 0xFFFFFFFF


@chunked
def perlin(p, seed=0):
    i = np.floor(p).astype(np.int64)
    f = p - i
    u = f * f * f * (f * (f * 6 - 15) + 10)
    out = 0
    for dx in (0, 1):
        for dy in (0, 1):
            for dz in (0, 1):
                d = np.array([dx, dy, dz])
                h = _hash(i + d, seed)
                a, z = (h & 0xFFFF) / 65535 * TAU, (h >> 16) / 65535 * 2 - 1
                s = np.sqrt(1 - z * z)
                q = f - d
                g = q[..., 0] * s * np.cos(a) + q[..., 1] * s * np.sin(a) + q[..., 2] * z
                w = (u[..., 0] if dx else 1 - u[..., 0]) * (u[..., 1] if dy else 1 - u[..., 1]) * (u[..., 2] if dz else 1 - u[..., 2])
                out = out + g * w
    return out * 1.5


def fbm(p, octaves=4, seed=0, gain=0.5):
    out, a = 0, 1.0
    for o in range(octaves):
        out = out + a * perlin(p * 2.03**o, seed + o * 17)
        a *= gain
    return out


@chunked
def worley(p, seed=0):
    """Ən yaxın iki nöqtəyə məsafə və xananın təsadüfi nömrəsi"""
    i = np.floor(p).astype(np.int64)
    f1, f2, cid = np.full(p.shape[:-1], 9.0), np.full(p.shape[:-1], 9.0), np.zeros(p.shape[:-1])
    for dx in (-1, 0, 1):
        for dy in (-1, 0, 1):
            for dz in (-1, 0, 1):
                c = i + np.array([dx, dy, dz])
                q = np.stack([c[..., k] + (_hash(c, seed + 31 * k) & 0xFFFF) / 65535 for k in range(3)], -1)
                d = np.linalg.norm(p - q, axis=-1)
                r = (_hash(c, seed + 99) & 0xFFFF) / 65535
                near = d < f1
                f2 = np.where(near, f1, np.minimum(f2, d))
                cid = np.where(near, r, cid)
                f1 = np.where(near, d, f1)
    return f1, f2, cid


# Tor ------------------------------------------------------------------------

def mesh(name, V, F, C, mat, keep=None):
    """C: rəng, istəyə görə dördüncü sütun hamarlıqdır (roughness)"""
    V, F = np.asarray(V, np.float32).reshape(-1, 3), np.asarray(F, np.int32)
    if keep is not None:
        F = F[np.asarray(keep).reshape(-1)[F].any(1)]
    C = np.asarray(C, float).reshape(len(V), -1)
    if C.shape[1] == 3:
        C = np.c_[C, np.full(len(V), 0.5)]
    me = bpy.data.meshes.new(name)
    me.vertices.add(len(V))
    me.vertices.foreach_set("co", V.ravel())
    me.loops.add(F.size)
    me.loops.foreach_set("vertex_index", F.ravel())
    me.polygons.add(len(F))
    me.polygons.foreach_set("loop_start", np.arange(0, F.size, F.shape[1], dtype=np.int32))
    me.update(calc_edges=True)
    me.validate()
    me.shade_smooth()
    a = me.color_attributes.new("Col", "FLOAT_COLOR", "POINT")
    a.data.foreach_set("color", np.clip(C, 0, 1).astype(np.float32).ravel())
    ob = bpy.data.objects.new(name, me)
    bpy.context.collection.objects.link(ob)
    me.materials.append(mat)
    return ob


def faces(nu, nv, wrap_u=False, wrap_v=False):
    u, v = np.meshgrid(np.arange(nu if wrap_u else nu - 1), np.arange(nv if wrap_v else nv - 1), indexing="ij")
    u, v = u.ravel(), v.ravel()
    a, b = (u + 1) % nu, (v + 1) % nv
    return np.stack([u * nv + v, a * nv + v, a * nv + b, u * nv + b], 1)


def normals(P, wrap_u=False):
    du = (np.roll(P, -1, 0) - np.roll(P, 1, 0)) if wrap_u else np.gradient(P, axis=0)
    n = np.cross(du, np.gradient(P, axis=1))
    return n / np.maximum(np.linalg.norm(n, axis=-1, keepdims=True), 1e-9)


def resample(pts, m):
    pts = np.asarray(pts, float)
    s = np.r_[0, np.cumsum(np.linalg.norm(np.diff(pts, axis=0), axis=1))]
    t = np.linspace(0, s[-1], m)
    return np.stack([np.interp(t, s, pts[:, k]) for k in range(pts.shape[1])], 1)


def denser(pr, r0, inner=160):
    """Profilin r0-dan içəridə qalan, kənardan az detallı hissəsini seyrəldir"""
    pr = np.asarray(pr)
    far = pr[:, 0] >= r0
    i, j = np.argmax(far), len(pr) - np.argmax(far[::-1])
    return np.vstack([resample(pr[:i + 1], inner)[:-1], pr[i:j], resample(pr[j - 1:], inner)[1:]])


def curve(pts, m=200):
    """Nöqtələrdən keçən hamar əyri (Catmull–Rom)"""
    p = np.asarray(pts, float)
    p = np.vstack([2 * p[0] - p[1], p, 2 * p[-1] - p[-2]])
    out = []
    for i in range(1, len(p) - 2):
        t = np.linspace(0, 1, 24, endpoint=False)[:, None]
        a, b, c, d = p[i - 1 : i + 3]
        out.append(0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t**2 + (3 * b - a - 3 * c + d) * t**3))
    return resample(np.vstack(out + [p[-2:-1]]), m)


def lathe(name, profile, seg, mat, shape=None, color=None, warp=None):
    """profile: (radius, z) aşağıdan yuxarı, xarici tərəf sağda.
    warp(P) torun ümumi forması, shape(P, N) səthə perpendikulyar qabarıqlıq, color(P0, N, d) rəng"""
    pr = np.asarray(profile)
    a = np.linspace(0, TAU, seg, endpoint=False)
    P = np.stack([np.cos(a)[:, None] * pr[None, :, 0], np.sin(a)[:, None] * pr[None, :, 0], np.broadcast_to(pr[:, 1], (seg, len(pr)))], -1)
    if warp:
        P = warp(P)
    N = normals(P, True)
    d = shape(P, N) if shape else np.zeros(P.shape[:2])
    Q = P + N * d[..., None]
    C = color(P, N, d) if color else np.ones(P.shape)
    return mesh(name, Q, faces(seg, len(pr), wrap_u=True), C, mat)


def merge(name, obs):
    bpy.ops.object.select_all(action="DESELECT")
    for o in obs:
        o.select_set(True)
    bpy.context.view_layer.objects.active = obs[0]
    if len(obs) > 1:
        bpy.ops.object.join()
    obs[0].name = name
    return obs[0]


def copy(ob, loc=(0, 0, 0), rot=(0, 0, 0), scale=1.0):
    o = ob.copy()
    bpy.context.collection.objects.link(o)
    o.location, o.rotation_euler = loc, rot
    o.scale = (scale,) * 3 if np.isscalar(scale) else scale
    return o


# Material -------------------------------------------------------------------

def material(name, rough=1.0, sss=0.0, sss_scale=0.3, sss_radius=(1, 0.4, 0.2), spec=0.5, coat=0.0, coat_rough=0.2, bumps=(), translucent=0.0):
    """Rəng və hamarlıq tordan gəlir. bumps: [(miqyas, güc, məsafə)] xırda küy"""
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    t = m.node_tree
    bsdf = next(n for n in t.nodes if n.type == "BSDF_PRINCIPLED")
    out = next(n for n in t.nodes if n.type == "OUTPUT_MATERIAL")
    att = t.nodes.new("ShaderNodeVertexColor")
    att.layer_name = "Col"
    t.links.new(att.outputs["Color"], bsdf.inputs["Base Color"])
    mul = t.nodes.new("ShaderNodeMath")
    mul.operation = "MULTIPLY"
    mul.inputs[1].default_value = rough
    t.links.new(att.outputs["Alpha"], mul.inputs[0])
    t.links.new(mul.outputs[0], bsdf.inputs["Roughness"])
    bsdf.inputs["Specular IOR Level"].default_value = spec
    bsdf.inputs["Subsurface Weight"].default_value = sss
    bsdf.inputs["Subsurface Scale"].default_value = sss_scale
    bsdf.inputs["Subsurface Radius"].default_value = sss_radius
    bsdf.inputs["Coat Weight"].default_value = coat
    bsdf.inputs["Coat Roughness"].default_value = coat_rough
    prev = None
    geo = t.nodes.new("ShaderNodeTexCoord")
    for scale, strength, dist in bumps:
        n = t.nodes.new("ShaderNodeTexNoise")
        n.inputs["Scale"].default_value = scale
        n.inputs["Detail"].default_value = 4
        t.links.new(geo.outputs["Object"], n.inputs["Vector"])
        b = t.nodes.new("ShaderNodeBump")
        b.inputs["Strength"].default_value = strength
        b.inputs["Distance"].default_value = dist
        t.links.new(n.outputs[0], b.inputs["Height"])
        if prev:
            t.links.new(prev.outputs[0], b.inputs["Normal"])
        prev = b
    if prev:
        t.links.new(prev.outputs[0], bsdf.inputs["Normal"])
    if translucent:
        tr = t.nodes.new("ShaderNodeBsdfTranslucent")
        t.links.new(att.outputs["Color"], tr.inputs["Color"])
        mx = t.nodes.new("ShaderNodeMixShader")
        mx.inputs[0].default_value = translucent
        t.links.new(bsdf.outputs[0], mx.inputs[1])
        t.links.new(tr.outputs[0], mx.inputs[2])
        t.links.new(mx.outputs[0], out.inputs["Surface"])
    return m


def plain(name, rgb, rough=0.6):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    b = next(n for n in m.node_tree.nodes if n.type == "BSDF_PRINCIPLED")
    b.inputs["Base Color"].default_value = (*rgb, 1)
    b.inputs["Roughness"].default_value = rough
    return m


# Səhnə ----------------------------------------------------------------------

def reset(samples=192):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    s = bpy.context.scene
    s.render.engine = "CYCLES"
    s.cycles.samples = samples
    s.cycles.use_adaptive_sampling = True
    s.cycles.adaptive_threshold = 0.015
    s.cycles.use_denoising = True
    s.cycles.denoising_use_gpu = True  # prosessorda hər şəkil 30 saniyə çəkir
    s.render.film_transparent = True
    s.view_settings.view_transform = "Standard"
    s.render.image_settings.file_format = "PNG"
    s.render.image_settings.color_mode = "RGBA"
    prefs = bpy.context.preferences.addons["cycles"].preferences
    for kind in ("OPTIX", "CUDA"):
        try:
            prefs.compute_device_type = kind
            prefs.get_devices()
            for d in prefs.devices:
                d.use = d.type == kind
            s.cycles.device = "GPU"
            break
        except TypeError:
            continue
    w = bpy.data.worlds.new("dunya")
    s.world = w
    w.use_nodes = True
    bg = next(n for n in w.node_tree.nodes if n.type == "BACKGROUND")
    bg.inputs[0].default_value = (1, 0.98, 0.95, 1)
    bg.inputs[1].default_value = 0.35
    return s


def light(loc, target, size, radiance, color=(1, 1, 1)):
    """radiance: işıq səthinin parlaqlığı, ölçüdən asılı deyil"""
    d = bpy.data.lights.new("isiq", "AREA")
    d.shape = "RECTANGLE"
    d.size, d.size_y = size
    d.energy = radiance * math.pi * size[0] * size[1]
    d.color = color
    o = bpy.data.objects.new("isiq", d)
    bpy.context.collection.objects.link(o)
    o.location = loc
    o.rotation_euler = (Vector(target) - Vector(loc)).to_track_quat("-Z", "Y").to_euler()
    return o


def camera(elev, target=(0, 0, 0), ortho=None, dist=100, lens=85, turn=0.0):
    c = bpy.data.cameras.new("kamera")
    o = bpy.data.objects.new("kamera", c)
    bpy.context.collection.objects.link(o)
    e, a = math.radians(elev), math.radians(turn)
    o.location = Vector(target) + dist * Vector((math.sin(a) * math.cos(e), -math.cos(a) * math.cos(e), math.sin(e)))
    o.rotation_euler = (Vector(target) - o.location).to_track_quat("-Z", "Y").to_euler()
    c.clip_end = 10000
    if ortho:
        c.type = "ORTHO"
        c.ortho_scale = ortho
    else:
        c.lens = lens
    bpy.context.scene.camera = o
    return o


def shoot(path, w, h):
    s = bpy.context.scene
    s.render.resolution_x, s.render.resolution_y, s.render.resolution_percentage = w, h, 100
    s.render.filepath = path
    os.makedirs(os.path.dirname(path), exist_ok=True)
    bpy.ops.render.render(write_still=True)


# Keş ------------------------------------------------------------------------

def stored(name, sources, make):
    """make() qaytardığı obyektləri müvəqqəti qovluqda saxlayır və təzədən hesablamır. sources: funksiyalar, modullar və qiymətlər; biri dəyişəndə yenidən qurulur."""
    import hashlib, inspect, tempfile
    code = "".join(inspect.getsource(s) if callable(s) or inspect.ismodule(s) else repr(s) for s in sources)
    path = os.path.join(tempfile.gettempdir(), f"model-{name}-{hashlib.md5(code.encode()).hexdigest()[:10]}.blend")
    if not os.path.exists(path):
        obs = make()
        for i, o in enumerate(obs):
            o["sira"] = i
        bpy.context.view_layer.update()
        bpy.data.libraries.write(f"{path}.{os.getpid()}", set(obs), compress=False)
        os.replace(f"{path}.{os.getpid()}", path)
        return obs
    with bpy.data.libraries.load(path) as (src, dst):
        dst.objects = src.objects
    obs = sorted(dst.objects, key=lambda o: o["sira"])
    for o in obs:
        bpy.context.collection.objects.link(o)
    return obs


def cached(layers, name, cache):
    """Hazır model varsa fayldan götürür. Modeli dəyişəndə cache qovluğundakı {name}.blend silinməlidir."""
    path = os.path.join(cache, name + ".blend")
    if not os.path.exists(path):
        ob = layers[name][0]()
        os.makedirs(cache, exist_ok=True)
        bpy.data.libraries.write(path, {ob}, compress=False)
        return ob
    with bpy.data.libraries.load(path) as (src, dst):
        dst.objects = src.objects
    bpy.context.collection.objects.link(dst.objects[0])
    return dst.objects[0]
