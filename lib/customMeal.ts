import type { Item } from "./catalog";
import type { Group } from "./venues";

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

// Separate catalogue IDs keep saved standard recipes and their choice IDs valid.
export const customSuffix = "-ozum";

export function customMeal(item: Item): Item {
  const build = item.customizable;
  if (!build) return item;
  const fixed = item.groups?.filter(g => g.id !== "elave") ?? [];
  return {
    ...item, build, recipe: undefined, customizable: undefined, id: item.id + customSuffix,
    text: "Hazır resept əvəzinə inqrediyentləri özünüz seçin.",
    groups: [...fixed, ...(build === "pizza" ? pizzaLayers : burgerLayers)],
  };
}
