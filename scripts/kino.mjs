/**
 * Kinozio filmlərinin şəkillərini hazırlayır: node scripts/kino.mjs MƏNBƏ_QOVLUĞU
 * Mənbə: head/{id}.img (enli kadr), img/{id}.webp (16:9 kadr), poster/{id}.jpg (rəsmi afişa).
 * Nəticə: public/kino/{id}/ içində fon.webp (enli), kadr.webp (16:9, zalın ekranı) və afisa.webp (2:3).
 * Rəsmi afişası olmayan filmin afişası kadrdan kəsilir, adı üstünə yazılır (made).
 */
import { access, mkdir } from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";

const from = process.argv[2];
const ids = ["sintel", "big-buck-bunny", "tears-of-steel", "cosmos-laundromat", "spring", "sprite-fright", "charge", "coffee-run", "wing-it", "elephants-dream"];
/** src: kəsilən şəkil, x: kəsiyin solu (şəklin eninə nisbətən), lines: afişadakı ad */
const made = {
  "sprite-fright": { src: "head", x: 0.42, lines: ["SPRITE", "FRIGHT"], color: "#c6ff5e" },
  charge: { src: "img", x: 0.02, lines: ["CHARGE"], color: "#7ee9ff" },
  "coffee-run": { src: "head", x: 0.56, lines: ["COFFEE", "RUN"], color: "#ffd66b" },
  "wing-it": { src: "head", x: 0.36, lines: ["WING", "IT!"], color: "#ffb13d" },
  "elephants-dream": { src: "img", x: 0.55, lines: ["ELEPHANTS", "DREAM"], color: "#f1d9a8" },
};
const W = 600, H = 900;
const exists = (f) => access(f).then(() => true, () => false);

await Promise.all(ids.map(async (id) => {
  const out = `public/kino/${id}`, head = path.join(from, "head", `${id}.img`), still = path.join(from, "img", `${id}.webp`), poster = path.join(from, "poster", `${id}.jpg`);
  await mkdir(out, { recursive: true });
  await sharp(head).resize({ width: 1800, withoutEnlargement: true }).webp({ quality: 80 }).toFile(`${out}/fon.webp`);
  const wide = await sharp(still).metadata().then(() => still, () => head);
  await sharp(wide).resize(1280, 720, { fit: "cover" }).webp({ quality: 82 }).toFile(`${out}/kadr.webp`);
  if (await exists(poster)) return sharp(poster).resize(W, H, { fit: "cover", position: "top" }).webp({ quality: 84 }).toFile(`${out}/afisa.webp`);

  const { src, x, lines, color } = made[id];
  const file = src === "head" ? head : still, { width: w, height: h } = await sharp(file).metadata();
  const cut = Math.round((h * W) / H);
  const size = Math.min(132, Math.round((W * 1.14) / Math.max(...lines.map((l) => l.length))));
  const text = lines.map((l, i) => `<text x="300" y="${H - 62 - (lines.length - 1 - i) * size * 0.92}" font-size="${size}">${l}</text>`).join("");
  const over = `<svg width="${W}" height="${H}"><linearGradient id="g" x1="0" y1="0" x2="0" y2="1"><stop offset=".5" stop-opacity="0"/><stop offset=".86" stop-opacity=".86"/><stop offset="1" stop-opacity=".95"/></linearGradient><rect width="${W}" height="${H}" fill="url(#g)"/><g font-family="Arial Black, Arial" font-weight="900" text-anchor="middle" fill="${color}">${text}</g></svg>`;
  const base = await sharp(file).extract({ left: Math.min(w - cut, Math.round(w * x)), top: 0, width: cut, height: h }).resize(W, H).toBuffer();
  await sharp(base).composite([{ input: Buffer.from(over) }]).webp({ quality: 84 }).toFile(`${out}/afisa.webp`);
}));
