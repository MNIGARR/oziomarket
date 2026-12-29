/**
 * Lomiozio: müştərinin limon ağacı. Bonusla fidan alınır, dibçəyə əkilir, gübrə ilə böyüyür, limonları bonus verir.
 * NÜMUNƏ QAYDALAR: BONUS_RATE-dən başqa qiymət və saylar təsdiqlənməyib. Hamısı yalnız bu fayldan dəyişir.
 */
/** Çatdırılan sifarişin hər manatına neçə bonus */
export const PER_MANAT = 1;
/** Səbətdə neçə bonus 1 ₼ endirimdir */
export const BONUS_RATE = 100;
export const PRICE = { sapling: 50, gubre: 10, vitamin: 10 };
/** Limonların yetişməsi üçün neçə gübrə */
export const RIPE = 4;
/** Limonlar yığılandan sonra ağac bu pillədən davam edir */
export const REGROW = 2;
/** Vitaminsiz limon sayı və vitaminlə ən çox neçə limon əlavə olunur */
export const LEMONS = 5;
export const EXTRA = 5;
/** Bir limonun bonusu */
export const LEMON_BONUS = 30;

export type Care = "gubre" | "vitamin";
export type Garden = {
  bonus: number;
  /** Fidan: yoxdur, alınıb, əkilib */
  tree: "none" | "bought" | "planted";
  /** 0…RIPE: verilən gübrə */
  grown: number;
  /** Bu məhsul üçün verilən vitamin */
  fed: number;
  /** Hər çatdırılan sifariş bir gübrə və bir vitamin haqqı verir: bonus alış-verişsiz sonsuz artmasın */
  gubre: number;
  vitamin: number;
  /** Torpağa tökülüb, su gözləyir: təsiri yalnız ağac sulanandan sonra olur */
  dry: Care | null;
  /** Neçə dəfə limon yığılıb */
  harvests: number;
};
export const NEW: Garden = { bonus: 0, tree: "none", grown: 0, fed: 0, gubre: 0, vitamin: 0, dry: null, harvests: 0 };

export const bonusMoney = (bonus: number) => Math.round((bonus * 100) / BONUS_RATE) / 100;
/** Bu məbləği tam bağlamaq üçün neçə bonus lazımdır */
export const bonusFor = (manat: number) => Math.round(manat * BONUS_RATE);

export const lemonsOf = (g: Garden) => LEMONS + g.fed;
export const isRipe = (g: Garden) => g.tree === "planted" && g.grown >= RIPE;

/** Hər pillənin adı və şəkli: RIPE dəyişəndə bura da uyğunlaşdırılmalıdır */
const stages = [["Fidan", "t0"], ["Cavan ağac", "t2"], ["Yaşıl ağac", "t4"], ["Çiçəkli ağac", "t7"]];
export const stageOf = (g: Garden) => (g.grown >= RIPE ? "Limonlar yetişib" : stages[g.grown][0]);

/** Şəkil: public/lomiozio/{ad}.webp. Məhsul vermiş ağac bir də kiçilmir. */
export function artOf(g: Garden) {
  if (g.tree !== "planted") return "empty";
  if (isRipe(g)) return `ripe${lemonsOf(g)}`;
  return g.harvests && g.grown <= REGROW ? "t8" : stages[g.grown][1];
}

/** Bu bölmənin neçə pilləsi var və neçəsi keçilib */
export function progressOf(g: Garden) {
  const from = g.harvests ? REGROW : 0;
  return { all: RIPE - from, done: g.grown - from, left: RIPE - g.grown };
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
