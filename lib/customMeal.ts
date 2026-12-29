import type { Build } from "./builder";
import type { Item } from "./catalog";
import type { Group } from "./venues";
import { withoutId } from "./without";

export const group = (id: string, name: string, kind: "biri" | "coxu" | "isteye", choices: [name: string, price: number, pic?: string][]): Group => ({
  id, name, many: kind === "coxu", required: kind === "biri",
  choices: choices.map(([label, price, pic], i) => ({ id: `${id}${i + 1}`, name: label, price, ...(pic && { pic }) })),
});

/*
 * Hər inqrediyentin öz qiyməti var, yığılan məhsulun qiyməti onların cəmidir (lib/order.ts, unitPrice).
 * Hazır məhsula əlavə olunan eyni inqrediyent də bu qiymətədir (lib/menus.ts: pizzaExtra, burgerExtra).
 */
export const burgerLayers: Group[] = [
  group("bulka", "Bulka", "biri", [["Küncütlü", 1.5, "bulka-kuncut"], ["Sadə", 1.5, "bulka-sade"], ["Tünd, küncütlü", 2, "bulka-tund"]]),
  group("kotlet", "Kotlet", "biri", [["Mal əti", 4, "mal"], ["İkiqat mal əti", 8, "mal-2"], ["Xırtıldayan toyuq", 4, "toyuq"]]),
  group("pendir", "Pendir", "biri", [["Çedar", 1, "cedar"], ["Ağ pendir", 1, "ag-pendir"], ["Pendirsiz", 0, "pendirsiz"]]),
  group("sous", "Sous", "biri", [["Ketçup", 0.5, "sous-ketcup"], ["Mayonez", 0.5, "sous-mayonez"], ["Barbekyu", 0.5, "sous-barbekyu"], ["Acı sous", 0.5, "sous-aci"], ["Soussuz", 0, "soussuz"]]),
  group("elave", "Əlavələr", "coxu", [["Kahı", 0.5, "kahi"], ["Pomidor", 0.5, "pomidor"], ["Qırmızı soğan", 0.5, "sogan"], ["Turşu xiyar", 0.5, "xiyar"], ["Xalapenyo", 0.5, "xalapenyo"]]),
];
export const pizzaLayers: Group[] = [
  group("xemir", "Xəmir", "biri", [["Klassik", 7, "klassik"], ["Nazik", 7, "nazik"]]),
  group("sous", "Sous", "biri", [["Pomidor sousu", 1, "sous-pomidor"], ["Ranç", 1, "sous-ranc"], ["Barbekyu", 1, "sous-barbekyu"]]),
  group("pendir", "Pendir", "biri", [["Mozzarella", 2, "mozzarella"], ["İkiqat mozzarella", 4, "mozzarella-2"], ["Mozzarella və çedar", 3.5, "mozzarella-cedar"], ["Dörd pendir", 5, "dord-pendir"]]),
  group("elave", "Əlavələr", "coxu", [
    ["Pepperoni", 2.5, "pepperoni"], ["Toyuq", 2.5, "p-toyuq"], ["Qiymə", 2.5, "qiyme"], ["Göbələk", 1.5, "gobelek"],
    ["Pomidor", 1, "pomidor"], ["Bolqar bibəri", 1, "bibor"], ["Qırmızı soğan", 0.5, "p-sogan"], ["Qara zeytun", 1, "zeytun"],
    ["Xalapenyo", 0.5, "xalapenyo"], ["Ananas", 1.5, "ananas"], ["Qarğıdalı", 1, "qargidali"], ["Reyhan", 0.5, "reyhan"],
  ]),
];

/* Roll və dönər: içliklərin şəkli və qatı lib/wraps.ts faylındadır */
const wrapExtras: [string, number, string][] = [
  ["Kahı", 0.5, "kahi"], ["Pomidor", 0.5, "pomidor"], ["Turşu xiyar", 0.5, "xiyar"], ["Təzə xiyar", 0.5, "teze-xiyar"], ["Qırmızı soğan", 0.5, "sogan"], ["Kələm", 0.5, "kelem"],
  ["Göyərti", 0.5, "goyerti"], ["Kartof fri", 1, "fri"], ["Xalapenyo", 0.5, "xalapenyo"], ["Qara zeytun", 0.5, "zeytun"],
];
const wrapSauces: [string, number, string][] = [["Mayonez", 0.5, "sous-mayonez"], ["Ranç", 0.5, "sous-ranc"], ["Ketçup", 0.5, "sous-ketcup"], ["Barbekyu", 0.5, "sous-barbekyu"], ["Acı sous", 0.5, "sous-aci"], ["Soussuz", 0, "soussuz"]];
const wrapCheese: [string, number, string][] = [["Ərimiş pendir", 1, "erimis-pendir"], ["Ağ pendir", 1, "ag-pendir"], ["Pendirsiz", 0, "pendirsiz"]];
export const rollLayers: Group[] = [
  group("iclik", "İçlik", "biri", [["Xırtıldayan toyuq", 3, "strips"], ["Toyuq dönər", 3, "toyuq-doner"], ["Ət dönər", 4.5, "et-doner"], ["Qril kotlet", 4, "mal"], ["Balıq", 4, "baliq"]]),
  group("pendir", "Pendir", "biri", wrapCheese),
  group("sous", "Sous", "biri", wrapSauces),
  group("elave", "Əlavələr", "coxu", wrapExtras),
];
export const donerLayers: Group[] = [
  group("corek", "Çörək", "biri", [["Təndir çörəyi", 1, "tendir"], ["Lavaş", 1, "lavas"], ["Türk çörəyi", 1, "turk"], ["Tombik", 1.5, "tombik"]]),
  group("et", "Ət", "biri", [["Toyuq", 3, "toyuq-doner"], ["Mal əti", 5, "et-doner"], ["İkiqat toyuq", 5.5, "toyuq-doner-2"], ["İkiqat mal əti", 8, "et-doner-2"]]),
  group("pendir", "Pendir", "biri", wrapCheese),
  group("sous", "Sous", "biri", wrapSauces),
  group("elave", "Əlavələr", "coxu", wrapExtras),
];
/** Seçimlərdə olmayan əsasın qiyməti: rollun lavaşı əvvəlcədən sərilib, qalanlarında xəmir və çörək seçilir */
const bases = { burger: 0, pizza: 0, roll: 1, doner: 0 };
/** Yığılan məhsulun qiyməti. base: heç nə seçilməyəndə, price: ən ucuz variantı, kartda "10 ₼-dan" kimi görünür. */
export const buildPrice = (build: Build, groups: Group[]) => ({
  base: bases[build],
  price: groups.filter((g) => g.required).reduce((n, g) => n + Math.min(...g.choices.map((c) => c.price)), bases[build]),
});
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
