import type { Item } from "./catalog";
import type { Venue } from "./venues";

/**
 * OZİO Plus Qəhrəmanları: çatdırılan sifarişlər sandıq verir, sandıqdan kart çıxır, aktivləşdirilən kart müddətli endirim verir.
 * NÜMUNƏ QAYDALAR: say, faiz, müddət və güclər təsdiqlənməyib. Hamısı yalnız bu fayldan dəyişir.
 */
export type Size = "small" | "big";
/** Neçə çatdırılan sifarişə bir sandıq */
export const EVERY: Record<Size, number> = { small: 5, big: 30 };
/** Kart aktivləşəndən sonra neçə gün işləyir */
export const DAYS: Record<Size, number> = { small: 7, big: 30 };
/** Nümunə rejimi: sifariş vermədən sandıqları göstərmək olur. Real sifariş qoşulanda false edin. */
export const DEMO = true;
const DAY = 864e5;

type Where = (p: Item, v: Venue) => boolean;
export type Hero = {
  id: string;
  size: Size;
  name: string;
  /** Kartın üstündəki ad: "Fri Gücü" */
  power: string;
  /** Endirimin nəyə aid olduğu */
  what: string;
  where: Where;
  percent?: number;
  /** Bir sifarişdə ən çox endirim, manat */
  upTo?: number;
  /** Çatdırılma haqqından neçə faiz çıxılır, 100 = pulsuz */
  delivery?: number;
};

const tag = (...ids: string[]): Where => (_, v) => v.tags.some((t) => ids.includes(t));
const section = (r: RegExp): Where => (p) => r.test(p.section);
const named = (r: RegExp): Where => (p) => r.test(p.name);
const at = (venue: string): Where => (_, v) => v.id === venue;
const kind = (k: Venue["kind"]): Where => (_, v) => v.kind === k;
const both = (...all: Where[]): Where => (p, v) => all.every((w) => w(p, v));
const any = (...all: Where[]): Where => (p, v) => all.some((w) => w(p, v));

type Row = [id: string, name: string, power: string, what: string, where: Where, more?: Partial<Hero>];
const make = (size: Size, base: Partial<Hero>) => ([id, name, power, what, where, more]: Row): Hero => ({ id, size, name: `OZİO ${name}`, power: `${power} Gücü`, what, where, ...base, ...more });

/** Şəkil: public/heroes/{id}.webp */
const small: Row[] = [
  ["hero", "Hero", "Lider", "OZİO onlayn marketinin məhsulları", at("market")],
  ["girl", "Girl", "Gözəllik", "Makiyaj və dəriyə baxım", section(/Makiyaj|Dəriyə/)],
  ["bot", "Bot", "Robot", "Klaviatura, siçan və adapter", section(/Klaviatura|Siçan|Hab və/)],
  ["dog", "Dog", "Sədaqət", "İt yemi və ləzzətlər", both(tag("heyvan"), section(/^İt /))],
  ["professor", "Professor", "Bilik", "Kitab və dəftərxana", tag("kitab")],
  ["panda", "Panda", "Sakitlik", "Çay", section(/^Çay/)],
  ["cat", "Cat", "Çeviklik", "Pişik yemi, ləzzətlər və qum", both(tag("heyvan"), section(/^Pişik /))],
  ["bunny", "Bunny", "Vitamin", "Tərəvəz və göyərti", section(/^(Tərəvəz|Göyərti)$/)],
  ["penguin", "Penguin", "Buz", "Su", section(/^Su$/)],
  ["unicorn", "Unicorn", "Sehr", "Tort və desert", section(/[Tt]ort|^Desert$|Cookie|Donat|Rulet|Şirniyyat(?! bişirmək)/)],
  ["bear", "Bear", "Süd", "Süd və kərə yağı", section(/^Süd və kərə/)],
  ["fox", "Fox", "Hiylə", "Dünya mətbəxi", tag("dunya")],
  ["shark", "Shark", "Okean", "Suşi və roll", tag("susi")],
  ["lion", "Lion", "Şah", "Dönər və kabab", tag("doner")],
  ["tiger", "Tiger", "Pəncə", "Çips və tum", section(/^Çips/)],
  ["dino", "Dino", "Nəhəng", "Oyuncaqlar", tag("usaq")],
  ["drone", "Drone", "Uçuş", "Restorandan çatdırılma", kind("restoran"), { percent: undefined, delivery: 20 }],
  ["astronaut", "Astronaut", "Kosmos", "Kombo menyular", section(/^Kombo|Paylaşmaq/)],
  ["wizard", "Wizard", "İksir", "Şirə və limonad", section(/şirə|Şirə|Limonad/)],
  ["ninja", "Ninja", "Sürətli Yemək", "Tez hazırlanan yemək", section(/^Tez hazırlanan/)],
  ["raccoon", "Raccoon", "Təmizlik", "Yuyucu və təmizlik malları", section(/Camaşır|Təmizlik/)],
  ["panther", "Panther", "İdman", "İdman malları", tag("idman")],
  ["frog", "Frog", "Yaşıl", "Sağlam yemək", tag("saglam")],
  ["chick", "Chick", "Xırt", "Restoranda toyuqlu yemək", both(kind("restoran"), named(/[Tt]oyuq|[Çç]iken|Naggets|[Qq]anad/))],
  ["chef", "Chef", "Ustad", "Milli mətbəx", tag("milli")],
  ["aylin", "Aylin", "Oyaqlıq", "Kofe", section(/[Kk]ofe|McCafé|Frappuccino/)],
  ["capar", "Çapar", "Yol", "Mağazadan çatdırılma", kind("magaza"), { percent: undefined, delivery: 20 }],
  ["hippo", "Hippo", "İştah", "Burger", section(/Burger/)],
  ["koala", "Koala", "Səhər", "Səhər yeməyi", section(/^Səhər/)],
  ["llama", "Llama", "Dağ", "Makaron, düyü və yarma", section(/^(Makaron|Düyü)/)],
  ["hotdog", "Hotdog", "Qəlyan", "Sendviç və bükmə", section(/Sendviç|Bükmə|Papadias/)],
  ["dondurma", "Dondurma", "Sərinlik", "Dondurma", any(section(/^Dondurma$/), both(named(/^McFlurry|^Algida|[Dd]ondurma$/)))],
  ["pizza", "Pizza", "Pizza", "Bütün restoranlarda pizza", section(/[Pp]izza/)],
  ["fri", "Fri", "Fri", "Bütün restoranlarda kartof fri", both(kind("restoran"), named(/[Kk]artof (fri|dilimləri)|Griddies|Ev sayağı kartof/))],
  ["cola", "Cola", "Köpük", "Coca-Cola və Pepsi", named(/^(Coca-Cola|Pepsi)/)],
  ["star", "Star", "Ulduz", "Şokolad və konfet", section(/^Şokolad və/)],
  ["bolt", "Bolt", "Şarj", "Powerbank və şarj", section(/Powerbank|[Şş]arj/)],
  ["heart", "Heart", "Sevgi", "Buket və güllər", tag("gul")],
  ["diamond", "Diamond", "Parıltı", "Ətir", section(/[Əə]tir/)],
  ["gift", "Gift", "Sürpriz", "Ev və mebel", tag("ev")],
];

const big: Row[] = [
  ["kiber", "Kiber", "Rəqəmsal", "Ev, idman, oyuncaq, kitab və ev heyvanları mağazaları", tag("ev", "idman", "usaq", "kitab", "heyvan")],
  ["it", "İT", "Texnologiya", "Elektronika mağazaları", tag("elektronika")],
  ["das", "Daş Adam", "Qüvvət", "Supermarketlər və ərzaq dükanları", tag("supermarket", "dukan")],
  ["supergirl", "Girl", "Qadın", "Kosmetika və gül mağazaları", tag("kosmetika", "gul"), { name: "SuperOZİO Girl" }],
  ["kuryer", "Kuryer", "Sürət", "Bütün sifarişlərin çatdırılması", () => true, { percent: undefined, upTo: undefined, delivery: 100 }],
  ["ildirim", "İldırım", "Elektrik", "Bütün restoranlar", kind("restoran")],
];

export const heroes: Hero[] = [...small.map(make("small", { percent: 3 })), ...big.map(make("big", { percent: 10, upTo: 10 }))];
const byId = new Map(heroes.map((h) => [h.id, h]));
export const heroOf = (id: string) => byId.get(id);

/** "3% endirim", "Pulsuz" */
export const gainText = (h: Hero) => (h.delivery === 100 ? "Pulsuz" : `${h.percent ?? h.delivery}% endirim`);
export const usageText = (h: Hero) => `${h.what}: ${h.delivery === 100 ? "pulsuz" : gainText(h)}, ${DAYS[h.size]} gün${h.upTo ? `. Bir sifarişdə ən çox ${h.upTo} ₼` : ""}.`;

/** Bir məhsula bir kart düşür: ən böyük faiz. Spirtli içkiyə endirim yoxdur. */
export const bestFor = (p: Item, v: Venue, on: Hero[]) =>
  p.section.includes("18+") ? undefined : on.filter((h) => h.percent && h.where(p, v)).sort((a, b) => b.percent! - a.percent!)[0];
export const bestDelivery = (p: Item, v: Venue, on: Hero[]) =>
  on.filter((h) => h.delivery && h.where(p, v)).sort((a, b) => b.delivery! - a.delivery!)[0];

/* Kolleksiya --------------------------------------------------------------- */

/** at: sandıqdan çıxdığı vaxt. on: aktivləşdirildiyi vaxt, 0 = hələ yox */
export type Card = { id: string; at: number; on: number };
/** small, big: açılmış sandıqlar. orders: sayılan (çatdırılmış) sifarişlər */
export type Collection = { cards: Card[]; small: number; big: number; orders: number };

const endOf = (c: Card) => c.on + DAYS[heroOf(c.id)!.size] * DAY;
export type CardState = "locked" | "ready" | "active" | "used";
export const stateOf = (c: Card | undefined, now: number): CardState => (!c ? "locked" : !c.on ? "ready" : now < endOf(c) ? "active" : "used");
export const daysLeft = (c: Card, now: number) => Math.min(DAYS[heroOf(c.id)!.size], Math.ceil((endOf(c) - now) / DAY));

/** now 0-dırsa (server), heç bir kart işləmir */
export const activeHeroes = (cards: Card[], now: number) => (now ? cards.filter((c) => stateOf(c, now) === "active").map((c) => heroOf(c.id)!) : []);

/** ready: açılmamış sandıqlar. done: növbəti sandığa yığılan sifarişlər */
export function chestOf(size: Size, c: Collection) {
  const done = c.orders % EVERY[size];
  return { ready: Math.max(0, Math.floor(c.orders / EVERY[size]) - c[size]), done, left: EVERY[size] - done };
}
/** Sandıqdan çıxa bilən kartlar: əvvəl yığılmayanlar, hamısı yığılıbsa, müddəti bitənlər */
export function poolOf(size: Size, { cards }: Collection, now: number) {
  const all = heroes.filter((h) => h.size === size);
  const fresh = all.filter((h) => !cards.some((c) => c.id === h.id));
  return fresh.length ? fresh : all.filter((h) => stateOf(cards.find((c) => c.id === h.id), now) === "used");
}
