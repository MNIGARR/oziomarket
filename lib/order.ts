import type { Item } from "./catalog";
import { cities } from "./data";
import { money } from "./format";
import { discountable, type Perk } from "./heroes";
import { bonusFor, bonusMoney } from "./lomiozio";
import { venueOf, type Choice, type Kind, type Venue } from "./venues";

/**
 * Səbətdəki bir sətir. Eyni məhsul fərqli seçimlə ayrı sətir olur.
 * Kataloq brauzerə getmir, ona görə məhsulun özü sətirdə saxlanır, qiyməti isə səbət açılanda təzələnir (lib/cartStore.ts).
 */
export type Line = { key: string; item: Item; choices: string[]; qty: number; /** Hədiyyə qutusunun kartına yazılan mesaj */ note?: string; /** Lomiozio hədiyyəsi: pulsuzdur, sayını müştəri dəyişmir */ gift?: true };
export const MAX_NOTE = 200;

export const MAX_QTY = 99;
const round = (n: number) => Math.round(n * 100) / 100;

export const lineKey = (item: string, choices: string[], note = "") => [item, ...[...choices].sort(), ...(note ? [`"${note}"`] : [])].join("+");
/** Hədiyyə eyni məhsulun pullu sətrinə qarışmır */
export const giftKey = (item: string) => `${item}+hediyye`;
/** Müştərinin özü aldığı sətirlər */
export const bought = (lines: Line[]) => lines.filter((l) => !l.gift);
/** "kfc.qanad" → "kfc" */
export const venueIdOf = (item: Item) => item.id.split(".")[0];
export const linesOf = (venue: string, lines: Line[]) => lines.filter((l) => venueIdOf(l.item) === venue);
export const countOf = (lines: Line[]) => lines.reduce((n, l) => n + l.qty, 0);

export const choicesOf = (item: Item, ids: string[]): Choice[] =>
  (item.groups ?? []).flatMap((g) => g.choices.filter((c) => ids.includes(c.id)));

/** Seçilmiş ölçünün öz şəkli varsa, o, yoxsa məhsulun şəkli */
export const imageOf = (item: Item, ids: string[]) => choicesOf(item, ids).find((c) => c.image)?.image ?? item.image;

/** Məhsulun içi boş qalmır: hər əlavə inqrediyent tərkibdən birini də çıxarmağa imkan verir (lib/without.ts) */
export function hasFilling(item: Item, ids: string[]) {
  const groups = item.groups ?? [];
  const added = groups.filter((g) => g.many).flatMap((g) => g.choices).filter((c) => c.pic && !c.without && ids.includes(c.id)).length;
  return groups.every((g) => g.max === undefined || g.choices.filter((c) => ids.includes(c.id)).length <= g.max + added);
}

/** Məcburi qrupda bir seçim olmalıdır, tək seçimli qrupda isə birdən çox ola bilməz */
export function choicesValid(item: Item, ids: string[]) {
  return choicesOf(item, ids).length === ids.length && hasFilling(item, ids) && (item.groups ?? []).every((g) => {
    const n = g.choices.filter((c) => ids.includes(c.id)).length;
    return (g.many || n <= 1) && (!g.required || n > 0);
  });
}

/** Müştərinin yığdığı məhsulda (base var) qiymət seçilmiş inqrediyentlərin cəmidir */
export const unitPrice = (item: Item, ids: string[]) => round(choicesOf(item, ids).reduce((n, c) => n + c.price, item.base ?? item.price));

/* Kuponlar ---------------------------------------------------------------- */

export type Coupon = { code: string; name: string; min: number; kind?: Kind; firstOrder?: boolean; percent?: number; upTo?: number; amount?: number; freeDelivery?: boolean };

/** Nümunə kuponlar: şərtləri real kampaniyalarla əvəz edin */
export const coupons: Coupon[] = [
  { code: "SALAM20", name: "İlk sifarişə 20% endirim, ən çox 6\u00a0₼", min: 15, percent: 20, upTo: 6, firstOrder: true },
  { code: "BAZAR5", name: "Mağazalarda 40\u00a0₼-dan 5\u00a0₼ endirim", min: 40, amount: 5, kind: "magaza" },
  { code: "YOLPULSUZ", name: "25\u00a0₼-dan pulsuz çatdırılma", min: 25, freeDelivery: true },
];
export const couponOf = (code: string) => coupons.find((c) => c.code === code.trim().toLocaleUpperCase("en"));

/** Kupon keçmirsə, səbəbini qaytarır */
export function couponProblem(coupon: Coupon, venue: Venue, items: number, ordersBefore: number): string | null {
  if (coupon.firstOrder && ordersBefore > 0) return "Bu kupon yalnız ilk sifarişdə keçir.";
  if (coupon.kind && coupon.kind !== venue.kind) return coupon.kind === "magaza" ? "Bu kupon yalnız mağazalarda keçir." : "Bu kupon yalnız restoranlarda keçir.";
  if (items < coupon.min) return `Kupon üçün daha ${money(round(coupon.min - items))} məhsul lazımdır.`;
  return null;
}

/* Hesab -------------------------------------------------------------------- */

/** gifts: qəhrəman kartlarının endirimi. deliveryBy: çatdırılmanı ucuzlaşdıran qəhrəman. surprise: sürpriz hədiyyə verən qəhrəman. cards: bu sifarişdə işlənən kartlar. bonus: işlənən Lomiozio bonusu, total-dan artıq çıxılıb. cashback: sifariş çatdırılanda hesaba yazılacaq bonus, total-a təsir etmir. tip: kuryerə bəxşiş, total-a daxildir. */
export type Totals = { items: number; discount: number; gifts: { name: string; sum: number }[]; delivery: number; deliveryBy?: string; surprise?: string; cards?: string[]; bonus?: number; cashback?: number; tip?: number; total: number; toMin: number; toFree: number };

/** lines: yalnız bu məkanın sətirləri. heroes: bu sifarişdə sınanan kartlar, bir şey qazandırmayan kart işlənmiş sayılmır. */
export function totalsOf(venue: Venue, lines: Line[], coupon?: Coupon, heroes: Perk[] = []): Totals {
  const items = round(lines.reduce((n, l) => n + sumOf(l), 0));
  let discount = 0;
  if (coupon?.percent) discount = Math.min((items * coupon.percent) / 100, coupon.upTo ?? Infinity);
  if (coupon?.amount) discount = coupon.amount;
  discount = round(Math.min(discount, items));

  let rest = round(items - discount);
  let delivery = coupon?.freeDelivery || items >= venue.freeFrom ? 0 : venue.fee;
  let deliveryBy: string | undefined;
  let surprise: string | undefined;
  const gifts: Totals["gifts"] = [];
  const cards: string[] = [];
  const here = heroes.filter((x) => x.at(venue));
  /** Kiçik qəhrəmanın endirim verdiyi sətirlər: başqa kiçik qəhrəman onlara ikinci dəfə endirim vermir */
  const taken = new Set<Line>();
  const fits = (h: Perk) => lines.filter((l) => discountable(h, l.item) && !(h.collection && taken.has(l)));
  const baseOf = (h: Perk) => fits(h).reduce((n, l) => n + sumOf(l), 0);
  for (const h of here) {
    const sum = round(Math.min((baseOf(h) * (h.percent ?? 0)) / 100, rest));
    const off = Math.min(h.delivery ?? 0, delivery);
    if (sum > 0) gifts.push({ name: h.name, sum });
    if (sum > 0 && h.collection) fits(h).forEach((l) => taken.add(l));
    if (off > 0) deliveryBy = h.name;
    if (h.surprise) surprise = h.name;
    if (sum > 0 || off > 0 || h.surprise) cards.push(h.id);
    rest = round(rest - sum);
    delivery = round(delivery - off);
  }
  // Cashback bütün endirimlərdən sonra məhsullara qalan məbləğdən hesablanır
  let cashback = 0;
  for (const h of here) {
    const back = bonusFor((Math.min(baseOf(h), rest) * (h.cashback ?? 0)) / 100);
    if (back > 0) cards.push(h.id);
    cashback += back;
  }
  return { items, discount, gifts, delivery, deliveryBy, surprise, cards, cashback, total: round(rest + delivery), toMin: round(Math.max(0, venue.min - items)), toFree: delivery ? round(venue.freeFrom - items) : 0 };
}

/** Bonus bütün endirimlərdən sonra, çatdırılma daxil qalan məbləğdən çıxılır */
export function withBonus(t: Totals, have: number): Totals {
  const bonus = Math.min(have, bonusFor(t.total));
  return bonus > 0 ? { ...t, bonus, total: round(t.total - bonusMoney(bonus)) } : t;
}

/** Kuryerə bəxşiş seçimləri, manat. Birincisi susmaya görədir. */
export const tips = [0, 1, 2, 3];
/** Bəxşiş ən sonda əlavə olunur: ona endirim və bonus keçmir */
export const withTip = (t: Totals, tip: number): Totals => (tip > 0 ? { ...t, tip, total: round(t.total + tip) } : t);
/** Alış-verişə xərclənən məbləğ: bəxşişə bonus verilmir */
export const spentOf = (t: Totals) => round(t.total - (t.tip ?? 0));

/** Bir neçə məkanın ümumi hesabı */
export function sumTotals(list: Totals[]): Totals {
  const add = (of: (t: Totals) => number) => round(list.reduce((n, t) => n + of(t), 0));
  const gifts = new Map<string, number>();
  for (const g of list.flatMap((t) => t.gifts)) gifts.set(g.name, round((gifts.get(g.name) ?? 0) + g.sum));
  return {
    items: add((t) => t.items),
    discount: add((t) => t.discount),
    gifts: [...gifts].map(([name, sum]) => ({ name, sum })),
    delivery: add((t) => t.delivery),
    deliveryBy: list.find((t) => t.deliveryBy)?.deliveryBy,
    surprise: list.find((t) => t.surprise)?.surprise,
    cards: list.flatMap((t) => t.cards ?? []),
    bonus: add((t) => t.bonus ?? 0),
    cashback: add((t) => t.cashback ?? 0),
    total: add((t) => t.total),
    toMin: 0,
    toFree: 0,
  };
}

/* Vaxt: hər şey Bakı saatı ilə (UTC+4, yay vaxtı yoxdur) -------------------- */

const baku = (at: number) => new Date(at + 4 * 3600e3);
const clock = (min: number) => `${String(Math.floor(min / 60) % 24).padStart(2, "0")}:${String(min % 60).padStart(2, "0")}`;
const minutesNow = (at: number) => baku(at).getUTCHours() * 60 + baku(at).getUTCMinutes();

/** Bir sifarişin çatdırılma müddəti, dəqiqə: ən gec hazır olan məkana görə */
export const timeOf = (venues: Venue[]): [number, number] => [Math.max(...venues.map((v) => v.time[0])), Math.max(...venues.map((v) => v.time[1]))];

/** Gəl-al sifarişinin hazır olma müddəti, dəqiqə: çatdırılma müddətinin yarısı yoldur (lib/courier.ts, minutesLeft) */
export const readyOf = (venues: Venue[]) => timeOf(venues).map((n) => Math.ceil(n / 10) * 5) as [number, number];

/** Çatdırılma və ya götürmə üçün yarımsaatlıq aralıqlar: bu gün və sabah. Bir neçə məkan varsa, hamısının işlədiyi vaxt. */
export function slotsOf(venues: Venue[], at: number, ready = timeOf(venues)[1]): { day: string; slots: string[] }[] {
  const open = Math.max(...venues.map((v) => v.hours[0])) * 60, close = Math.min(...venues.map((v) => v.hours[1])) * 60;
  const between = (from: number) => {
    const out: string[] = [];
    for (let t = Math.ceil(from / 30) * 30; t + 30 <= close; t += 30) out.push(`${clock(t)}–${clock(t + 30)}`);
    return out;
  };
  return [
    { day: "Bu gün", slots: between(Math.max(minutesNow(at), open) + ready) },
    { day: "Sabah", slots: between(open + ready) },
  ].filter((d) => d.slots.length);
}

const months = ["yanvar", "fevral", "mart", "aprel", "may", "iyun", "iyul", "avqust", "sentyabr", "oktyabr", "noyabr", "dekabr"];
const dayText = (at: number) => `${baku(at).getUTCDate()} ${months[baku(at).getUTCMonth()]}`;
export const dateText = (at: number) => `${dayText(at)}, ${clock(minutesNow(at))}`;

/* Sifariş ------------------------------------------------------------------ */

/** Xəritədə yer: en, uzunluq */
export type Point = [number, number];
/** Kənardan gələn dəyər yer deyilsə, undefined */
export const pointFrom = (v: unknown): Point | undefined =>
  Array.isArray(v) && v.length === 2 && v.every(Number.isFinite) && Math.abs(v[0]) <= 90 && Math.abs(v[1]) <= 180 ? [v[0], v[1]] : undefined;
/** at: müştərinin xəritədə göstərdiyi yer. user: hesabın nömrəsi, qonağın ünvanında yoxdur. city yoxdursa, Bakı. label yoxdursa, Ev. */
export type Address = { id: string; user?: string; label?: string; city?: string; street: string; flat: string; entrance: string; note: string; at?: Point };
/** Ünvanın adı → ikonu */
const labels: Record<string, string> = { Ev: "home", İş: "work", Digər: "pin" };
export const labelNames = Object.keys(labels);
export const labelOf = (a: Address) => a.label ?? labelNames[0];
export const labelIcon = (a: Address) => labels[labelOf(a)];
export const addressText = (a: Address) => [a.city !== cities[0] && a.city, a.street, a.flat && `mənzil ${a.flat}`, a.entrance && `giriş ${a.entrance}`].filter(Boolean).join(", ");

export const steps = ["qebul", "hazirlanir", "yolda", "catdirildi"] as const;
export type Status = (typeof steps)[number] | "legv";
/** Gəl-al sifarişində "yolda" mərhələsi sifarişin məkanda hazır gözləməsidir */
export const statusText = (status: Status, kind: Kind, pickup = false) =>
  ({ qebul: "Qəbul edildi", hazirlanir: { restoran: "Hazırlanır", magaza: "Yığılır" }[kind], yolda: pickup ? "Hazırdır" : "Kuryer yoldadır", catdirildi: pickup ? "Götürüldü" : "Çatdırıldı", legv: "Ləğv edildi" })[status];

export type Order = {
  no: string;
  user?: string;
  at: number;
  /** Məhsulların alındığı məkanlar. Hamısı bir sifarişdir: bir çatdırılma vaxtı, bir hesab, bir status. */
  venues: string[];
  lines: Line[];
  totals: Totals;
  coupon: string;
  address: string;
  courierNote: string;
  name: string;
  phone: string;
  when: string;
  pay: string;
  /** Yalnız onlayn ödənişdə olur. gozleyir: kartdan hələ pul çıxmayıb, sifariş məkana getmir. */
  paid?: "gozleyir" | "odenilib";
  /** Ünvanın xəritədə yeri */
  to?: Point;
  /** Gəl-al: müştəri özü götürür. Məkanın id-si → seçilmiş filialın yeri. Ünvan boş qalır. */
  pickup?: Record<string, Point>;
  /** Saat seçilməyib, "indi" çatdırılır */
  asap?: boolean;
  /** İndiki mərhələnin başladığı vaxt */
  stepAt?: number;
  /** Yalnız köhnə sifarişlərdə var: rəsmiləşdirmədə daha soruşulmur */
  missing?: string;
  note: string;
  status: Status;
};

export const venuesOf = (o: Order) => o.venues.map((id) => venueOf(id)!);
/** "McDonald's, Xırt toyuq" */
export const namesOf = (o: Order) => venuesOf(o).map((v) => v.name).join(", ");
/** Restoran varsa sifariş "hazırlanır", yalnız mağazadandırsa "yığılır" */
export const kindOf = (o: Order): Kind => (venuesOf(o).some((v) => v.kind === "restoran") ? "restoran" : "magaza");

/** Ödənişi gözlənilən sifariş */
export const unpaid = (o: Order) => o.paid === "gozleyir" && o.status !== "legv";
/** Sifarişin müştəriyə görünən halı */
export const stateText = (o: Order) => (unpaid(o) ? "Ödəniş gözlənilir" : statusText(o.status, kindOf(o), !!o.pickup));

/** "Sabah, 10:00–10:30" → "31 dekabr, 10:00–10:30": sifarişə sonrakı günlərdə də baxılır. "İndi, …" olduğu kimi qalır. */
export const whenText = (o: Pick<Order, "at" | "when">) =>
  o.when?.replace(/^(Bu gün|Sabah)(?=, )/, (day) => dayText(o.at + (day === "Sabah" ? 24 * 3600e3 : 0)));

export const detailOf = (l: Line) => choicesOf(l.item, l.choices).map((c) => c.name).join(", ");
export const sumOf = (l: Line) => (l.gift ? 0 : round(unitPrice(l.item, l.choices) * l.qty));
/** Hədiyyə sətrinin izahı */
export const giftText = (l: Line) => `Lomiozio hədiyyəsi, ${l.qty} kq`;

/** "050 123 45 67", "+994501234567" → "+994 50 123 45 67". Yanlışdırsa null. */
export function phoneOf(value: string): string | null {
  const m = value.replace(/\D/g, "").match(/^(?:994|0)?([1-9]\d)(\d{3})(\d{2})(\d{2})$/);
  return m && `+994 ${m.slice(1).join(" ")}`;
}
