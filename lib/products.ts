import { itemOf, type Item } from "./catalog";

/* Restoranlar səhifəsinin başındakı slaydlar. Kataloqu oxuyur, ona görə yalnız serverdə import et (tipdən başqa). */

type Product = {
  id: string;
  name: string;
  /** Seçim zolağında görünən qısa ad */
  short: string;
  text: string;
  /** Səbətə atılan kataloq məhsulu. Qiymət də oradan oxunur. */
  item: string;
  bg: string;
  light: string;
  ink: string;
};

const products: Product[] = [
  { id: "pizza", name: "Pizza", short: "Pizza", item: "pizza-evi.marqarita", text: "Pomidor, reyhan və dilimdən ayrılmaq istəməyən ərimiş pendir.", bg: "#b9151b", light: "#df3a2c", ink: "#fff3df" },
  { id: "burger", name: "Burger", short: "Burger", item: "burgerxana.burger", text: "Küncütlü bulka, manqal iyi verən kotlet, ərimiş çedar, pomidor və təzə kahı.", bg: "#f4b50f", light: "#ffd654", ink: "#3b1a04" },
  { id: "naggets", name: "Naggets", short: "Naggets", item: "xirt.naggets", text: "Çölü xırtıldayır, içi yumşaq toyuqdur. Bölüşüb-bölüşməmək sizin işinizdir.", bg: "#ee7411", light: "#ff9d42", ink: "#2d0f02" },
  { id: "fri", name: "Kartof fri", short: "Kartof fri", item: "burgerxana.fri", text: "Qızılı, isti, bir az duzlu. Ən dadlıları həmişə qutunun dibində qalır.", bg: "#b8135a", light: "#dd3d7f", ink: "#fff0e6" },
  { id: "kokteyl", name: "Şokoladlı kokteyl", short: "Kokteyl", item: "kakao.sokoladli-kokteyl", text: "Soyuq şokoladlı süd, çalınmış qaymaq və stəkanın divarından axan şokolad.", bg: "#4d2b1c", light: "#7a4a31", ink: "#ffeedd" },
];

/** goods: səbətə atılan məhsul, recipe: resept. scene: şəkil əvəzinə öz animasiyası, ms: slaydın müddəti */
export type Slide = Omit<Product, "item"> & { goods?: Item; recipe?: { href: string; time: number }; scene?: "tiramisu" | "kabab"; ms?: number };

/** Satılmayan və ya bitən məhsul slaydda görünmür */
export const slides: Slide[] = products.flatMap((p) => {
  const goods = itemOf(p.item);
  return goods && !goods.out ? [{ ...p, goods }] : [];
});
