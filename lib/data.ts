export type Service = {
  id: string;
  name: string;
  href: string;
  cardIcon: string;
  description: string;
};

export type Category = { id: string; name: string; href: string; icon: string };

/* "/#..." – hələ öz səhifəsi olmayan bölmələr */
export const services: Service[] = [
  { id: "marketplace", href: "/marketplace", name: "Mağazalar", cardIcon: "cartfill", description: "Ərzaq, elektronika, geyim, ev və daha çox" },
  { id: "restoranlar", href: "/restoranlar", name: "Restoranlar", cardIcon: "fork", description: "KFC, McDonald's, dönər, pizza və digər restoranlar" },
  { id: "organic", href: "/#organic", name: "Orqanik", cardIcon: "leaf", description: "Təbii və ekoloji təmiz məhsullar" },
  { id: "kuryer", href: "/kuryer", name: "Kuryer", cardIcon: "moped", description: "Kuryer olmaq, kuryerin işi, qazancı və qeydiyyat" },
  { id: "recipes", href: "/reseptler", name: "Reseptlər", cardIcon: "chef", description: "Viral reseptlər və reseptə uyğun məhsul sifarişi" },
];

export const categories: Category[] = [
  { id: "erzaq", href: "/marketplace?nov=supermarket", name: "Ərzaq", icon: "supermarket" },
  { id: "meyve-terevez", href: "/mekan/goyerti", name: "Meyvə və Tərəvəz", icon: "dukan" },
  { id: "et-mehsullari", href: "/axtar?q=mal+əti", name: "Ət məhsulları", icon: "et" },
  { id: "elektronika", href: "/marketplace?nov=elektronika", name: "Elektronika", icon: "elektronika" },
  { id: "geyim", href: "/#geyim", name: "Geyim", icon: "geyim" },
  { id: "idman", href: "/marketplace?nov=idman", name: "İdman", icon: "idman" },
  { id: "ev-meiset", href: "/marketplace?nov=ev", name: "Ev və məişət", icon: "ev" },
  { id: "usaq-mehsullari", href: "/marketplace?nov=usaq", name: "Uşaq məhsulları", icon: "usaq" },
  { id: "gozellik-qulluq", href: "/marketplace?nov=kosmetika", name: "Gözəllik və qulluq", icon: "kosmetika" },
  { id: "ev-heyvanlari", href: "/marketplace?nov=heyvan", name: "Ev heyvanları", icon: "heyvan" },
];

export const perks = [
  { icon: "bolt", text: "Sürətli çatdırılma" },
  { icon: "percent", text: "Sərfəli təkliflər" },
  { icon: "shield", text: "Etibarlı xidmət" },
];

export const benefits = [
  { icon: "truck", lines: ["Eyni gün", "çatdırılma"] },
  { icon: "star", lines: ["Geniş məhsul", "çeşidi"] },
  { icon: "percent", lines: ["Sərfəli", "qiymətlər"] },
  { icon: "shield", lines: ["Təhlükəsiz", "ödəniş"] },
  { icon: "headset", lines: ["24/7", "dəstək"] },
];

/** ozio.az saytındakı açıq nömrə */
export const supportPhone = "+994 55 900 43 08";

export const cities = ["Bakı", "Sumqayıt", "Gəncə"];
