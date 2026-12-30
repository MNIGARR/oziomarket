/**
 * Lomiozio: müştərinin limon ağacı və kartof kolu. Bonusla fidan (şitil) alınır, dibçəyə əkilir, sulandıqca böyüyür, gübrə və vitamin bunu sürətləndirir.
 * Yığılan hər məhsuldan 1 kq pulsuz səbətə düşür. Limonlar üstəlik lim kimi saxlanır, lim bonusa çevrilir.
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

/** Bir yığımın hədiyyəsi: kataloqdakı məhsulun (crops.item) neçə vahidi, yəni neçə kq */
export const GIFT = 1;

/**
 * Yetişdirilən bitkilər. item: hədiyyə olunan məhsulun kataloqdakı id-si, vahidi 1 kq olmalıdır. lim: məhsul həm də lim verir, vitamin sayını artırır.
 * Şəkillər public/lomiozio/{ad}.webp-dir. stages: hər pillənin adı və şəkli, RIPE dəyişəndə bura da uyğunlaşdırılmalıdır.
 * again: məhsul vermiş bitki bir də kiçilmir. seedling: bitki saxsı dibçəkdə, bare: dibçəkdən çıxarılmış, fruit: bir meyvə.
 */
export const crops = {
  limon: {
    name: "Limon", item: "goyerti.limon", lim: true,
    plant: "Ağac", plantAcc: "Ağacı", seed: "Fidan", seedAcc: "Fidanı", seedYours: "Fidanınız", buy: "Limon fidanı", fruit: "limon", fruitsAcc: "Limonları", fruitsGen: "Limonların", ripe: "Limonlar yetişib",
    stages: [["Fidan", "t0"], ["Cavan ağac", "t2"], ["Yaşıl ağac", "t4"], ["Çiçəkli ağac", "t7"]],
    again: "t8", art: { seedling: "sapling", bare: "fidan", fruit: "lemon" },
  },
  kartof: {
    name: "Kartof", item: "goyerti.kartof", lim: false,
    plant: "Kol", plantAcc: "Kolu", seed: "Şitil", seedAcc: "Şitili", seedYours: "Şitiliniz", buy: "Kartof şitili", fruit: "kartof", fruitsAcc: "Kartofları", fruitsGen: "Kartofların", ripe: "Kartoflar yetişib",
    stages: [["Şitil", "kartof-k0"], ["Cavan kol", "kartof-k1"], ["Yaşıl kol", "kartof-k2"], ["Çiçəkli kol", "kartof-k3"]],
    again: "kartof-k2", art: { seedling: "kartof-saxsida", bare: "kartof-fidan", fruit: "kartof" },
  },
};
export type Crop = keyof typeof crops;
export const cropIds = Object.keys(crops) as Crop[];
/** Bu məhsul hansı bitkinin hədiyyəsidir */
export const cropOf = (item: string) => cropIds.find((c) => crops[c].item === item);

export type Care = "gubre" | "vitamin";
/** Bir dibçək */
export type Plant = {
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
  /** Torpağa tökülüb, su gözləyir: təsiri yalnız ağac sulanandan sonra olur */
  dry: Care | null;
  /** Neçə dəfə məhsul yığılıb */
  harvests: number;
};
/** Bonus, gübrə və vitamin haqqı bütün dibçəklər üçün ortaqdır */
export type Garden = {
  bonus: number;
  /** Hər çatdırılan sifariş bir gübrə və bir vitamin haqqı verir: bonus alış-verişsiz sonsuz artmasın */
  gubre: number;
  vitamin: number;
  /** Yığılmış limonlar */
  lim: number;
  plants: Record<Crop, Plant>;
  /** Qazanılıb, amma hələ səbətdə olmayan hədiyyələr, kq */
  gifts: Record<Crop, number>;
};
const EMPTY: Plant = { tree: "none", grown: 0, drops: 0, watered: "", fed: 0, dry: null, harvests: 0 };
export const NEW: Garden = { bonus: 0, gubre: 0, vitamin: 0, lim: 0, plants: { limon: EMPTY, kartof: EMPTY }, gifts: { limon: 0, kartof: 0 } };

/** Müştərinin saatı ilə bu gün: 2026-01-31 */
export const today = () => new Date().toLocaleDateString("sv");

export const bonusMoney = (bonus: number) => Math.round((bonus * 100) / BONUS_RATE) / 100;
/** Bu məbləği tam bağlamaq üçün neçə bonus lazımdır */
export const bonusFor = (manat: number) => Math.round(manat * BONUS_RATE);

export const lemonsOf = (p: Plant) => LEMONS + p.fed;
export const isRipe = (p: Plant) => p.tree === "planted" && p.grown >= RIPE;
/** Bu günkü sulama hələ böyüməyə sayılmayıb */
export const isThirsty = (p: Plant) => p.tree === "planted" && !isRipe(p) && p.watered !== today();

export const stageOf = (crop: Crop, p: Plant) => (p.grown >= RIPE ? crops[crop].ripe : crops[crop].stages[p.grown][0]);

/** Dibçəyin indiki şəkli */
export function artOf(crop: Crop, p: Plant) {
  if (p.tree !== "planted") return "empty";
  if (isRipe(p)) return crop === "limon" ? `ripe${lemonsOf(p)}` : "kartof-yetisib";
  return p.harvests && p.grown <= REGROW ? crops[crop].again : crops[crop].stages[p.grown][1];
}

/** Bu bölmənin neçə pilləsi var, neçəsi keçilib (yarımçığı da sayılır), məhsula neçə sulama qalıb */
export function progressOf(p: Plant) {
  const from = p.harvests ? REGROW : 0;
  return { all: RIPE - from, done: p.grown - from + p.drops / WATERS, left: (RIPE - p.grown) * WATERS - p.drops };
}

export const lower = (text: string) => text.toLocaleLowerCase("az");

const short = (g: Garden, price: number) => (g.bonus < price ? `Daha ${price - g.bonus} bonus lazımdır.` : null);
export const saplingProblem = (g: Garden) => short(g, PRICE.sapling);
/** Gübrə və ya vitamin vermək olmursa, səbəbi */
export function careProblem(g: Garden, crop: Crop, care: Care): string | null {
  const p = g.plants[crop], { fruitsAcc, plantAcc, lim } = crops[crop];
  if (isRipe(p)) return `Əvvəlcə ${lower(fruitsAcc)} yığın.`;
  if (p.dry) return `Əvvəlcə ${lower(plantAcc)} sulayın.`;
  if (care === "vitamin" && !lim) return "Vitamin yalnız limon üçündür.";
  if (care === "vitamin" && p.fed >= EXTRA) return "Ağac bu məhsul üçün kifayət qədər vitamin alıb.";
  if (!g[care]) return "Növbəti sifarişiniz çatdırılandan sonra almaq olar.";
  return short(g, PRICE[care]);
}
