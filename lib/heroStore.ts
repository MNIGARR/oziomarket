import type { Order } from "./order";
import { cardOf, matchMinis, miniById } from "./miniHeroes";
import { DEMO, heroOf, heroes, progressOf, type Collection } from "./heroes";
import { BONUS_RATE } from "./lomiozio";
import { addBonus } from "./lomiozioStore";
import { notify } from "./noticeStore";
import { list, persist, str, whole } from "./persist";
import { venueOf } from "./venues";

/**
 * Server hələ yoxdur: kolleksiya bu brauzerdə saxlanır.
 * Real istifadədə şərt və endirim serverdə hesablanmalıdır, çünki brauzerdəki məlumatı müştəri dəyişə bilər.
 */
type Chest = { mini: string[]; rare?: string };
type State = Collection & { owned: string[]; pending: Chest[]; /** Kolleksiya hansı nümunə halından başlayıb */ start: string; /** Kiçik qəhrəmanların endirim kartları verilib */ perks: boolean };
export const RARE_RATE = .1;
const featured = new Set(["pizza", "burger", "hotdog", "donut", "dondurma", "fri", "cola", "strawberry", "avocado", "coffee", "cheese", "eggy", "milkman"]);
/** Nümunə rejimində başlanğıc hal: yalnız Samuray açıqdır, qalan kartlar kilidlidir. Köhnə kolleksiya bir dəfə bununla əvəz olunur, "Kolleksiyanı sıfırla" da bura qaytarır. */
const START = DEMO ? "samuray-endirim" : "";
const EMPTY: State = { log: [], from: DEMO ? { samuray: 1 } : {}, cards: DEMO ? ["samuray"] : [], owned: [], pending: [], start: START, perks: true };
/** Nümunə rejimində Samuray xərclənmir: test üçün istənilən qədər aktiv və deaktiv edilir */
const keepSamurai = (cards: string[]) => (DEMO && !cards.includes("samuray") ? [...cards, "samuray"] : cards);
function validMinis(value: unknown): string[] {
  return Array.isArray(value) ? value.filter(id => miniById.has(id)) : [];
}
const { get, set, use } = persist<State>("ozio-qehremanlar", EMPTY, (saved) => {
  // Samurayın endirimi olmayan əvvəlki nümunə halı: yığılanlar qalır, kart əlavə olunur
  if (START && saved.start === "samuray") saved = { ...saved, start: START, cards: [...(Array.isArray(saved.cards) ? saved.cards : []), "samuray"] };
  if (START && saved.start !== START) return EMPTY;
  const collection: Collection = {
    log: list(saved.log).map(e => ({ no: str(e.no), at: whole(e.at), venues: (Array.isArray(e.venues) ? e.venues : [e.venue]).filter((id: unknown) => venueOf(str(id))) })),
    from: Object.fromEntries(heroes.map(h => [h.id, whole(saved.from?.[h.id])])),
    cards: Array.isArray(saved.cards) ? saved.cards.filter(id => cardOf(id)) : [],
  };
  // Preserve unopened chests earned before the small collections were added.
  const pending = Array.isArray(saved.pending)
    ? list(saved.pending).map(c => ({ mini: validMinis(c.mini), rare: heroOf(c.rare)?.id })).filter(c => c.rare || c.mini.length)
    : heroes.filter(h => progressOf(h, collection, Date.now()).next).map(h => ({ rare: h.id, mini: [] }));
  if (collection.from.samuray) collection.cards = keepSamurai(collection.cards);
  const owned = validMinis(saved.owned);
  // Endirimdən əvvəl qazanılmış kiçik qəhrəmanlar da bir dəfə işləyir
  if (!saved.perks) collection.cards = [...new Set([...collection.cards, ...owned])];
  return { ...collection, owned, pending, start: START, perks: true };
});

export const useCollection = use;

export function openChest() {
  const mine = get();
  const [chest, ...pending] = mine.pending;
  if (!chest) return;
  const rare = chest.rare && !mine.from[chest.rare] ? heroOf(chest.rare) : undefined;
  const small = chest.mini.flatMap(id => miniById.get(id) ?? []);
  const fresh = small.filter(m => !mine.owned.includes(m.id));
  const reward = rare ?? fresh.find(m => featured.has(m.id)) ?? fresh.at(-1) ?? small.at(-1);
  set({
    pending,
    owned: [...new Set([...mine.owned, ...chest.mini])],
    from: rare ? { ...mine.from, [rare.id]: Math.max(1, mine.log.length) } : mine.from,
    // Təkrar çıxan kiçik qəhrəmanın endirimi yenidən işləyir
    cards: [...mine.cards, ...chest.mini.filter(id => !mine.cards.includes(id)), ...(rare && !rare.bonus ? [rare.id] : [])],
  });
  if (rare?.bonus) addBonus(rare.bonus * BONUS_RATE);
  if (reward) return { reward, extra: fresh.filter(m => m !== reward), duplicate: !rare && !fresh.length };
}

/** Sifarişdə işlənən kartlar (lib/cartStore.ts). Sifariş ləğv olunanda geri qaytarılır. */
export function spendCards(ids: string[]) {
  const cards = [...get().cards];
  for (const id of ids) {
    const i = cards.indexOf(id);
    if (i >= 0) cards.splice(i, 1);
  }
  set({ cards: ids.includes("samuray") ? keepSamurai(cards) : cards });
}
export const returnCards = (ids: string[]) => set({ cards: [...get().cards, ...ids.filter((id) => cardOf(id) && !(DEMO && id === "samuray"))] });

/** Sifariş çatdırılanda çağırılır (lib/cartStore.ts), bir də nümunə düymələrindən */
export function countOrder(venues: string[], at = Date.now(), order?: Order) {
  const old = get();
  if (order && old.log.some(e => e.no === order.no)) return;
  const log = [...old.log, { at, venues, no: order?.no }];
  const mini = matchMinis(venues, log.length, order);
  if (!mini.length) mini.push("hero");
  // One roll per delivery. Reopening the page cannot reroll a reward.
  const eligible = heroes.filter(h => !old.pending.some(c => c.rare === h.id) &&
    progressOf(h, { ...old, log }, at).next);
  const rare = eligible.length && Math.random() < RARE_RATE
    ? eligible[Math.floor(Math.random() * eligible.length)].id : undefined;
  set({ log, pending: [...old.pending, { mini, rare }] });
  notify({ id: `qehreman-${log.length}`, icon: "star", title: "Sirli sandıq hazırdır!", text: "Sandığı açın və qəhrəmanlarınızı kəşf edin.", href: "/qehremanlar" });
}
export const resetHeroes = () => set(EMPTY);
