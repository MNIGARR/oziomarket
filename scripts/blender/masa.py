"""3D baxışdakı taxta stolun səthi (lib/tableScene.ts), yuxarıdan, 60 × 60 sm: public/modeller/masa.webp
blender -b --factory-startup -P scripts/blender/masa.py"""
import os
import sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from baza import *

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
N, CM, BOARD = 1536, 60, 12

x, y = np.meshgrid((np.arange(N) + 0.5) / N * CM, (np.arange(N) + 0.5) / N * CM, indexing="xy")
board = np.floor(y / BOARD)
edge = np.abs((y / BOARD) % 1 - 0.5) * -BOARD + BOARD / 2  # taxtanın kənarına qədər, sm
# Hər taxta ağacın başqa yerindən kəsilib: illik halqalar uzununa dartılmış ovallardır
warp = fbm(np.stack([x * 0.035 + board * 11, y * 0.16, board * 3.7], -1), 4, 5)
rings = (y + board * 5.3) * 0.55 + warp * 3.4
line = 0.5 + 0.5 * np.sin(rings * TAU)
line = line ** 3
fiber = fbm(np.stack([x * 0.5, y * 14, board], -1), 3, 9)
pores = smooth(0.34, 0.62, perlin(np.stack([x * 1.1, y * 24, board * 2.0], -1), 21))
tone = fbm(np.stack([x * 0.03, y * 0.09, board * 5.0], -1), 2, 31) + 0.35 * np.sin(board * 2.4)
c = mix(lin(186, 136, 92), lin(150, 102, 64), np.clip(0.5 + 0.55 * tone, 0, 1))
c = mix(c, lin(122, 78, 47), 0.5 * line)
c = c * (1 + 0.16 * fiber[..., None])
c = mix(c, lin(84, 52, 32), 0.45 * pores)
c = mix(c, lin(38, 23, 15), 0.85 * smooth(0.09, 0.02, edge))
c = np.clip(c, 0, 1)
srgb = np.where(c <= 0.0031308, c * 12.92, 1.055 * c ** (1 / 2.4) - 0.055)

image = bpy.data.images.new("masa", N, N)
image.pixels.foreach_set(np.concatenate([srgb, np.ones((N, N, 1))], -1).astype(np.float32).ravel())
image.file_format = "WEBP"
path = os.path.join(ROOT, "public", "modeller", "masa.webp")
image.save(filepath=path, quality=82)
print("YAZILDI", path, os.path.getsize(path) // 1024, "KB")
