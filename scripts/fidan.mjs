/**
 * Lomiozio: sapling.webp-ni iki şəklə bölür ki, fidanı dibçəyindən çıxarıb aparmaq olsun: node scripts/fidan.mjs
 *   fidan.webp – kökü torpaqlı fidan
 *   saxsi.webp – fidansız saxsı dibçək
 * İkisi də sapling.webp ölçüsündədir, üst-üstə düşəndə həmin şəkil alınır (components/Sapling.tsx).
 */
import sharp from "sharp";

const dir = "public/lomiozio/";
const { data: src, info: { width: W, height: H } } = await sharp(dir + "sapling.webp").ensureAlpha().raw().toBuffer({ resolveWithObject: true });
/** Dibçəyin arxa kənarı və gövdənin torpağa girdiyi yer */
const RIM = 276, SOIL = 319;
/** Dibçəyin qabağında gövdənin tutduğu sütunlar */
const LEFT = 137, RIGHT = 163;
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };

/* ---------- Saxsı dibçək: gövdənin yeri yanlardakı piksellərlə doldurulur ---------- */
const pot = Buffer.from(src);
pot.fill(0, 0, RIM * W * 4);
for (let y = RIM; y < SOIL + 6; y++) {
  for (let x = LEFT; x <= RIGHT; x++) {
    const t = smooth(0, 1, (x - LEFT) / (RIGHT - LEFT));
    // Hər tərəf güzgü kimi davam edir ki, torpağın dənələri bulanmasın
    const a = (y * W + 2 * LEFT - x - 1) * 4, b = (y * W + 2 * RIGHT - x + 1) * 4;
    for (let c = 0; c < 4; c++) pot[(y * W + x) * 4 + c] = src[a + c] * (1 - t) + src[b + c] * t;
  }
}

/* ---------- Kökün torpağı: işıq şəkildəki kimi soldan yuxarıdandır ---------- */
const hash = (x, y) => { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s); };
const noise = (x, y) => {
  const i = Math.floor(x), j = Math.floor(y), u = smooth(0, 1, x - i), v = smooth(0, 1, y - j);
  return (hash(i, j) * (1 - u) + hash(i + 1, j) * u) * (1 - v) + (hash(i, j + 1) * (1 - u) + hash(i + 1, j + 1) * u) * v;
};
const bumps = (x, y) => noise(x / 9, y / 9) * 0.55 + noise(x / 4, y / 4) * 0.3 + noise(x / 2, y / 2) * 0.15;
const BALL = { x: 150, y: 338, rx: 45, ry: 38 }, TOP = 9;
function soil(x, y) {
  const dx = (x - BALL.x) / BALL.rx, edge = 1 + (noise(x / 6, y / 6) - 0.5) * 0.16;
  // Üstü yastı ellipsdir, altı yumru
  const top = ((y - SOIL) / TOP) ** 2 + (dx / 0.93) ** 2;
  const dy = (y - BALL.y) / BALL.ry, r = Math.hypot(dx, dy) / edge;
  const inTop = top < 1, inside = inTop || (y > SOIL && r < 1);
  if (!inside) return null;
  const h = bumps(x, y), gx = bumps(x + 1, y) - h, gy = bumps(x, y + 1) - h;
  let light;
  if (inTop) light = 0.95 - gx * 1.6 - gy * 1.6;
  else {
    const z = Math.sqrt(Math.max(0, 1 - r * r));
    light = 0.34 + 0.72 * clamp(-dx * 0.42 - dy * 0.42 + z * 0.8 - (gx + gy) * 2.4);
  }
  const clod = smooth(0.6, 0.72, noise(x / 5 + 40, y / 5 + 9));
  return [98, 73, 54].map((c) => clamp(c * light * (0.78 + h * 0.5) * (1 - clod * 0.42), 0, 255));
}

/* ---------- Fidan ---------- */
const plant = Buffer.alloc(W * H * 4);
const N = 4;
for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
  const o = (y * W + x) * 4;
  let sum = [0, 0, 0], n = 0;
  if (y > SOIL - TOP - 2) for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const s = soil(x + (i + 0.5) / N, y + (j + 0.5) / N);
    if (s) { n++; sum = sum.map((v, c) => v + s[c]); }
  }
  const under = n / (N * N);
  let a = 0;
  if (y < RIM) a = src[o + 3] / 255;
  else if (y <= SOIL + 1 && x >= LEFT && x <= RIGHT) a = (src[o + 3] / 255) * smooth(-14, 14, src[o + 1] - src[o]);
  const all = a + under * (1 - a);
  if (!all) continue;
  for (let c = 0; c < 3; c++) {
    // Kənar piksellərə qarışmış saxsı rəngi gövdənin öz rəngi ilə əvəz olunur
    let green = src[o + c];
    if (y >= RIM && a < 0.98) green = src[(y * W + (x < 150 ? 145 : 154)) * 4 + c] * 0.92;
    plant[o + c] = (green * a + (n ? sum[c] / n : 0) * under * (1 - a)) / all;
  }
  plant[o + 3] = all * 255;
}

const save = (px, name) => sharp(px, { raw: { width: W, height: H, channels: 4 } }).webp({ quality: 88, alphaQuality: 95, effort: 6 }).toFile(`${dir}${name}.webp`);
await Promise.all([save(pot, "saxsi"), save(plant, "fidan")]);
