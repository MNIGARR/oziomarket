/**
 * node uz.mjs {xəritə.json} {nəticə.png}. Üz şəkli olmayan marka üçün: ağ fonlu məhsul şəkillərini rəngli fonda yan-yana düzür.
 * Xəritədə: "uz": { "color": "#f3d3d6", "big": [[17, 0.8], [5, 0.9]], "small": [[17, 0.8]] }, yəni [nömrə, hündürlük (şəklin payı)].
 * big: public/covers/{id}.webp (1280x400), small: public/covers/{id}-s.webp (640x360). Ağ qablı məhsul seçmə: kənarı fonla birgə silinir.
 */
import fs from "node:fs";
import sharp from "sharp";
import { filesOf, sheet } from "./ortaq.mjs";

const [mapFile, preview] = process.argv.slice(2);
const { id, src, uz } = JSON.parse(fs.readFileSync(mapFile, "utf8"));
const files = filesOf(src);

/** Kənardan başlayan ağ fonu şəffaf edir, məhsulun içindəki ağ qalır */
async function cut(no, height) {
  const file = files.find((f) => f.no === no);
  if (!file) throw new Error(`Şəkil tapılmadı: ${no}`);
  const { data, info: { width: w, height: h } } = await sharp(file.path).flatten({ background: "#fff" }).toColourspace("srgb").ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const low = (p) => Math.min(data[p * 4], data[p * 4 + 1], data[p * 4 + 2]);
  const seen = new Uint8Array(w * h), todo = [];
  const add = (p) => { if (!seen[p] && low(p) > 232) { seen[p] = 1; todo.push(p); } };
  for (let x = 0; x < w; x++) { add(x); add((h - 1) * w + x); }
  for (let y = 0; y < h; y++) { add(y * w); add(y * w + w - 1); }
  while (todo.length) {
    const p = todo.pop(), x = p % w;
    data[p * 4 + 3] = 0;
    if (x) add(p - 1);
    if (x < w - 1) add(p + 1);
    if (p >= w) add(p - w);
    if (p < w * (h - 1)) add(p + w);
  }
  const png = await sharp(data, { raw: { width: w, height: h, channels: 4 } }).png().toBuffer();
  const trimmed = await sharp(png).trim({ background: "#00000000", threshold: 1 }).png().toBuffer();
  return sharp(trimmed).resize({ height: Math.round(height) }).png().toBuffer({ resolveWithObject: true });
}

async function draw(list, W, H, out) {
  const items = await Promise.all(list.map(([no, part]) => cut(no, H * part)));
  const gap = (W - items.reduce((n, i) => n + i.info.width, 0)) / (items.length + 1);
  if (gap < 4) throw new Error(`Məhsullar ${W} pikselə sığmır: sayını və ya hündürlüyünü azalt`);
  const floor = Math.round(H * 0.9);
  let x = gap;
  const placed = items.map(({ data, info }) => { const left = Math.round(x); x += info.width + gap; return { input: data, left, top: floor - info.height, w: info.width }; });
  const back = `<svg width="${W}" height="${H}"><defs><linearGradient id="g" x2="0" y2="1"><stop stop-color="#fff" stop-opacity=".6"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient><filter id="b"><feGaussianBlur stdDeviation="6"/></filter></defs>
    <rect width="${W}" height="${H}" fill="${uz.color}"/><rect width="${W}" height="${H}" fill="url(#g)"/>
    ${placed.map((p) => `<ellipse cx="${p.left + p.w / 2}" cy="${floor}" rx="${p.w * 0.48}" ry="6" opacity=".35" filter="url(#b)"/>`).join("")}</svg>`;
  await sharp(Buffer.from(back)).composite(placed.map(({ w, ...p }) => p)).webp({ quality: 86 }).toFile(out);
}

fs.mkdirSync("public/covers", { recursive: true });
const big = `public/covers/${id}.webp`, small = `public/covers/${id}-s.webp`;
await draw(uz.big, 1280, 400, big);
await draw(uz.small, 640, 360, small);
await sheet([{ name: "BÖYÜK", path: big }, { name: "KİÇİK", path: small }], preview, { w: 900, h: 320, cols: 1 });
