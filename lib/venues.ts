/**
 * TƏQDİMAT NÜMUNƏSİ. Markaların adı və loqosu realdır, amma menyu, qiymət, reytinq və çatdırılma şərtləri uydurmadır.
 * Real məlumat gələndə yalnız bu fayl, menus.ts, grocery.ts və pets.ts dəyişir.
 */
export type Kind = "restoran" | "magaza";
/** image: seçiləndə məhsulun şəklini əvəz edir (başqa ölçü, başqa say). pic: seçimin öz kiçik şəkli, public/qatlar/kicik/{pic}.webp */
export type Choice = { id: string; name: string; price: number; image?: string; pic?: string; /** Bu seçim resept qatını çıxarır (lib/without.ts), label isə inqrediyentin öz adıdır */ without?: string; label?: string; /** Pizzanın diametri: şəkildə pizza bu ölçüdə görünür */ cm?: number };
/** many: bir neçə seçim olar, max: tərkibdən əlavəsiz ən çox neçəsi çıxarılır (lib/order.ts, hasFilling). required: seçmədən səbətə atmaq olmur. */
export type Group = { id: string; name: string; many?: boolean; max?: number; required?: boolean; choices: Choice[] };
export type Product = { id: string; venue: string; section: string; name: string; unit: string; price: number; was?: number; text: string; image: string; out?: boolean; groups: Group[] };
export type Venue = {
  id: string;
  name: string;
  kind: Kind;
  tags: string[];
  text: string;
  /** Loqo: public/brands/{id}.webp. Olmayanda rəngli fonda baş hərf görünür. */
  logo?: boolean;
  color: string;
  /** global: beynəlxalq marka. ozio: ozio.az-dakı tərəfdaş */
  brand?: "global" | "ozio";
  /** Üz şəkli markanın öz banneridir: loqo şəklin içindədir, kartda ikinci dəfə göstərilmir */
  banner?: boolean;
  /** Məhsul şəkilləri markanın özünündür: public/foods/{id}/ */
  photos?: boolean;
  isNew?: boolean;
  rate: number;
  /** Çatdırılma müddəti, dəqiqə: ən az, ən çox */
  time: [number, number];
  /** Çatdırılma haqqı, minimum sifariş, pulsuz çatdırılma həddi (manat) */
  fee: number;
  min: number;
  freeFrom: number;
  /** İş saatları, Bakı vaxtı. [0, 24] = 24 saat */
  hours: [number, number];
};

/** Məkanın üz şəkli: kart üçün kiçik, səhifə üçün enli */
export const cover = (v: Venue, big = false) => `/covers/${v.id}${big ? "" : "-s"}.webp`;

/** İkon: public/icons/{id}.webp */
export const tags: { id: string; name: string; kind: Kind }[] = [
  { id: "burger", name: "Burger", kind: "restoran" },
  { id: "pizza", name: "Pizza", kind: "restoran" },
  { id: "toyuq", name: "Toyuq", kind: "restoran" },
  { id: "doner", name: "Dönər və kabab", kind: "restoran" },
  { id: "milli", name: "Milli mətbəx", kind: "restoran" },
  { id: "kofe", name: "Kofe", kind: "restoran" },
  { id: "desert", name: "Desert", kind: "restoran" },
  { id: "susi", name: "Suşi", kind: "restoran" },
  { id: "dunya", name: "Dünya mətbəxi", kind: "restoran" },
  { id: "saglam", name: "Sağlam", kind: "restoran" },
  { id: "supermarket", name: "Supermarket", kind: "magaza" },
  { id: "kosmetika", name: "Kosmetika", kind: "magaza" },
  { id: "elektronika", name: "Elektronika", kind: "magaza" },
  { id: "ev", name: "Ev və mebel", kind: "magaza" },
  { id: "idman", name: "İdman", kind: "magaza" },
  { id: "usaq", name: "Oyuncaq", kind: "magaza" },
  { id: "heyvan", name: "Ev heyvanları", kind: "magaza" },
  { id: "kitab", name: "Kitab və dəftərxana", kind: "magaza" },
  { id: "gul", name: "Gül", kind: "magaza" },
  { id: "hediyye", name: "Hədiyyə", kind: "magaza" },
  { id: "dukan", name: "Ərzaq dükanları", kind: "magaza" },
];

type Row = [id: string, name: string, tags: string, text: string, color: string, rate: number, time: [number, number], fee: number, min: number, freeFrom: number, hours: [number, number], more?: Partial<Venue>];
const G = { logo: true, brand: "global" } as const;
const O = { logo: true, brand: "ozio" } as const;

const restaurants: Row[] = [
  ["mcdonalds", "McDonald's", "burger", "Burger, kombo menyu, Happy Meal, McCafé", "#da0007", 4.6, [20, 30], 1.5, 6, 25, [0, 24], { ...G, photos: true }],
  ["kfc", "KFC", "toyuq burger", "Basket, burger, tvister, qanad", "#e4002b", 4.5, [20, 30], 1.5, 7, 25, [9, 24], { ...G, photos: true }],
  ["burger-king", "Burger King", "burger", "Vopper, kombo, roll, King Boks", "#d62300", 4.4, [25, 35], 1.9, 7, 30, [10, 24], { ...G, photos: true }],
  ["papa-johns", "Papa Johns", "pizza", "Pizza, kombo, Papadias, sendviç", "#005d21", 4.6, [30, 40], 2, 12, 35, [10, 24], { ...G, photos: true }],
  ["dominos", "Domino's", "pizza", "Pizza, qanad, brauni", "#006491", 4.4, [25, 35], 2, 12, 35, [10, 24], G],
  ["pizza-hut", "Pizza Hut", "pizza", "Dərin formada pizza, lazanya", "#ee3124", 4.3, [30, 45], 2, 12, 35, [11, 24], G],
  ["starbucks", "Starbucks", "kofe desert", "Kofe, Frappuccino, matcha, şirniyyat", "#00704a", 4.7, [15, 25], 1.5, 6, 25, [7, 24], { ...G, photos: true }],
  ["costa", "Costa Coffee", "kofe", "Flat white, tost, maffin", "#6d1f37", 4.5, [15, 25], 1.5, 6, 25, [8, 24], G],
  ["subway", "Subway", "saglam burger", "Sendviç, rol, salat, peçenye", "#008c15", 4.3, [20, 30], 1.5, 7, 25, [9, 24], { ...G, photos: true }],
  ["cinnabon", "Cinnabon", "desert kofe", "Darçınlı rulet, desert, kofe", "#1c2e4a", 4.8, [20, 30], 1.9, 6, 25, [9, 24], { ...G, photos: true }],
  ["dunkin", "Dunkin'", "desert kofe", "Donat, beygl, kofe", "#ff671f", 4.5, [20, 30], 1.9, 6, 25, [8, 24], G],
  ["baskin", "Baskin-Robbins", "desert", "Dondurma, sorbet, dondurma tortu", "#e0218a", 4.7, [20, 30], 1.9, 6, 25, [10, 24], G],
  ["saurma-n1", "Şaurma №1", "doner pizza", "Şaurma, lahmacun, pide, pizza", "#f39200", 4.7, [15, 25], 1, 5, 20, [0, 24], { ...O, photos: true }],
  ["samfi", "Şam-Fi", "doner dunya", "İskəndər, lahmacun, künəfə", "#1f7fc4", 4.6, [25, 35], 1.5, 8, 30, [10, 24], O],
  ["koz-manqal", "Köz Manqal Döner", "doner toyuq", "Közdə dönər, şaurma, qanad, kombo", "#7a2a10", 4.6, [20, 30], 1.5, 6, 25, [10, 24], { photos: true, isNew: true }],
  ["coffeemania", "Coffeemania", "kofe burger pizza saglam desert", "Kofe, burger, pizza, pasta, steyk", "#8c0c04", 4.7, [25, 35], 2, 8, 30, [8, 24], { logo: true, photos: true }],
  ["azcake", "Azcake", "desert", "Tort, medovik, Napoleon", "#b98d4f", 4.7, [30, 45], 2.5, 10, 40, [9, 23], O],
  ["pizza-evi", "Pizza evi", "pizza", "Pizza, lazanya, salat", "#b9151b", 4.5, [30, 40], 2.5, 10, 35, [10, 24]],
  ["burgerxana", "Burgerxana", "burger", "Burger, sendviç, fri", "#8a4b08", 4.4, [25, 35], 2, 8, 30, [11, 24]],
  ["xirt", "Xırt toyuq", "toyuq burger", "Qanad, naggets, qril toyuq", "#c4500a", 4.3, [20, 30], 2, 8, 30, [11, 23]],
  ["ocaq", "Ocaq", "milli doner", "Plov, dolma, kabab, qutab", "#7a2417", 4.9, [40, 55], 3, 15, 50, [11, 24]],
  ["susi", "Suşi bar", "susi dunya", "Roll, saşimi, ramen", "#1d3b4f", 4.7, [40, 50], 3, 20, 60, [12, 23]],
  ["kakao", "Kakao kafe", "kofe desert", "Kofe, səhər yeməyi, desert", "#4d2b1c", 4.6, [20, 30], 2, 7, 25, [8, 22]],
  ["tiflis", "Tiflis həyəti", "dunya", "Xaçapuri, xinkali, xarço", "#8c1c2b", 4.8, [35, 50], 2.5, 12, 40, [10, 24], { isNew: true }],
  ["toskana", "Toskana", "dunya pizza", "Pasta, rizotto, panna kotta", "#2f6b3a", 4.7, [35, 45], 2.5, 15, 45, [11, 24], { isNew: true }],
  ["bombay", "Bombay Biryani House", "dunya", "Biryani, karri, kabab, naan", "#c2571a", 4.6, [40, 50], 2.5, 12, 40, [11, 24], { photos: true, isNew: true }],
  ["bombey", "Bombey", "dunya", "Biryani, tikka, naan", "#b5530f", 4.5, [40, 50], 2.5, 12, 40, [11, 24], { isNew: true }],
  ["meksika", "Meksika küçəsi", "dunya", "Tako, burrito, naços", "#a8322d", 4.4, [30, 40], 2, 10, 35, [11, 24], { isNew: true }],
  ["yasil", "Yaşıl kasa", "saglam", "Poke, salat, qranola, smuzi", "#37702b", 4.7, [20, 30], 2, 9, 30, [8, 24]],
];

const shops: Row[] = [
  ["market", "OZİO onlayn marketi", "supermarket", "Gündəlik ərzaq və ev üçün mallar", "#cc1053", 4.8, [30, 45], 2.5, 15, 50, [8, 24], { ...O, banner: true }],
  ["grandmart", "Grandmart", "supermarket", "Supermarket", "#e85a1c", 4.7, [30, 40], 2, 15, 45, [0, 24], { ...O, banner: true }],
  ["bolmart", "Bolmart", "supermarket", "Supermarket", "#c22026", 4.5, [30, 45], 2, 15, 45, [8, 24], { ...O, banner: true }],
  ["vumart", "Vumart", "supermarket", "Supermarket", "#ffc000", 4.6, [30, 45], 2, 15, 45, [8, 24], { ...O, banner: true }],
  ["megastore", "Megastore", "supermarket", "Supermarket", "#e03127", 4.6, [45, 60], 3, 25, 70, [8, 24], { ...O, banner: true }],
  ["olivia", "Olivia", "kosmetika", "Makiyaj, ətir, dəriyə və saça qulluq", "#f2c9cf", 4.7, [35, 50], 3, 20, 80, [10, 24], { photos: true, isNew: true }],
  ["loccitane", "L'Occitane", "kosmetika", "Provans yağları və kremləri", "#1c2f6b", 4.8, [35, 50], 3, 20, 80, [10, 24], G],
  ["ispace", "iSpace", "elektronika", "Telefon, iPad, klaviatura, şarj, kabel", "#1d1d1f", 4.8, [30, 45], 3, 20, 150, [10, 22], { logo: true, photos: true }],
  ["ikea", "IKEA", "ev", "Mebel, mətbəx, işıq", "#0058a3", 4.7, [60, 90], 6, 30, 200, [10, 23], G],
  ["decathlon", "Decathlon", "idman", "Velosiped, fitnes, top, düşərgə", "#3643ba", 4.7, [45, 60], 4, 20, 120, [10, 24], G],
  ["adidas", "Adidas", "idman", "Krossovka və top", "#111111", 4.6, [40, 60], 3, 20, 120, [10, 24], G],
  ["oyuncaq", "Oyuncaq evi", "usaq", "Pazl, qatar, yumşaq oyuncaq", "#8a3fa0", 4.7, [30, 45], 2.5, 10, 60, [9, 23]],
  ["zoosevimliler", "ZooSevimlilər", "heyvan", "İt və pişik üçün yem, qum və qulluq vasitələri", "#3d6e8f", 4.8, [25, 40], 2, 8, 40, [9, 24], { photos: true }],
  ["vereq", "Vərəq", "kitab", "Kitab, dəftər, qələm", "#6b4a2b", 4.6, [30, 45], 2, 8, 40, [9, 22]],
  ["gul", "Gül köşkü", "gul", "Qızılgül buketləri, qutuda güllər", "#a31246", 4.8, [35, 50], 4, 20, 80, [9, 24], { photos: true }],
  ["alsovve", "Alsovve", "hediyye", "Özünüz yığdığınız hədiyyə qutuları", "#f3c3cf", 4.9, [35, 50], 3, 10, 60, [9, 23], { logo: true, photos: true, isNew: true }],
  ["goyerti", "Göyərti bazarı", "dukan", "Tərəvəz, meyvə, göyərti", "#37702b", 4.6, [25, 35], 2, 10, 35, [8, 22]],
  ["sirniyyat", "Şirniyyat qutusu", "dukan", "Tort, ekler, şokolad", "#b0466f", 4.7, [25, 35], 2, 8, 30, [9, 24]],
];

const make = (kind: Kind) => ([id, name, tagList, text, color, rate, time, fee, min, freeFrom, hours, more]: Row): Venue => ({ id, name, kind, tags: tagList.split(" "), text, color, rate, time, fee, min, freeFrom, hours, ...more });
export const venues: Venue[] = [...restaurants.map(make("restoran")), ...shops.map(make("magaza"))];

export const venueOf = (id: string) => venues.find((v) => v.id === id);
