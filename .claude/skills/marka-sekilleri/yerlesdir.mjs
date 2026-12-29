/**
 * node yerlesdir.mjs {xəritə.json} {nəticə.png}. Mənbə şəkillərindən saytın şəkillərini düzəldir:
 * public/foods/{id}/{açar}.webp (480x360), public/covers/{id}.webp və {id}-s.webp, public/brands/{id}.webp.
 * Xəritənin quruluşu SKILL.md-dədir. Mənbəyə və kod fayllarına toxunmur.
 */
import fs from "node:fs";
import sharp from "sharp";
import { filesOf, sheet } from "./ortaq.mjs";

const [mapFile, preview] = process.argv.slice(2);
const { id, src, cover, logo, fit: allFit, items } = JSON.parse(fs.readFileSync(mapFile, "utf8"));
const W = 480, H = 360, webp = { quality: 86 };
const files = filesOf(src);
const find = (n) => {
  const f = files.find((x) => (typeof n === "number" ? x.no === n : x.name === n));
  if (!f) throw new Error(`Şəkil tapılmadı: ${n}`);
  return f.path;
};

const all = Object.entries(items).flatMap(([key, value]) =>
  [value].flat().map((v, i) => ({ key: i ? `${key}-${i + 1}` : key, fit: allFit, ...(typeof v === "object" ? v : { n: v }) })));
// same: şəkli başqa məhsulla eynidir, ayrıca fayl yazılmır
const jobs = all.filter((j) => !j.same);
const twice = jobs.map((j) => j.key).filter((k, i, a) => a.indexOf(k) !== i);
if (twice.length) throw new Error(`Eyni açar iki dəfə: ${twice.join(", ")}`);
all.forEach((j) => find(j.n));

const clamp = (n, max) => Math.max(0, Math.min(max, Math.round(n)));

/** Məhsulun kadrdakı mərkəzi: açıq fonda rəngli və ya tünd, tünd fonda açıq piksellər */
async function centre(file) {
  const { data, info: { width: w, height: h, channels: c } } = await sharp(file).flatten({ background: "#fff" }).toColourspace("srgb").raw().toBuffer({ resolveWithObject: true });
  const light = (p) => (data[p] * 3 + data[p + 1] * 6 + data[p + 2]) / 10;
  const dark = light((3 * w + 3) * c) < 60;
  const cols = new Array(w).fill(0), rows = new Array(h).fill(0);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const p = (y * w + x) * c, l = light(p);
    const spread = Math.max(data[p], data[p + 1], data[p + 2]) - Math.min(data[p], data[p + 1], data[p + 2]);
    if (dark ? l > 70 : spread > 75 || l < 110) { cols[x]++; rows[y]++; }
  }
  const mid = (list, size) => {
    const a = list.findIndex((n) => n > size * 0.015), b = list.findLastIndex((n) => n > size * 0.015);
    return a < 0 ? list.length / 2 : (a + b) / 2;
  };
  return { w, h, x: mid(cols, h), y: mid(rows, w) };
}

async function render({ n, fit, left, top }) {
  const file = find(n);
  if (fit === "ag") return sharp(file).flatten({ background: "#fff" }).resize(W, H, { fit: "contain", background: "#fff" });
  if (fit === "fon") {
    const back = await sharp(file).resize(W, H, { fit: "cover" }).blur(18).toBuffer();
    return sharp(back).composite([{ input: await sharp(file).resize(W, H, { fit: "inside" }).png().toBuffer() }]);
  }
  if (fit) throw new Error(`Naməlum fit: ${fit}`);
  const { w, h, x, y } = await centre(file);
  const width = Math.min(w, Math.round((h * 4) / 3)), height = Math.min(h, Math.round((w * 3) / 4));
  const cut = await sharp(file).flatten({ background: "#fff" })
    .extract({ left: clamp(left ?? x - width / 2, w - width), top: clamp(top ?? y - height / 2, h - height), width, height }).png().toBuffer();
  return sharp(cut).resize(W, H, { fit: "fill" });
}

const dir = `public/foods/${id}`;
for (const d of [dir, "public/covers", "public/brands"]) fs.mkdirSync(d, { recursive: true });
await Promise.all(jobs.map(async (j) => (await render(j)).webp(webp).toFile(`${dir}/${j.key}.webp`)));
if (cover) {
  await sharp(find(cover)).resize(640, 360).webp({ quality: 82 }).toFile(`public/covers/${id}-s.webp`);
  await sharp(find(cover)).resize(1280, 400).webp({ quality: 82 }).toFile(`public/covers/${id}.webp`);
}
if (logo) await sharp(find(logo)).trim({ threshold: 20 }).resize(320, 240, { fit: "inside" }).webp({ quality: 92 }).toFile(`public/brands/${id}.webp`);

const used = new Set([cover, logo, ...all.map((j) => j.n)]);
const left = files.filter((f) => !used.has(f.no) && !used.has(f.name));
console.log(`${jobs.length} şəkil hazırdır: ${dir}`);
console.log(left.length ? `İstifadə olunmayan: ${left.map((f) => f.name).join(", ")}` : "Bütün mənbə şəkilləri istifadə olunub.");
const shown = [...jobs.map((j) => ({ name: j.key, path: `${dir}/${j.key}.webp` })),
  ...(cover ? [{ name: "ÜZ", path: `public/covers/${id}.webp` }] : []), ...(logo ? [{ name: "LOQO", path: `public/brands/${id}.webp` }] : [])];
await sheet(shown, preview, { w: 170, h: 128, cols: 10 });
