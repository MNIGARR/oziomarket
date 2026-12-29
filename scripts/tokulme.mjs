/**
 * Lomiozio: əyilən gübrə paketinin və vitamin şüşəsinin kadrlarını sayt üçün hazırlayır: node scripts/tokulme.mjs KADR_QOVLUĞU
 * Kadrlar: blender -b --factory-startup -P scripts/blender/tokulme_render.py -- KADR_QOVLUĞU gubre (sonra vitamin)
 *   tok-gubre.webp, tok-vitamin.webp – kadrlar bir şəkildə
 *   lib/tokulme.json – kadrların yeri (qabın mərkəzinə görə) və ağzın 3D mövqeyi (lib/pouring.ts işlədir)
 */
import { readFile, readdir, writeFile } from "node:fs/promises";
import sharp from "sharp";

const from = process.argv[2];
const WIDE = 1400, HALF = 160;
const all = {};
await Promise.all(["gubre", "vitamin"].map(async (kind) => {
  const dir = `${from}/${kind}`;
  const files = (await readdir(dir)).filter((f) => /^\d+\.png$/.test(f)).sort();
  const cut = await Promise.all(files.map((f) => sharp(`${dir}/${f}`).trim({ background: "#00000000", threshold: 4 }).png().toBuffer({ resolveWithObject: true })));
  let x = 0, y = 0, row = 0;
  const frames = [], parts = [];
  for (const { data, info: i } of cut) {
    if (x + i.width > WIDE) [x, y, row] = [0, y + row + 2, 0];
    parts.push({ input: data, left: x, top: y });
    frames.push([x, y, i.width, i.height, -i.trimOffsetLeft - HALF, -i.trimOffsetTop - HALF]);
    x += i.width + 2;
    row = Math.max(row, i.height);
  }
  await sharp({ create: { width: WIDE, height: y + row, channels: 4, background: "#00000000" } }).composite(parts).webp({ quality: 80, alphaQuality: 85, effort: 5 }).toFile(`public/lomiozio/tok-${kind}.webp`);
  all[kind] = { ...JSON.parse(await readFile(`${dir}/agiz.json`, "utf8")), frames };
}));
await writeFile("lib/tokulme.json", JSON.stringify({ gubre: all.gubre, vitamin: all.vitamin }) + "\n");
