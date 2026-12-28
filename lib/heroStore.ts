import { chestOf, heroOf, poolOf, stateOf, type Collection, type Size } from "./heroes";
import { notify } from "./noticeStore";
import { list, persist, whole } from "./persist";

/**
 * Server hələ yoxdur: kolleksiya bu brauzerdə saxlanır.
 * Real istifadədə sandıq və endirim serverdə hesablanmalıdır, çünki brauzerdəki məlumatı müştəri dəyişə bilər.
 */
const EMPTY: Collection = { cards: [], small: 0, big: 0, orders: 0 };
const { get, set, use } = persist<Collection>("ozio-qehremanlar", EMPTY, (saved) => {
  const seen = new Set<string>();
  // Siyahıdan çıxarılan qəhrəmanın kartı da düşür
  const cards = list(saved.cards)
    .filter((c) => heroOf(c.id) && !seen.has(c.id) && seen.add(c.id))
    .map((c) => ({ id: c.id as string, at: whole(c.at), on: whole(c.on) }));
  return { cards, small: whole(saved.small), big: whole(saved.big), orders: whole(saved.orders) };
});

export const useCollection = use;

/** Kart animasiyadan əvvəl yaddaşa yazılır: pəncərəni bağlayıb yenidən açmaqla başqa kart almaq olmur. */
export function openChest(size: Size): string | null {
  const mine = get();
  const now = Date.now();
  const pool = poolOf(size, mine, now);
  if (!chestOf(size, mine).ready || !pool.length) return null;
  const { id } = pool[Math.floor(Math.random() * pool.length)];
  set({ [size]: mine[size] + 1, cards: [{ id, at: now, on: 0 }, ...mine.cards.filter((c) => c.id !== id)] });
  return id;
}

export function activateCard(id: string) {
  const now = Date.now();
  set({ cards: get().cards.map((c) => (c.id === id && stateOf(c, now) === "ready" ? { ...c, on: now } : c)) });
}

/** Sifariş çatdırılanda çağırılır (lib/cartStore.ts), bir də nümunə düyməsindən */
export function addOrders(n: number) {
  const old = get();
  set({ orders: old.orders + n });
  for (const size of ["small", "big"] as const)
    if (chestOf(size, get()).ready > chestOf(size, old).ready)
      notify({ id: `sandiq-${size}-${old.orders + n}`, icon: "star", title: size === "big" ? "Böyük sandığınız hazırdır!" : "Sandığınız hazırdır!", text: "Açın, qəhrəman kartınızı götürün.", href: "/qehremanlar" });
}
export const resetHeroes = () => set(EMPTY);
