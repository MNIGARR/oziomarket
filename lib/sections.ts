import { venueOf } from "./venues";

/** Məkan səhifəsinin yuxarısındakı kateqoriya. sections birdən çoxdursa, basanda alt kateqoriyalar açılır. */
export type Category = { name: string; icon: string; sections: string[] };

/** Supermarketlərin ortaq rəfi (grocery.ts) böyük kateqoriyalara bölünür. Səhifədə də bu sıra ilə gəlir. */
const aisles: Category[] = [
  { name: "Süd, çörək, səhər yeməyi", icon: "bread", sections: ["Süd və kərə yağı", "Çörək və kruassan", "Səhər yeməyi və bar", "Mürəbbə, krem, halva"] },
  { name: "İçkilər", icon: "glass", sections: ["Su", "Şirə və kompot", "Qazlı içki və enerji", "Çay", "Kofe", "Spirtli içki, 18+"] },
  { name: "Şirniyyat və qəlyanaltı", icon: "cookie", sections: ["Şokolad və konfet", "Peçenye, vafli, keks", "Çips və tum"] },
  { name: "Makaron, yarma, un, yağ", icon: "grains", sections: ["Makaron", "Düyü, yarma, paxla", "Un və şəkər", "Şirniyyat bişirmək üçün", "Bitki yağı və marqarin"] },
  { name: "Sous və ədviyyat", icon: "pepper", sections: ["Sous və tomat", "Ədviyyat"] },
  { name: "Balıq, konserv, hazır yemək", icon: "fish", sections: ["Balıq və dəniz məhsulları", "Konserv", "Tez hazırlanan yemək"] },
  { name: "Ev və təmizlik", icon: "spray", sections: ["Camaşır yumaq", "Təmizlik və gigiyena", "Ev və dəftərxana"] },
];

/** Bölmənin adındakı sözə görə ikon (public/icons.svg). Birinci uyğun gələn götürülür, ona görə dəqiq sözlər əvvəldədir. */
const icons: [RegExp, string][] = [
  [/happy meal|hədiyyə/, "gift"],
  [/uşaq|kiçiklər/, "baby"],
  [/paylaşmaq|family|setlər/, "users"],
  [/^it üçün/, "dog"],
  [/^pişik/, "cat"],
  [/səhər/, "sunrise"],
  [/frappuccino|milkşeyk|chillata|limonad|şirə|smuzi|sərinləşdirici|refresha|^içki/, "glass"],
  [/kofe|mccafé|matcha|isti içki|köpüklü|stəkan/, "coffee"],
  [/kruassan pizza|pizza|pide|lahmacun|papadias|çilili/, "pizza"],
  [/dünya/, "globe"],
  [/boks|səbət|basket|qutu|götürün/, "package"],
  [/burger|kombo/, "hamburger"],
  [/toyuq/, "drumstick"],
  [/salat|poke|kasa|biryani|düyü/, "bowl"],
  [/şorba|pasta|mərci|isti yemək|^isti$|əsas yemək/, "soup"],
  [/dondurma|desert/, "ice-cream"],
  [/kruassan|sendviç|tvister|^rol$|bükmə|şaurma|çörək|xəmir və şorba/, "bread"],
  [/ət dönər|özəl dönər|ət yemək|^ət, |kabab/, "steak"],
  [/balıq/, "fish"],
  [/^roll$/, "onigiri"],
  [/sous/, "drop"],
  [/peçenye/, "cookie"],
  [/şirniyyat|tort|rulet|donat|dilim/, "cake"],
  [/kartof|qəlyanaltı|yanında/, "popcorn"],
  [/panir|tərəvəz|göyərti/, "carrot"],
  [/meyvə/, "orange"],
  [/yemək/, "pot"],
  [/qızılgül|buket|qarışıq/, "flower"],
  [/^telefon/, "phone"],
  [/ipad/, "tablet"],
  [/klaviatura/, "keyboard"],
  [/siçan/, "mouse"],
  [/powerbank/, "battery"],
  [/simsiz/, "bolt"],
  [/şarj/, "plug"],
  [/kabel|hab və/, "plugs"],
  [/makiyaj|ətir|dəriyə/, "sparkle"],
  [/aksesuar/, "headphones"],
  [/mebel/, "armchair"],
  [/mətbəx/, "pot"],
  [/yataq/, "bed"],
  [/velosiped/, "barbell"],
  [/top/, "ball"],
  [/gəzinti/, "tent"],
  [/krossovka/, "sneaker"],
  [/oyun/, "puzzle"],
  [/kitab/, "book"],
  [/dəftərxana/, "pencil"],
  [/tük/, "scissors"],
  [/gigiyena/, "spray"],
  [/gənə/, "bug"],
  [/parfüm|tuş|tonal|dodaq/, "sparkle"],
  [/şampun|^saç /, "soap"],
  [/krem|serum|maska|bədənə/, "drop"],
  [/^kişilər/, "user"],
];
const iconOf = (name: string) => {
  const low = name.toLocaleLowerCase("az");
  return icons.find(([word]) => word.test(low))?.[1] ?? "grid";
};

export function categoriesOf(venue: string, sections: string[]): Category[] {
  const groups = venueOf(venue)?.tags.includes("supermarket") ? aisles : [];
  const grouped = groups.map((g) => ({ ...g, sections: g.sections.filter((s) => sections.includes(s)) })).filter((g) => g.sections.length);
  // Heç bir qrupa düşməyən bölmə ayrıca kateqoriya kimi qalır
  const rest = sections.filter((s) => !grouped.some((g) => g.sections.includes(s)));
  return [...grouped, ...rest.map((s) => ({ name: s, icon: iconOf(s), sections: [s] }))];
}
