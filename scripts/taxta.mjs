/**
 * Lomiozio: müştəri arxa fona öz şəklini qoyanda qabaqda qalan taxta: node scripts/taxta.mjs
 * sehne.webp-dən susəpən silinir (yer.webp), taxtadan yuxarısı şəffaf olur. Dibçəyin kölgəsi və limonlar taxtada qalır.
 * scripts/susepen.mjs-dən sonra yenidən işlədilməlidir.
 */
import { readFile } from "node:fs/promises";
import sharp from "sharp";

const dir = "public/lomiozio/";
/** Taxtanın arxa kənarı yumşaqdır: FROM-da tam şəffaf, TO-da tam bağlı. Aralarına dənizin rəngi qarışmasın deyə, rəng TO sətrindən götürülür. */
const FROM = 822, TO = 832;

const [left, top] = JSON.parse(await readFile("lib/susepen.json", "utf8")).gap;
const { data, info } = await sharp(dir + "sehne.webp").composite([{ input: dir + "yer.webp", left, top }]).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
const row = info.width * 4;
for (let y = 0; y < TO; y++) {
  if (y <= FROM) data.fill(0, y * row, (y + 1) * row);
  else {
    data.copy(data, y * row, TO * row, (TO + 1) * row);
    for (let x = 3; x < row; x += 4) data[y * row + x] = Math.round((255 * (y - FROM)) / (TO - FROM));
  }
}
await sharp(data, { raw: info }).webp({ quality: 90 }).toFile(dir + "taxta.webp");
