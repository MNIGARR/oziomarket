import type { Item } from "./catalog";
import { addOrders } from "./heroStore";
import { orderDelivered, refundBonus, spendBonus } from "./lomiozioStore";
import { MAX_QTY, choicesValid, couponOf, lineKey, linesOf, steps, unpaid, venueIdOf, type Address, type Line, type Order } from "./order";
import { list, persist, str } from "./persist";
import { venueOf } from "./venues";

/** Server hələ yoxdur: səbət, ünvan və sifarişlər bu brauzerdə saxlanır, sifariş heç yerə göndərilmir. */
type State = {
  lines: Line[];
  /** Səbətdə işarəsi götürülmüş məkanlar: növbəti sifarişə daxil olmur, səbətdə qalır */
  skip: string[];
  addresses: Address[];
  /** Seçilmiş ünvanın id-si */
  address: string;
  name: string;
  phone: string;
  coupon: string;
  /** Səbətdə "Bonusdan istifadə et" işarələnib */
  payBonus: boolean;
  orders: Order[];
};

const isItem = (v: any): v is Item =>
  v && typeof v.id === "string" && typeof v.name === "string" && typeof v.image === "string" && typeof v.section === "string"
  && Number.isFinite(v.price) && (v.groups === undefined || (Array.isArray(v.groups) && v.groups.every((g: any) => Array.isArray(g?.choices))));

const linesFrom = (value: unknown): Line[] => {
  const seen = new Set<string>();
  return list(value).flatMap(({ item, choices, qty }) => {
    if (!isItem(item) || !venueOf(venueIdOf(item)) || !Array.isArray(choices) || !choicesValid(item, choices) || !Number.isInteger(qty) || qty < 1) return [];
    const key = lineKey(item.id, choices);
    if (seen.has(key)) return [];
    seen.add(key);
    return [{ key, item, choices, qty: Math.min(MAX_QTY, qty) }];
  });
};

const { get, set, use } = persist<State>(
  "ozio-sebet",
  { lines: [], skip: [], addresses: [], address: "", name: "", phone: "", coupon: "", payBonus: false, orders: [] },
  (saved) => {
    const addresses = list(saved.addresses).filter((a) => a.id && a.street).map((a) => ({ id: str(a.id), street: str(a.street), flat: str(a.flat), entrance: str(a.entrance), note: str(a.note) }));
    return {
      lines: linesFrom(saved.lines),
      skip: Array.isArray(saved.skip) ? saved.skip.filter((id) => typeof id === "string" && venueOf(id)) : [],
      addresses,
      address: addresses.some((a) => a.id === saved.address) ? saved.address : (addresses[0]?.id ?? ""),
      name: str(saved.name),
      phone: str(saved.phone),
      coupon: couponOf(str(saved.coupon))?.code ?? "",
      payBonus: saved.payBonus === true,
      orders: list(saved.orders)
        .filter((o) => str(o.no) && venueOf(o.venue) && [...steps, "legv"].includes(o.status) && Array.isArray(o.totals?.gifts))
        .map((o) => ({ ...o, lines: linesFrom(o.lines), paid: o.paid === "gozleyir" || o.paid === "odenilib" ? o.paid : undefined })),
    };
  },
);

export const useCart = use;

/* Səbət -------------------------------------------------------------------- */

/** Məhsul əlavə olunan məkan yenidən sifarişə daxil edilir */
export function addLine(item: Item, choices: string[] = [], qty = 1) {
  const { lines, skip } = get();
  const key = lineKey(item.id, choices);
  const old = lines.find((l) => l.key === key);
  set({ skip: skip.filter((id) => id !== venueIdOf(item)), lines: old ? lines.map((l) => (l === old ? { ...l, item, qty: Math.min(MAX_QTY, l.qty + qty) } : l)) : [...lines, { key, item, choices, qty: Math.min(MAX_QTY, qty) }] });
}
/** qty 0 olanda sətir silinir */
export const setQty = (key: string, qty: number) =>
  set({ lines: get().lines.flatMap((l) => (l.key !== key ? [l] : qty > 0 ? [{ ...l, qty: Math.min(MAX_QTY, qty) }] : [])) });
export const clearVenue = (venue: string) => {
  const mine = linesOf(venue, get().lines);
  set({ lines: get().lines.filter((l) => !mine.includes(l)), skip: get().skip.filter((id) => id !== venue) });
};
export const includeVenue = (venue: string, on: boolean) => {
  const skip = get().skip.filter((id) => id !== venue);
  set({ skip: on ? skip : [...skip, venue] });
};
export const pickCoupon = (coupon: string) => set({ coupon });
export const setPayBonus = (payBonus: boolean) => set({ payBonus });

/** Məhsulların kataloqdakı indiki halı. Şəbəkə yoxdursa null. */
async function fetchItems(lines: Line[]): Promise<Map<string, Item> | null> {
  const ids = [...new Set(lines.map((l) => l.item.id))];
  try {
    const res = await fetch(`/api/mehsullar?id=${ids.map(encodeURIComponent).join(",")}`);
    if (!res.ok) return null;
    return new Map(((await res.json()) as Item[]).map((p) => [p.id, p]));
  } catch {
    return null;
  }
}
/** Sətrin təzə halı. Məhsul satılmırsa, bitibsə və ya seçimi dəyişibsə null. */
const fresh = (l: Line, items: Map<string, Item>): Line | null => {
  const item = items.get(l.item.id);
  return item && !item.out && choicesValid(item, l.choices) ? { ...l, item } : null;
};

/** Səbətdəki qiymətləri təzələyir, artıq satılmayanları çıxarır və onların adını qaytarır */
export async function refreshCart(): Promise<string[]> {
  const asked = get().lines;
  const items = asked.length ? await fetchItems(asked) : null;
  if (!items) return [];
  const known = new Set(asked.map((l) => l.key));
  const gone: string[] = [];
  // Cavab gələnə qədər səbət dəyişə bilər: indiki sətirlərdən gedirik
  const lines = get().lines.flatMap((l) => {
    const next = known.has(l.key) ? fresh(l, items) : l;
    if (!next) gone.push(l.item.name);
    return next ? [next] : [];
  });
  set({ lines });
  return gone;
}

/* Ünvan və əlaqə ----------------------------------------------------------- */

export function saveAddress(a: Omit<Address, "id"> & { id?: string }) {
  const { addresses } = get();
  const next = { ...a, id: a.id ?? `u${Date.now().toString(36)}` };
  set({ addresses: a.id ? addresses.map((x) => (x.id === a.id ? next : x)) : [...addresses, next], address: next.id });
}
export const pickAddress = (address: string) => set({ address });

/* Sifariş ------------------------------------------------------------------ */

const nextNo = (old: Order[]) => `OZ-${Math.max(1000, ...old.map((o) => Number(o.no.replace(/\D/g, "")) || 0)) + 1}`;

/** Bir ödənişdə hər məkan üçün ayrıca sifariş yaranır, çünki hər birinin öz kuryeri və statusu var. Nömrələri qaytarır. */
export function placeOrders(list: Omit<Order, "no" | "at" | "status">[]) {
  const s = get();
  const at = Date.now();
  let orders = s.orders;
  const made = list.map((order): Order => {
    const next: Order = { ...order, no: nextNo(orders), at, status: "qebul" };
    orders = [next, ...orders];
    return next;
  });
  set({
    orders,
    lines: s.lines.filter((l) => !list.some((o) => o.venue === venueIdOf(l.item))),
    coupon: list.some((o) => o.coupon) ? "" : s.coupon,
    payBonus: false,
    name: list[0]?.name ?? s.name,
    phone: list[0]?.phone ?? s.phone,
  });
  spendBonus(made.reduce((n, o) => n + (o.totals.bonus ?? 0), 0));
  return made.map((o) => o.no);
}

const changeUnpaid = (nos: string[], next: Partial<Order>) =>
  set({ orders: get().orders.map((o) => (nos.includes(o.no) && unpaid(o) ? { ...o, ...next } : o)) });

/** Bank ödənişi təsdiqləyəndə çağırılır. Real qoşulmada təsdiq serverə bankdan gəlməlidir, brauzerə etibar etmək olmaz. */
export const markPaid = (nos: string[]) => changeUnpaid(nos, { paid: "odenilib" });
/** Onlayn ödənişdən imtina: sifariş qapıda ödənilir */
export const payAtDoor = (nos: string[], pay: string) => changeUnpaid(nos, { paid: undefined, pay });

/** Yalnız çatdırılan sifariş qəhrəman sandığına sayılır və Lomiozio üçün bonus verir. Ləğv olunan sifarişdə işlənmiş bonus geri qayıdır. */
export function setStatus(no: string, status: Order["status"]) {
  const { orders } = get();
  const old = orders.find((o) => o.no === no);
  if (!old || old.status === status) return;
  // Ödənilməmiş sifariş hazırlanmır, onu yalnız ləğv etmək olar
  if (unpaid(old) && status !== "legv") return;
  set({ orders: orders.map((o) => (o === old ? { ...o, status } : o)) });
  if (status === "legv") refundBonus(old.totals.bonus ?? 0);
  if (status !== "catdirildi") return;
  addOrders(1);
  orderDelivered(old.totals.total);
}

/** Sifarişi indiki qiymətlərlə səbətə qaytarır. Artıq satılmayan məhsulların adını qaytarır. */
export async function repeatOrder(order: Order): Promise<string[]> {
  const items = await fetchItems(order.lines);
  const gone: string[] = [];
  for (const l of order.lines) {
    const next = items ? fresh(l, items) : l;
    if (next) addLine(next.item, next.choices, next.qty);
    else gone.push(l.item.name);
  }
  return gone;
}
