import type { Item } from "./catalog";
import { venueOf, type Venue } from "./venues";

/**
 * OZİO Plus Qəhrəmanları: hər qəhrəmanın öz şərti var və o, bir dəfə açılır. Şərt dolanda sandığı açılır, kartı növbəti uyğun sifarişdə işləyir.
 * Şərtlər və üstünlüklər yalnız bu fayldan dəyişir.
 */

/** Nümunə rejimi: sifariş vermədən qəhrəmanları göstərmək olur. Real sifariş qoşulanda false edin. */
export const DEMO = true;

/**
 * İştirakçı məkanların id-ləri (lib/venues.ts). Boş siyahı = hamısı iştirak edir.
 * NÜMUNƏ: real siyahılar hələ yoxdur, gələndə bura yazın.
 */
const PARTNERS: Record<"aspaz" | "furset" | "hediyye", string[]> = { aspaz: [], furset: [], hediyye: [] };
const partner = (list: keyof typeof PARTNERS, v: Venue) => !PARTNERS[list].length || PARTNERS[list].includes(v.id);

export type Group = "market" | "restoran" | "diger";
export const groupName: Record<Group, string> = { market: "market", restoran: "restoran", diger: "digər mağaza" };
/** Market: supermarketlər və ərzaq dükanları */
export const groupOf = (v: Venue): Group =>
  v.kind === "restoran" ? "restoran" : v.tags.some((t) => t === "supermarket" || t === "dukan") ? "market" : "diger";

export type Hero = {
  /** Şəkil: public/heroes/{id}.webp */
  id: string;
  name: string;
  /** Harada istifadə olunur, necə qazanılır, nə verir */
  where: string;
  how: string;
  gain: string;
  /** Neçə sifariş lazımdır və hansılar sayılır */
  need: number;
  counts: (v: Venue) => boolean;
  /** Sifarişlər eyni təqvim ayında olmalıdır */
  monthly?: boolean;
  /** Hər qrupdan bir sifariş sayılır */
  each?: boolean;
  /** Kart hansı məkanda və hansı məhsula işləyir */
  at: (v: Venue) => boolean;
  item?: (p: Item) => boolean;
  /** Üstünlük: məhsullardan faiz, sifariş çatdırılanda bonusla qayıdan faiz, çatdırılmadan ən çox neçə manat, hədiyyə, hesaba manatla bonus */
  percent?: number;
  cashback?: number;
  delivery?: number;
  surprise?: boolean;
  bonus?: number;
  /** Samuray: ödənişdə yox, səbətdə təklif olunur və qiyməti qılınc animasiyası ilə kəsir */
  collectible?: boolean;
};

/** Səbətdə endirim hesablanan kart: böyük və ya kiçik qəhrəman (collection yalnız kiçiklərdədir) */
export type Perk = Pick<Hero, "id" | "name" | "gain" | "at" | "item" | "percent" | "cashback" | "delivery" | "surprise"> & { collection?: number };

const all = () => true;
const inGroup = (g: Group) => (v: Venue) => groupOf(v) === g;

export const heroes: Hero[] = [
  { id: "sebet", name: "Ozio Səbət", where: "Market sifarişlərində", how: "3 market sifarişindən sonra", gain: "Növbəti market sifarişindən 5% cashback", need: 3, counts: inGroup("market"), at: inGroup("market"), cashback: 5 },
  { id: "aspaz", name: "Ozio Aşpaz", where: "Restoran və kafe sifarişlərində", how: "3 restoran sifarişindən sonra", gain: "İştirakçı restoranlarda 5% endirim", need: 3, counts: inGroup("restoran"), at: (v) => v.kind === "restoran" && partner("aspaz", v), percent: 5 },
  { id: "cevik", name: "Ozio Kuryer", where: "Çatdırılma xidmətində", how: "5 çatdırılmalı sifarişdən sonra", gain: "Növbəti sifarişdə 3\u00a0₼-\u2060dək çatdırılma endirimi", need: 5, counts: all, at: all, delivery: 3 },
  // Seçilmiş məhsullar: köhnə qiyməti olan, yəni onsuz da endirimdə olanlar
  { id: "furset", name: "Ozio Fürsət", where: "Market, restoran və digər mağazalarda", how: "Kampaniyada iştirak edən mağazalardan 3 sifarişlə", gain: "Seçilmiş məhsullara əlavə 5% endirim", need: 3, counts: (v) => partner("furset", v), at: (v) => partner("furset", v), item: (p) => !!p.was, percent: 5 },
  { id: "hediyye", name: "Ozio Hədiyyə", where: "Kampaniya və tərəfdaş təkliflərində", how: "Ay ərzində 5 sifariş tamamlandıqda", gain: "İştirakçı tərəfdaşın təqdim etdiyi sürpriz hədiyyə", need: 5, counts: all, monthly: true, at: (v) => partner("hediyye", v), surprise: true },
  { id: "ulduz", name: "Ozio Ulduz", where: "Ozio Bonus balansında", how: "Market, restoran və digər mağazaların hər birindən ən azı bir sifarişlə", gain: "Hesaba 3\u00a0₼ bonus", need: 3, counts: all, each: true, at: () => false, bonus: 3 },
  { id: "samuray", name: "Samuray", where: "İstənilən sifarişdə, səbət səhifəsində", how: "3 sifarişdən sonra", gain: "Qılıncı ilə qiyməti 10% kəsir", need: 3, counts: all, at: all, percent: 10, collectible: true },
];
const byId = new Map(heroes.map((h) => [h.id, h]));
export const heroOf = (id: string) => byId.get(id);

/** Spirtli içkiyə endirim yoxdur */
export const discountable = (h: Perk, p: Item) => !p.section.includes("18+") && (!h.item || h.item(p));

/* Kolleksiya --------------------------------------------------------------- */

/** Çatdırılmış sifariş */
export type Entry = { no?: string; at: number; venues: string[] };
/**
 * log: çatdırılmış sifarişlər, köhnədən yeniyə. from: açılmış qəhrəmanlar, şərtin log-un hansı sırasında dolduğu ilə (0 = açılmayıb).
 * cards: işlədilməmiş kartlar. Köhnə kolleksiyalarda eyni qəhrəman iki dəfə ola bilər.
 */
export type Collection = { log: Entry[]; from: Record<string, number>; cards: string[] };

/** Bakı vaxtı ilə ay */
const monthOf = (at: number) => new Date(at + 4 * 3600e3).toISOString().slice(0, 7);

/** next: şərt dolub, sandıq açılanda from-a bu sıra yazılır. Açılmış qəhrəmanda next olmur. missing: hər qrupdan sifariş lazımdırsa, qalanlar. */
export type Progress = { done: number; left: number; next?: number; missing: Group[] };
export function progressOf(h: Hero, { log, from }: Collection, now: number): Progress {
  if (from[h.id]) return { done: h.need, left: 0, missing: [] };
  let done = 0;
  let month = "";
  const seen = new Set<Group>();
  for (let i = 0; i < log.length; i++) {
    // Bir neçə məkandan alınsa da, bir sifariş bir dəfə sayılır
    const mine = log[i].venues.map((id) => venueOf(id)!).filter(h.counts);
    if (!mine.length) continue;
    const m = monthOf(log[i].at);
    if (h.monthly && m !== month) done = 0;
    month = m;
    mine.forEach((v) => seen.add(groupOf(v)));
    done = h.each ? seen.size : done + 1;
    if (done === h.need) return { done, left: 0, next: i + 1, missing: [] };
  }
  if (h.monthly && month !== monthOf(now)) done = 0;
  return { done, left: h.need - done, missing: h.each ? (Object.keys(groupName) as Group[]).filter((g) => !seen.has(g)) : [] };
}
