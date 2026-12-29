/**
 * Qəhrəman kartları: altı kartın bir yerdə çəkildiyi şəkildən hər kart ayrıca kəsilir.
 * İşlətmək: node scripts/qehremanlar.mjs şəkil.png [çıxış qovluğu]
 * Kartın adı şəkildən silinir, onu sayt mətnlə yazır (components/HeroCard.tsx). Alt sıradakı kartlar qısadır,
 * hamısı eyni ölçüdə olsun deyə onların başının üstünə fon əlavə olunur.
 */
import path from "node:path";
import sharp from "sharp";

const [from, out = "public/heroes"] = process.argv.slice(2);
const W = 410;
const H = 522;
const R = 54;
// Kartların şəkildəki yeri
const cards = [
  ["sebet", 112, 11, 522], ["aspaz", 560, 11, 522], ["cevik", 1008, 11, 522],
  ["furset", 112, 547, 466], ["hediyye", 559, 547, 466], ["ulduz", 1007, 547, 466],
];
const ICON = { w: 77, h: 64, x: 36, y: 433 };

const svg = (w, h, body) => Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}">${body}</svg>`);
const { data: src, info } = await sharp(from).removeAlpha().raw().toBuffer({ resolveWithObject: true });
if (info.width !== 1536 || info.height !== 1024) throw new Error("Şəkil 1536×1024 olmalıdır, kartların yeri bu ölçüyə görədir");

/** Sətrin rəngləri, yanlara doğru yumşaldılmış. lo, hi: bundan kənarda qonşu rəng təkrarlanır */
const rowOf = (left, y, lo, hi, blur) =>
  Array.from({ length: W }, (_, x) => {
    const sum = [0, 0, 0];
    for (let d = -blur; d <= blur; d++) {
      const at = (y * info.width + left + Math.min(hi, Math.max(lo, x + d))) * 3;
      for (let c = 0; c < 3; c++) sum[c] += src[at + c];
    }
    return sum.map((s) => s / (2 * blur + 1));
  });

/** İkonun tünd çəhrayı lövhəsi yazı zolağının sol yarısındadır */
const iconBox = (left, top, h) => {
  let [x0, x1, y0, y1] = [W, 0, H, 0];
  for (let y = h - 92; y < h - 16; y++) for (let x = 48; x < 158; x++) {
    const at = ((top + y) * info.width + left + x) * 3;
    if (src[at] < 150 || src[at + 1] > 60) continue;
    [x0, x1, y0, y1] = [Math.min(x0, x), Math.max(x1, x), Math.min(y0, y), Math.max(y1, y)];
  }
  return { left: left + x0, top: top + y0, width: x1 - x0 + 1, height: y1 - y0 + 1 };
};

await Promise.all(cards.map(async ([id, left, top, h]) => {
  const add = H - h;
  const layers = [{ input: await sharp(from).extract({ left, top, width: W, height: h }).png().toBuffer(), left: 0, top: add }];
  if (add) {
    // Başın üstü: loqonun üstündəki və altındakı fonun rəngləri arasında keçid, loqo isə yuxarı qalxır
    const end = 53;
    const a = rowOf(left, top + 9, R, W - R, 12);
    const b = rowOf(left, top + end, 5, W - 6, 24);
    // Son sətirlər altdakı fonla dəqiq birləşir, yuxarıda isə zolaq qalmasın deyə rəng hamardır
    const seam = rowOf(left, top + end, 5, W - 6, 2);
    const sky = Buffer.alloc(W * (add + end) * 3);
    for (let y = 0; y < add + end; y++) for (let x = 0; x < W; x++) for (let c = 0; c < 3; c++) {
      const t = y / (add + end - 1);
      const near = Math.max(0, 1 - (add + end - 1 - y) / 16);
      sky[(y * W + x) * 3 + c] = Math.round(a[x][c] * (1 - t) + (b[x][c] * (1 - near) + seam[x][c] * near) * t);
    }
    layers.push({ input: sky, raw: { width: W, height: add + end, channels: 3 }, left: 0, top: 0 });
    const logo = { left: 126, top: 7, width: 172, height: 46 };
    const soft = await sharp(svg(logo.width, logo.height, `<rect x="5" y="4" width="${logo.width - 10}" height="${logo.height - 8}" rx="6" fill="#fff"/>`)).blur(1.6).png().toBuffer();
    const cut = await sharp(from).extract({ ...logo, left: left + logo.left, top: top + logo.top }).ensureAlpha().composite([{ input: soft, blend: "dest-in" }]).png().toBuffer();
    layers.push({ input: cut, left: logo.left, top: logo.top });
  }
  const box = iconBox(left, top, h);
  const icon = await sharp(from).extract(box).resize(ICON.w, ICON.h, { fit: "fill" }).ensureAlpha()
    .composite([{ input: svg(ICON.w, ICON.h, `<rect x=".5" y=".5" width="${ICON.w - 1}" height="${ICON.h - 1}" rx="20" fill="#fff"/>`), blend: "dest-in" }]).png().toBuffer();
  layers.push(
    { input: svg(W, H, `<defs><linearGradient id="g" x2="1" y2="1"><stop stop-color="#fdeef8"/><stop offset="1" stop-color="#f9d3ec"/></linearGradient></defs><rect x="19" y="420.5" width="369" height="89" rx="44.5" fill="url(#g)" stroke="#fff" stroke-width="2"/>`), left: 0, top: 0 },
    { input: icon, left: ICON.x, top: ICON.y },
    { input: svg(W, H, `<rect x="2" y="2" width="${W - 4}" height="${H - 4}" rx="${R - 2}" fill="none" stroke="#fff" stroke-width="4"/>`), left: 0, top: 0 },
  );
  const flat = await sharp({ create: { width: W, height: H, channels: 4, background: "#fbe3f3" } }).composite(layers).png().toBuffer();
  await sharp(flat).composite([{ input: svg(W, H, `<rect width="${W}" height="${H}" rx="${R}" fill="#fff"/>`), blend: "dest-in" }]).webp({ quality: 88 }).toFile(path.join(out, `${id}.webp`));
  console.log(id, box);
}));
