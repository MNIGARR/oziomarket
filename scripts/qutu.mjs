/**
 * Alsovve qutusunun Blender renderlərini (scripts/blender/qutu.py) saytın şəkillərinə çevirir.
 * node scripts/qutu.mjs RENDER_QOVLUĞU
 * Kadrın nisbəti dəyişmir: məhsulların qutudakı yeri ona görə hesablanır (lib/boxStage.ts).
 */
import { copyFile, mkdir, readFile, readdir, writeFile } from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";

const from = process.argv[2], to = process.argv[3] ?? "public/hediyye/qutu";
const info = JSON.parse(await readFile(path.join(from, "olcu.json"), "utf8"));
await mkdir(to, { recursive: true });

/** Kölgə (qara, yarımşəffaf nöqtələr) mərkəzdən uzaqlaşdıqca itir: kölgə müstəvisinin kəsiyi görünmür */
async function soften(file, { x, y, rx, ry, k = 1 }) {
  const { data, info: { width: w, height: h } } = await sharp(file).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  for (let i = 0, p = 0; p < data.length; i++, p += 4) {
    const light = Math.max(data[p], data[p + 1], data[p + 2]);
    if (light > 24 || data[p + 3] > 225) continue;
    const d = Math.hypot(((i % w) / w - x) / rx, (Math.floor(i / w) / h - y) / ry);
    const fade = Math.min(1, Math.max(0, (1 - d) / 0.6));
    data[p + 3] = Math.round(data[p + 3] * k * fade * fade * (3 - 2 * fade));
    data[p] = 58; data[p + 1] = 16; data[p + 2] = 30; // qara yox, tünd bordo kölgə
  }
  return sharp(data, { raw: { width: w, height: h, channels: 4 } });
}
const save = (img, name, quality = 86) => img.webp({ quality, alphaQuality: 92, effort: 5 }).toFile(path.join(to, name + ".webp"));

const lents = {};
await Promise.all((await readdir(from)).filter((f) => f.endsWith(".png")).map(async (f) => {
  const name = f.slice(0, -4), file = path.join(from, f), [kind] = name.split("-");
  if (kind === "sehne") return save(sharp(file).removeAlpha(), name, 84);
  if (kind === "ic") return save(await soften(file, { x: info.ic.x, y: info.ic.y - 0.02, rx: 0.4, ry: 0.24, k: 0.9 }), name);
  if (kind === "mehsul") return save((await soften(file, { x: 0.52, y: 0.84, rx: 0.5, ry: 0.2, k: 0.8 })).resize({ width: 480 }), name);
  if (kind === "bagli") return save((await soften(file, { x: 0.54, y: 0.72, rx: 0.5, ry: 0.32, k: 0.8 })).resize({ width: 560 }), name);
  if (kind === "kagiz") return save(sharp(file).removeAlpha().linear(1.28, 6), name);
  if (kind !== "lent") return save(sharp(file), name);
  // Bant kadrın kiçik hissəsidir: kəsilir, yeri faizlə yazılır
  const { data, info: { width, height } } = await sharp(file).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  let x0 = width, y0 = height, x1 = 0, y1 = 0;
  for (let i = 0; i < width * height; i++) if (data[i * 4 + 3] > 230) { const x = i % width, y = (i / width) | 0; x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
  const cx = (x0 + x1) / 2 / width, cy = (y0 + y1) / 2 / height, pad = Math.round(width * 0.03);
  const left = Math.max(0, x0 - pad), top = Math.max(0, y0 - pad), w = Math.min(width, x1 + pad) - left, h = Math.min(height, y1 + pad) - top;
  const soft = await (await soften(file, { x: cx, y: cy, rx: (x1 - x0) / width * 0.62, ry: (y1 - y0) / height * 0.68, k: 0.8 })).png().toBuffer();
  await save(sharp(soft).extract({ left, top, width: w, height: h }), name);
  const pc = (v, all) => Math.round((v / all) * 1e4) / 100;
  // Rənglər eyni yerdədir, ona görə ölçü başına bir çərçivə bəsdir
  lents[name.split("-")[1]] ??= [pc(left, width), pc(top, height), pc(w, width), pc(h, height)];
}));
/** Mağazanın kartları və səbət üçün fonlu şəkillər: public/foods/alsovve */
const shop = "public/foods/alsovve";
await mkdir(shop, { recursive: true });
const card = (src, name, size) => sharp({ create: { width: 480, height: 360, channels: 3, background: "#fdeff2" } })
  .composite([{ input: src, gravity: size === 480 ? "south" : "centre" }]).webp({ quality: 86 }).toFile(path.join(shop, name + ".webp"));
await Promise.all((await readdir(to)).map(async (f) => {
  const [kind, id] = f.slice(0, -5).split("-");
  if (kind === "mehsul") await card(await sharp(path.join(to, f)).resize(432, 360, { fit: "contain", background: "#0000" }).toBuffer(), id, 480);
  if (kind === "bagli") await card(await sharp(path.join(to, f)).resize({ width: { kicik: 420, orta: 450, boyuk: 478 }[id] }).toBuffer(), "qutu-" + id);
}));
await copyFile(path.join(shop, "qutu-orta.webp"), path.join(shop, "qutu.webp"));

for (const [size, lent] of Object.entries(lents)) info.olcu[size].lent = lent;
await writeFile("lib/boxStage.json", JSON.stringify(info) + "\n");
console.log(to, (await readdir(to)).length);
