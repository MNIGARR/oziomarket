import type { Item } from "./catalog";
import type { Group } from "./venues";
import { withoutId } from "./without";

export const group = (id: string, name: string, kind: "biri" | "coxu" | "isteye", choices: [name: string, price: number, pic?: string][]): Group => ({
  id, name, many: kind === "coxu", required: kind === "biri",
  choices: choices.map(([label, price, pic], i) => ({ id: `${id}${i + 1}`, name: label, price, ...(pic && { pic }) })),
});

export const burgerLayers: Group[] = [
  group("bulka", "Bulka", "biri", [["Küncütlü", 0, "bulka-kuncut"], ["Sadə", 0, "bulka-sade"], ["Tünd, küncütlü", 0.5, "bulka-tund"]]),
  group("kotlet", "Kotlet", "biri", [["Mal əti", 0, "mal"], ["İkiqat mal əti", 4, "mal-2"], ["Xırtıldayan toyuq", 0, "toyuq"]]),
  group("pendir", "Pendir", "biri", [["Çedar", 0, "cedar"], ["Ağ pendir", 0, "ag-pendir"], ["Pendirsiz", 0, "pendirsiz"]]),
  group("sous", "Sous", "biri", [["Ketçup", 0, "sous-ketcup"], ["Mayonez", 0, "sous-mayonez"], ["Barbekyu", 0, "sous-barbekyu"], ["Acı sous", 0, "sous-aci"], ["Soussuz", 0, "soussuz"]]),
  group("elave", "Əlavələr", "coxu", [["Kahı", 0.5, "kahi"], ["Pomidor", 0.5, "pomidor"], ["Qırmızı soğan", 0.5, "sogan"], ["Turşu xiyar", 0.5, "xiyar"], ["Xalapenyo", 0.5, "xalapenyo"]]),
];
export const pizzaLayers: Group[] = [
  group("xemir", "Xəmir", "biri", [["Klassik", 0, "klassik"], ["Nazik", 0, "nazik"]]),
  group("sous", "Sous", "biri", [["Pomidor sousu", 0, "sous-pomidor"], ["Ranç", 0, "sous-ranc"], ["Barbekyu", 0, "sous-barbekyu"]]),
  group("pendir", "Pendir", "biri", [["Mozzarella", 0, "mozzarella"], ["İkiqat mozzarella", 2, "mozzarella-2"], ["Mozzarella və çedar", 1.5, "mozzarella-cedar"], ["Dörd pendir", 3, "dord-pendir"]]),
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
const wrapSauces: [string, number, string][] = [["Mayonez", 0, "sous-mayonez"], ["Ranç", 0, "sous-ranc"], ["Ketçup", 0, "sous-ketcup"], ["Barbekyu", 0, "sous-barbekyu"], ["Acı sous", 0, "sous-aci"], ["Soussuz", 0, "soussuz"]];
const wrapCheese: [string, number, string][] = [["Ərimiş pendir", 1, "erimis-pendir"], ["Ağ pendir", 1, "ag-pendir"], ["Pendirsiz", 0, "pendirsiz"]];
export const rollLayers: Group[] = [
  group("iclik", "İçlik", "biri", [["Xırtıldayan toyuq", 0, "strips"], ["Toyuq dönər", 0, "toyuq-doner"], ["Ət dönər", 1.5, "et-doner"], ["Qril kotlet", 1, "mal"], ["Balıq", 1, "baliq"]]),
  group("pendir", "Pendir", "biri", wrapCheese),
  group("sous", "Sous", "biri", wrapSauces),
  group("elave", "Əlavələr", "coxu", wrapExtras),
];
export const donerLayers: Group[] = [
  group("corek", "Çörək", "biri", [["Təndir çörəyi", 0, "tendir"], ["Lavaş", 0, "lavas"], ["Türk çörəyi", 0, "turk"], ["Tombik", 0.5, "tombik"]]),
  group("et", "Ət", "biri", [["Toyuq", 0, "toyuq-doner"], ["Mal əti", 2, "et-doner"], ["İkiqat toyuq", 2.5, "toyuq-doner-2"], ["İkiqat mal əti", 5, "et-doner-2"]]),
  group("pendir", "Pendir", "biri", wrapCheese),
  group("sous", "Sous", "biri", wrapSauces),
  group("elave", "Əlavələr", "coxu", wrapExtras),
];
const layersFor = { burger: burgerLayers, pizza: pizzaLayers, roll: rollLayers, doner: donerLayers };

// Separate catalogue IDs keep saved standard recipes and their choice IDs valid.
export const customSuffix = "-ozum";

export function customMeal(item: Item): Item {
  const build = item.customizable;
  if (!build) return item;
  const fixed = item.groups?.filter(g => g.id !== "elave" && g.id !== withoutId && !g.choices.some(c => c.pic)) ?? [];
  return {
    ...item, build, recipe: undefined, customizable: undefined, id: item.id + customSuffix,
    text: "Hazır resept əvəzinə inqrediyentləri özünüz seçin.",
    groups: [...fixed, ...layersFor[build]],
  };
}
