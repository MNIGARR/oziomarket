import type { Item } from "./catalog";
import { fold, isOpen, matches } from "./format";
import { tags, type Kind, type Venue } from "./venues";

/* Sevimlilər səhifəsinin axtarışı, filtri və sıralaması */

/** Bir sevimli: məkan və ya məhsul (onda venue məhsulun satıldığı məkandır). sale: endirim, faizlə. cats: məkanın növləri, məhsulun menyu bölməsi */
export type Fav = { kind: Kind | "mehsul"; id: string; name: string; venue: Venue; item?: Item; sale: number; cats: string[]; text: string };

const tagName = (id: string) => tags.find((t) => t.id === id)?.name ?? id;

export const favOfVenue = (venue: Venue, sale = 0): Fav => {
  const cats = venue.tags.map(tagName);
  return { kind: venue.kind, id: venue.id, name: venue.name, venue, sale, cats, text: [venue.name, venue.text, ...cats].join(" ") };
};
export const favOfItem = (item: Item, venue: Venue): Fav => ({
  kind: "mehsul", id: item.id, name: item.name, venue, item, cats: [item.section],
  sale: item.was && !item.out ? (1 - item.price / item.was) * 100 : 0,
  text: [item.name, item.text, item.section, venue.name].join(" "),
});

export const tabs = [
  { id: "", name: "Hamısı", icon: "heartfill" },
  { id: "mehsul", name: "Məhsullar", icon: "bag" },
  { id: "restoran", name: "Restoranlar", icon: "fork" },
  { id: "magaza", name: "Mağazalar", icon: "basket" },
] as const;
export type Tab = (typeof tabs)[number]["id"];

/** from, to: qiymət həddi, xanada yazıldığı kimi */
export type FavTune = { tab: Tab; query: string; sort: string; venues: string[]; cats: string[]; open: boolean; sale: boolean; stock: boolean; from: string; to: string };
export const noFilters = { venues: [] as string[], cats: [] as string[], open: false, sale: false, stock: false, from: "", to: "" };
export const noFavTune: FavTune = { tab: "", query: "", sort: "yeni", ...noFilters };

/** only: yalnız məhsula və ya yalnız məkana aid sıralama. O biri növdə mənası yoxdur, sırası dəyişmir. */
export const favSorts: Record<string, { name: string; only?: "item" | "venue"; by: (a: Fav, b: Fav) => number }> = {
  yeni: { name: "Son əlavə olunan", by: () => 0 },
  ad: { name: "Ada görə, A–Z", by: (a, b) => a.name.localeCompare(b.name, "az") },
  ucuz: { name: "Əvvəlcə ucuz", only: "item", by: (a, b) => a.item!.price - b.item!.price },
  baha: { name: "Əvvəlcə bahalı", only: "item", by: (a, b) => b.item!.price - a.item!.price },
  endirim: { name: "Ən çox endirim", by: (a, b) => b.sale - a.sale },
  reytinq: { name: "Reytinqi yüksək", only: "venue", by: (a, b) => b.venue.rate - a.venue.rate },
  vaxt: { name: "Ən tez çatan", only: "venue", by: (a, b) => a.venue.time[0] - b.venue.time[0] },
};
/** Seçilmiş növdə işləyən sıralamalar */
export const sortsFor = (tab: Tab) => Object.entries(favSorts).filter(([, s]) => !tab || !s.only || s.only === (tab === "mehsul" ? "item" : "venue"));

/** Siyahıda artıq olmayan seçimləri atır: son restoran çıxarılanda boş səhifə və görünməyən filtr qalmasın */
export function settle(t: FavTune, favs: Fav[]): FavTune {
  const tab = favs.some((f) => f.kind === t.tab) ? t.tab : "";
  const inTab = favs.filter((f) => !tab || f.kind === tab);
  const goods = inTab.some((f) => f.item);
  return {
    ...t,
    tab,
    sort: sortsFor(tab).some(([id]) => id === t.sort) ? t.sort : "yeni",
    venues: t.venues.filter((id) => inTab.some((f) => f.venue.id === id)),
    cats: t.cats.filter((name) => inTab.some((f) => f.cats.includes(name))),
    ...(!goods && { stock: false, from: "", to: "" }),
  };
}

/** Hər söz ayrıca axtarılır: "papa pizza" → Papa Johns-dakı pizzalar */
function found(text: string, query: string) {
  if (!query.trim()) return true;
  const words = fold(query).split(/[^a-z0-9]+/).filter(Boolean);
  return words.length > 0 && words.every((w) => matches(text, w));
}

/** skip: bu seçim nəzərə alınmır. Seçimin yanındakı say onu basanda nə qədər nəticə çıxacağını göstərir. */
export const fits = (f: Fav, t: FavTune, now: number, skip?: "tab" | "venues" | "cats") =>
  (skip === "tab" || !t.tab || f.kind === t.tab) &&
  (skip === "venues" || !t.venues.length || t.venues.includes(f.venue.id)) &&
  (skip === "cats" || !t.cats.length || f.cats.some((c) => t.cats.includes(c))) &&
  (!t.open || !now || isOpen(f.venue, now)) &&
  (!t.sale || f.sale > 0) &&
  (!t.stock || !f.item?.out) &&
  // Qiymət yalnız məhsulda var: hədd yazılanda məkanlar gizlənir
  (!t.from || (!!f.item && f.item.price >= Number(t.from))) &&
  (!t.to || (!!f.item && f.item.price <= Number(t.to))) &&
  found(f.text, t.query);

export function siftFavs(favs: Fav[], t: FavTune, now: number) {
  const { by, only } = favSorts[t.sort];
  const inName = (f: Fav) => Number(!!t.query.trim() && found(f.name, t.query));
  const pick = (kind: Fav["kind"]) => {
    const list = favs.filter((f) => f.kind === kind && fits(f, t, now));
    if (only && only !== (kind === "mehsul" ? "item" : "venue")) return list;
    // Sıra seçilməyibsə, axtarışda əvvəl adı uyğun gələnlər
    return list.sort(t.sort === "yeni" ? (a, b) => inName(b) - inName(a) : by);
  };
  return { items: pick("mehsul"), restaurants: pick("restoran"), shops: pick("magaza") };
}
