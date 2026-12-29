import type { Build } from "./builder";
import type { Item } from "./catalog";
import type { Group } from "./venues";
import { withoutId } from "./without";

export const group = (id: string, name: string, kind: "biri" | "coxu" | "isteye", choices: [name: string, price: number, pic?: string][]): Group => ({
  id, name, many: kind === "coxu", required: kind === "biri",
  choices: choices.map(([label, price, pic], i) => ({ id: `${id}${i + 1}`, name: label, price, ...(pic && { pic }) })),
});

type Extra = [name: string, price: number, pic: string];
/** Hazır məhsula və yığılan yeməyə əlavə olunan souslar. Burgerdə və rollda ranç mayonezin, şirin çili ketçupun qatı ilə göstərilir (lib/builder.ts, lib/wraps.ts). */
const sauceGroup = (list: Extra[]) => group("elave-sous", "Əlavə sous", "coxu", list);
const dips: Extra[] = [["Ketçup", 0.5, "sous-ketcup"], ["Mayonez", 0.5, "sous-mayonez"], ["Barbekyu", 0.5, "sous-barbekyu"], ["Acı sous", 0.5, "sous-aci"], ["Ranç", 0.5, "sous-ranc"], ["Şirin çili", 0.5, "sous-cili"]];
const burgerSauces = sauceGroup([...dips, ["Avokado sousu", 1.5, "avokado"]]);
const wrapDips = sauceGroup(dips);
const pizzaSauces = sauceGroup([
  ["Pomidor sousu", 1, "sous-pomidor"], ["Ranç", 1, "sous-ranc"], ["Barbekyu", 1, "sous-barbekyu"], ["Ketçup", 1, "sous-ketcup"], ["Mayonez", 1, "sous-mayonez"],
  ["Acı sous", 1, "sous-aci"], ["Baffalo", 1, "sous-baffalo"], ["Şirin çili", 1, "sous-cili"], ["Burger sousu", 1, "sous-sari"],
]);

/*
 * Əlavələrin siyahıları. Seçimin id-si sırasıdır və səbətdə saxlanır: yenisini yalnız sona yazın.
 * Hər pic-in qatı olmalıdır: burger və pizza lib/builder.ts, roll və dönər lib/wraps.ts.
 */
const burgerSides: Extra[] = [
  ["Xırtıldayan toyuq", 4, "toyuq"], ["Balıq", 4, "baliq"], ["Didilmiş ət", 4, "tiftik"], ["Ağ pendir", 1, "ag-pendir"],
  ["Qızardılmış soğan", 1, "halqa"], ["Kartof kotleti", 1.5, "kartof"], ["Kartof çubuqları", 1, "fri"],
];
const pizzaMore: Extra[] = [
  ["Sosis", 2.5, "sosis"], ["Hinduşka", 2.5, "hinduska"], ["Tunes", 3, "tuna"], ["Didilmiş ət", 3, "tiftik"], ["Ağ pendir", 2, "p-ag-pendir"], ["Parmezan", 2, "parmezan"],
  ["Ənginar", 2, "enginar"], ["Turşu xiyar", 0.5, "xiyar"], ["Kartof fri", 1, "fri"],
];
export const burgerExtra = group("elave", "Əlavələr", "coxu", [
  ["Əlavə çedar", 1, "cedar"], ["Əlavə kotlet", 4, "mal"], ["Turşu xiyar", 0.5, "xiyar"], ["Soğansız", 0, "sogansiz"],
  ["Kahı", 0.5, "kahi"], ["Pomidor", 0.5, "pomidor"], ["Qırmızı soğan", 0.5, "sogan"], ["Xalapenyo", 0.5, "xalapenyo"], ...burgerSides,
]);
/** Soğansız resept üçün eyni əlavələr */
export const cheeseExtra = { ...burgerExtra, choices: burgerExtra.choices.filter((o) => o.pic !== "sogansiz") };
export const pizzaExtra = group("elave", "Əlavələr", "coxu", [
  ["Mozzarella", 2, "mozzarella"], ["Göbələk", 1.5, "gobelek"], ["Qara zeytun", 1, "zeytun"], ["Acı bibər", 0.5, "xalapenyo"],
  ["Çedar", 2, "mozzarella-cedar"], ["Pepperoni", 2.5, "pepperoni"], ["Toyuq", 2.5, "p-toyuq"], ["Qiymə", 2.5, "qiyme"],
  ["Pomidor", 1, "pomidor"], ["Bolqar bibəri", 1, "bibor"], ["Qırmızı soğan", 0.5, "p-sogan"], ["Ananas", 1.5, "ananas"], ["Qarğıdalı", 1, "qargidali"], ["Reyhan", 0.5, "reyhan"], ...pizzaMore,
]);

/*
 * Hər inqrediyentin öz qiyməti var, yığılan məhsulun qiyməti onların cəmidir (lib/order.ts, unitPrice).
 * Hazır məhsula əlavə olunan eyni inqrediyent də bu qiymətədir (pizzaExtra, burgerExtra).
 */
export const burgerLayers: Group[] = [
  group("bulka", "Bulka", "biri", [["Küncütlü", 1.5, "bulka-kuncut"], ["Sadə", 1.5, "bulka-sade"], ["Tünd, küncütlü", 2, "bulka-tund"]]),
  group("kotlet", "Kotlet", "biri", [["Mal əti", 4, "mal"], ["İkiqat mal əti", 8, "mal-2"], ["Xırtıldayan toyuq", 4, "toyuq"]]),
  group("pendir", "Pendir", "biri", [["Çedar", 1, "cedar"], ["Ağ pendir", 1, "ag-pendir"], ["Pendirsiz", 0, "pendirsiz"]]),
  group("sous", "Sous", "biri", [["Ketçup", 0.5, "sous-ketcup"], ["Mayonez", 0.5, "sous-mayonez"], ["Barbekyu", 0.5, "sous-barbekyu"], ["Acı sous", 0.5, "sous-aci"], ["Soussuz", 0, "soussuz"]]),
  group("elave", "Əlavələr", "coxu", [["Kahı", 0.5, "kahi"], ["Pomidor", 0.5, "pomidor"], ["Qırmızı soğan", 0.5, "sogan"], ["Turşu xiyar", 0.5, "xiyar"], ["Xalapenyo", 0.5, "xalapenyo"],
    ["Mal əti kotleti", 4, "mal"], ["Çedar", 1, "cedar"], ...burgerSides]),
  burgerSauces,
];
export const pizzaLayers: Group[] = [
  group("xemir", "Xəmir", "biri", [["Klassik", 7, "klassik"], ["Nazik", 7, "nazik"]]),
  group("sous", "Sous", "biri", [["Pomidor sousu", 1, "sous-pomidor"], ["Ranç", 1, "sous-ranc"], ["Barbekyu", 1, "sous-barbekyu"]]),
  group("pendir", "Pendir", "biri", [["Mozzarella", 2, "mozzarella"], ["İkiqat mozzarella", 4, "mozzarella-2"], ["Mozzarella və çedar", 3.5, "mozzarella-cedar"], ["Dörd pendir", 5, "dord-pendir"]]),
  group("elave", "Əlavələr", "coxu", [
    ["Pepperoni", 2.5, "pepperoni"], ["Toyuq", 2.5, "p-toyuq"], ["Qiymə", 2.5, "qiyme"], ["Göbələk", 1.5, "gobelek"],
    ["Pomidor", 1, "pomidor"], ["Bolqar bibəri", 1, "bibor"], ["Qırmızı soğan", 0.5, "p-sogan"], ["Qara zeytun", 1, "zeytun"],
    ["Xalapenyo", 0.5, "xalapenyo"], ["Ananas", 1.5, "ananas"], ["Qarğıdalı", 1, "qargidali"], ["Reyhan", 0.5, "reyhan"], ...pizzaMore,
  ]),
  pizzaSauces,
];

/* Roll və dönər: içliklərin şəkli və qatı lib/wraps.ts faylındadır */
const wrapExtras: Extra[] = [
  ["Kahı", 0.5, "kahi"], ["Pomidor", 0.5, "pomidor"], ["Turşu xiyar", 0.5, "xiyar"], ["Təzə xiyar", 0.5, "teze-xiyar"], ["Qırmızı soğan", 0.5, "sogan"], ["Kələm", 0.5, "kelem"],
  ["Göyərti", 0.5, "goyerti"], ["Kartof fri", 1, "fri"], ["Xalapenyo", 0.5, "xalapenyo"], ["Qara zeytun", 0.5, "zeytun"],
  ["Toyuq dönər", 3, "toyuq-doner"], ["Ət dönər", 4.5, "et-doner"], ["Xırtıldayan toyuq", 3, "strips"], ["Qril kotlet", 4, "mal"], ["Balıq", 4, "baliq"],
  ["Ərimiş pendir", 1, "erimis-pendir"], ["Ağ pendir", 1, "ag-pendir"], ["Kartof", 1, "kartof"],
];
const wrapExtra = group("elave", "Əlavələr", "coxu", wrapExtras);
const wrapSauces: Extra[] = [["Mayonez", 0.5, "sous-mayonez"], ["Ranç", 0.5, "sous-ranc"], ["Ketçup", 0.5, "sous-ketcup"], ["Barbekyu", 0.5, "sous-barbekyu"], ["Acı sous", 0.5, "sous-aci"], ["Soussuz", 0, "soussuz"]];
const wrapCheese: Extra[] = [["Ərimiş pendir", 1, "erimis-pendir"], ["Ağ pendir", 1, "ag-pendir"], ["Pendirsiz", 0, "pendirsiz"]];
export const rollLayers: Group[] = [
  group("iclik", "İçlik", "biri", [["Xırtıldayan toyuq", 3, "strips"], ["Toyuq dönər", 3, "toyuq-doner"], ["Ət dönər", 4.5, "et-doner"], ["Qril kotlet", 4, "mal"], ["Balıq", 4, "baliq"]]),
  group("pendir", "Pendir", "biri", wrapCheese),
  group("sous", "Sous", "biri", wrapSauces),
  wrapExtra,
  wrapDips,
];
export const donerLayers: Group[] = [
  group("corek", "Çörək", "biri", [["Təndir çörəyi", 1, "tendir"], ["Lavaş", 1, "lavas"], ["Türk çörəyi", 1, "turk"], ["Tombik", 1.5, "tombik"]]),
  group("et", "Ət", "biri", [["Toyuq", 3, "toyuq-doner"], ["Mal əti", 5, "et-doner"], ["İkiqat toyuq", 5.5, "toyuq-doner-2"], ["İkiqat mal əti", 8, "et-doner-2"]]),
  group("pendir", "Pendir", "biri", wrapCheese),
  group("sous", "Sous", "biri", wrapSauces),
  wrapExtra,
  wrapDips,
];
/** Seçimlərdə olmayan əsasın qiyməti: rollun lavaşı əvvəlcədən sərilib, qalanlarında xəmir və çörək seçilir */
const bases = { burger: 0, pizza: 0, roll: 1, doner: 0 };
/** Yığılan məhsulun qiyməti. base: heç nə seçilməyəndə, price: ən ucuz variantı, kartda "10 ₼-dan" kimi görünür. */
export const buildPrice = (build: Build, groups: Group[]) => ({
  base: bases[build],
  price: groups.filter((g) => g.required).reduce((n, g) => n + Math.min(...g.choices.map((c) => c.price)), bases[build]),
});
/** Resepti olan hazır məhsulun əlavələri: menyuda öz siyahısı yazılmayıbsa, bu növün bütün inqrediyentləri və sousları */
const extrasFor = { burger: [cheeseExtra, burgerSauces], pizza: [pizzaExtra, pizzaSauces], roll: [wrapExtra, wrapDips], doner: [wrapExtra, wrapDips] };
export const withExtras = (build: Build, groups: Group[] = []): Group[] => [...groups, ...extrasFor[build].filter((e) => !groups.some((g) => g.id === e.id))];

const layersFor = { burger: burgerLayers, pizza: pizzaLayers, roll: rollLayers, doner: donerLayers };

// Separate catalogue IDs keep saved standard recipes and their choice IDs valid.
export const customSuffix = "-ozum";

export function customMeal(item: Item): Item {
  const build = item.customizable;
  if (!build) return item;
  const fixed = item.groups?.filter(g => g.id !== "elave" && g.id !== withoutId && !g.choices.some(c => c.pic)) ?? [];
  const groups = [...fixed, ...layersFor[build]];
  return {
    ...item, ...buildPrice(build, groups), from: true, was: undefined, groups, build, recipe: undefined, customizable: undefined, id: item.id + customSuffix,
    text: `Hazır resept əvəzinə inqrediyentləri özünüz seçin. ${build === "roll" ? "Qiymət lavaşdan və seçdiyiniz inqrediyentlərdən" : "Qiymət seçdiyiniz inqrediyentlərdən"} yığılır.`,
  };
}
