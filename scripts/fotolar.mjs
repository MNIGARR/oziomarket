/**
 * Hazır məhsulların fotolarını əlavələr üçün hazırlayır: node scripts/fotolar.mjs RENDER_QOVLUĞU
 * Burger: foto qapağın alt xəttindən iki yerə bölünür (ust, alt), əlavələr araya girir. "-s" soğansız variantdır.
 * Pizza: foto olduğu kimi qalır, əlavələr üstlük sahəsinin ellipsinə oturdulur.
 * Bütün yerlər fotonun faizi ilədir. Nəticə: public/qatlar/foto və lib/fotolar.json.
 */
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";

const from = process.argv[2];
const out = "public/qatlar/foto";
const W = 640, H = 480;
/** Kotletin üstündəki çəhrayı soğan qırıntıları üçün rənglilik həddi */
const bits = [0.46, 0.32];

/**
 * seam: qapağın (və ya əlavələrin üstündə qalan hissənin) alt xətti. x: həmin hissənin sol və sağ kənarı.
 * meat: kotletin sol və sağ kənarı, əlavənin ölçüsü buradan çıxır. set: kameranın bucağı. pad: yuxarıda yer açmaq üçün fotonu kiçildir.
 * onion: ağ soğanın olduğu düzbucaqlılar və hansı rəngə çevrildiyi (kahı, kotlet, xiyar).
 */
const burgers = {
  "mcdonalds/royal": { set: 2, x: [16.5, 85], meat: [10.5, 90], seam: [[10, 51], [20, 51.5], [27, 52], [35, 52.5], [55, 53], [75, 53.5], [83, 54], [86, 50], [95, 50]],
    onion: [
      { area: [[26.2, 53], [35.9, 53.6], [34.8, 58.9], [30, 59.9], [26.2, 60.2]], from: [-9.5, 0] },
      { area: [[66, 56.5], [69, 55], [73, 53.2], [79.1, 53.5], [79.1, 58.5], [76, 58.2], [72, 57.2]], from: [-9.5, 0] },
    ] },
  "mcdonalds/dabl-royal": { set: 2, x: [18, 86], meat: [13, 90], seam: [[10, 40.5], [23, 40.5], [30, 40.5], [35, 41.5], [45, 42.5], [57, 42.5], [65, 42], [72, 42.5], [80, 43], [84, 42.5], [87, 40], [95, 40]],
    onion: [
      { area: [[17.8, 43], [20, 42], [23.5, 42.6], [26.5, 45], [26.5, 46.2], [20, 46.4], [17.8, 45.5]], from: [7, 0] },
      { area: [[34.9, 40.9], [39.7, 41.3], [39.5, 45.6], [38, 46.6], [35, 46.2]], from: [-5.2, 0] },
      { area: [[51.2, 43], [53, 41.5], [54.5, 43.8], [52.5, 48.8], [49.7, 46.6]], from: [-5, 0] },
      { area: [[53, 48.5], [54.5, 45.6], [59.8, 45.4], [59.8, 50], [56, 50.3], [53, 49.8]], from: [7.2, 0.3] },
      { area: [[71.5, 43], [77.8, 41.8], [77.9, 47], [72.8, 46.5]], from: [-6, 0] },
    ] },
  "mcdonalds/bigmac": { set: 2, x: [20, 83], meat: [20, 79], seam: [[12, 36.5], [21, 36.5], [24, 38.5], [30, 38.3], [50, 38], [60, 38.5], [70, 39.5], [77, 41], [80.5, 41.5], [83, 40], [92, 40]],
    onion: [{ area: [20, 39, 78, 48], sat: bits }, { area: [20, 65.3, 78, 72], sat: bits }] },
  "mcdonalds/dabl-bigmac": { set: 2, x: [20.5, 76], meat: [23.5, 75.5], seam: [[10, 31], [21, 31], [24, 34], [28, 32.5], [35, 31], [45, 31], [55, 31.5], [65, 32], [73, 33.5], [76, 32], [90, 32]],
    onion: [{ area: [23, 33, 76, 46], sat: bits }, { area: [23, 61.5, 75, 73], sat: bits }] },
  "mcdonalds/bigarch": { set: 2, pad: 0.03, x: [8, 93], meat: [16.5, 86], seam: [[2, 48], [9, 48], [15, 52], [20, 52], [24, 50.5], [28, 48.8], [40, 48], [55, 48], [62, 48.8], [66, 50.5], [72, 51.5], [82, 51], [86, 53], [91, 53], [98, 53]],
    onion: [{ area: [11, 33, 90, 47.6] }] },
  "mcdonalds/bigtasty": { set: 2, sink: 0.5, x: [5, 95], meat: [13, 90], seam: [[0, 61], [6, 61], [12, 64], [22, 64], [30, 62.8], [40, 61.2], [47, 62], [52, 60.5], [60, 61.3], [70, 62.5], [82, 62], [88, 63], [100, 63]],
    onion: [
      { area: [[18.9, 40.2], [22.2, 40.2], [22.8, 45], [24.5, 47], [20.3, 47]], from: [5, 0.8] },
      { area: [[20.3, 46.5], [24.5, 46.8], [26.5, 48.2], [30, 49.2], [32.5, 50.6], [34.2, 53.8], [29, 52.9], [24.5, 53.1], [21.8, 51.2]], from: [21.5, 3] },
      { area: [[61.5, 50], [66, 49.8], [70.5, 51.3], [70.5, 55.7], [64, 56.3], [62, 54.5]], from: [-19.5, 0] },
      { area: [[70, 51.2], [75, 51.8], [78, 51.6], [74, 53.6], [70, 55.8]], from: [4, -5] },
      { area: [[84, 52.5], [86, 50], [89, 47], [90.5, 47], [91.6, 49], [90, 53], [87, 55.2], [84.6, 55]], from: [-9.5, -3.5] },
    ] },
  "mcdonalds/dabl-bigtasty": { set: 2, pad: 0.06, x: [4, 96], meat: [10.5, 92], seam: [[0, 50], [5, 50], [14, 50.5], [25, 51.2], [40, 51.2], [50, 50.5], [60, 52.3], [70, 54], [80, 53.8], [86, 51.5], [100, 51]],
    onion: [
      { area: [[10.6, 36], [12, 35], [13.2, 35], [13.2, 40.8], [12, 40.2], [10, 38.3]], from: [1.2, 6] },
      { area: [[13, 34.8], [21.1, 36.8], [21.1, 42], [13, 40.8]], from: [8, 0] },
      { area: [[31.7, 39.3], [33, 39], [36, 40.2], [37.6, 40.6], [37.6, 44.6], [36, 44], [32.2, 41.6]], from: [-7, 0.5] },
      { area: [[37.4, 40.5], [42.8, 42], [42.6, 43], [39.5, 45.3], [37.4, 44.6]], from: [-7.3, 0.5] },
      { area: [[40.6, 32.5], [42.5, 30.6], [44, 32.5], [44, 36.5], [42.8, 40.6], [39.6, 40], [39, 37]], from: [5, 0] },
      { area: [[66, 36], [69.8, 36], [70.4, 45], [66.6, 45.6]], from: [-4.4, 0] },
      { area: [[81.8, 38.5], [83.5, 36.3], [88.5, 34.2], [89.9, 36.5], [86, 39.3], [82.5, 40.2]], from: [2, 4.5] },
      { area: [[73, 39], [75, 37.6], [77.5, 37.2], [80, 38.7], [84, 41.8], [84.2, 44.5], [82.5, 46.2], [79, 45.3], [75, 42]], from: [10, -4.5] },
      { area: [[85.8, 45.3], [88, 45], [91.2, 49.6], [90, 50.2], [87.5, 47.8]], from: [6, 0] },
    ] },
  burger: { set: 8, tilt: -9, outline: [[13.3, 47], [13.3, 40], [15, 33.5], [19, 26.5], [25, 21.3], [32, 18.6], [40, 18.6], [47, 21], [53, 25], [57, 30], [59.3, 36], [59, 45]], x: [12.5, 60], meat: [10, 62], seam: [[5, 45], [13.5, 45], [16, 47.5], [20, 47], [25, 45.5], [30, 45], [38, 44], [45, 42.5], [50, 41], [56, 39], [60, 37], [70, 36]],
    onion: [{ area: [[45.2, 51], [48.5, 49.6], [49.5, 46.6], [53.8, 47.2], [52.8, 50.8], [48, 55.2]], from: [-12, 9] }, { area: [[22.5, 52], [24, 48], [30, 48.5], [36, 50], [41, 48], [42, 51], [36, 55], [28, 57], [23, 55.5]], low: 0.3, sat: [0.6, 0.45] }] },
  cizburger: { set: 18, pad: 0.07, x: [16.3, 82], meat: [13, 86.5], seam: [[10, 41], [16.5, 42], [18, 46], [22, 49.5], [28, 52.5], [35, 54.5], [45, 55.3], [55, 55], [65, 53.5], [73, 50.5], [78, 47], [81, 43], [82, 38], [90, 37]] },
  whopper: { set: 18, pad: 0.13, fill: "copy", outline: [[14.3, 40], [14.8, 31], [18, 22], [25, 13], [33, 8], [42, 5.5], [52, 5.5], [62, 8], [72, 13], [80, 20], [86, 28], [88.3, 36], [87, 60], [15, 60]], x: [14, 88.5], meat: [14.5, 92], seam: [[8, 34], [14, 36], [15.5, 41], [20, 46], [27, 51], [35, 53.5], [45, 54], [55, 53.5], [65, 51.5], [75, 48], [83, 43.5], [87.5, 38], [89, 34], [95, 33]],
    onion: [{ area: [21, 55, 36, 63], low: 0.45, sat: bits }, { area: [[65, 63.5], [70, 63.5], [75.5, 74], [75.8, 81.5], [73, 81.5], [68.5, 74]], from: [9.6, -7.5] }] },
};

/** Üstlük sahəsi: mərkəz x, y və radius x, y. Papa Johns və Şaurma №1 fotoları eyni kameradandır. */
const pj = [49.5, 45.7, 38.5, 24.3], sn = [48.5, 40, 37, 30];
const all = (dir, list, at) => Object.fromEntries(list.split(" ").map((k) => [`${dir}/${k}`, { at }]));
const pizzas = {
  ...all("papa-johns", "pepperoni marqarita super-papa papa-miks dord-pendir havay vegetarian marinera ciken-bbq ciken-ranc nyu-orleans ciken-cizburger ciken-gobelek ciken-klab ciken-parmezan qarisiq-et qarisiq-et-bbq cheddar-burger dabl-cizburger little-italya vestern rastik karnaval spaysi-italyan ciken-baffalo qril-parmezan hot-spaysi acili-ciken-ranc meksika amerikan-hot yunan-pizza acili-vegetarian sweet-meksikan sweet-pepperoni sweet-chicken", pj),
  "papa-johns/croissant-pepperoni": { at: [48.5, 44.5, 29, 21] },
  "papa-johns/croissant-marqarita": { at: [49, 44.5, 30, 21.5] },
  "papa-johns/croissant-bbq": { at: [48, 44, 28, 19] },
  "papa-johns/croissant-orleans": { at: [50, 42.5, 29, 20.5] },
  ...all("papa-johns", "crispy-pepperoni crispy-pendir crispy-italyan crispy-ranc", [49.5, 46, 41.5, 25.8]),
  ...all("saurma-n1", "pizza-marqarita pizza-vegetarian pizza-fungi pizza-toyuqlu pizza-salyami pizza-meksikana pizza-yunan pizza-quatro pizza-pika pizza-qarisiq pizza-xususi", sn),
  "saurma-n1/pizza-sezar": { at: [51, 43, 42, 34] },
  "saurma-n1/pizza-n1": { at: [48, 43, 38, 27.5] },
  marqarita: { at: [52, 47, 33, 40] },
  pepperoni: { at: [50, 46, 45, 54] },
  havay: { at: [50, 48, 42, 49] },
  "pendirli-pizza": { at: [52, 48, 41, 36] },
  "gobelekli-pizza": { at: [50.5, 47, 38, 34] },
  "nyu-york": { at: [50, 51, 28, 36] },
  // Dilimlərin arasına əlavə düşməsin
  "terevezli-pizza": { at: [50, 47, 30, 42], clip: "isiqli" },
  cikaqo: { at: [90, 51, 45, 25], clip: [[70, 32], [85, 30], [100, 32], [100, 71], [80, 73], [60, 72], [45, 67], [41, 64], [56, 62], [68, 57], [70, 45]] },
};

const save = (data, w, h, file, channels = 4) => sharp(data, { raw: { width: w, height: h, channels } }).webp({ quality: 88, alphaQuality: 90 }).toFile(file);
const step = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const rgbOf = async (key) => sharp(`public/foods/${key}.webp`).resize(W, H, { fit: "cover" }).flatten({ background: "#fff" });

/* Burgerlər ---------------------------------------------------------------- */

const inPoly = (pts, x, y) => {
  let on = false;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) if (pts[i][1] > y !== pts[j][1] > y && x < ((pts[j][0] - pts[i][0]) * (y - pts[i][1])) / (pts[j][1] - pts[i][1]) + pts[i][0]) on = !on;
  return on;
};

/**
 * Soğanı fotodan silir. from verilibsə, iri tikənin yeri fotonun [dx, dy] % aralıdakı hissəsi ilə örtülür, qalanında
 * ağ qırıntılar maskalanır və qonşu tekstura ilə dolur. area: düzbucaqlı və ya çoxbucaqlı
 */
function withoutOnion(img, areas, outline) {
  img = Buffer.from(img);
  for (const { area, from } of areas) if (from) clone(img, area.map(([x, y]) => [x * 6.4, y * 4.8]), Math.round(from[0] * 6.4), Math.round(from[1] * 4.8));
  const food = outline ? undefined : silhouette(img), hole = new Uint8Array(W * H), white = new Uint8Array(W * H);
  for (const { area, from, low = 0.5, sat: [s0, s1] = [0.34, 0.2], grow = 2 } of areas) {
    if (from) continue;
    const pts = (Array.isArray(area[0]) ? area : [[area[0], area[1]], [area[2], area[1]], [area[2], area[3]], [area[0], area[3]]]).map(([x, y]) => [x * 6.4, y * 4.8]);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const i = (y * W + x) * 3, hi = Math.max(img[i], img[i + 1], img[i + 2]) / 255, lo = Math.min(img[i], img[i + 1], img[i + 2]) / 255;
      if (step(low, low + 0.1, hi) * step(s0, s1, (hi - lo) / (hi || 1)) < 0.35) continue;
      white[y * W + x] = 1;
      if (!inPoly(pts, x, y) || (food && food[y * W + x] < 0.3)) continue;
      for (let v = -grow; v <= grow; v++) for (let u = -grow; u <= grow; u++) if (u * u + v * v <= grow * grow + 1) hole[(y + v) * W + x + u] = 1;
    }
  }
  return fill(img, hole, white);
}

/** Çoxbucaqlının içini fotonun dx, dy piksel aralıdakı hissəsi ilə örtür, kənarı yumşaqdır */
function clone(img, pts, dx, dy) {
  const old = Buffer.from(img);
  const wide = (x, y) => inPoly(pts, x, y) || inPoly(pts, x - 1, y) || inPoly(pts, x + 1, y) || inPoly(pts, x, y - 1) || inPoly(pts, x, y + 1);
  for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) {
    let k = 0;
    for (let v = -1; v <= 1; v++) for (let u = -1; u <= 1; u++) k += wide(x + u, y + v) ? 1 / 9 : 0;
    if (!k) continue;
    const p = (y * W + x) * 3, r = (Math.min(H - 1, Math.max(0, y + dy)) * W + Math.min(W - 1, Math.max(0, x + dx))) * 3;
    for (let c = 0; c < 3; c++) img[p + c] = Math.round(old[p + c] * (1 - k) + old[r + c] * k);
  }
}

/** Boşluğu kənardan içəri 9×9 parçalarla doldurur: hər dəfə ətrafı ən yaxşı məlum olan yerə eyni hündürlükdən ən oxşar parça köçürülür */
function fill(img, hole, avoid) {
  const d = Buffer.from(img), R = 4, sure = new Float32Array(W * H), left = new Set();
  for (let i = 0; i < W * H; i++) if (hole[i]) left.add(i); else sure[i] = 1;
  const patch = [];
  for (let v = -R; v <= R; v++) for (let u = -R; u <= R; u++) patch.push([u, v]);
  // mənbə ola bilən mərkəzlər: parçada nə boşluq, nə də çox ağ var
  const ok = new Uint8Array(W * H);
  for (let y = R; y < H - R; y++) for (let x = R; x < W - R; x++) {
    let n = 0;
    for (const [u, v] of patch) { const q = (y + v) * W + x + u; n += hole[q] ? 99 : avoid[q]; }
    ok[y * W + x] = n < 12 ? 1 : 0;
  }
  const lum = (q) => d[q * 3] + d[q * 3 + 1] + d[q * 3 + 2];
  while (left.size) {
    let best = -1, bp = -1;
    for (const q of left) {
      if (!left.has(q - 1) || !left.has(q + 1) || !left.has(q - W) || !left.has(q + W)) {
        const x = q % W, y = (q - x) / W;
        let c = 0, g = 0;
        for (const [u, v] of patch) {
          const r = (y + v) * W + x + u;
          c += sure[r];
          if (!left.has(r) && !left.has(r + 1) && !left.has(r + W)) g = Math.max(g, Math.abs(lum(r) - lum(r + 1)) + Math.abs(lum(r) - lum(r + W)));
        }
        const p = (c / 81) * (0.4 + g / 765);
        if (p > bp) { bp = p; best = q; }
      }
    }
    const x = best % W, y = (best - x) / W;
    const known = patch.filter(([u, v]) => !left.has((y + v) * W + x + u));
    let from = -1, cost = Infinity;
    for (const [rx, ry] of [[80, 9], [200, 24]]) {
      for (let b = Math.max(R, y - ry); b <= Math.min(H - R - 1, y + ry); b++) for (let a = Math.max(R, x - rx); a <= Math.min(W - R - 1, x + rx); a++) {
        if (!ok[b * W + a]) continue;
        let e = (Math.abs(a - x) * 6 + Math.abs(b - y) * 60) * known.length / 9;
        for (const [u, v] of known) {
          const p = ((y + v) * W + x + u) * 3, r = ((b + v) * W + a + u) * 3;
          e += (d[p] - d[r]) ** 2 + (d[p + 1] - d[r + 1]) ** 2 + (d[p + 2] - d[r + 2]) ** 2;
          if (e >= cost) break;
        }
        if (e < cost) { cost = e; from = b * W + a; }
      }
      if (from >= 0) break;
    }
    if (from < 0) break;
    const c = sure[best] || known.reduce((n, [u, v]) => n + sure[(y + v) * W + x + u], 0) / 81;
    for (const [u, v] of patch) {
      const p = (y + v) * W + x + u, r = from + v * W + u;
      if (!left.has(p)) continue;
      for (let k = 0; k < 3; k++) d[p * 3 + k] = d[r * 3 + k];
      sure[p] = c;
      left.delete(p);
    }
  }
  return d;
}

/** Yeməyin silueti: fon solğundur, yemək rənglidir. Sətir və sütun üzrə doldurulur ki, ağ soğan və küncüt də içəridə qalsın. */
function silhouette(img, outline) {
  const hit = new Uint8Array(W * H);
  if (outline) {
    const pts = outline.map(([x, y]) => [x * 6.4, y * 4.8]);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) hit[y * W + x] = inPoly(pts, x, y) ? 1 : 0;
  } else {
    const strong = (x, y) => { const i = (y * W + x) * 3; return Math.max(img[i], img[i + 1], img[i + 2]) - Math.min(img[i], img[i + 1], img[i + 2]) > 62; };
    const solid = (x, y) => { let n = 0; for (let v = -1; v <= 1; v++) for (let u = -1; u <= 1; u++) n += strong(Math.min(W - 1, Math.max(0, x + u)), Math.min(H - 1, Math.max(0, y + v))); return n >= 6; };
    const first = new Int16Array(W).fill(H);
    for (let x = 0; x < W; x++) for (let y = 0; y < H; y++) if (solid(x, y)) { first[x] = y; break; }
    for (let y = 0; y < H; y++) {
      let a = -1, b = -1;
      for (let x = 0; x < W; x++) if (solid(x, y)) { if (a < 0) a = x; b = x; }
      if (a >= 0) for (let x = a; x <= b; x++) if (y >= first[x]) hit[y * W + x] = 1;
    }
  }
  // kənar 1-2 piksel yumşaq
  const soft = new Float32Array(W * H);
  for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) { let n = 0; for (let v = -1; v <= 1; v++) for (let u = -1; u <= 1; u++) n += hit[(y + v) * W + x + u]; soft[y * W + x] = step(2, 9, n); }
  for (let x = 0; x < W; x++) { soft[x] = hit[x]; }
  return soft;
}

async function burger(key, b) {
  const dir = `${out}/${key.replace("/", "-")}`;
  await mkdir(dir, { recursive: true });
  const raw = await (await rgbOf(key)).raw().toBuffer();
  const p = b.pad ?? 0, k = 1 / (1 + p);
  // pad: foto altda ortada kiçilir, boş qalan kənar bulanıq fonun güzgü əksi ilə dolur
  const X = (x) => 50 + (x - 50) * k, Y = (y) => 100 + (y - 100) * k;
  const px = Math.round((W * p) / 2), py = Math.round(H * p);
  const seam = b.seam.map(([x, y]) => [X(x) * 6.4, Y(y) * 4.8]);
  const at = (x) => { let i = seam.findIndex((s) => s[0] > x); if (i < 0) return seam.at(-1)[1]; if (!i) return seam[0][1]; const [a, c] = [seam[i - 1], seam[i]]; return a[1] + ((c[1] - a[1]) * (x - a[0])) / (c[0] - a[0]); };
  const [xl, xr] = b.x.map((x) => X(x) * 6.4);

  for (const [tag, src] of [["", raw], ...(b.onion ? [["-s", withoutOnion(raw, b.onion, b.outline)]] : [])]) {
    let pic = sharp(src, { raw: { width: W, height: H, channels: 3 } });
    if (p) pic = sharp(await pic.extend({ top: py, left: px, right: px, extendWith: b.fill ?? "mirror" }).png().toBuffer()).resize(W, H, { fit: "fill" });
    const img = await pic.removeAlpha().raw().toBuffer();
    const top = Buffer.alloc(W * H * 4), low = Buffer.from(img);
    const m = 7;
    const food = silhouette(img, b.outline?.map(([x, y]) => [X(x), Y(y)]));
    const side = (y, x) => { const s = [0, 0, 0]; let n = 0; for (let v = Math.max(0, y - 5); v <= Math.min(H - 1, y + 5); v++) for (let u = x - 2; u <= x + 2; u++) { if (u < 0 || u >= W) continue; const i = (v * W + u) * 3; for (let c = 0; c < 3; c++) s[c] += img[i + c]; n++; } return s.map((v) => v / n); };
    for (let y = 0; y < H; y++) {
      // qapağın arxası: yalnız onun tutduğu yer, sağ və soldakı fonla doldurulur
      const near = (x) => { for (let v = -4; v <= 4; v += 4) for (let u = -5; u <= 5; u += 5) if (food[Math.min(H - 1, Math.max(0, y + v)) * W + Math.min(W - 1, Math.max(0, x + u))] > 0.1) return true; return false; };
      let h0 = -1, h1 = -1;
      for (let x = Math.max(0, Math.round(xl - m)); x < Math.min(W, xr + m); x++) if (y < at(x) - 2 && near(x)) { if (h0 < 0) h0 = x; h1 = x; }
      const L = side(y, Math.max(2, h0 - 4)), Rr = side(y, Math.min(W - 3, h1 + 4));
      for (let x = 0; x < W; x++) {
        const above = step(1, -1, y - at(x));
        const inside = Math.min(step(xl - m, xl - 1, x), step(xr + m, xr + 1, x));
        const a = above * inside, i = y * W + x;
        for (let c = 0; c < 3; c++) top[i * 4 + c] = img[i * 3 + c];
        top[i * 4 + 3] = Math.round(255 * a * food[i]);
        const t = step(h0, h1, x);
        // xəttin altında bir neçə piksel orijinal qalır ki, birləşmə görünməsin
        const hole = h0 >= 0 && x >= h0 && x <= h1 ? step(-2, -5, y - at(x)) * step(h0 - 1, h0 + 3, x) * step(h1 + 1, h1 - 3, x) : 0;
        for (let c = 0; c < 3; c++) low[i * 3 + c] = Math.round(img[i * 3 + c] * (1 - hole) + (L[c] * (1 - t) + Rr[c] * t) * hole);
      }
    }
    await save(top, W, H, `${dir}/ust${tag}.webp`);
    await save(low, W, H, `${dir}/alt${tag}.webp`, 3);
  }
  const [ml, mr] = b.meat.map((x) => X(x) * 6.4);
  const cm = (mr - ml) / 11.1, cx = (ml + mr) / 2;
  // Əlavənin mərkəzi: qapağın qabaq alt kənarından bir qapaq radiusu qədər arxada
  const cy = at((xl + xr) / 2) - 5 * Math.sin((b.set * Math.PI) / 180) * cm + (b.sink ?? 0.22) * cm;
  return { dir: key.replace("/", "-"), set: b.tilt ? `${b.set}e` : `${b.set}`, cx: +cx.toFixed(1), cy: +cy.toFixed(1), cm: +cm.toFixed(2), ...(b.onion && { onion: true }) };
}

/* Render olunmuş əlavələr --------------------------------------------------- */

/** Boş kənarı kəsir, zəif kölgə küyünü silir, yeri [x, y, en, hündürlük] kimi qaytarır */
async function layer(file, size, name, tilt = 0, tone = {}) {
  const { data, info } = await sharp(await sharp(file).rotate(tilt, { background: "#00000000" }).png().toBuffer()).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  for (let i = 3; i < data.length; i += 4) data[i] = Math.max(0, Math.round(((data[i] - 16) * 255) / 239));
  const meta = await sharp(file).metadata();
  const w = Math.round((info.width * size) / meta.width), h = Math.round((info.height * size) / meta.width);
  const small = await sharp(data, { raw: info }).resize(w, h).modulate(tone).png().toBuffer();
  const r = await sharp(small).trim({ background: "#00000000", threshold: 2 }).webp({ quality: 84, alphaQuality: 88 }).toBuffer({ resolveWithObject: true });
  await writeFile(`${out}/${name}.webp`, r.data);
  return [-w / 2 - r.info.trimOffsetLeft, -h / 2 - r.info.trimOffsetTop, r.info.width, r.info.height];
}
const round = (list) => list.map((v) => +v.toFixed(3));

await mkdir(`${out}/pizza`, { recursive: true });
await mkdir(`${out}/burger`, { recursive: true });
const json = { burgerSets: {}, pizzaSets: {}, burgers: {}, pizzas: {} };

for (const [set, dir, tilt] of [["2", "burger-2", 0], ["8e", "burger", -9], ["18", "burger-18", 0]]) {
  json.burgerSets[set] = {};
  // fotolar renderdən parlaq və doymuşdur. size: pendir və xiyar kotletdən çox kənara çıxmasın
  for (const [n, size, tone] of [["mal", 900, { brightness: 1.18, saturation: 1.45, hue: 9 }], ["cedar", 850, { brightness: 1.17, saturation: 1.35 }], ["xiyar", 850, { brightness: 1.25, saturation: 1.05 }]])
    json.burgerSets[set][n] = round((await layer(path.join(from, dir, `${n}.png`), size, `burger/${n}-${set}`, tilt, tone)).map((v) => v / 60)); // santimetr
}

// Pizza: üstlük dairəsinin (radius 12.6 sm) kadrdakı ellipsi, kameranın özündən hesablanır
for (const [set, dir, elev, lens] of [[31, "pizza", 31, 100], [40, "pizza-40", 40, 74], [75, "pizza-75", 75, 74]]) {
  const e = (elev * Math.PI) / 180, f = lens / 36;
  const pts = Array.from({ length: 360 }, (_, i) => { const a = (i * Math.PI) / 180, x = 12.6 * Math.cos(a), y = 12.6 * Math.sin(a), z = 0.25; const depth = 105 + y * Math.cos(e) - z * Math.sin(e); return [(f * x) / depth, (-f * (y * Math.sin(e) + z * Math.cos(e))) / depth]; });
  const [xs, ys] = [0, 1].map((k) => pts.map((q) => q[k]));
  const rx = (Math.max(...xs) - Math.min(...xs)) / 2, ry = (Math.max(...ys) - Math.min(...ys)) / 2, cy = (Math.max(...ys) + Math.min(...ys)) / 2;
  json.pizzaSets[set] = {};
  for (const n of ["elave-pendir", "gobelek", "zeytun", "xalapenyo"]) {
    const [x, y, w, h] = (await layer(path.join(from, dir, `${n}.png`), 1000, `pizza/${n}-${set}`, 0, n === "zeytun" ? { brightness: 0.62 } : {})).map((v) => v / 1000);
    json.pizzaSets[set][n] = round([x / rx, (y - cy) / ry, w / rx, h / ry]); // ellipsin radiusları ilə
  }
}

for (const [key, b] of Object.entries(burgers)) json.burgers[key] = await burger(key, b);

for (const [key, { at, clip }] of Object.entries(pizzas)) {
  const flat = (at[3] * 0.75) / at[2];
  json.pizzas[key] = { at, set: flat < 0.62 ? 31 : flat < 0.8 ? 40 : 75, ...(clip && { clip: true }) };
  if (!clip) continue;
  const mask = Buffer.alloc(W * H * 4);
  if (clip === "isiqli") {
    // Tünd masa ilə pizzanı parlaqlıq ayırır, xırda deşiklər (zeytun) bulanıqlıqla dolur
    const g = await (await rgbOf(key)).blur(4).raw().toBuffer();
    for (let i = 0; i < W * H; i++) mask[i * 4 + 3] = Math.round(255 * step(62, 84, g[i * 3]));
    await save(mask, W, H, `${out}/pizza/${key}-maska.webp`);
  } else await sharp(Buffer.from(`<svg width="${W}" height="${H}"><polygon points="${clip.map(([x, y]) => `${x * 6.4},${y * 4.8}`).join(" ")}"/></svg>`)).blur(1.2).webp().toFile(`${out}/pizza/${key}-maska.webp`);
}

const rows = (o) => Object.entries(o).map(([k, v]) => `  ${JSON.stringify(k)}: ${JSON.stringify(v)}`).join(",\n");
await writeFile("lib/fotolar.json", `{\n${Object.entries(json).map(([k, v]) => ` ${JSON.stringify(k)}: {\n${rows(v)}\n }`).join(",\n")}\n}\n`);
console.log(Object.keys(json.burgers).length, "burger,", Object.keys(json.pizzas).length, "pizza");
