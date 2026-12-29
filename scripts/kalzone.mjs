/**
 * Kalzone renderlərini sayt üçün hazırlayır: node scripts/kalzone.mjs RENDER_QOVLUĞU
 * Renderlər: blender -b --factory-startup -P scripts/blender/kalzone.py
 * Şəkillərin kadrdakı yeri və qatlanma kadrlarının sayı lib/kalzone.json-a yazılır.
 */
import { readdir, writeFile } from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";

const from = process.argv[2];
const out = "public/qatlar/pizza";
const W = 1120, H = 747, COLS = 5;
/** Qatlanma kadrı adi kadrdan nə qədər hündürdür, artığı yuxarıdadır (kalzone.py: 544 / 448) */
const TALL = 544 / 448;

/** Kölgə kadrın kənarında sönür, qapağın içliyə kölgəsi isə zəiflədilir ki, içlik tam qaralmasın */
async function soft(src, dark = 1, edge = 30) {
  const { data, info } = await sharp(src).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const { width: w, height: h } = info;
  for (let i = 0; i < data.length; i += 4) {
    if (data[i] + data[i + 1] + data[i + 2] < 24 && data[i + 3] < 250) data[i + 3] *= dark;
    const x = (i / 4) % w, y = Math.floor(i / 4 / w);
    const d = Math.min(x, w - 1 - x, h - 1 - y) / edge; // yuxarı kənar kadrdan çöldədir
    if (d < 1) data[i + 3] *= d * d * (3 - 2 * d);
  }
  return sharp(data, { raw: { width: w, height: h, channels: 4 } }).png().toBuffer();
}

const files = {};
for (const [src, name] of [["acq", "kalzone-acq"], ["alt", "kalzone-alt"], ["bagli", "bagli"]]) {
  const whole = await sharp(await soft(path.join(from, `${src}.png`))).resize(W, H, { fit: "fill" }).png().toBuffer();
  const { data, info } = await sharp(whole).trim({ background: "#00000000", threshold: 2 }).webp({ quality: 86, alphaQuality: 90 }).toBuffer({ resolveWithObject: true });
  await writeFile(`${out}/${name}.webp`, data);
  files[`pizza/${name}`] = [-info.trimOffsetLeft, -info.trimOffsetTop, info.width, info.height];
}

const frames = (await readdir(path.join(from, "kadr"))).filter((f) => f.endsWith(".png")).sort();
const { width: w, height: h } = await sharp(path.join(from, "kadr", frames[0])).metadata();
await sharp({ create: { width: w * COLS, height: h * Math.ceil(frames.length / COLS), channels: 4, background: "#00000000" } })
  .composite((await Promise.all(frames.map((f) => soft(path.join(from, "kadr", f), 0.7, 18)))).map((input, i) => ({ input, left: (i % COLS) * w, top: Math.floor(i / COLS) * h })))
  .webp({ quality: 78, alphaQuality: 84 }).toFile(`${out}/kalzone-kadr.webp`);

const at = [0, Math.round(H * (1 - TALL)), W, Math.round(H * TALL)];
await writeFile("lib/kalzone.json", `{\n "files": {\n${Object.entries(files).map(([k, v]) => `  ${JSON.stringify(k)}: ${JSON.stringify(v)}`).join(",\n")}\n },\n "cols": ${COLS},\n "frames": ${frames.length},\n "at": ${JSON.stringify(at)}\n}\n`);
console.log(files, frames.length, "kadr");
