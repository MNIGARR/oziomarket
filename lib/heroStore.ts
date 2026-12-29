import { heroOf, heroes, progressOf, type Collection } from "./heroes";
import { BONUS_RATE } from "./lomiozio";
import { addBonus } from "./lomiozioStore";
import { notify } from "./noticeStore";
import { list, persist, str, whole } from "./persist";
import { venueOf } from "./venues";

/**
 * Server hələ yoxdur: kolleksiya bu brauzerdə saxlanır.
 * Real istifadədə şərt və endirim serverdə hesablanmalıdır, çünki brauzerdəki məlumatı müştəri dəyişə bilər.
 */
const EMPTY: Collection = { log: [], from: {}, cards: [] };
const { get, set, use } = persist<Collection>("ozio-qehremanlar", EMPTY, (saved) => ({
  // Köhnə (46 qəhrəmanlı) kolleksiyanın kartları tanınmır və düşür
  log: list(saved.log).map((e) => ({ at: whole(e.at), venues: (Array.isArray(e.venues) ? e.venues : [e.venue]).filter((id: unknown) => venueOf(str(id))) })),
  from: Object.fromEntries(heroes.map((h) => [h.id, whole(saved.from?.[h.id])])),
  cards: Array.isArray(saved.cards) ? saved.cards.filter((id) => typeof id === "string" && heroOf(id)) : [],
}));

export const useCollection = use;

/** Şərt dolubsa, sandığı açır: bonus dərhal hesaba yazılır, qalan kartlar növbəti uyğun sifarişi gözləyir. */
export function openChest() {
  const mine = get();
  const now = Date.now();
  const pool = heroes.flatMap(hero => {
    const next = progressOf(hero, mine, now).next;
    return next ? [{ hero, next }] : [];
  });
  if (!pool.length) return;
  const { hero: h, next } = pool[Math.floor(Math.random() * pool.length)];
  const id = h.id;
  set({ from: { ...mine.from, [id]: next }, cards: h.bonus || h.collectible ? mine.cards : [...mine.cards, id] });
  if (h.bonus) addBonus(h.bonus * BONUS_RATE);
  return h;
}

/** Sifarişdə işlənən kartlar (lib/cartStore.ts). Sifariş ləğv olunanda geri qaytarılır. */
export function spendCards(ids: string[]) {
  const cards = [...get().cards];
  for (const id of ids) {
    const i = cards.indexOf(id);
    if (i >= 0) cards.splice(i, 1);
  }
  set({ cards });
}
export const returnCards = (ids: string[]) => set({ cards: [...get().cards, ...ids.filter(heroOf)] });

/** Sifariş çatdırılanda çağırılır (lib/cartStore.ts), bir də nümunə düymələrindən */
export function countOrder(venues: string[], at = Date.now()) {
  const old = get();
  set({ log: [...old.log, { at, venues }] });
  if (heroes.some(h => progressOf(h, get(), at).next && !progressOf(h, old, at).next))
    notify({ id: `qehreman-${old.log.length + 1}`, icon: "star", title: "Sirli sandıq hazırdır!", text: "Sandığı açın və qəhrəmanınızı kəşf edin.", href: "/qehremanlar" });
}
export const resetHeroes = () => set(EMPTY);
