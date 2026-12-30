import { BOOST, EXTRA, GIFT, LIM_BONUS, NEW, PER_MANAT, PRICE, REGROW, RIPE, WATERS, careProblem, cropIds, crops, isRipe, isThirsty, lemonsOf, saplingProblem, today, type Care, type Crop, type Garden, type Plant } from "./lomiozio";
import { persist, str, whole } from "./persist";

const plantFrom = (saved: Record<string, any> = {}): Plant => ({
  tree: saved.tree === "bought" || saved.tree === "planted" ? saved.tree : "none",
  grown: Math.min(RIPE, whole(saved.grown)),
  drops: whole(saved.grown) < RIPE ? Math.min(WATERS - 1, whole(saved.drops)) : 0,
  watered: str(saved.watered),
  fed: Math.min(EXTRA, whole(saved.fed)),
  dry: saved.tree === "planted" && whole(saved.grown) < RIPE && (saved.dry === "gubre" || saved.dry === "vitamin") ? saved.dry : null,
  harvests: whole(saved.harvests),
});
const each = <T>(of: (crop: Crop) => T) => Object.fromEntries(cropIds.map((c) => [c, of(c)])) as Record<Crop, T>;

/**
 * Server hələ yoxdur: bonus və bitkilər bu brauzerdə saxlanır.
 * Real istifadədə bonus serverdə hesablanmalıdır, çünki brauzerdəki məlumatı müştəri dəyişə bilər.
 */
const { get, set, use } = persist<Garden>("ozio-lomiozio", NEW, (saved) => ({
  bonus: whole(saved.bonus),
  gubre: whole(saved.gubre),
  vitamin: whole(saved.vitamin),
  lim: whole(saved.lim),
  // Əvvəllər yalnız limon ağacı var idi və ayrıca plants sahəsi olmadan saxlanırdı
  plants: each((c) => plantFrom(saved.plants ? saved.plants[c] ?? {} : c === "limon" ? saved : {})),
  gifts: each((c) => whole(saved.gifts?.[c])),
}));

export const useGarden = use;

const change = (crop: Crop, next: Partial<Plant>, rest: Partial<Garden> = {}) => {
  const { plants } = get();
  set({ ...rest, plants: { ...plants, [crop]: { ...plants[crop], ...next } } });
};

/** Sifariş çatdırılanda çağırılır (lib/cartStore.ts), bir də nümunə düyməsindən. Qulluq haqqı yalnız bir bitki əkiləndən sonra yığılır. */
export function orderDelivered(manat: number) {
  const g = get();
  const care = cropIds.some((c) => g.plants[c].tree === "planted") ? 1 : 0;
  set({ bonus: g.bonus + Math.floor(Math.max(0, manat) * PER_MANAT), gubre: g.gubre + care, vitamin: g.vitamin + care });
}

/** Sifarişdə işlənən bonus (lib/cartStore.ts). Ləğv olunan sifarişin bonusu və Ozio Ulduzun hədiyyəsi addBonus ilə yazılır. */
export const spendBonus = (n: number) => set({ bonus: Math.max(0, get().bonus - whole(n)) });
export const addBonus = (n: number) => set({ bonus: get().bonus + whole(n) });

export function buySapling(crop: Crop) {
  const g = get();
  if (g.plants[crop].tree === "none" && !saplingProblem(g)) change(crop, { tree: "bought" }, { bonus: g.bonus - PRICE.sapling });
}

export function plant(crop: Crop) {
  if (get().plants[crop].tree === "bought") change(crop, { tree: "planted" });
}

/** Gübrə və ya vitamin torpağa tökülür, təsiri waterTree-dən sonra olur */
export function giveCare(crop: Crop, care: Care) {
  const g = get();
  if (g.plants[crop].tree !== "planted" || careProblem(g, crop, care)) return false;
  change(crop, { dry: care }, { bonus: g.bonus - PRICE[care], [care]: g[care] - 1 });
  return true;
}

/**
 * Bitki sulandı: günün ilk sulaması və torpaqdakı gübrə və ya vitamin onu böyüdür.
 * care: işə düşən qulluq. moved: böyüməyə sayıldı. grew: yeni pilləyə keçdi.
 */
export function waterTree(crop: Crop) {
  const p = get().plants[crop], thirsty = isThirsty(p), care = p.dry;
  const gain = (thirsty ? 1 : 0) + (care ? BOOST[care] : 0);
  if (!gain) return { care, moved: false, grew: false };
  const total = Math.min(RIPE * WATERS, p.grown * WATERS + p.drops + gain), grown = Math.floor(total / WATERS);
  change(crop, { grown, drops: total % WATERS, dry: null, fed: p.fed + (care === "vitamin" ? 1 : 0), ...(thirsty && { watered: today() }) });
  return { care, moved: true, grew: grown > p.grown };
}

/** Məhsul yığılır: 1 kq hədiyyə yazılır (səbətə claimGift atır, lib/cartStore.ts), limonlar üstəlik lim olur. Yetişməyibsə null. */
export function harvest(crop: Crop) {
  const g = get(), p = g.plants[crop];
  if (!isRipe(p)) return null;
  const lim = crops[crop].lim ? lemonsOf(p) : 0;
  change(crop, { grown: REGROW, drops: 0, fed: 0, harvests: p.harvests + 1 }, { lim: g.lim + lim, gifts: { ...g.gifts, [crop]: g.gifts[crop] + GIFT } });
  return { lim };
}

/** Gözləyən hədiyyənin hamısını götürür və neçə kq olduğunu qaytarır */
export function takeGift(crop: Crop) {
  const { gifts } = get(), kg = gifts[crop];
  if (kg) set({ gifts: { ...gifts, [crop]: 0 } });
  return kg;
}
/** Səbətdən silinən və ya ləğv olunan sifarişdəki hədiyyə itmir, burada gözləyir */
export function returnGift(crop: Crop, kg: number) {
  const { gifts } = get();
  set({ gifts: { ...gifts, [crop]: gifts[crop] + whole(kg) } });
}

/** Bütün lim bonusa çevrilir */
export function spendLim() {
  const g = get();
  set({ lim: 0, bonus: g.bonus + g.lim * LIM_BONUS });
}

/** Nümunə rejimi: bitkiləri gözləmədən yenidən sulamaq olur */
export const nextDay = () => {
  const { plants } = get();
  set({ plants: each((c) => ({ ...plants[c], watered: "" })) });
};

export const resetGarden = () => set(NEW);
