import { EXTRA, LEMON_BONUS, NEW, PER_MANAT, PRICE, REGROW, RIPE, careProblem, isRipe, lemonsOf, saplingProblem, type Care, type Garden } from "./lomiozio";
import { persist, whole } from "./persist";

/**
 * Server hələ yoxdur: bonus və ağac bu brauzerdə saxlanır.
 * Real istifadədə bonus serverdə hesablanmalıdır, çünki brauzerdəki məlumatı müştəri dəyişə bilər.
 */
const { get, set, use } = persist<Garden>("ozio-lomiozio", NEW, (saved) => ({
  bonus: whole(saved.bonus),
  tree: saved.tree === "bought" || saved.tree === "planted" ? saved.tree : "none",
  grown: Math.min(RIPE, whole(saved.grown)),
  fed: Math.min(EXTRA, whole(saved.fed)),
  gubre: whole(saved.gubre),
  vitamin: whole(saved.vitamin),
  dry: saved.tree === "planted" && whole(saved.grown) < RIPE && (saved.dry === "gubre" || saved.dry === "vitamin") ? saved.dry : null,
  harvests: whole(saved.harvests),
}));

export const useGarden = use;

/** Sifariş çatdırılanda çağırılır (lib/cartStore.ts), bir də nümunə düyməsindən. Qulluq haqqı yalnız ağac əkiləndən sonra yığılır. */
export function orderDelivered(manat: number) {
  const g = get();
  const care = g.tree === "planted" ? 1 : 0;
  set({ bonus: g.bonus + Math.floor(Math.max(0, manat) * PER_MANAT), gubre: g.gubre + care, vitamin: g.vitamin + care });
}

/** Sifarişdə işlənən bonus (lib/cartStore.ts). Ləğv olunan sifarişin bonusu və Ozio Ulduzun hədiyyəsi addBonus ilə yazılır. */
export const spendBonus = (n: number) => set({ bonus: Math.max(0, get().bonus - whole(n)) });
export const addBonus = (n: number) => set({ bonus: get().bonus + whole(n) });

export function buySapling() {
  const g = get();
  if (g.tree === "none" && !saplingProblem(g)) set({ bonus: g.bonus - PRICE.sapling, tree: "bought" });
}

export function plant() {
  if (get().tree === "bought") set({ tree: "planted" });
}

/** Gübrə və ya vitamin torpağa tökülür, təsiri waterTree-dən sonra olur */
export function giveCare(care: Care) {
  const g = get();
  if (g.tree !== "planted" || careProblem(g, care)) return false;
  set({ bonus: g.bonus - PRICE[care], [care]: g[care] - 1, dry: care });
  return true;
}

/** Ağac sulandı. Torpaqda gübrə və ya vitamin vardısa, işə düşür və qaytarılır */
export function waterTree() {
  const g = get();
  if (g.dry) set({ dry: null, ...(g.dry === "gubre" ? { grown: g.grown + 1 } : { fed: g.fed + 1 }) });
  return g.dry;
}

/** Yığılan limonların sayını qaytarır */
export function harvest() {
  const g = get();
  if (!isRipe(g)) return 0;
  const lemons = lemonsOf(g);
  set({ bonus: g.bonus + lemons * LEMON_BONUS, grown: REGROW, fed: 0, harvests: g.harvests + 1 });
  return lemons;
}

export const resetGarden = () => set(NEW);
