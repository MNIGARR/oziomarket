import { BOOST, EXTRA, LIM_BONUS, NEW, PER_MANAT, PRICE, REGROW, RIPE, WATERS, careProblem, isRipe, isThirsty, lemonsOf, saplingProblem, today, type Care, type Garden } from "./lomiozio";
import { persist, str, whole } from "./persist";

/**
 * Server hələ yoxdur: bonus və ağac bu brauzerdə saxlanır.
 * Real istifadədə bonus serverdə hesablanmalıdır, çünki brauzerdəki məlumatı müştəri dəyişə bilər.
 */
const { get, set, use } = persist<Garden>("ozio-lomiozio", NEW, (saved) => ({
  bonus: whole(saved.bonus),
  tree: saved.tree === "bought" || saved.tree === "planted" ? saved.tree : "none",
  grown: Math.min(RIPE, whole(saved.grown)),
  drops: whole(saved.grown) < RIPE ? Math.min(WATERS - 1, whole(saved.drops)) : 0,
  watered: str(saved.watered),
  fed: Math.min(EXTRA, whole(saved.fed)),
  gubre: whole(saved.gubre),
  vitamin: whole(saved.vitamin),
  dry: saved.tree === "planted" && whole(saved.grown) < RIPE && (saved.dry === "gubre" || saved.dry === "vitamin") ? saved.dry : null,
  lim: whole(saved.lim),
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

/**
 * Ağac sulandı: günün ilk sulaması və torpaqdakı gübrə və ya vitamin onu böyüdür.
 * care: işə düşən qulluq. moved: böyüməyə sayıldı. grew: yeni pilləyə keçdi.
 */
export function waterTree() {
  const g = get(), thirsty = isThirsty(g), care = g.dry;
  const gain = (thirsty ? 1 : 0) + (care ? BOOST[care] : 0);
  if (!gain) return { care, moved: false, grew: false };
  const total = Math.min(RIPE * WATERS, g.grown * WATERS + g.drops + gain), grown = Math.floor(total / WATERS);
  set({ grown, drops: total % WATERS, dry: null, fed: g.fed + (care === "vitamin" ? 1 : 0), ...(thirsty && { watered: today() }) });
  return { care, moved: true, grew: grown > g.grown };
}

/** Limonlar lim kimi saxlanır. Yığılanların sayını qaytarır */
export function harvest() {
  const g = get();
  if (!isRipe(g)) return 0;
  const lemons = lemonsOf(g);
  set({ lim: g.lim + lemons, grown: REGROW, drops: 0, fed: 0, harvests: g.harvests + 1 });
  return lemons;
}

/** Bütün lim bonusa çevrilir */
export function spendLim() {
  const g = get();
  set({ lim: 0, bonus: g.bonus + g.lim * LIM_BONUS });
}

/** Nümunə rejimi: ağacı gözləmədən yenidən sulamaq olur */
export const nextDay = () => set({ watered: "" });

export const resetGarden = () => set(NEW);
