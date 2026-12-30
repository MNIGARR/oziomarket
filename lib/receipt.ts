import { encode } from "uqr";
import { supportPhone } from "./data";
import { DEMO } from "./heroes";
import { bonusMoney } from "./lomiozio";
import { BODY, DIAL, HELMET, LOGO, ROAD } from "./logoShape";
import { detailOf, giftText, linesOf, sumOf, unitPrice, venuesOf, type Order } from "./order";

/**
 * Sifarişin çeki. Bir dəfə kətanda çəkilir: ekranda görünən də, PDF-ə düşən də eyni şəkildir (components/Receipt.tsx).
 * Çek fiskal sənəd deyil və bu, üstündə yazılır. VÖEN, fiskal nömrə və ƏDV yalnız real kassa qoşulanda əlavə oluna bilər.
 */

/* Kağız 80 mm-lik kassa lentidir, ölçülər 1/8 mm ilə: termoprinterin öz nöqtəsi */
const W = 640, PAD = 36, RIGHT = W - PAD, INNER = W - PAD * 2;
/** Çap dəqiqliyi: hər nöqtəyə 2 piksel, təxminən 400 dpi */
const SCALE = 2;
const PT = 72 / 25.4 / 8;
const INK = "#17171a";
/** Font Receipt.module.css-də elan olunub */
const font = (size: number, bold?: boolean) => `${bold ? 700 : 400} ${size}px "Noto Sans Mono", "Noto Sans", monospace`;

const sum = (n: number) => n.toFixed(2).replace(".", ",").replace(/\B(?=(\d{3})+(?!\d))/g, "\u00a0");
const minus = (n: number) => `−${sum(n)}`;
/** "30.12.2026 14:05", Bakı saatı ilə */
const stamp = (at: number) => {
  const iso = new Date(at + 4 * 3600e3).toISOString();
  return `${iso.slice(0, 10).split("-").reverse().join(".")} ${iso.slice(11, 16)}`;
};
/** Qapıda ödənişin pulu sifariş çatdırılanda alınır */
const paidText = (o: Order) =>
  o.status === "legv" ? (o.paid ? "Kartınıza qaytarılacaq" : "Ödənilməyib") : o.paid || o.status === "catdirildi" ? "Ödənilib" : o.pickup ? "Götürəndə ödəniləcək" : "Çatdırılanda ödəniləcək";

export async function drawReceipt(o: Order): Promise<HTMLCanvasElement> {
  // Kətan fontun yüklənməsini özü gözləmir. Yüklənməsə, sistemin fontu ilə çəkilir.
  await Promise.all([400, 700].map((w) => document.fonts.load(`${w} 22px "Noto Sans Mono"`, "Aə₼"))).catch(() => {});

  const canvas = document.createElement("canvas");
  const c = canvas.getContext("2d")!;
  // Hündürlük məzmundan asılıdır: əvvəl hər şey ölçülüb növbəyə yığılır, sonra çəkilir
  const jobs: (() => void)[] = [];
  let y = 40;

  /** Sözləri enə görə sətirlərə bölür, sığmayan sözü hərfdən kəsir */
  const wrap = (text: string, width: number) => {
    const rows: string[] = [];
    let row = "";
    for (const word of text.split(/\s+/).filter(Boolean)) {
      let rest = word;
      if (row && c.measureText(`${row} ${rest}`).width <= width) { row += ` ${rest}`; continue; }
      if (row) rows.push(row);
      while (c.measureText(rest).width > width) {
        let n = rest.length - 1;
        while (n > 1 && c.measureText(rest.slice(0, n)).width > width) n--;
        rows.push(rest.slice(0, n));
        rest = rest.slice(n);
      }
      row = rest;
    }
    return row ? [...rows, row] : rows;
  };
  const put = (text: string, x: number, at: number, face: string, align: CanvasTextAlign) =>
    jobs.push(() => { c.font = face; c.textAlign = align; c.fillText(text, x, at); });

  const text = (value: string, { size = 22, bold = false, center = false, indent = 0 } = {}) => {
    const face = font(size, bold);
    c.font = face;
    for (const row of wrap(value, INNER - indent)) {
      y += Math.round(size * 1.36);
      put(row, center ? W / 2 : PAD + indent, y - Math.round(size * .36), face, center ? "center" : "left");
    }
  };
  /** Solda ad, sağda dəyər. Ad uzundursa, dəyər axırıncı sətrin qarşısında qalır. */
  const pair = (name: string, value: string, { size = 22, bold = false, indent = 0 } = {}) => {
    const face = font(size, bold);
    c.font = face;
    const full = INNER - indent, gap = size;
    const right = wrap(value, full * .62);
    const wide = Math.max(...right.map((r) => c.measureText(r).width));
    const left = wrap(name, full - wide - gap);
    const line = Math.round(size * 1.36), rows = Math.max(left.length, right.length);
    const base = y + size, from = right.length === 1 ? left.length - 1 : 0;
    left.forEach((r, i) => put(r, PAD + indent, base + i * line, face, "left"));
    right.forEach((r, i) => put(r, RIGHT, base + (from + i) * line, face, "right"));
    y += rows * line;
  };
  const gap = (h: number) => { y += h; };
  const rule = (double = false) => {
    const at = y + 14;
    jobs.push(() => {
      c.lineWidth = 2;
      c.setLineDash(double ? [] : [9, 6]);
      for (const dy of double ? [-3, 3] : [0]) { c.beginPath(); c.moveTo(PAD, at + dy); c.lineTo(RIGHT, at + dy); c.stroke(); }
    });
    y += 28;
  };

  /* Başlıq */
  const logo = 190 / LOGO.w, top = y;
  jobs.push(() => {
    c.save();
    c.translate((W - LOGO.w * logo) / 2, top);
    c.scale(logo, logo);
    c.translate(-LOGO.x, -LOGO.y);
    // Hamısı bir konturdur: təkərin içindəki kəsiklər yalnız belə açıq qalır
    c.fill(new Path2D(BODY + DIAL + HELMET + ROAD), "evenodd");
    c.restore();
  });
  gap(Math.round(LOGO.h * logo) + 12);
  text("Nə axtarsan, ozio-da!", { center: true });
  text(`Dəstək: ${supportPhone}`, { center: true });
  gap(14);
  text("SATIŞ ÇEKİ", { size: 32, bold: true, center: true });
  gap(4);

  const shops = venuesOf(o), t = o.totals;
  pair("Çekin nömrəsi", o.no);
  pair("Tarix", stamp(o.at));
  if (shops.length === 1) pair("Satıcı", shops[0].name);
  rule();

  /* Məhsullar */
  pair("Məhsul", "Məbləğ, ₼", { bold: true });
  rule();
  let n = 0;
  for (const shop of shops) {
    if (shops.length > 1) { if (n) gap(10); text(shop.name, { size: 24, bold: true }); gap(2); }
    for (const l of linesOf(shop.id, o.lines)) {
      text(`${++n}. ${l.item.name}`, { bold: true });
      if (l.choices.length) text(detailOf(l), { size: 19, indent: 24 });
      if (l.gift) pair(giftText(l), sum(0), { indent: 24 });
      else pair(`${l.qty} × ${sum(unitPrice(l.item, l.choices))}`, sum(sumOf(l)), { indent: 24 });
      gap(6);
    }
  }
  rule();

  /* Hesab: sətirlər saytdakı hesabla eynidir (components/VenueBasket.tsx, Sums) */
  pair("Məhsullar", sum(t.items));
  if (t.discount > 0) pair(`Endirim${o.coupon ? ` (${o.coupon})` : ""}`, minus(t.discount));
  for (const g of t.gifts) pair(g.name, minus(g.sum));
  if (o.pickup) pair("Gəl-al", "Pulsuz");
  else pair(`Çatdırılma${t.deliveryBy ? ` (${t.deliveryBy})` : ""}`, t.delivery ? sum(t.delivery) : "Pulsuz");
  if (t.surprise) pair(t.surprise, "Sürpriz hədiyyə");
  if (t.bonus) pair(`Bonus (${t.bonus})`, minus(bonusMoney(t.bonus)));
  if (t.tip) pair("Kuryerə bəxşiş", sum(t.tip));
  rule(true);
  pair("CƏMİ", `${sum(t.total)} ₼`, { size: 40, bold: true });
  rule(true);

  pair("Ödəniş üsulu", o.pay);
  pair("Ödənişin halı", paidText(o));
  pair("Alıcı", o.name);
  if (!o.pickup) pair("Ünvan", o.address);
  rule();

  /* QR kodda sifarişin nömrəsi var */
  const { data, size } = encode(o.no, { border: 0 }), dot = Math.floor(168 / size), qr = y + 14;
  jobs.push(() => data.forEach((row, i) => row.forEach((on, j) => { if (on) c.fillRect(Math.round((W - size * dot) / 2) + j * dot, qr + i * dot, dot, dot); })));
  gap(size * dot + 24);
  text(o.no, { bold: true, center: true });
  gap(10);
  text("Bizi seçdiyiniz üçün təşəkkür edirik!", { center: true });
  text(`${DEMO ? "Nümunə çekdir, " : "Bu çek "}fiskal sənəd deyil.`, { size: 19, center: true });
  gap(44);

  canvas.width = W * SCALE;
  canvas.height = y * SCALE;
  c.scale(SCALE, SCALE);
  c.fillStyle = c.strokeStyle = INK;
  for (const job of jobs) job();

  if (o.status === "legv") {
    c.translate(W / 2, y * .42);
    c.rotate(-.3);
    c.globalAlpha = .3;
    c.font = font(62, true);
    c.textAlign = "center";
    c.setLineDash([]);
    c.lineWidth = 6;
    c.strokeRect(-260, -62, 520, 116);
    c.fillText("LƏĞV EDİLİB", 0, 14);
  }
  return canvas;
}

/* PDF ---------------------------------------------------------------------- */

/** Çekin şəklini itkisiz, bir səhifəlik PDF-ə yığır. Səhifə 80 mm enindədir, hündürlüyü çekin uzunluğudur. */
export async function receiptPdf(canvas: HTMLCanvasElement, title: string): Promise<Blob> {
  const { width, height } = canvas;
  const { data } = canvas.getContext("2d")!.getImageData(0, 0, width, height);
  // Kətanın fonu şəffafdır: ağ kağızın üstündə boz çalarlara çevrilir
  const gray = new Uint8Array(width * height);
  for (let i = 0; i < gray.length; i++) gray[i] = 255 - ((255 - data[i * 4]) * data[i * 4 + 3]) / 255;
  // "deflate" axını PDF-in FlateDecode formatı ilə eynidir
  const image = await new Response(new Blob([gray]).stream().pipeThrough(new CompressionStream("deflate"))).arrayBuffer();

  const w = ((width / SCALE) * PT).toFixed(2), h = ((height / SCALE) * PT).toFixed(2);
  const page = `q ${w} 0 0 ${h} 0 0 cm /Cek Do Q`;
  const hex = [...`\ufeff${title}`].map((ch) => ch.charCodeAt(0).toString(16).padStart(4, "0")).join("");
  const objects: [string, ArrayBuffer | string | null][] = [
    ["<< /Type /Catalog /Pages 2 0 R /Lang (az) /ViewerPreferences << /DisplayDocTitle true >> >>", null],
    ["<< /Type /Pages /Kids [3 0 R] /Count 1 >>", null],
    [`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${w} ${h}] /Resources << /XObject << /Cek 5 0 R >> >> /Contents 4 0 R >>`, null],
    [`<< /Length ${page.length} >>`, page],
    [`<< /Type /XObject /Subtype /Image /Width ${width} /Height ${height} /ColorSpace /DeviceGray /BitsPerComponent 8 /Filter /FlateDecode /Length ${image.byteLength} >>`, image],
    [`<< /Title <${hex}> /Creator (ozio) >>`, null],
  ];

  const parts: (string | ArrayBuffer)[] = [];
  let at = 0;
  // Şəkildən başqa hər şey ASCII-dir, ona görə uzunluq bayt sayına bərabərdir
  const add = (part: string | ArrayBuffer) => { parts.push(part); at += typeof part === "string" ? part.length : part.byteLength; };
  add("%PDF-1.4\n");
  const starts = objects.map(([head, stream], i) => {
    const start = at;
    add(`${i + 1} 0 obj\n${head}\n`);
    if (stream) { add("stream\n"); add(stream); add("\nendstream\n"); }
    add("endobj\n");
    return start;
  });
  const xref = at;
  add(`xref\n0 ${objects.length + 1}\n0000000000 65535 f \n${starts.map((s) => `${String(s).padStart(10, "0")} 00000 n \n`).join("")}`);
  add(`trailer\n<< /Size ${objects.length + 1} /Root 1 0 R /Info 6 0 R >>\nstartxref\n${xref}\n%%EOF\n`);
  return new Blob(parts, { type: "application/pdf" });
}
