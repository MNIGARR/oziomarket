import { itemOf, type Item } from "./catalog";
import type { ShopModel } from "./shopScene";

/* Restoranlar və Mağazalar səhifələrinin başındakı slaydlar. Kataloqu oxuyur, ona görə yalnız serverdə import et (tipdən başqa). */

type Product = {
  id: string;
  name: string;
  /** Seçim zolağında görünən qısa ad */
  short: string;
  text: string;
  /** Səbətə atılan kataloq məhsulu. Qiymət də oradan oxunur. */
  item: string;
  /** Slayd bir məhsul yox, mağazanın rəfidir: düymə ora aparır, item isə ən ucuz qiyməti verir */
  shop?: string;
  /** Şəkil əvəzinə öz animasiyası */
  scene?: "tiramisu" | "kabab" | "soba" | ShopModel;
  /** Slaydın müddəti */
  ms?: number;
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

const shopProducts: Product[] = [
  { id: "iphone", name: "iPhone 17\u00a0Pro", short: "iPhone", item: "ispace.iphone-17-pro", text: "Narıncı korpus, 6,3 düymlük ekran, A19 Pro və 4x optik zum. Qutudan çıxan kimi əldən düşmür.", bg: "#14264f", light: "#30549c", ink: "#fff1e6" },
  { id: "nar", name: "Göyçay narı", short: "Nar", item: "goyerti.nar", text: "Dənəsi iri, suyu bol. Təmizləmək vaxt aparır, yemək isə bir dəqiqə.", bg: "#2c6a35", light: "#4c9750", ink: "#fff6e3" },
  { id: "krossovka", name: "Yüngül krossovka", short: "Krossovka", item: "adidas.stan", shop: "/mekan/adidas", scene: "krossovka", ms: 7000, text: "Gəzintiyə də, məşqə də. Samba, Superstar və Stan Smith Adidas mağazasındadır.", bg: "#c92a43", light: "#ee5d68", ink: "#fff4f0" },
  { id: "rubik", name: "Rubik kubu", short: "Rubik", item: "oyuncaq.rubik", scene: "rubik", ms: 7500, text: "Sürətli fırlanan 3×3 kubik. Qarışdırmaq asandır, yığmaq isə sizin işinizdir.", bg: "#f4b50f", light: "#ffd654", ink: "#3b1a04" },
  { id: "voleybol", name: "Voleybol topu", short: "Voleybol", item: "decathlon.voleybol", text: "Çimərlik üçün 5 ölçülü top. Komandanı siz yığın, topu biz gətirək.", bg: "#0b6f84", light: "#2ba3b8", ink: "#f0fbff" },
];

/** goods: səbətə atılan məhsul, recipe: resept, shelf: mağazanın rəfi */
export type Slide = Omit<Product, "item" | "shop"> & { goods?: Item; recipe?: { href: string; time: number }; shelf?: { href: string; price: number } };

/** Satılmayan və ya bitən məhsul slaydda görünmür */
const onSale = (list: Product[]): Slide[] => list.flatMap(({ item, shop, ...p }) => {
  const goods = itemOf(item);
  if (!goods || goods.out) return [];
  return [shop ? { ...p, shelf: { href: shop, price: goods.price } } : { ...p, goods }];
});

export const slides = onSale(products);
export const shopSlides = onSale(shopProducts);
