/**
 * Lomiozio: susəpənin 3D kadrlarını sayt üçün hazırlayır: node scripts/susepen.mjs KADR_QOVLUĞU
 * Kadrlar: blender -b --factory-startup -P scripts/blender/susepen_render.py -- KADR_QOVLUĞU qab (sonra kolge)
 *   yer.webp         – susəpənsiz taxta və dəniz: susəpən qalxanda fondakını örtür
 *   sehne.webp       – fon.webp, köhnə susəpənin yerində birinci kadr: səhifənin fonu
 *   susepen.webp     – susəpənin və kölgəsinin bütün kadrları bir şəkildə
 *   lib/susepen.json – kadrların yeri, susəpənin və başlığının 3D mövqeyi (lib/watering.ts işlədir)
 */
import { readFile, readdir, writeFile } from "node:fs/promises";
import sharp from "sharp";

const from = process.argv[2];
const dir = "public/lomiozio/";
/** Köhnə susəpənin fondakı yeri */
const CAN = { left: 1510, top: 675, width: 390, height: 240 };
const GAP = { left: 1500, top: 660, width: 515, height: 270 };
/** susepen_render.py-dəki CROP-un sol üst küncü */
const CROP = [1290, 270];

const { data: px, info } = await sharp(dir + "fon.webp").removeAlpha().raw().toBuffer({ resolveWithObject: true });
const W = info.width, H = info.height;
const at = (x, y, c) => px[(y * W + x) * 3 + c];

/** SVG fiquru fon ölçüsündə ağ-qara maskaya çevirir. Susəpənin konturu (1500, 670) nöqtəsindən 3 dəfə böyüdülmüş şəkildə çəkilib. */
const mask = async (shape, blur) => {
  const { data } = await sharp(Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}"><rect width="100%" height="100%"/><g fill="#fff" stroke-linejoin="round">${shape}</g></svg>`))
    .blur(blur).extractChannel(0).raw().toBuffer({ resolveWithObject: true });
  return data;
};
const cream = `<g transform="translate(1500 670) scale(.33333)">
  <path d="M241 235 L217 610 Q300 700 470 706 Q650 700 713 640 L712 250 Z"/>
  <ellipse cx="482" cy="234" rx="238" ry="68" transform="rotate(4 482 234)"/>
  <path d="M700 482 Q790 455 850 380 Q895 300 1006 140 L1049 175 Q1000 248 957 347 Q895 475 836 531 Q778 576 700 585 Z"/></g>`;
const solid = await mask(cream, 0.5);
/** Qırmızı hissələr (dəstək, haşiyə, başlıq) rənginə görə seçilir */
const isPink = (x, y) => Math.min(1, Math.max(0, (at(x, y, 0) - at(x, y, 1) - 72) / 60));

const alpha = new Float32Array(W * H);
for (let y = CAN.top; y < CAN.top + CAN.height; y++)
  for (let x = CAN.left; x < CAN.left + CAN.width; x++)
    alpha[y * W + x] = Math.max(solid[y * W + x] / 255, isPink(x, y));

// Boş yer: taxta və dəniz fonun sol tərəfindən götürülür, rəng fərqi kənardan içəri hamar yayılır
const SHIFT = 1400;
const shadow = await mask(`<path d="M1735 822 H1840 L1995 842 Q2006 860 1990 872 L1740 908 Z" stroke="#fff" stroke-width="8"/>`, 3);
/** Susəpənin konturu 10 piksel genişləndirilir, kənarı yumşaldılır */
const R = 10;
const wide = Buffer.alloc(W * H);
for (let y = CAN.top; y < CAN.top + CAN.height; y++)
  for (let x = CAN.left; x < CAN.left + CAN.width; x++)
    if (alpha[y * W + x] > 0.03)
      for (let v = -R; v <= R; v++) for (let u = -R; u <= R; u++) if (u * u + v * v <= R * R) wide[(y + v) * W + x + u] = 255;
const soft = await sharp(wide, { raw: { width: W, height: H, channels: 1 } }).blur(2.5).extractChannel(0).raw().toBuffer();
const cover = Buffer.from(soft.map((v, i) => Math.max(v, shadow[i])));

const gap = Buffer.alloc(GAP.width * GAP.height * 4);
const cell = (x, y) => (y + GAP.top) * W + x + GAP.left;
for (let c = 0; c < 3; c++) {
  const diff = new Float32Array(GAP.width * GAP.height);
  for (let y = 0; y < GAP.height; y++) for (let x = 0; x < GAP.width; x++)
    if (!cover[cell(x, y)]) diff[y * GAP.width + x] = at(x + GAP.left, y + GAP.top, c) - at(x + GAP.left - SHIFT, y + GAP.top, c);
  for (let n = 0; n < 800; n++)
    for (let y = 1; y < GAP.height - 1; y++) for (let x = 1; x < GAP.width - 1; x++) {
      const i = y * GAP.width + x;
      if (cover[cell(x, y)]) diff[i] += 1.9 * ((diff[i - 1] + diff[i + 1] + diff[i - GAP.width] + diff[i + GAP.width]) / 4 - diff[i]);
    }
  for (let y = 0; y < GAP.height; y++) for (let x = 0; x < GAP.width; x++)
    gap[(y * GAP.width + x) * 4 + c] = Math.min(255, Math.max(0, Math.round(at(x + GAP.left - SHIFT, y + GAP.top, c) + diff[y * GAP.width + x])));
}
for (let i = 0; i < GAP.width * GAP.height; i++) gap[i * 4 + 3] = cover[cell(i % GAP.width, Math.floor(i / GAP.width))];
const patch = await sharp(gap, { raw: { width: GAP.width, height: GAP.height, channels: 4 } }).png().toBuffer();

// Kadrlar: boş kənarlar kəsilir, sıra ilə bir şəklə düzülür
/** Demək olar görünməyən küylü piksellər silinir: həm ləkə qalmır, həm fayl yüngülləşir */
const clean = async (f) => {
  const { data, info } = await sharp(f).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  for (let i = 3; i < data.length; i += 4) if (data[i] < 8) data.fill(0, i - 3, i + 1);
  // Kölgə yalnız qaradır
  for (let i = 0; i < data.length; i += 4) if (data[i + 3] < 150 && Math.max(data[i], data[i + 1], data[i + 2]) < 40) data.fill(0, i, i + 3);
  return sharp(data, { raw: info });
};
const cutAll = async (dir) => Promise.all((await readdir(`${from}/${dir}`)).filter((f) => /^\d+\.png$/.test(f)).sort().map(async (f) => (await clean(`${from}/${dir}/${f}`)).trim({ background: "#00000000", threshold: 6 }).png().toBuffer({ resolveWithObject: true })));
const [cans, shades] = await Promise.all([cutAll("qab"), cutAll("kolge")]);
const WIDE = 4096;
/** Kadrlar fondan kiçik saxlanır: hərəkətdə fərq görünmür, fayl isə yüngül olur. Kölgə onsuz da yumşaqdır. */
const SCALE = 0.8, SOFT = 0.4;
let x = 0, y = 0, row = 0;
const frames = [], shadows = [], parts = [];
for (const { data, info: i } of [...cans, ...shades]) {
  const can = frames.length < cans.length, k = can ? SCALE : SOFT;
  const w = Math.round(i.width * k), h = Math.round(i.height * k);
  if (x + w > WIDE) [x, y, row] = [0, y + row + 2, 0];
  parts.push({ input: await sharp(data).resize(w, h, { fit: "fill" }).png().toBuffer(), left: x, top: y });
  (can ? frames : shadows).push([x, y, w, h, CROP[0] - i.trimOffsetLeft, CROP[1] - i.trimOffsetTop, i.width, i.height]);
  x += w + 2;
  row = Math.max(row, h);
}
await sharp({ create: { width: WIDE, height: y + row, channels: 4, background: "#00000000" } }).composite(parts).webp({ quality: 74, alphaQuality: 76, effort: 5 }).toFile(dir + "susepen.webp");
const empty = await sharp(dir + "fon.webp").composite([{ input: patch, left: GAP.left, top: GAP.top }]).png().toBuffer();
await sharp(empty).composite([{ input: shades[0].data, left: shadows[0][4], top: shadows[0][5] }, { input: cans[0].data, left: frames[0][4], top: frames[0][5] }]).webp({ quality: 90 }).toFile(dir + "sehne.webp");
// Örtük birinci kadrın yerini tam bağlamalıdır, yoxsa fondakı susəpən altından görünür
const first = [frames[0], shadows[0]];
const under = { left: Math.min(GAP.left, ...first.map((f) => f[4])) - 4, top: Math.min(GAP.top, ...first.map((f) => f[5])) - 4, width: 0, height: 0 };
under.width = Math.max(GAP.left + GAP.width, ...first.map((f) => f[4] + f[6])) + 4 - under.left;
under.height = Math.max(GAP.top + GAP.height, ...first.map((f) => f[5] + f[7])) + 4 - under.top;
await sharp(empty).extract(under).webp({ quality: 90 }).toFile(dir + "yer.webp");
/** Hər kadrda: başlığın mövqeyi, istiqaməti, susəpənin mövqeyi */
const info3d = JSON.parse(await readFile(`${from}/qab/basliq.json`, "utf8"));
const rose = info3d.map((r) => r.slice(0, 6)), spots = info3d.map((r) => r.slice(6));
await writeFile("lib/susepen.json", JSON.stringify({ gap: [under.left, under.top], frames, shadows, rose, at: spots }) + "\n");
