import type { Item } from "./catalog";
import { venueOf } from "./venues";

/**
 * Kiçik qəhrəmanların endirimi: hər biri öz mövzusuna uyğun məhsula işləyir. Faiz və mövzular yalnız burada dəyişir.
 * Bir məhsula eyni anda yalnız bir kiçik qəhrəman endirim verir (lib/order.ts, totalsOf).
 */
export const MINI_PERCENT = 5;

type Fits = (p: Item) => boolean;
const low = (text: string) => text.toLocaleLowerCase("az");
const shop = (...tags: string[]): Fits => (p) => !!venueOf(p.id.split(".")[0])?.tags.some((t) => tags.includes(t));
const section = (pattern: RegExp): Fits => (p) => pattern.test(low(p.section));
/** Yemin adındakı "balıqlı", "yumurtalı" sözləri sayılmır */
const name = (pattern: RegExp): Fits => (p) => pattern.test(low(p.name)) && !shop("heyvan")(p);
const both = (a: Fits, b: Fits): Fits => (p) => a(p) && b(p);
const any = (...list: Fits[]): Fits => (p) => list.some((f) => f(p));

const grocery = shop("supermarket", "dukan");
const pets: [string, Fits] = ["Ev heyvanı məhsullarına", shop("heyvan")];
const dogs: [string, Fits] = ["İt məhsullarına", both(shop("heyvan"), section(/^it /))];
const cats: [string, Fits] = ["Pişik məhsullarına", both(shop("heyvan"), section(/^pişik/))];

/** id → nəyə endirim verir */
export const perks: Record<string, [what: string, fits: Fits]> = {
  dog: dogs, wolf: dogs, fox: dogs,
  cat: cats, lion: cats, tiger: cats, panther: cats,
  panda: pets, bunny: pets, penguin: pets, bear: pets, shark: pets, raccoon: pets, frog: pets, chick: pets, hippo: pets, koala: pets, llama: pets, eagle: pets,
  unicorn: ["Güllərə", shop("gul")],
  dino: ["Oyuncaqlara", shop("usaq")],

  hero: ["Çips və qəlyanaltılara", section(/çips|qəlyanaltı/)],
  girl: ["Kosmetikaya", shop("kosmetika")],
  bot: ["Elektronikaya", shop("elektronika")],
  professor: ["Kitab və dəftərxanaya", shop("kitab")],
  drone: ["Powerbank, şarj və kabellərə", both(shop("elektronika"), section(/powerbank|şarj|kabel/))],
  astronaut: ["Dünya mətbəxinə", shop("dunya")],
  wizard: ["Ədviyyata", section(/ədviyyat/)],
  ninja: ["Dönər və şaurmaya", any(name(/dönər|şaurma(?! (sousu|№))/), section(/dönər|^şaurma$/))],
  chef: ["Makaron, düyü və yarmaya", both(grocery, section(/makaron|düyü/))],
  supergirl: ["Salat, poke və smuzilərə", name(/salat|poke|smuzi/)],
  superboy: ["Səhər yeməyinə", section(/səhər/)],
  hotdog: ["Hot-doqa", name(/hot[ -]?do[qg]/)],
  dondurma: ["Dondurmaya", any(name(/dondurma|mcflurry|makfluri/), section(/^dondurma$/))],
  pizza: ["Pizzaya", any(name(/pizza/), section(/pizza$|pizzalar$/))],
  fri: ["Kartof friyə", name(/kartof fri|fri kartof/)],
  cola: ["Kolaya", both(section(/içki/), name(/cola|kola(?:\s|,|$)|pepsi/))],
  star: ["Tort və desertlərə", section(/tort|desert/)],
  bolt: ["Qazlı və enerji içkilərinə", section(/enerji/)],
  heart: ["Şokolada", any(section(/şokolad və/), both(grocery, name(/şokolad/)))],
  diamond: ["Ətirlərə", both(shop("kosmetika"), section(/parfümeriya|ətir/))],
  gift: ["Gül və hədiyyələrə", shop("gul", "hediyye")],

  captain: ["Balıq və dəniz məhsullarına", any(section(/balıq/), name(/balıq|somon|krevet/))],
  flash: ["Sendviç, rol və tez hazırlanan yeməklərə", section(/sendviç|rol(?:$| )|tez hazırlanan/)],
  queen: ["Krem, serum və maskalara", both(shop("kosmetika"), section(/krem|serum|maska/))],
  king: ["Kabab və ət yeməklərinə", section(/kabab|^ət /)],
  robotx: ["Telefon, iPad və aksesuarlara", both(shop("elektronika"), section(/telefon|pad|aksesuar/))],
  farmer: ["Meyvə, tərəvəz və göyərtiyə", both(grocery, section(/meyvə|tərəvəz|göyərti|orqanik/))],
  chefpro: ["Milli mətbəxə", shop("milli")],
  courier: ["Kombo və menyulara", any(section(/kombo|boks/), name(/kombo|menyu/))],
  guardian: ["Yuyucu və təmizlik vasitələrinə", both(grocery, section(/camaşır|təmizlik/))],
  banker: ["Dəftərxana məhsullarına", section(/dəftərxana/)],
  magnet: ["Endirimdə olan məhsullara", (p) => !!p.was],
  explorer: ["Velosiped və gəzinti mallarına", both(shop("idman"), section(/velosiped|gəzinti/))],
  pilot: ["Su və şirələrə", section(/^su$|şirə/)],
  doctor: ["Saç və bədənə qulluğa", both(shop("kosmetika"), section(/şampun|saç|bədən|dəri/))],
  athlete: ["İdman mallarına", shop("idman")],
  gamer: ["Oyun və tapmacalara", both(shop("usaq"), section(/oyun/))],
  inventor: ["Klaviatura, siçan və hablara", both(shop("elektronika"), section(/klaviatura|siçan|hab/))],
  treasure: ["Ev və mətbəx əşyalarına", shop("ev")],
  strawberry: ["Çiyələkli məhsullara", name(/çiyələk/)],
  avocado: ["Avokadolu məhsullara", name(/avokado|quakamole/)],
  cheese: ["Pendirli məhsullara", name(/pendir|mozzarella|çedar|çizburger/)],
  eggy: ["Yumurta və omletə", name(/yumurta|omlet/)],
  milkman: ["Süd məhsullarına", section(/^süd/)],
  burger: ["Burgerə", (p) => (p.build ?? p.customizable) === "burger" || name(/burger/)(p) && !name(/çörəyi|sous/)(p)],
  donut: ["Donata", any(name(/donat|donut|ponçik/), section(/^donat$/))],
  coffee: ["Qəhvəyə", section(/kofe|mccafé/)],
  wallet: ["Un, şəkər və yağa", both(grocery, section(/^un |bitki yağı/))],
  giftbox: ["Hədiyyə qutusu və dəstlərinə", section(/hədiyyə/)],
};
