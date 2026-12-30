import { addUser, currentUser, useAccount, type User } from "./accountStore";
import type { Item } from "./catalog";
import { BAKU, dueStep, pointOf } from "./courier";
import { cities } from "./data";
import { countOrder, returnCards, spendCards } from "./heroStore";
import { cropOf, crops, type Crop } from "./lomiozio";
import { addBonus, orderDelivered, returnGift, spendBonus, takeGift } from "./lomiozioStore";
import { MAX_NOTE, MAX_QTY, addressText, bought, choicesValid, couponOf, giftKey, labelNames, lineKey, linesOf, pointFrom, spentOf, steps, unpaid, venueIdOf, type Address, type Line, type Order } from "./order";
import { money } from "./format";
import { WELCOME, notify } from "./noticeStore";
import { notifyOrder } from "./orderNotices";
import { list, persist, str, whole } from "./persist";
import { venueOf } from "./venues";

/** Server hələ yoxdur: səbət, ünvan və sifarişlər bu brauzerdə saxlanır, sifariş heç yerə göndərilmir. */
type State = {
  lines: Line[];
  /** Səbətdə işarəsi götürülmüş məkanlar: növbəti sifarişə daxil olmur, səbətdə qalır */
  skip: string[];
  /** Bu brauzerdəki bütün hesabların ünvan və sifarişləri. Səhifələr useCart ilə yalnız öz hesabını görür. */
  addresses: Address[];
  /** Seçilmiş ünvanın id-si */
  address: string;
  coupon: string;
  /** Səbətdə "Bonusdan istifadə et" işarələnib */
  payBonus: boolean;
  /** Səbətdə Samurayın endirimi seçilib */
  samuray: boolean;
  orders: Order[];
};

const isItem = (v: any): v is Item =>
  v && typeof v.id === "string" && typeof v.name === "string" && typeof v.image === "string" && typeof v.section === "string"
  && Number.isFinite(v.price) && (v.base === undefined || Number.isFinite(v.base)) && (v.groups === undefined || (Array.isArray(v.groups) && v.groups.every((g: any) => Array.isArray(g?.choices))));

const linesFrom = (value: unknown): Line[] => {
  const seen = new Set<string>();
  return list(value).flatMap(({ item, choices, qty, note: saved, gift: free }) => {
    if (!isItem(item) || !venueOf(venueIdOf(item)) || !Array.isArray(choices) || !choicesValid(item, choices) || !Number.isInteger(qty) || qty < 1) return [];
    const note = str(saved).slice(0, MAX_NOTE) || undefined;
    const gift = free === true;
    if (gift && !cropOf(item.id)) return [];
    const key = gift ? giftKey(item.id) : lineKey(item.id, choices, note);
    if (seen.has(key)) return [];
    seen.add(key);
    return [{ key, item, choices, qty: Math.min(MAX_QTY, qty), ...(note && { note }), ...(gift && { gift }) }];
  });
};
/** Filialın yeri korlanıbsa, mərkəzə ən yaxını götürülür */
const pickupFrom = (v: any, ids: string[]): Order["pickup"] =>
  v && typeof v === "object" ? Object.fromEntries(ids.map((id) => [id, pointFrom(v[id]) ?? pointOf(venueOf(id)!, BAKU)])) : undefined;
/** Səbətdən çıxan hədiyyələr Lomiozio-ya qayıdır */
const giveBack = (lines: Line[]) => {
  for (const l of lines) {
    const crop = l.gift && cropOf(l.item.id);
    if (crop) returnGift(crop, l.qty);
  }
};

const { get, set, use } = persist<State>(
  "ozio-sebet",
  { lines: [], skip: [], addresses: [], address: "", coupon: "", payBonus: false, samuray: false, orders: [] },
  (saved) => {
    const addresses = list(saved.addresses).filter((a) => a.id && a.street).map((a) => ({ id: str(a.id), user: str(a.user) || undefined, label: labelNames.find((l) => l === a.label), city: cities.find((c) => c === a.city), street: str(a.street), flat: str(a.flat), entrance: str(a.entrance), note: str(a.note), at: pointFrom(a.at) }));
    return {
      lines: linesFrom(saved.lines),
      skip: Array.isArray(saved.skip) ? saved.skip.filter((id) => typeof id === "string" && venueOf(id)) : [],
      addresses,
      address: addresses.some((a) => a.id === saved.address) ? saved.address : (addresses[0]?.id ?? ""),
      coupon: couponOf(str(saved.coupon))?.code ?? "",
      payBonus: saved.payBonus === true,
      samuray: saved.samuray === true,
      orders: list(saved.orders)
        // Əvvəllər hər məkan ayrıca sifariş idi və venue sahəsində saxlanırdı
        .map(({ venue, ...o }): Record<string, any> => ({ ...o, venues: (Array.isArray(o.venues) ? o.venues : [venue]).filter((id: unknown) => venueOf(str(id))) }))
        .filter((o) => str(o.no) && o.venues.length && [...steps, "legv"].includes(o.status) && Array.isArray(o.totals?.gifts))
        .map((o) => ({ ...o, user: str(o.user) || undefined, lines: linesFrom(o.lines), to: pointFrom(o.to), pickup: pickupFrom(o.pickup, o.venues), asap: o.asap === true, stepAt: whole(o.stepAt) || undefined, paid: o.paid === "gozleyir" || o.paid === "odenilib" ? o.paid : undefined }) as Order),
    };
  },
);

/** Səbət hamı üçündür, sifarişlər yalnız daxil olmuş hesabındır. Qonaq öz sahibsiz ünvanını görür, girişdən sonra o, hesaba keçir. */
export function useCart() {
  const s = use();
  const { ready, user } = useAccount();
  const mine = (x: { user?: string }) => !!user && x.user === user.phone;
  const addresses = s.addresses.filter((a) => a.user === user?.phone);
  return {
    ...s,
    ready: s.ready && ready,
    user,
    addresses,
    address: addresses.some((a) => a.id === s.address) ? s.address : (addresses[0]?.id ?? ""),
    orders: s.orders.filter(mine),
  };
}

/* Səbət -------------------------------------------------------------------- */

/** Səbətdə belə sətir varsa, sayı artır. Məhsul əlavə olunan məkan yenidən sifarişə daxil edilir. */
function put(line: Line) {
  const { lines, skip } = get();
  const old = lines.find((l) => l.key === line.key);
  set({ skip: skip.filter((id) => id !== venueIdOf(line.item)), lines: old ? lines.map((l) => (l === old ? { ...l, item: line.item, qty: Math.min(MAX_QTY, l.qty + line.qty) } : l)) : [...lines, { ...line, qty: Math.min(MAX_QTY, line.qty) }] });
}
export const addLine = (item: Item, choices: string[] = [], qty = 1, note?: string) =>
  put({ key: lineKey(item.id, choices, note), item, choices, qty, ...(note && { note }) });
/** Lomiozio-da gözləyən hədiyyəni səbətə atır. Məhsul tapılmasa və ya şəbəkə olmasa false: hədiyyə Lomiozio-da qalır. */
export async function claimGift(crop: Crop) {
  const id = crops[crop].item, item = (await fetchItems([id]))?.get(id);
  if (!item || item.out) return false;
  const qty = takeGift(crop);
  if (qty) put({ key: giftKey(id), item, choices: [], qty, gift: true });
  return true;
}
/** qty 0 olanda sətir silinir. Hədiyyənin sayı dəyişmir, onu yalnız silmək olar. */
export const setQty = (key: string, qty: number) => {
  const { lines } = get(), line = lines.find((l) => l.key === key);
  if (!line || (line.gift && qty > 0)) return;
  set({ lines: qty > 0 ? lines.map((l) => (l === line ? { ...l, qty: Math.min(MAX_QTY, qty) } : l)) : lines.filter((l) => l !== line) });
  if (qty <= 0) giveBack([line]);
};
export const clearVenue = (venue: string) => {
  const mine = linesOf(venue, get().lines);
  set({ lines: get().lines.filter((l) => !mine.includes(l)), skip: get().skip.filter((id) => id !== venue) });
  giveBack(mine);
};
export const includeVenue = (venue: string, on: boolean) => {
  const skip = get().skip.filter((id) => id !== venue);
  set({ skip: on ? skip : [...skip, venue] });
};
export const pickCoupon = (coupon: string) => set({ coupon });
export const setPayBonus = (payBonus: boolean) => set({ payBonus });
export const setSamuray = (samuray: boolean) => set({ samuray });

/** Məhsulların kataloqdakı indiki halı. Şəbəkə yoxdursa null. */
export async function fetchItems(asked: string[]): Promise<Map<string, Item> | null> {
  const ids = [...new Set(asked)];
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
  const items = asked.length ? await fetchItems(asked.map((l) => l.item.id)) : null;
  if (!items) return [];
  const known = new Set(asked.map((l) => l.key));
  const gone: string[] = [], lost: Line[] = [];
  // Cavab gələnə qədər səbət dəyişə bilər: indiki sətirlərdən gedirik
  const lines = get().lines.flatMap((l) => {
    const next = known.has(l.key) ? fresh(l, items) : l;
    if (!next) {
      gone.push(l.item.name);
      lost.push(l);
    }
    return next ? [next] : [];
  });
  set({ lines });
  giveBack(lost);
  return gone;
}

/* Hesab və ünvan ------------------------------------------------------------ */

/** Yeni hesab. Hesablardan əvvəl bu brauzerdə verilmiş sifariş və ünvanlar ilk hesaba keçir. */
export function signUp(user: User, street: string) {
  addUser(user);
  const own = <T extends { user?: string }>(x: T): T => (x.user ? x : { ...x, user: user.phone });
  const { addresses, orders } = get();
  set({ addresses: addresses.map(own), orders: orders.map(own) });
  // Qonaq kimi yazdığı ünvandırsa, ikinci dəfə əlavə olunmur
  const same = addresses.find((a) => !a.user && a.street === street);
  if (same) pickAddress(same.id);
  else saveAddress({ street, flat: "", entrance: "", note: "" });
  const gift = couponOf("SALAM20");
  if (gift && !orders.length) notify({ id: WELCOME, icon: "percent", title: `Xoş gəldiniz, ${user.name}!`, text: `${gift.name}. Minimum məbləğ ${money(gift.min)}. ${gift.code} kuponunu Kuponlarım səhifəsində tətbiq edin.`, href: "/kuponlar", quiet: true });
}

export function saveAddress(a: Omit<Address, "id" | "user"> & { id?: string }) {
  const { addresses } = get();
  const next = { ...a, user: currentUser()?.phone, id: a.id ?? `u${Date.now().toString(36)}` };
  set({ addresses: a.id ? addresses.map((x) => (x.id === a.id ? next : x)) : [...addresses, next], address: next.id });
}
export const pickAddress = (address: string) => set({ address });

/** Girişdən sonra çağırılır: qonaq kimi yazılan ünvan hesaba keçir və seçilir. Hesabda eynisi varsa, o seçilir. */
export function keepGuestAddress() {
  const user = currentUser()?.phone;
  const { addresses, address } = get();
  const guests = addresses.filter((a) => !a.user);
  if (!user || !guests.length) return;
  const known = (g: Address) => addresses.find((a) => a.user === user && addressText(a) === addressText(g));
  const chosen = guests.find((a) => a.id === address) ?? guests[0];
  set({ addresses: addresses.flatMap((a) => (a.user ? [a] : known(a) ? [] : [{ ...a, user }])), address: (known(chosen) ?? chosen).id });
}

/* Sifariş ------------------------------------------------------------------ */

const nextNo = (old: Order[]) => `OZ-${Math.max(1000, ...old.map((o) => Number(o.no.replace(/\D/g, "")) || 0)) + 1}`;

/** Bir ödəniş bir sifarişdir, məhsullar bir neçə məkandan olsa da. Nömrəsini qaytarır. Giriş edilməyibsə, sifariş yaranmır. */
export function placeOrder(order: Omit<Order, "no" | "user" | "at" | "status" | "stepAt">) {
  const user = currentUser()?.phone;
  if (!user) return;
  const s = get();
  const at = Date.now();
  const made: Order = { ...order, no: nextNo(s.orders), user, at, status: "qebul", stepAt: at };
  set({
    orders: [made, ...s.orders],
    lines: s.lines.filter((l) => !order.venues.includes(venueIdOf(l.item))),
    coupon: order.coupon ? "" : s.coupon,
    payBonus: false,
    samuray: false,
  });
  spendBonus(order.totals.bonus ?? 0);
  spendCards(order.totals.cards ?? []);
  notifyOrder(made);
  return made.no;
}

const changeUnpaid = (no: string, change: Partial<Order>) => {
  const { orders } = get();
  const old = orders.find((o) => o.no === no);
  if (!old || !unpaid(old)) return;
  const next: Order = { ...old, ...change, stepAt: Date.now() };
  set({ orders: orders.map((o) => (o === old ? next : o)) });
  notifyOrder(next);
};

/** Bank ödənişi təsdiqləyəndə çağırılır. Real qoşulmada təsdiq serverə bankdan gəlməlidir, brauzerə etibar etmək olmaz. */
export const markPaid = (no: string) => changeUnpaid(no, { paid: "odenilib" });
/** Onlayn ödənişdən imtina: sifariş qapıda ödənilir */
export const payAtDoor = (no: string, pay: string) => changeUnpaid(no, { paid: undefined, pay });

/** Yalnız çatdırılan sifariş qəhrəmanlara sayılır və Lomiozio üçün bonus verir. Ləğv olunan sifarişdə işlənmiş bonus, kartlar və Lomiozio hədiyyəsi geri qayıdır. */
export function setStatus(no: string, status: Order["status"], at = Date.now()) {
  const { orders } = get();
  const old = orders.find((o) => o.no === no);
  if (!old || old.status === status) return;
  // Ödənilməmiş sifariş hazırlanmır, onu yalnız ləğv etmək olar
  if (unpaid(old) && status !== "legv") return;
  const next: Order = { ...old, status, stepAt: at };
  set({ orders: orders.map((o) => (o === old ? next : o)) });
  notifyOrder(next);
  if (status === "legv") {
    addBonus(old.totals.bonus ?? 0);
    returnCards(old.totals.cards ?? []);
    giveBack(old.lines);
  }
  if (status !== "catdirildi") return;
  countOrder(old.venues, at, old);
  orderDelivered(spentOf(old.totals));
  addBonus(old.totals.cashback ?? 0);
}

/** Nümunə rejimi: vaxtı çatıbsa, sifarişi növbəti mərhələyə keçirir */
export function runDemo(no: string) {
  const o = get().orders.find((x) => x.no === no);
  const due = o && dueStep(o, Date.now());
  if (due) setStatus(no, due.status, due.at);
}

/** Sifarişi indiki qiymətlərlə səbətə qaytarır, Lomiozio hədiyyəsi təkrarlanmır. Artıq satılmayan məhsulların adını qaytarır. */
export async function repeatOrder(order: Order): Promise<string[]> {
  const lines = bought(order.lines), items = await fetchItems(lines.map((l) => l.item.id));
  const gone: string[] = [];
  for (const l of lines) {
    const next = items ? fresh(l, items) : l;
    if (next) addLine(next.item, next.choices, next.qty, next.note);
    else gone.push(l.item.name);
  }
  return gone;
}
