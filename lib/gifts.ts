import { MAX_BLOOMS, MAX_GREENS, MIN_BLOOMS, bloomsOf, bouquetPrice, flowers, greensOf, papers, type Picked } from "./bouquet";
import { list, str, whole } from "./check";
import { dateText, phoneOf, whenText } from "./order";
import { venueOf } from "./venues";

/**
 * Hədiyyə: buket, bonus kart və ya mağazadan məhsul, üstündə açıqca ilə. Göndərilən hədiyyənin öz keçidi olur: /hediyye/{id}.
 * Kateqoriya, qiymət və limitlər NÜMUNƏDİR, hamısı bu fayldan və lib/bouquet.ts-dən dəyişir.
 */
export type Present =
  | { kind: "buket"; flowers: Picked; paper: string }
  | { kind: "bonus"; amount: number }
  | { kind: "mehsul"; items: string[] };

/** photo: data URL. at: şəklin çərçivədə görünən yeri, faizlə */
export type Postcard = { design: string; title: string; text: string; to: string; from: string; photo?: string; at: [number, number] };
/** delivery yoxdursa, ünvanı linkdə alan şəxs özü yazır. Bonus kartda heç vaxt olmur. */
export type GiftDraft = { present: Present; card: Postcard; delivery?: Delivery };
/** Alınan andakı məhsullar: sonra kataloqdan çıxsa da, hədiyyədə qalır */
export type Good = { id: string; name: string; image: string; price: number };
export type Gift = GiftDraft & { id: string; at: number; total: number; goods: Good[] };
/** Çatdırılma: ödəyəndə göndərən, ya da linkdə alan şəxs yazır. Alanın yazdığı ünvan göndərənə göstərilmir. */
export type Delivery = { name: string; phone: string; address: string; when: string };
export type GiftState = { id: string; opened: boolean; taken: boolean };

export const amounts = [10, 20, 50, 100];
export const MIN_AMOUNT = 5;
export const MAX_AMOUNT = 500;
export const MAX_ITEMS = 5;
export const LIMIT = { title: 40, text: 500, name: 40 };
/** Şəklin data URL uzunluğu. Brauzer göndərməzdən əvvəl buna sığana qədər kiçildir (lib/photo.ts). */
export const MAX_PHOTO = 600_000;

/** Mağazadan hədiyyə: seçimsiz (ölçü, rəng) məhsullar */
export const giftItems = "oyuncaq.ayi olivia.vacay olivia.iseo loccitane.lavanda loccitane.krem sirniyyat.tort sirniyyat.paxlava oyuncaq.sahmat vereq.novella vereq.qlobus gul.qutuda-5058 gul.barbie".split(" ");

/** Hədiyyənin mağazaları: buketi gül mağazası yığır, bonus kart linklə gedir */
export const shopsOf = (p: Present) => (p.kind === "buket" ? ["gul"] : p.kind === "mehsul" ? p.items.map((id) => id.split(".")[0]) : []);

/** "İndi, 35–50 dəqiqəyə" və "Sabah, 10:00–10:30" → "31 dekabr, 10:00–10:30": linkə sonrakı günlərdə də baxılır */
export function arrivalText(when: string, at: number) {
  const soon = when.match(/^İndi, (\d+)–(\d+) /);
  if (!soon) return whenText({ when, at }) ?? when;
  const [from, to] = [soon[1], soon[2]].map((m) => dateText(at + Number(m) * 60e3));
  return `${from}–${to.split(", ")[1]}`;
}

const round = (n: number) => Math.round(n * 100) / 100;

/** Çatdırılmanı göndərən ödəyir: hər mağazanın öz haqqı var. Bonus kart linklə gedir. */
export function priceOf(p: Present, goods: { id: string; price: number }[]) {
  if (p.kind === "bonus") return { items: p.amount, delivery: 0, total: p.amount };
  const parts = p.kind === "buket" ? [{ id: "gul.buket", price: bouquetPrice(p.flowers) }] : goods;
  const by = new Map<string, number>();
  for (const g of parts) by.set(g.id.split(".")[0], (by.get(g.id.split(".")[0]) ?? 0) + g.price);
  const items = round([...by.values()].reduce((a, b) => a + b, 0));
  const delivery = round([...by].reduce((n, [id, sum]) => { const v = venueOf(id)!; return n + (sum >= v.freeFrom ? 0 : v.fee); }, 0));
  return { items, delivery, total: round(items + delivery) };
}

/** Hədiyyə hələ hazır deyilsə, nə çatmır */
export function presentProblem(p: Present): string | null {
  if (p.kind === "bonus") return Number.isInteger(p.amount) && p.amount >= MIN_AMOUNT && p.amount <= MAX_AMOUNT ? null : `Məbləği ${MIN_AMOUNT}–${MAX_AMOUNT} ₼ arasında, tam ədədlə yazın.`;
  if (p.kind === "mehsul") return p.items.length ? null : "Ən azı bir məhsul seçin.";
  const left = MIN_BLOOMS - bloomsOf(p.flowers);
  return left > 0 ? `Buket üçün daha ${left} gül seçin.` : null;
}

/* Açıqcalar ---------------------------------------------------------------- */

/** Üz qabığındakı gül: şəklin adı, mərkəzi (en və hündürlüyün faizi), eni, dönməsi */
type Art = [src: string, x: number, y: number, w: number, turn?: number];
export type Design = {
  id: string;
  name: string;
  title: string;
  /** Fon, yazı və naxışın rəngi */
  paper: string;
  ink: string;
  accent: string;
  /** Başlığın şrifti (components/Postcard.module.css) */
  font: "xett" | "zerif" | "klassik";
  motif: "sar" | "urek" | "qar" | "ulduz" | "semeni" | "naxis" | "cerceve" | "bulud";
  art: Art[];
  texts: string[];
};

export const designs: Design[] = [
  {
    id: "ad-gunu", name: "Ad günü", title: "Ad günün mübarək!", paper: "linear-gradient(160deg, #ff7aa2, #cc1053)", ink: "#fff", accent: "#ffd36b", font: "xett", motif: "sar",
    art: [["cehrayi-gul-u", 12, 94, 36], ["cobanyastigi-u", 36, 98, 24], ["ag-gul-u", 88, 94, 38], ["lale-y", 65, 97, 26, 8]],
    texts: ["Ad günün mübarək! Yeni yaşın sənə sevinc, sağlamlıq və ən gözəl sürprizləri gətirsin. Yaxşı ki, varsan!", "Bu gün sənin günündür! Arzuların bir-bir gerçəkləşsin, üzündən gülüş əskik olmasın."],
  },
  {
    id: "sevgi", name: "Sevgi", title: "Səni sevirəm", paper: "linear-gradient(165deg, #8d0b2d, #4a0418)", ink: "#ffe9ea", accent: "#ff8fa6", font: "zerif", motif: "urek",
    art: [["qizilgul-u", 10, 92, 44], ["qizilgul-u", 44, 99, 34, 40], ["qizilgul-u", 90, 91, 46, 80], ["qizilgul-u", 96, 4, 34, 20], ["qizilgul-u", 3, 3, 28, 60]],
    texts: ["Səninlə keçən hər gün mənim üçün hədiyyədir. Bu güllər isə sənə, ürəyimdən.", "Yanımda olduğun üçün təşəkkür edirəm. Səni çox sevirəm."],
  },
  {
    id: "yeni-il", name: "Yeni il", title: "Yeni iliniz mübarək!", paper: "linear-gradient(170deg, #143a5e, #0a1c33)", ink: "#f2f8ff", accent: "#ffd77a", font: "xett", motif: "qar",
    art: [["evkalipt", 14, 92, 52, 62], ["evkalipt", 86, 92, 52, -62], ["ag-gul-u", 50, 98, 32], ["qizilgul-u", 28, 97, 26], ["qizilgul-u", 72, 97, 26, 50]],
    texts: ["Yeni il evinizə bərəkət, sevinc və xoş xəbərlər gətirsin. Bayramınız mübarək!", "Köhnə ilin yorğunluğu geridə qalsın, yeni ildə bütün arzularınız gerçəkləşsin!"],
  },
  {
    id: "toy", name: "Toy", title: "Xoşbəxt olun!", paper: "linear-gradient(160deg, #fdf8f0, #efe0cf)", ink: "#6b4a34", accent: "#c39a5f", font: "zerif", motif: "cerceve",
    art: [["evkalipt", 10, 12, 40, -130], ["ag-gul-u", 8, 6, 36], ["cehrayi-gul-u", 30, 3, 24], ["evkalipt", 90, 89, 40, 50], ["ag-gul-u", 92, 95, 38], ["cehrayi-gul-u", 69, 98, 25]],
    texts: ["Bir ömür sevgi, hörmət və xoşbəxtlik arzulayıram. Toyunuz mübarək!", "İki ürək bir yol seçdi. Yolunuz işıqlı, eviniz sevinc dolu olsun!"],
  },
  {
    id: "korpe", name: "Yeni körpə", title: "Xoş gəldin, körpə!", paper: "linear-gradient(170deg, #cfe9f7, #8fc7e6)", ink: "#1d4a66", accent: "#fff", font: "xett", motif: "bulud",
    art: [["cobanyastigi-u", 12, 95, 32], ["cobanyastigi-u", 34, 99, 22, 30], ["cehrayi-gul-u", 88, 95, 34], ["gipsofila", 64, 95, 34, 6]],
    texts: ["Ailənizin yeni üzvü sağlam və xoşbəxt böyüsün. Gözünüz aydın!", "Balaca möcüzəniz mübarək! Evinizdən uşaq gülüşü əskik olmasın."],
  },
  {
    id: "8-mart", name: "8 Mart", title: "8 Mart bayramınız mübarək!", paper: "linear-gradient(165deg, #fff2f4, #f9c9d6)", ink: "#8f1745", accent: "#e0437c", font: "klassik", motif: "cerceve",
    art: [["lale-y", 10, 90, 36, -14], ["lale-y", 30, 95, 32, -4], ["lale-y", 50, 97, 28], ["lale-y", 70, 95, 32, 5], ["lale-y", 90, 90, 36, 14]],
    texts: ["Bahar kimi gözəl, günəş kimi hərarətlisiniz. 8 Mart bayramınız mübarək!", "Hər gününüz bu güllər kimi rəngli və xoş olsun."],
  },
  {
    id: "novruz", name: "Novruz", title: "Novruz bayramınız mübarək!", paper: "linear-gradient(170deg, #f8f2d0, #b9d88a)", ink: "#2f5a22", accent: "#c8102e", font: "klassik", motif: "semeni",
    art: [["qizilgul-u", 9, 5, 26], ["cobanyastigi-u", 91, 5, 28]],
    texts: ["Süfrəniz bərəkətli, eviniz sevinc dolu olsun. Novruz bayramınız mübarək!", "Bahar ailənizə sağlamlıq, ruzi və xoş xəbərlər gətirsin!"],
  },
  {
    id: "tesekkur", name: "Təşəkkür", title: "Çox sağ ol!", paper: "linear-gradient(160deg, #ffe08a, #f7ab2f)", ink: "#5b3205", accent: "#fff6d8", font: "xett", motif: "ulduz",
    art: [["gunebaxan-u", 10, 93, 46], ["cobanyastigi-u", 42, 98, 26], ["gunebaxan-u", 90, 94, 42, 30], ["cobanyastigi-u", 66, 99, 22, 20]],
    texts: ["Dəstəyin və xeyirxahlığın üçün ürəkdən təşəkkür edirəm.", "Sənin kimi insanın olması böyük xoşbəxtlikdir. Hər şey üçün sağ ol!"],
  },
  {
    id: "korporativ", name: "Korporativ", title: "Təbrik edirik!", paper: "linear-gradient(160deg, #2b2329, #120d11)", ink: "#f7ecd9", accent: "#d9b36c", font: "klassik", motif: "naxis",
    art: [],
    texts: ["Əməyiniz və peşəkarlığınız üçün təşəkkür edirik. Sizə yeni uğurlar arzulayırıq!", "Hörmətli həmkarımız, sizi ürəkdən təbrik edir, möhkəm cansağlığı və uğurlar arzulayırıq."],
  },
  {
    id: "sade", name: "Səbəbsiz", title: "Bu, sənin üçündür", paper: "linear-gradient(160deg, #f4ecfb, #cdb2e6)", ink: "#4b2a6b", accent: "#9456bf", font: "zerif", motif: "urek",
    art: [["xrizantem-u", 10, 94, 40], ["cobanyastigi-u", 37, 98, 24], ["xrizantem-u", 90, 94, 42, 30], ["ag-gul-u", 65, 98, 26]],
    texts: ["Heç bir səbəb yoxdur, sadəcə yadıma düşdün. Günün gözəl keçsin!", "Kiçik bir sürpriz: üzün gülsün deyə."],
  },
];
export const designOf = (id: string) => designs.find((d) => d.id === id) ?? designs[0];

/* Kənardan gələnin yoxlanması ---------------------------------------------- */

const cut = (v: unknown, max: number) => str(v).trim().slice(0, max);
const percent = (v: unknown) => (Number.isFinite(v) ? Math.min(100, Math.max(0, Math.round(v as number))) : 50);

function presentFrom(v: any): Present | null {
  let p: Present;
  if (v?.kind === "bonus") p = { kind: "bonus", amount: whole(v.amount) };
  else if (v?.kind === "mehsul") p = { kind: "mehsul", items: [...new Set(Array.isArray(v.items) ? (v.items as unknown[]).map(str) : [])].filter((id) => giftItems.includes(id)).slice(0, MAX_ITEMS) };
  else if (v?.kind === "buket") {
    const picked = Object.fromEntries(flowers.flatMap((f) => { const n = whole(v.flowers?.[f.id]); return n ? [[f.id, n]] : []; }));
    if (bloomsOf(picked) > MAX_BLOOMS || greensOf(picked) > MAX_GREENS || !papers.some((x) => x.id === v.paper)) return null;
    p = { kind: "buket", flowers: picked, paper: v.paper };
  } else return null;
  return presentProblem(p) ? null : p;
}

const line = (v: unknown, max: number) => str(v).trim().slice(0, max);
export function deliveryFrom(v: any): Delivery | null {
  const to = { name: line(v?.name, 60), phone: phoneOf(str(v?.phone)) ?? "", address: line(v?.address, 200), when: line(v?.when, 60) };
  return to.name.length > 1 && to.phone && to.address.length > 3 && to.when ? to : null;
}

/** Yanlış məlumatda null. Qiymət burada yoxdur: onu server özü hesablayır. */
export function draftFrom(v: any): GiftDraft | null {
  const present = presentFrom(v?.present), c = v?.card;
  if (!present || !c || !designs.some((d) => d.id === c.design)) return null;
  const card: Postcard = { design: c.design, title: cut(c.title, LIMIT.title) || designOf(c.design).title, text: cut(c.text, LIMIT.text), to: cut(c.to, LIMIT.name), from: cut(c.from, LIMIT.name), at: [percent(c.at?.[0]), percent(c.at?.[1])] };
  if (!card.text || !card.to || !card.from) return null;
  if (c.photo !== undefined) {
    // Yalnız brauzerin özünün çəkdiyi JPEG: başqa format və ya kənar ünvan keçmir
    if (typeof c.photo !== "string" || c.photo.length > MAX_PHOTO || !/^data:image\/jpeg;base64,\/9j\/[A-Za-z0-9+/]+={0,2}$/.test(c.photo)) return null;
    card.photo = c.photo;
  }
  if (present.kind === "bonus" || v.delivery == null) return { present, card };
  const delivery = deliveryFrom(v.delivery);
  return delivery && { present, card, delivery };
}

/** Bu brauzerdən göndərilənlər (lib/giftStore.ts) */
export type Sent = { id: string; at: number; to: string; what: string; total: number; /** Yalnız göndərənin özü yazdığı çatdırılma */ when?: string; address?: string };
export const sentFrom = (v: unknown): Sent[] => list(v).filter((s) => /^[\w-]{16}$/.test(str(s.id))).map((s) => ({ id: s.id, at: whole(s.at), to: str(s.to), what: str(s.what), total: Number(s.total) || 0, when: str(s.when) || undefined, address: str(s.address) || undefined }));
