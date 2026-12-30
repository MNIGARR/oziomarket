import type { Row } from "./menus";

export const section = "Orqanik məhsullar";
const products: [string, string, string, string, number, number?][] = [
  ["alma", "Meyvə", "alma", "1 kq", 2.49, 2.99],
  ["pomidor", "Tərəvəz", "pomidor", "1 kq", 3.29, 3.99],
  ["kahi", "Tərəvəz", "kahı", "1 ədəd", 1.79, 2.19],
  ["yumurta", "Yumurta", "kənd yumurtası", "10 ədəd", 4.99, 5.99],
  ["sud", "Süd məhsulları", "süd", "1 l", 2.89, 3.29],
  ["pendir", "Pendir", "ağ pendir", "1 kq", 9.99, 11.79],
  ["portagal", "Meyvə", "portağal", "1 kq", 3.49],
  ["kok", "Tərəvəz", "kök", "1 kq", 1.99],
  ["et", "Ət və toyuq", "mal əti", "1 kq", 21.99],
  ["toyuq", "Ət və toyuq", "toyuq filesi", "1 kq", 11.49],
  ["merci", "Taxıl və paxlalılar", "qırmızı mərcimək", "500 q", 3.79],
  ["yag", "Yağlar", "zeytun yağı", "500 ml", 15.99],
  ["yulaf", "Taxıl və paxlalılar", "yulaf", "500 q", 4.25],
  ["qatiq", "Süd məhsulları", "qatıq", "500 q", 2.69],
  ["holland", "Pendir", "Holland pendiri", "500 q", 8.99],
  ["xiyar", "Tərəvəz", "xiyar", "1 kq", 2.79],
];

export const organic: Row[] = products.map(([id, group, name, unit, price, was]) =>
  ["organic-" + id, "Orqanik " + name, unit, price, group, { was, image: `/foods/organic/${id}.webp` }]);
