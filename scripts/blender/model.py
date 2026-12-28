"""Yüksək detallı modeldən sayt üçün yüngül GLB: seyrək tor və üç tekstura (rəng, normal, hamarlıq).

baza.py-dakı bütün modellər düzgün sıralı torlardır (nu x nv nöqtə). Ona görə yüngül model həmin torun seçilmiş
sətir və sütunlarından qurulur, UV də elə oradan çıxır. Bu fayl burger.py və pizza.py-dan ƏVVƏL import olunmalıdır:
mesh və merge funksiyalarını əvəz edir ki, hər hissənin toru yadda qalsın və hissələr birləşməsin."""
import json
import math
import os
import bpy
import numpy as np
import baza

TAU = math.tau
GRID = []  # hissənin toru: nu, nv, wrap_u, üzlərin istiqaməti düzdürmü
_mesh = baza.mesh


def mesh(name, V, F, C, mat, keep=None):
    ob = _mesh(name, V, F, C, mat, keep)
    nu, nv = np.shape(V)[:2]
    ob.data["g"] = len(GRID)
    GRID.append((nu, nv, len(F) == nu * (nv - 1), int(F[0][0]) == 0))
    return ob


def flatten(obs):
    return [o for x in obs for o in (flatten(x) if isinstance(x, (list, tuple)) else [x])]


baza.mesh = mesh
baza.merge = lambda name, obs: flatten(obs)


def points(ob):
    v = np.empty(len(ob.data.vertices) * 3, np.float32)
    ob.data.vertices.foreach_get("co", v)
    nu, nv = GRID[ob.data["g"]][:2]
    return v.reshape(nu, nv, 3).astype(float)


# Seyrək tor -----------------------------------------------------------------

def box_blur(V, w, wrap):
    if w < 1:
        return V
    pad = np.concatenate([V[-w:], V, V[:w]] if wrap else [np.repeat(V[:1], w, 0), V, np.repeat(V[-1:], w, 0)])
    c = np.concatenate([np.zeros_like(pad[:1]), np.cumsum(pad, 0)])
    return (c[2 * w + 1:] - c[:-2 * w - 1]) / (2 * w + 1)


def pick(V, n, wrap, bias=0.5):
    """Birinci ox üzrə n sətir: əyri yerdə sıx, düz yerdə seyrək"""
    m = len(V)
    if n >= m:
        return np.arange(m)
    L = box_blur(V[:, :: max(1, V.shape[1] // 24)], m // (n * 3), wrap)
    d = np.diff(np.concatenate([L, L[:1]]) if wrap else L, axis=0)
    l = np.linalg.norm(d, axis=-1)
    t = d / np.maximum(l, 1e-9)[..., None]
    ang = np.arccos(np.clip((t * np.roll(t, -1, 0)).sum(-1), -1, 1)) * (l > 1e-5)
    if not wrap:
        ang[-1] = 0
    ang = (ang + np.roll(ang, 1, 0)) / 2
    lw, aw = l.mean(1), ang.mean(1)
    den = (1 - bias) * lw / lw.sum() + bias * aw / max(aw.sum(), 1e-9)
    cum = np.r_[0, np.cumsum(den)]
    goal = np.linspace(0, cum[-1], n + 1)[:-1] if wrap else np.linspace(0, cum[-1], n)
    return np.unique(np.clip(np.round(np.interp(goal, cum, np.arange(len(cum)))).astype(int), 0, m - 1))


def thin(V, idx, wrap):
    """Seçilmiş sətirlər; hər biri qonşularına qədər olan aralığın ortalamasıdır ki, xırda küy formanı pozmasın"""
    m, out = len(V), V[idx].copy()
    pad = np.concatenate([V, V, V]) if wrap else V
    c = np.concatenate([np.zeros_like(V[:1]), np.cumsum(pad, 0)])
    off = m if wrap else 0
    for k, i in enumerate(idx):
        if not wrap and k in (0, len(idx) - 1):
            continue
        a, b = idx[k - 1] - (m if k == 0 else 0), idx[(k + 1) % len(idx)] + (m if k == len(idx) - 1 else 0)
        w = min(i - a, b - i) // 2
        out[k] = (c[off + i + w + 1] - c[off + i - w]) / (2 * w + 1)
    return out


class Part:
    """Bir torun seyrək variantı və UV düzbucaqları (santimetrlə)"""

    def __init__(self, ob, ku, kv, kind, under):
        self.g = ob.data["g"]
        self.nu, self.nv, self.wrap, self.fwd = GRID[self.g]
        V = points(ob)
        self.ui, self.vi = pick(V, ku, self.wrap), pick(V.swapaxes(0, 1), kv, False)
        P = self.sample(ob)
        ring = np.concatenate([P, P[:1]]) if self.wrap else P
        lu = np.linalg.norm(np.diff(ring, axis=0), axis=-1)
        lv = np.linalg.norm(np.diff(P, axis=1), axis=-1).mean(0)
        around = lu.sum(0)
        self.su, self.sv = np.r_[0, np.cumsum(lu.max(1))], np.r_[0, np.cumsum(lv)]
        small = around.max() * 0.06
        ends = (around[0] < small, around[-1] < small)
        self.kind = kind or ("sheet" if not self.wrap else "disc2" if all(ends) else "disc" if any(ends) else "strip")
        self.flip = ends[1] and not ends[0]
        L = self.sv[-1]
        if self.kind == "disc2":
            self.split = int(np.clip(np.argmax(around), 1, len(self.vi) - 2))
            lo, hi = self.sv[self.split], L - self.sv[self.split]
            self.rects = [(2 * hi, 2 * hi), (2 * lo * under, 2 * lo * under)]
        elif self.kind == "disc":
            self.rects = [(2 * L, 2 * L)]
        else:
            self.turn = L > self.su[-1]
            self.rects = [(L, self.su[-1]) if self.turn else (self.su[-1], L)]

    def sample(self, ob):
        return thin(thin(points(ob), self.ui, self.wrap).swapaxes(0, 1), self.vi, False).swapaxes(0, 1)

    def faces(self, spots):
        """Üzlər və hər küncün UV-si. spots: atlasdakı (x, y, en, hündürlük), 0–1"""
        n, m = len(self.ui), len(self.vi)
        u, v = np.meshgrid(np.arange(n if self.wrap else n - 1), np.arange(m - 1), indexing="ij")
        u, v = u.ravel(), v.ravel()
        cu, cv = np.stack([u, u + 1, u + 1, u], 1), np.stack([v, v, v + 1, v + 1], 1)
        F = (cu % n) * m + cv
        s = self.sv[cv]
        L = self.sv[-1]
        if self.kind.startswith("disc"):
            th = TAU * np.r_[self.ui, self.nu][cu] / self.nu
            if self.kind == "disc":
                rho, spot = (L - s if self.flip else s) / L, np.broadcast_to(np.array(spots[0]), (len(F), 4))
            else:
                S = self.sv[self.split]
                low = v < self.split
                rho = np.where(low[:, None], s / S, (L - s) / (L - S))
                spot = np.where(low[:, None], np.array(spots[1]), np.array(spots[0]))
            uv = np.stack([0.5 + 0.5 * rho * np.cos(th), 0.5 + 0.5 * rho * np.sin(th)], -1)
        else:
            uv = np.stack([self.su[cu] / self.su[-1], s / L], -1)
            if self.turn:
                uv = uv[..., ::-1]
            spot = np.broadcast_to(np.array(spots[0]), (len(F), 4))
        uv = spot[:, None, :2] + uv * spot[:, None, 2:]
        return (F, uv) if self.fwd else (F[:, ::-1], uv[:, ::-1])


def pack(rects, px, pad=14):
    """Düzbucaqları rəflərə yığır. px: teksturanın uzun tərəfi. Qaytarır: (en, hündürlük), yerlər 0–1"""
    order = sorted(range(len(rects)), key=lambda i: -rects[i][1])
    gap = pad / px * max(max(r) for r in rects)
    best = None
    widest = max(r[0] for r in rects) + 2 * gap
    for W in np.linspace(widest, max(widest, sum(r[0] + gap for r in rects) + gap), 60):
        x, y, row, spots = gap, gap, 0, {}
        for i in order:
            w, h = rects[i]
            if x + w + gap > W + 1e-6:
                x, y, row = gap, y + row + gap, 0
            spots[i] = (x, y, w, h)
            x, row = x + w + gap, max(row, h)
        H = y + row + gap
        cost = max(W, H) ** 2 + 2 * W * H
        if best is None or cost < best[0]:
            best = (cost, W, H, spots)
    _, W, H, spots = best
    k = px / max(W, H)
    size = tuple(max(16, int(math.ceil(s * k / 16)) * 16) for s in (W, H))
    return size, [(spots[i][0] / W, spots[i][1] / H, spots[i][2] / W, spots[i][3] / H) for i in range(len(rects))]


def build(name, V, F, uv, mat):
    me = bpy.data.meshes.new(name)
    me.vertices.add(len(V))
    me.vertices.foreach_set("co", np.asarray(V, np.float32).ravel())
    me.loops.add(F.size)
    me.loops.foreach_set("vertex_index", F.astype(np.int32).ravel())
    me.polygons.add(len(F))
    me.polygons.foreach_set("loop_start", np.arange(0, F.size, 4, dtype=np.int32))
    me.update(calc_edges=True)
    layer = me.uv_layers.new(name="UVMap")
    layer.data.foreach_set("uv", uv.astype(np.float32).ravel())
    me.shade_smooth()
    ob = bpy.data.objects.new(name, me)
    bpy.context.collection.objects.link(ob)
    me.materials.append(mat)
    return ob


# Tekstura -------------------------------------------------------------------

def principled(m):
    return next(n for n in m.node_tree.nodes if n.type == "BSDF_PRINCIPLED")


def glow(channel):
    """Nöqtə rəngini olduğu kimi işıq kimi verən material: rəng və ya hamarlıq bake olunur"""
    m = bpy.data.materials.new("bake")
    m.use_nodes = True
    t = m.node_tree
    out = next(n for n in t.nodes if n.type == "OUTPUT_MATERIAL")
    a, e = t.nodes.new("ShaderNodeVertexColor"), t.nodes.new("ShaderNodeEmission")
    a.layer_name = "Col"
    t.links.new(a.outputs[channel], e.inputs["Color"])
    t.links.new(e.outputs[0], out.inputs["Surface"])
    return m


def fill(A, mask):
    """Boş yerləri qonşu rənglə doldurur ki, uzaqdan baxanda tikiş görünməsin"""
    if mask.all() or min(mask.shape) < 2:
        return np.where(mask[..., None], A, A[mask].mean(0) if mask.any() else 0)
    h, w = (mask.shape[0] + 1) // 2, (mask.shape[1] + 1) // 2
    W = np.pad(mask.astype(float), ((0, 2 * h - mask.shape[0]), (0, 2 * w - mask.shape[1])))
    B = np.pad(A, ((0, W.shape[0] - A.shape[0]), (0, W.shape[1] - A.shape[1]), (0, 0))) * W[..., None]
    s = W.reshape(h, 2, w, 2).sum((1, 3))
    small = B.reshape(h, 2, w, 2, -1).sum((1, 3)) / np.maximum(s, 1e-9)[..., None]
    up = fill(small, s > 0).repeat(2, 0).repeat(2, 1)[: A.shape[0], : A.shape[1]]
    return np.where(mask[..., None], A, up)


def bake_pass(pairs, size, kind, ext, reach):
    w, h = size
    img = bpy.data.images.new(kind, w, h, alpha=True, float_buffer=True)
    img.colorspace_settings.name = "Non-Color"
    img.generated_color = (0, 0, 0, 0)
    swap = None if kind == "normal" else glow("Color" if kind == "reng" else "Alpha")
    bpy.context.scene.cycles.samples = 8 if kind == "normal" else 16
    for hi, lo in pairs:
        old = hi.data.materials[0]
        if swap:
            hi.data.materials[0] = swap
        t = lo.data.materials[0].node_tree
        node = t.nodes.new("ShaderNodeTexImage")
        node.image = img
        t.nodes.active = node
        bpy.ops.object.select_all(action="DESELECT")
        hi.select_set(True)
        lo.select_set(True)
        bpy.context.view_layer.objects.active = lo
        bpy.ops.object.bake(type="NORMAL" if kind == "normal" else "EMIT", use_selected_to_active=True, cage_extrusion=ext, max_ray_distance=reach, margin=5, margin_type="EXTEND", use_clear=False)
        t.nodes.remove(node)
        hi.data.materials[0] = old
    A = np.empty(w * h * 4, np.float32)
    img.pixels.foreach_get(A)
    A = A.reshape(h, w, 4).astype(float)
    bpy.data.images.remove(img)
    mask = A[..., 3] > 0.5
    if kind == "normal":
        # şüanın dəymədiyi və ya tərs düşən nöqtə: düz normal
        mask &= A[..., 2] > 0.5
        return np.where(mask[..., None], A[..., :3], [0.5, 0.5, 1.0])
    return fill(np.clip(A[..., :3] / np.maximum(A[..., 3:], 1e-6), 0, 1), mask)


def srgb(c):
    return np.where(c <= 0.0031308, c * 12.92, 1.055 * np.maximum(c, 1e-9) ** (1 / 2.4) - 0.055)


def halve(A):
    h, w = A.shape[0] // 2, A.shape[1] // 2
    return A.reshape(h, 2, w, 2, -1).mean((1, 3))


def save(path, A, color, quality):
    h, w = A.shape[:2]
    img = bpy.data.images.new("t", w, h, alpha=False)
    img.colorspace_settings.name = "sRGB" if color else "Non-Color"
    img.pixels.foreach_set(np.concatenate([srgb(A) if color else A, np.ones((h, w, 1))], -1).astype(np.float32).ravel())
    img.file_format = "WEBP"
    img.save(filepath=path, quality=quality)
    bpy.data.images.remove(img)
    img = bpy.data.images.load(path)
    img.colorspace_settings.name = "sRGB" if color else "Non-Color"
    return img


def finish(name, coat, coat_rough, two_sided):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    m.use_backface_culling = not two_sided
    b = principled(m)
    b.inputs["Coat Weight"].default_value = coat
    b.inputs["Coat Roughness"].default_value = coat_rough
    return m


def textured(m, col, orm, nor):
    t, b = m.node_tree, principled(m)

    def tex(img):
        n = t.nodes.new("ShaderNodeTexImage")
        n.image = img
        return n

    t.links.new(tex(col).outputs["Color"], b.inputs["Base Color"])
    sep = t.nodes.new("ShaderNodeSeparateColor")
    t.links.new(tex(orm).outputs["Color"], sep.inputs[0])
    t.links.new(sep.outputs[1], b.inputs["Roughness"])
    t.links.new(sep.outputs[2], b.inputs["Metallic"])
    nm = t.nodes.new("ShaderNodeNormalMap")
    t.links.new(tex(nor).outputs["Color"], nm.inputs["Color"])
    t.links.new(nm.outputs[0], b.inputs["Normal"])


# Model ----------------------------------------------------------------------

def convert(name, obs, tmp, u=64, v=32, minor=(8, 6), px=1024, ext=0.12, reach=0.0, under=0.6, uv=None, centre=False, two_sided=False, flat=False, size=1.0, light=1.0):
    """obs: yüksək detallı hissələr. u, v: əsas hissənin sütun və sətir sayı, minor: qalanlarınki.
    under: alt üzün teksturadakı payı. flat: teksturasız, bir rəng. centre: mərkəz (0,0,0)-dadır, yoxsa altı z=0.
    light: GLB-də dərialtı işıq yoxdur, 1-dən böyük qiymət rəngi bunun əvəzinə açır."""
    obs = flatten([obs])
    bpy.context.view_layer.update()
    for o in obs:  # yerdəyişmə nöqtələrə yazılır
        if o.data.users > 1:
            o.data = o.data.copy()
        o.data.transform(o.matrix_basis)
        o.matrix_basis.identity()
    uniq = {}
    big = max(len(o.data.vertices) for o in obs)
    for o in obs:
        g = o.data["g"]
        if g not in uniq:
            k = (u, v) if len(o.data.vertices) > big * 0.5 else minor
            uniq[g] = (Part(o, *k, uv, under), o)
    src = principled(obs[0].data.materials[0])
    mat = finish(name, src.inputs["Coat Weight"].default_value, src.inputs["Coat Roughness"].default_value, two_sided)
    parts = [p for p, _ in uniq.values()]
    dims, spots = pack([r for p in parts for r in p.rects], px)
    at, k = {}, 0
    for p in parts:
        at[p.g] = p.faces(spots[k : k + len(p.rects)])
        k += len(p.rects)
    if flat:
        o = uniq[parts[0].g][1]
        c = np.empty(len(o.data.vertices) * 4, np.float32)
        o.data.color_attributes["Col"].data.foreach_get("color", c)
        c = c.reshape(-1, 4).mean(0)
        principled(mat).inputs["Base Color"].default_value = (*c[:3], 1)
        principled(mat).inputs["Roughness"].default_value = c[3]
    else:
        pairs = [(o, build("bake", p.sample(o).reshape(-1, 3), *at[g], mat)) for g, (p, o) in uniq.items()]
        s = bpy.context.scene
        s.cycles.use_adaptive_sampling = s.cycles.use_denoising = False
        s.render.bake.normal_g = "POS_Y"
        col, rough, nor = (bake_pass(pairs, dims, kind, ext, reach) for kind in ("reng", "hamarliq", "normal"))
        col = 1 - (1 - col) ** np.asarray(light)
        orm = np.stack([np.ones(rough.shape[:2]), rough[..., 0], np.zeros(rough.shape[:2])], -1)
        path = lambda k: os.path.join(tmp, f"{name}-{k}.webp")
        textured(mat, save(path("reng"), col, True, 88), save(path("orm"), halve(orm), False, 80), save(path("normal"), nor, False, 90))
        for _, lo in pairs:
            bpy.data.objects.remove(lo)
    V, F, T, n = [], [], [], 0
    for o in obs:
        p = uniq[o.data["g"]][0]
        P = p.sample(o).reshape(-1, 3)
        f, t = at[p.g]
        V.append(P)
        F.append(f + n)
        T.append(t)
        n += len(P)
    V = np.concatenate(V) * size
    lo, hi = V.min(0), V.max(0)
    if centre:
        V -= (lo + hi) / 2
    for o in obs:
        bpy.data.objects.remove(o)
    return build(name, V, np.concatenate(F), np.concatenate(T), mat)


def export(ob, path):
    bpy.ops.object.select_all(action="DESELECT")
    ob.select_set(True)
    bpy.context.view_layer.objects.active = ob
    bpy.ops.export_scene.gltf(filepath=path, export_format="GLB", use_selection=True, export_yup=True, export_image_format="AUTO", export_animations=False, export_vertex_color="NONE")
    V = np.array([v.co for v in ob.data.vertices])
    return {"olcu": [round(float(x), 2) for x in np.ptp(V, 0)], "ucbucaq": len(ob.data.polygons) * 2, "kb": os.path.getsize(path) // 1024}


def note(tmp, name, info):
    json.dump(info, open(os.path.join(tmp, name + ".json"), "w", encoding="utf-8"), ensure_ascii=False)


def collect(tmp, path, names):
    """Paralel işləyən proseslərin yazdıqlarını bir siyahıya yığır"""
    data = json.load(open(path, encoding="utf-8")) if os.path.exists(path) else {}
    for n in names:
        f = os.path.join(tmp, n + ".json")
        if os.path.exists(f):
            data[n] = json.load(open(f, encoding="utf-8"))
    rows = [f' "{n}": {json.dumps(data[n], ensure_ascii=False)}' for n in names if n in data]
    with open(path, "w", encoding="utf-8", newline="\n") as f:
        f.write("{\n" + ",\n".join(rows) + "\n}\n")
