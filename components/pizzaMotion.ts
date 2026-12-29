import type { Layer } from "@/lib/builder";

/*
 * Pizzanın yığılması. Üstlüyün şəkli tikələrə bölünür və hər tikə düz öz yerinə düşür,
 * pendir rəndələnmiş halda səpilib əriyir, sous isə mərkəzdən axıb yayılır.
 */

const sauces: Record<string, string> = {
  "sari-1": "#e7aa36", "baffalo-1": "#db5317", "cili-1": "#b22015",
  "pomidor-sousu-1": "#d93413", "ranc-1": "#fff2cf", "barbekyu-1": "#792913",
};
const white = ["#fff8e2", "#fbeecb"];
const cheeses: Record<string, string[]> = {
  mozzarella: white, ikiqat: white, cedar: [...white, "#f8b04a"], dord: [...white, "#f8b04a", "#f3dc93"],
};

type Style = { /** birinci və sonuncu tikənin arası, ms */ over: number; /** havada qalma müddəti, ms */ fall: number; /** neçə radian fırlanır */ spin: number; /** neçə piksel sıçrayır */ hop: number; /** yarpaq kimi yellənmə, piksel */ sway: number; /** toxunan tikələri ayırmaq üçün neçə piksel yeyilir */ erode: number; /** Tikələrin bəzisini pendir örtür: havada onların yerinə bütöv olanlar görünür */ whole?: boolean };
const usual: Style = { over: 520, fall: 470, spin: 2.2, hop: 7, sway: 0, erode: 0 };
const flat: Style = { ...usual, over: 760, spin: 0.7, hop: 3 };
const small: Style = { ...usual, spin: 4.5, hop: 13 };
const styles: Record<string, Style> = {
  pepperoni: { ...flat, erode: 7, whole: true }, pomidor: flat, xiyar: flat, hinduska: flat,
  zeytun: small, qargidali: small, xalapenyo: small, ananas: small,
  parmezan: { ...usual, fall: 620, spin: 3, hop: 0, sway: 22 },
  reyhan: { over: 520, fall: 900, spin: 1.1, hop: 0, sway: 48, erode: 0 },
};

/** Yerə dəyəndən sonra sıçrayıb yerində oturması, ms */
const SETTLE = 190;

const nameOf = (l: Layer) => l.key.replace(/-\d+$/, "");
const isCheese = (l: Layer) => l.src.startsWith("/qatlar/pizza/") && nameOf(l) in cheeses;
/** Səpilən tikələrdən ibarət qatdır: sous, pendir və xəmir deyil */
export const isLoose = (l: Layer) => l.src.startsWith("/qatlar/pizza/") && !/^(nazik|klassik|kalzone|bagli|kruassan)-/.test(l.key) && !sauces[l.key] && !cheeses[nameOf(l)];

/** Pendir artıq pendirin və ya üstlüyün üstünə əlavə olunub. below: altındakı qatlar. */
export const isExtra = (l: Layer, below: Layer[]) => isCheese(l) && below.some((b) => isCheese(b) || isLoose(b));

/** Qatın əmələ gəlmə müddəti, ms. 320: sadəcə yerinə düşür. */
export function duration(l: Layer) {
  if (l.drizzle) return 900;
  if (sauces[l.key]) return 1350;
  if (isCheese(l)) return 1650;
  const s = styles[nameOf(l)] ?? usual;
  return isLoose(l) ? s.over + s.fall + SETTLE : 320;
}

/** Bir neçə qat ardıcıl yığılanda növbətinin nə vaxt başladığı, ms */
export const gap = (l: Layer) => (l.key === "kalzone-acq-1" ? 0 : l.drizzle ? 800 : sauces[l.key] ? 1050 : isLoose(l) ? (styles[nameOf(l)] ?? usual).over + 40 : duration(l) === 320 ? 225 : 1150);

/** Təkrarlanan təsadüfi ədəd, 0–1: hər kadrda eyni tikə eyni yolla düşür */
const rnd = (i: number, k: number) => { const s = Math.sin(i * 127.1 + k * 311.7) * 43758.5453; return s - Math.floor(s); };
const clamp = (x: number) => Math.min(1, Math.max(0, x));
const smooth = (x: number) => { const t = clamp(x); return t * t * (3 - 2 * t); };
const blank = (w: number, h: number) => Object.assign(document.createElement("canvas"), { width: w, height: h });

/* Şəkli tikələrə bölmək ----------------------------------------------------- */

/** x, y: tikənin şəkildəki yeri. Vərəqdə iki dənədir: solda kölgəsi ilə, sağda (sx + w) kölgəsiz, havada olan. */
type Piece = { x: number; y: number; w: number; h: number; cx: number; cy: number; sx: number; sy: number };
/** best: ən bütöv tikələr */
export type Cut = { sheet: HTMLCanvasElement; pieces: Piece[]; best: Piece[]; w: number; h: number };

const SHEET = 1024;
/** Tikənin kölgəsi ondan ən çox neçə piksel uzağa düşür (yarım ölçüdə) */
const REACH = 12;

const cuts = new Map<string, Cut>();
export function cutOf(l: Layer, img: HTMLImageElement): Cut {
  let cut = cuts.get(l.src);
  if (!cut) cuts.set(l.src, (cut = split(img, (styles[nameOf(l)] ?? usual).erode)));
  return cut;
}

function split(img: HTMLImageElement, erode: number): Cut {
  const W = img.naturalWidth, H = img.naturalHeight;
  const ctx = blank(W, H).getContext("2d", { willReadFrequently: true })!;
  ctx.drawImage(img, 0, 0);
  const px = new Uint32Array(ctx.getImageData(0, 0, W, H).data.buffer);

  // Bölgü yarım ölçüdə aparılır: tikə tutqundur, kölgəsi şəffaf
  const w = Math.ceil(W / 2), h = Math.ceil(H / 2), n = w * h;
  const solid = new Uint8Array(n);
  for (let i = 0; i < n; i++) solid[i] = +(px[((i / w) | 0) * 2 * W + (i % w) * 2] >>> 24 >= 215);
  let core = solid;
  for (let e = 0; e < erode; e++) { // üfüqi iki dəfə çox: pizzaya yandan baxılır
    const was = core;
    core = was.map((on, i) => +(on && was[i - 2] && was[i + 2] && was[i - w] && was[i + w]));
  }

  const label = new Uint16Array(n), far = new Uint8Array(n), queue = new Int32Array(n);
  const spread = (from: number, to: number, ok: (i: number, by: number) => boolean) => {
    for (let q = from; q < to; q++) {
      const i = queue[q], x = i % w;
      for (const j of [x ? i - 1 : -1, x < w - 1 ? i + 1 : -1, i - w, i + w]) {
        if (j < 0 || j >= n || label[j] || !ok(j, i)) continue;
        label[j] = label[i];
        queue[to++] = j;
      }
    }
    return to;
  };
  let end = 0, count = 0;
  for (let i = 0; i < n; i++) {
    if (!core[i] || label[i]) continue;
    label[i] = ++count;
    queue[end] = i;
    const to = spread(end, end + 1, (j) => !!core[j]);
    if (to - end < 10) { // qırıntı qonşu tikəyə qatılır
      for (let q = end; q < to; q++) { label[queue[q]] = 0; core[queue[q]] = 0; }
      count--;
    } else end = to;
  }
  end = spread(0, end, (j) => !!solid[j]);
  spread(0, end, (j, by) => (far[j] = far[by] + 1) <= REACH);

  const box = Array.from({ length: count }, () => ({ x0: w, y0: h, x1: 0, y1: 0, sx: 0, sy: 0, n: 0, l: w, r: 0, t: h, b: 0 }));
  for (let i = 0; i < n; i++) {
    if (!label[i]) continue;
    const b = box[label[i] - 1], x = i % w, y = (i / w) | 0;
    b.x0 = Math.min(b.x0, x); b.x1 = Math.max(b.x1, x);
    b.y0 = Math.min(b.y0, y); b.y1 = Math.max(b.y1, y);
    if (!far[i]) {
      b.sx += x; b.sy += y; b.n++;
      b.l = Math.min(b.l, x); b.r = Math.max(b.r, x); b.t = Math.min(b.t, y); b.b = Math.max(b.b, y);
    }
  }
  let sx = 0, sy = 0, row = 0;
  const pieces = box.map((b): Piece => {
    const p = { x: b.x0 * 2, y: b.y0 * 2, w: (b.x1 - b.x0 + 1) * 2, h: (b.y1 - b.y0 + 1) * 2, cx: (b.sx / b.n) * 2, cy: (b.sy / b.n) * 2 };
    if (sx + p.w * 2 > SHEET) { sx = 0; sy += row; row = 0; }
    const at = { ...p, sx, sy };
    sx += p.w * 2;
    row = Math.max(row, p.h);
    return at;
  });
  const sheet = blank(SHEET, sy + row || 1);
  const out = new ImageData(sheet.width, sheet.height), to = new Uint32Array(out.data.buffer);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const i = (y >> 1) * w + (x >> 1);
    if (!label[i]) continue;
    const p = pieces[label[i] - 1], at = (p.sy + y - p.y) * SHEET + p.sx + x - p.x;
    to[at] = px[y * W + x];
    // havadakı tikədə kölgə qalmır, kənarı isə hamar olur
    const c = px[y * W + x], a = far[i] < 3 ? clamp(((c >>> 24) - 175) / 60) : 0;
    if (a) to[at + p.w] = ((Math.round(a * 255) << 24) | (c & 0xffffff)) >>> 0;
  }
  sheet.getContext("2d")!.putImageData(out, 0, 0);
  // Bütöv dairə çərçivəsinin 78%-ni tutur, kəsilmişi az
  const whole = box.map((b) => (b.n / ((b.r - b.l + 1) * (b.b - b.t + 1))) ** 3 * b.n);
  const best = pieces.map((p, i) => ({ p, i })).sort((a, b) => whole[b.i] - whole[a.i]).slice(0, 5).map(({ p }) => p);
  return { sheet, pieces, best, w: W, h: H };
}

/** Pizzanın bir rübünün üstlüyü: tikələr rübün kənarında kəsilmir, bütöv qalır. inside: tikənin mərkəzi kadrda oradadırmı. */
export function only(l: Layer, cut: Cut, inside: (x: number, y: number) => boolean) {
  const pieces = cut.pieces.filter((p) => inside(l.x + (p.cx * l.w) / cut.w, l.y + (p.cy * l.h) / cut.h));
  const img = blank(cut.w, cut.h), ctx = img.getContext("2d")!;
  for (const p of pieces) ctx.drawImage(cut.sheet, p.sx, p.sy, p.w, p.h, p.x, p.y, p.w, p.h);
  return { img, cut: { ...cut, pieces } };
}

/* Çəkmək ------------------------------------------------------------------- */

type Brush = CanvasRenderingContext2D;
/** extra: üstlüyün üstünə əlavə olunan pendir (isExtra) */
export type Poured = Layer & { img: CanvasImageSource; cut?: Cut; extra?: boolean };

/** Xəmirin içinin mərkəzi və radiusu kadrda. Yandan baxışda hündürlüyü eninin yarısıdır. */
const MID = { x: 560, y: 378, r: 400 };
/** Pizzanın mərkəzi qatın öz koordinatlarında. Güzgü əksi olan qatda sağdan sayılır. */
const midOf = (l: Layer) => ({ x: l.flip ? l.x + l.w - MID.x : MID.x - l.x, y: MID.y - l.y });
/** Kalzonenin bükülmə xətti kadrda və içliyin ondan məsafəsi */
export const HINGE = 372, ROOM = 24;
/** Bütün pizzaya səpilən nöqtə kalzonedə ön yarıya sıxılır. dx, dy: mərkəzdən məsafə, qaytardığı yeni dy-dir. */
const nearer = (dx: number, dy: number) => ROOM + 0.46 * (dy + Math.sqrt(Math.max(0, MID.r ** 2 - dx * dx)) / 2);

/** Sousun və pendirin yalnız ön yarısı, kənarı əyri-üyrüdür */
export function halved(l: Layer, img: HTMLImageElement) {
  const c = blank(l.w, l.h), ctx = c.getContext("2d")!, edge = HINGE + (sauces[l.key] ? 4 : 14) - l.y;
  ctx.drawImage(img, 0, 0, l.w, l.h);
  ctx.globalCompositeOperation = "destination-out";
  ctx.fillRect(0, 0, l.w, edge);
  for (let i = 0; i * 15 < l.w; i++) {
    const r = 17 + 15 * rnd(i, sauces[l.key] ? 17 : 18);
    ctx.drawImage(blot("0 0 3", 0.8), i * 15 - r, edge - r * 0.6, r * 2, r * 1.2);
  }
  return c;
}

/** Style.fall bu hündürlük üçündür, piksellə */
const DROP = 600;
/** Əl kadrın yuxarı kənarından bu qədər yuxarıdadır */
const HAND = 150;

/** Yumşaq ləkə: tikənin pizzaya kölgəsi və sousun kənarı */
const blots = new Map<string, HTMLCanvasElement>();
function blot(color: string, hard: number) {
  let b = blots.get(color);
  if (!b) {
    b = blank(128, 128);
    const ctx = b.getContext("2d")!, g = ctx.createRadialGradient(64, 64, 64 * hard, 64, 64, 64);
    g.addColorStop(0, `rgb(${color} / 1)`);
    g.addColorStop(1, `rgb(${color} / 0)`);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 128, 128);
    blots.set(color, b);
  }
  return b;
}

/** t: 0–1, qatın əmələ gəlməsinin gedişi */
export function pour(ctx: Brush, t: number, l: Poured) {
  ctx.save();
  if (l.drizzle) drizzle(ctx, t, l.drizzle, l.half);
  else if (sauces[l.key]) ladle(ctx, t, l, sauces[l.key]);
  else {
    ctx.translate(l.x + (l.flip ? l.w : 0), l.y);
    if (l.flip) ctx.scale(-1, 1);
    if (l.cut) sprinkle(ctx, t * duration(l), l, l.cut);
    else grate(ctx, t * duration(l), l, cheeses[nameOf(l)] ?? white);
  }
  ctx.restore();
}

/** Ovucdan səpilmə: əvvəl tək-tək, ortada sıx, sonda yenə seyrək. order: 0–1. */
const rush = (order: number) => 0.5 - Math.sin(Math.asin(1 - 2 * clamp(order)) / 3);

/** Tikələrin düşmə sırası, 0–1: əl pizzanın üstündə dairə çəkir */
const orders = new WeakMap<Piece[], number[]>();
function orderOf(pieces: Piece[], midX: number, midY: number) {
  let order = orders.get(pieces);
  if (!order) {
    const turn = pieces.map((p, i) => 0.6 * (Math.atan2((p.cy - midY) * 2, p.cx - midX) / (2 * Math.PI) + 0.5) + 0.4 * rnd(i, 0));
    order = turn.map((a) => turn.filter((b) => b < a).length / Math.max(1, turn.length - 1));
    orders.set(pieces, order);
  }
  return order;
}

/** Bir tikənin ms anındakı yeri. undefined: hələ düşməyə başlamayıb. */
function flight(ms: number, i: number, side: number, y: number, s: Style) {
  if (ms <= 0) return undefined;
  // Hamısı eyni hündürlükdən buraxılır: pizzanın uzaq kənarına yol qısadır, ora tez çatır
  const drop = y + HAND, fall = s.fall * Math.sqrt(Math.min(1, drop / DROP));
  const u = clamp(ms / fall), v = clamp((ms - fall) / SETTLE);
  const left = s.sway ? 1 - u : 1 - u * (0.35 + 0.65 * u); // ağır tikə sürətlənir, yarpaq bərabər sürətlə enir
  const slide = 5 * (rnd(i, 5) - 0.5) * (1 - v) ** 2;
  return {
    u, v,
    // əl pizzanın ortasının üstündədir, tikələr ondan kənarlara dağılır
    x: (side + 70 * (rnd(i, 1) - 0.5)) * left + slide * 2 + s.sway * Math.sin(left * 9 + i) * Math.min(1, left * 4),
    y: -drop * left - s.hop * (0.5 + rnd(i, 2)) * 4 * v * (1 - v) * (1 - v),
    turn: (rnd(i, 3) - 0.5) * 2 * s.spin * left + slide * 0.02,
    // havada çevrilir, ona görə gah üzdən, gah yandan görünür
    lean: 1 + 0.5 * Math.sin(left * (3 + 5 * rnd(i, 4)) * (rnd(i, 6) < 0.5 ? -1 : 1)),
    near: 1 + 0.3 * left,
  };
}

/** Düşən tikənin pizzadakı kölgəsi: yaxınlaşdıqca kiçilir və tündləşir */
function under(ctx: Brush, x: number, y: number, r: number, u: number) {
  if (u < 0.45 || u >= 1) return;
  const k = (u - 0.45) / 0.55, size = r * (2.1 - 0.9 * k);
  ctx.globalAlpha = 0.34 * k * k;
  ctx.drawImage(blot("40 12 0", 0.1), x - size, y - size * 0.55, size * 2, size * 1.1);
  ctx.globalAlpha = 1;
}

function sprinkle(ctx: Brush, ms: number, l: Layer, { sheet, pieces, best, w, h }: Cut) {
  const s = styles[nameOf(l)] ?? usual;
  ctx.scale(l.w / w, l.h / h);
  const midX = (midOf(l).x * w) / l.w, midY = (midOf(l).y * h) / l.h;
  const order = orderOf(pieces, midX, midY);
  // iri dilimlər tək-tək qoyulur, xırdalar ovucdan səpilir
  const now = pieces.map((p, i) => ({ p, f: flight(ms - s.over * (s.whole ? order[i] : (order[i] + rush(order[i])) / 2), i, (midX - p.cx) * 0.35, l.y + (p.cy * l.h) / h, s) }));
  // Əvvəl yerdəkilər və kölgələri, sonra hələ havada olanlar
  for (const { p, f } of now) {
    if (!f) continue;
    if (f.u < 1) under(ctx, p.cx, p.cy, p.w * 0.36, f.u);
    else {
      ctx.globalAlpha = smooth(f.v * (s.whole ? 4 : 1.6));
      ctx.drawImage(sheet, p.sx, p.sy, p.w, p.h, p.x, p.y, p.w, p.h);
      ctx.globalAlpha = 1;
    }
  }
  for (const air of [false, true]) for (const [i, { p, f }] of now.entries()) {
    if (!f || f.v === 1 || f.u < 1 !== air) continue;
    const q = s.whole ? best[i % best.length] : p;
    ctx.save();
    if (s.whole) ctx.globalAlpha = 1 - smooth(f.v * 2.5 - 0.4);
    ctx.translate(p.cx + f.x, p.cy + f.y);
    ctx.rotate(f.turn);
    ctx.scale(f.near, f.near * f.lean);
    ctx.drawImage(sheet, q.sx + q.w, q.sy, q.w, q.h, q.x - q.cx, q.y - q.cy, q.w, q.h);
    ctx.restore();
  }
}

/** Rəndələnmiş pendirin telləri: hər rəngdən bir neçə cür əyilmiş */
const strands = new Map<string, HTMLCanvasElement>();
function strand(color: string, k: number) {
  const id = color + k;
  let c = strands.get(id);
  if (!c) {
    c = blank(64, 32);
    const ctx = c.getContext("2d")!, half = 9 + 13 * rnd(k, 7), bow = 12 * (rnd(k, 8) - 0.5);
    ctx.lineCap = "round";
    for (const [style, width, dy] of [["rgb(120 70 20 / .45)", 7.5, 1.6], [color, 6.5, 0], ["rgb(255 255 255 / .55)", 2, -1.4]] as const) {
      ctx.strokeStyle = style;
      ctx.lineWidth = width;
      ctx.beginPath();
      ctx.moveTo(32 - half, 16 + dy - bow / 2);
      ctx.quadraticCurveTo(32 + bow, 16 + dy + bow, 32 + half, 16 + dy - bow / 3);
      ctx.stroke();
    }
    strands.set(id, c);
  }
  return c;
}

/** Sousun və əriyən pendirin formasını kəsmək üçün ortaq kətan */
let pool: HTMLCanvasElement | undefined;
const SHREDS = 260;
const shred: Style = { ...usual, fall: 520, spin: 3.4, hop: 3, sway: 9 };
/** Üstlüyün üstünə əlavə olunan pendir neçə yerə topa-topa düşür: aralarında altdakılar görünür */
const HEAPS = 19;

/** i-ci telin düşdüyü yer, qatın öz koordinatlarında */
function spot(l: Poured, i: number) {
  const mid = midOf(l), n = l.extra ? HEAPS : SHREDS, k = i % n;
  const r = Math.sqrt((k + 0.5) / n) * MID.r * (l.extra ? 0.86 : 0.95), a = k * 2.39996;
  const x = mid.x + r * Math.cos(a), dy = (r * Math.sin(a)) / 2, y = mid.y + (l.half ? nearer(x - mid.x, dy) : dy);
  if (!l.extra) return { x: x + 22 * (rnd(i, 10) - 0.5), y: y + 12 * (rnd(i, 11) - 0.5) };
  const far = (26 + 26 * rnd(k, 15)) * Math.sqrt(rnd(i, 10)), turn = 2 * Math.PI * rnd(i, 11);
  return { x: x + far * Math.cos(turn), y: y + (far * Math.sin(turn)) / 2 };
}

/** Əriyən pendir, melt: 0–1. Hər tel öz yerində yayılır, ləkələr birləşib pendir qatı olur. */
function melted(l: Poured, melt: number) {
  pool ??= blank(1120, 747);
  const c = pool.getContext("2d")!, soft = l.extra ? blot("0 0 2", 0.7) : blot("0 0 1", 0.35);
  c.globalCompositeOperation = "source-over";
  c.clearRect(0, 0, pool.width, pool.height);
  for (let i = 0; i < SHREDS; i++) {
    const { x, y } = spot(l, i), r = (l.extra ? 28 + 12 * rnd(i, 16) : 74) * smooth(melt * 1.7 - 0.7 * rnd(i, 14));
    if (r > 1) c.drawImage(soft, x - r, y - r * 0.55, r * 2, r * 1.1);
  }
  if (!l.extra) { // kənarlar da dolsun
    c.fillStyle = `rgb(0 0 0 / ${smooth((melt - 0.7) / 0.3)})`;
    c.fillRect(0, 0, pool.width, pool.height);
  }
  c.globalCompositeOperation = "source-in";
  c.drawImage(l.img, 0, 0, l.w, l.h);
  return pool;
}

/** Topaların pizzaya kölgəsi */
const lay = (ctx: Brush, img: HTMLCanvasElement, dark: number) => {
  ctx.save();
  ctx.shadowColor = `rgb(60 20 0 / ${0.4 * dark})`;
  ctx.shadowBlur = 5;
  ctx.shadowOffsetY = 3;
  ctx.drawImage(img, 0, 0);
  ctx.restore();
};

const heaps = new Map<string, HTMLCanvasElement>();
/** Üstlüyün üstündə əriyib qalan pendir: bütöv qat pepperonini və tərəvəzi örtərdi */
export function heapsOf(l: Layer, img: HTMLImageElement) {
  const id = l.src + !!l.flip + !!l.half;
  let c = heaps.get(id);
  if (!c) {
    heaps.set(id, (c = blank(l.w, l.h)));
    lay(c.getContext("2d")!, melted({ ...l, img, extra: true }, 1), 1);
  }
  return c;
}

function grate(ctx: Brush, ms: number, l: Poured, colors: string[]) {
  const all = duration(l), melt = clamp((ms - all * 0.5) / (all * 0.5));
  if (melt) lay(ctx, melted(l, melt), l.extra ? melt : 0);
  for (let i = 0; i < SHREDS; i++) {
    const solid = 1 - smooth(melt * 2 - 0.7 * rnd(i, 14) - 0.25);
    if (!solid) continue;
    const { x, y } = spot(l, i);
    const f = flight(ms - all * 0.36 * rush(0.5 * (i / SHREDS) + 0.5 * rnd(i, 12)), i, (midOf(l).x - x) * 0.4, l.y + y, shred);
    if (!f) continue;
    ctx.save();
    ctx.globalAlpha = solid;
    ctx.translate(x + f.x, y + f.y);
    ctx.scale(f.near, f.near * 0.68); // pizzanın üstündə yatır
    ctx.rotate(rnd(i, 13) * 2 * Math.PI + f.turn);
    ctx.scale(1 + melt * 0.25, 1 + melt * 0.7);
    ctx.drawImage(strand(colors[i % colors.length], i % 11), -32, -16);
    ctx.restore();
  }
}

/** Əlavə sousun zolağı: pizzanın üstündə o yan-bu yana gedib-gəlir. turn: hər sousun öz istiqaməti var. t: 0–1. */
function trail(t: number, turn: number, half?: boolean) {
  const u = 2 * t - 1, a = 0.35 + turn * 1.1, r = MID.r * 0.86;
  const v = Math.cos(t * Math.PI * 11) * Math.sqrt(Math.max(0, 1 - u * u));
  const dx = r * (u * Math.cos(a) - v * Math.sin(a)), dy = (r / 2) * (u * Math.sin(a) + v * Math.cos(a));
  return [MID.x + dx, MID.y + (half ? nearer(dx, dy) : dy)] as const;
}

function drizzle(ctx: Brush, t: number, { color, turn }: NonNullable<Layer["drizzle"]>, half?: boolean) {
  const done = clamp(t / 0.94), n = Math.ceil(320 * done);
  if (!n) return;
  const line = (style: string, width: number, dy: number) => {
    ctx.strokeStyle = style;
    ctx.lineWidth = width;
    ctx.beginPath();
    for (let i = 0; i <= n; i++) {
      const [x, y] = trail((done * i) / n, turn, half);
      ctx.lineTo(x, y + dy);
    }
    ctx.stroke();
  };
  ctx.lineCap = ctx.lineJoin = "round";
  line("rgb(50 14 0 / .35)", 13, 3);
  line(color, 11, 0);
  line("rgb(255 255 255 / .3)", 2.5, -2.5);
  if (t >= 1) return;
  // Axın yuxarıdan düşür
  const [x, y] = trail(done, turn, half);
  ctx.globalAlpha = clamp((1 - t) * 12);
  ctx.strokeStyle = color;
  ctx.lineWidth = 10;
  ctx.beginPath();
  ctx.moveTo(x + 40, -20);
  ctx.quadraticCurveTo(x - 6, y * 0.55, x, y);
  ctx.stroke();
  ctx.globalAlpha = 1;
}

/** Tökülüb qurtarmış sous */
export function drizzled(l: Layer) {
  const c = blank(l.w, l.h);
  if (l.drizzle) drizzle(c.getContext("2d")!, 1, l.drizzle, l.half);
  return c;
}

const STEPS = 160;
/** Sousun axdığı yer: mərkəzdən kənara spiral */
const coil = (i: number, half?: boolean) => {
  const dx = 2.4 * i * Math.cos((i * Math.PI) / 24), dy = 1.2 * i * Math.sin((i * Math.PI) / 24);
  return { x: MID.x + dx, y: MID.y + (half ? nearer(dx, dy) : dy) };
};

function ladle(ctx: Brush, t: number, l: Poured, color: string) {
  // Şırnaq əvvəl pizzaya çatır, axır, sonda yuxarıdan qırılıb düşür
  const hit = 0.09, stop = 0.84;
  const p = clamp((t - hit) / (stop - hit));
  const now = STEPS * p ** 0.72;
  if (t > hit) {
    pool ??= blank(1120, 747);
    const c = pool.getContext("2d")!, soft = blot("0 0 0", 0.8);
    c.globalCompositeOperation = "source-over";
    c.clearRect(0, 0, pool.width, pool.height);
    const rest = smooth((t - stop + 0.08) / (1.08 - stop)) * 120;
    for (let i = 0; i <= now; i++) {
      const { x, y } = coil(i, l.half);
      // Qatı sous düşdüyü yerdən yavaş-yavaş yayılır, kənarı düz olmur
      const old = 1 - (1 - clamp((now - i) / 26 + p * 0.1)) ** 2;
      const r = (76 + 13 * Math.sin(i * 1.7) + 9 * Math.sin(i * 0.53)) * (0.42 + 0.58 * old) + rest;
      c.drawImage(soft, x - r, y - r / 2, r * 2, r);
    }
    c.globalCompositeOperation = "source-in";
    c.drawImage(l.img, l.x, l.y, l.w, l.h);
    ctx.save();
    ctx.shadowColor = `rgb(70 14 0 / ${0.5 * (1 - smooth((t - stop) / (1 - stop)))})`; // sousun qalınlığı
    ctx.shadowBlur = 5;
    ctx.shadowOffsetY = 3;
    ctx.drawImage(pool, 0, 0);
    ctx.restore();
  }

  const at = coil(now, l.half), hand = coil(Math.max(0, now - 4), l.half);
  const low = 1 - clamp(t / hit) ** 2, high = 1 - clamp((t - stop) / 0.09) ** 2;
  if (high <= low) return;
  const side = (s: number, k: number) => {
    const bend = 5 * Math.sin(s * 11 - t * 70) * s * (1 - s) * 4;
    return [at.x + (hand.x - at.x) * s ** 1.4 + bend + k * (7 + 8 * s + 1.5 * Math.sin(s * 17 - t * 55)), at.y - s * 760] as const;
  };
  if (t > hit) { // düşdüyü yerdə qalxan halqa
    ctx.fillStyle = color;
    ctx.strokeStyle = "rgb(255 255 255 / .28)";
    ctx.lineWidth = 3;
    for (const k of [0, 0.5]) {
      const wave = (t * 9 + k) % 1;
      ctx.globalAlpha = (1 - wave) * high;
      ctx.beginPath();
      ctx.ellipse(at.x, at.y, 16 + 34 * wave, 7 + 16 * wave, 0, 0, 2 * Math.PI);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
    ctx.beginPath();
    ctx.ellipse(at.x, at.y, 20, 9, 0, 0, 2 * Math.PI);
    ctx.fill();
  }
  const steps = Array.from({ length: 19 }, (_, i) => low + ((high - low) * i) / 18);
  const line = (points: (readonly [number, number])[]) => { ctx.beginPath(); points.forEach(([x, y]) => ctx.lineTo(x, y)); };
  line([...steps.map((s) => side(s, -1)), ...steps.toReversed().map((s) => side(s, 1))]);
  ctx.lineJoin = "round";
  ctx.fillStyle = ctx.strokeStyle = color;
  ctx.lineWidth = 5;
  ctx.fill();
  ctx.stroke();
  line(steps.map((s) => side(s, 0.75)));
  ctx.strokeStyle = "rgb(50 10 0 / .22)";
  ctx.lineWidth = 6;
  ctx.stroke();
  line(steps.map((s) => side(s, -0.4)));
  ctx.strokeStyle = "rgb(255 255 255 / .5)";
  ctx.lineWidth = 3;
  ctx.stroke();
}
