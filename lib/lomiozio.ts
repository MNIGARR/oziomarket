/**
 * Lomiozio: müştərinin limon ağacı. Bonusla fidan alınır, dibçəyə əkilir, sulandıqca böyüyür, gübrə və vitamin bunu sürətləndirir.
 * Yığılan limonlar lim kimi saxlanır, lim bonusa çevrilir.
 * NÜMUNƏ QAYDALAR: BONUS_RATE-dən başqa qiymət və saylar təsdiqlənməyib. Hamısı yalnız bu fayldan dəyişir.
 */
/** Çatdırılan sifarişin hər manatına neçə bonus */
export const PER_MANAT = 1;
/** Səbətdə neçə bonus 1 ₼ endirimdir */
export const BONUS_RATE = 100;
export const PRICE = { sapling: 50, gubre: 10, vitamin: 10 };
/** Limonların yetişməsi üçün neçə pillə */
export const RIPE = 4;
/** Bir pillə üçün neçə sulama. Böyüməyə gündə bir sulama sayılır: su pulsuzdur, bonus sonsuz artmasın. */
export const WATERS = 3;
/** Gübrə və vitamin böyüməni neçə sulama qədər irəli aparır */
export const BOOST = { gubre: 3, vitamin: 1 };
/** Limonlar yığılandan sonra ağac bu pillədən davam edir */
export const REGROW = 2;
/** Vitaminsiz limon sayı və vitaminlə ən çox neçə limon əlavə olunur */
export const LEMONS = 5;
export const EXTRA = 5;
/** Bir limon bir limdir. Bir limin bonusu: */
export const LIM_BONUS = 30;

export type Care = "gubre" | "vitamin";
export type Garden = {
  bonus: number;
  /** Fidan: yoxdur, alınıb, əkilib */
  tree: "none" | "bought" | "planted";
  /** 0…RIPE: keçilən pillə */
  grown: number;
  /** 0…WATERS-1: növbəti pilləyə yığılan sulama */
  drops: number;
  /** Böyüməyə sayılan son sulamanın günü (today) */
  watered: string;
  /** Bu məhsul üçün verilən vitamin */
  fed: number;
  /** Hər çatdırılan sifariş bir gübrə və bir vitamin haqqı verir: bonus alış-verişsiz sonsuz artmasın */
  gubre: number;
  vitamin: number;
  /** Torpağa tökülüb, su gözləyir: təsiri yalnız ağac sulanandan sonra olur */
  dry: Care | null;
  /** Yığılmış limonlar */
  lim: number;
  /** Neçə dəfə limon yığılıb */
  harvests: number;
};
export const NEW: Garden = { bonus: 0, tree: "none", grown: 0, drops: 0, watered: "", fed: 0, gubre: 0, vitamin: 0, dry: null, lim: 0, harvests: 0 };

/** Müştərinin saatı ilə bu gün: 2026-01-31 */
export const today = () => new Date().toLocaleDateString("sv");

export const bonusMoney = (bonus: number) => Math.round((bonus * 100) / BONUS_RATE) / 100;
/** Bu məbləği tam bağlamaq üçün neçə bonus lazımdır */
export const bonusFor = (manat: number) => Math.round(manat * BONUS_RATE);

export const lemonsOf = (g: Garden) => LEMONS + g.fed;
export const isRipe = (g: Garden) => g.tree === "planted" && g.grown >= RIPE;
/** Bu günkü sulama hələ böyüməyə sayılmayıb */
export const isThirsty = (g: Garden) => g.tree === "planted" && !isRipe(g) && g.watered !== today();

/** Hər pillənin adı və şəkli: RIPE dəyişəndə bura da uyğunlaşdırılmalıdır */
const stages = [["Fidan", "t0"], ["Cavan ağac", "t2"], ["Yaşıl ağac", "t4"], ["Çiçəkli ağac", "t7"]];
export const stageOf = (g: Garden) => (g.grown >= RIPE ? "Limonlar yetişib" : stages[g.grown][0]);

/** Şəkil: public/lomiozio/{ad}.webp. Məhsul vermiş ağac bir də kiçilmir. */
export function artOf(g: Garden) {
  if (g.tree !== "planted") return "empty";
  if (isRipe(g)) return `ripe${lemonsOf(g)}`;
  return g.harvests && g.grown <= REGROW ? "t8" : stages[g.grown][1];
}

/** Bu bölmənin neçə pilləsi var, neçəsi keçilib (yarımçığı da sayılır), limonlara neçə sulama qalıb */
export function progressOf(g: Garden) {
  const from = g.harvests ? REGROW : 0;
  return { all: RIPE - from, done: g.grown - from + g.drops / WATERS, left: (RIPE - g.grown) * WATERS - g.drops };
}

const short = (g: Garden, price: number) => (g.bonus < price ? `Daha ${price - g.bonus} bonus lazımdır.` : null);
export const saplingProblem = (g: Garden) => short(g, PRICE.sapling);
/** Gübrə və ya vitamin vermək olmursa, səbəbi */
export function careProblem(g: Garden, care: Care): string | null {
  if (isRipe(g)) return "Əvvəlcə limonları yığın.";
  if (g.dry) return "Əvvəlcə ağacı sulayın.";
  if (care === "vitamin" && g.fed >= EXTRA) return "Ağac bu məhsul üçün kifayət qədər vitamin alıb.";
  if (!g[care]) return "Növbəti sifarişiniz çatdırılandan sonra almaq olar.";
  return short(g, PRICE[care]);
}
