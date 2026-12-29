import type { Build } from "./builder";
import type { Choice, Group } from "./venues";
import { wrapWording } from "./wraps";

/** Hazır burgerdən və pizzadan çıxarıla bilən inqrediyentlər qrupu */
export const withoutId = "cixar";

const slidersId = ".sliders";
/** Mini burgerlərin hər birində başqa içlik var */
export const sliderFillings = ["cedar", "pomidor", "xiyar"];
export const isSliders = (id: string) => id.endsWith(slidersId);

/** Qatın siyahıdakı adı, səbətdə və sifarişdə görünən adı və kiçik şəkli (public/qatlar/kicik). Ad məhsulun mətnindəki sözə uyğunlaşır. */
function wording(layer: string, text: string): [label: string, name: string, pic: string] {
  const sauce = text.split(/[,.:]/).map((s) => s.trim()).find((s) => /mayonez|sous/i.test(s) && !/acılı|iki /i.test(s));
  const named = (fallback: string, pic: string): [string, string, string] => {
    const label = sauce ? sauce[0].toLocaleUpperCase("az") + sauce.slice(1) : fallback;
    return [label, /sousu?$/i.test(label) ? label.replace(/(s)ousu?$/i, "$1oussuz") : `${label}siz`, pic];
  };
  switch (layer) {
    case "mal": return ["Kotlet", "Kotletsiz", "mal"];
    case "toyuq": return ["Toyuq", "Toyuqsuz", "toyuq"];
    case "baliq": return ["Balıq", "Balıqsız", "baliq"];
    case "tiftik": return ["Didilmiş ət", "Didilmiş ətsiz", "tiftik"];
    case "cedar": return /çedar/i.test(text) ? ["Çedar", "Çedarsız", "cedar"] : ["Pendir", "Pendirsiz", "cedar"];
    case "ag-pendir": return ["Ağ pendir", "Ağ pendirsiz", "ag-pendir"];
    case "kahi": return /göyərti/i.test(text) ? ["Göyərti", "Göyərtisiz", "kahi"] : ["Kahı", "Kahısız", "kahi"];
    case "pomidor": return ["Pomidor", "Pomidorsuz", "pomidor"];
    case "xiyar": return ["Turşu xiyar", "Turşu xiyarsız", "xiyar"];
    case "xalapenyo": return /acı bibər/i.test(text) ? ["Acı bibər", "Acı bibərsiz", "xalapenyo"] : ["Xalapenyo", "Xalapenyosuz", "xalapenyo"];
    case "sogan": return ["Soğan", "Soğansız", "sogan"];
    case "halqa": return ["Qızardılmış soğan", "Soğansız", "halqa"];
    case "kartof": return ["Kartof kotleti", "Kartof kotletsiz", "kartof"];
    case "fri": return ["Kartof çubuqları", "Kartof çubuqsuz", "fri"];
    case "avokado": return ["Avokado sousu", "Avokado soussuz", "avokado"];
    case "ketcup": return ["Ketçup", "Ketçupsuz", "sous-ketcup"];
    case "aci": return ["Acılı sous", "Acılı soussuz", "sous-aci"];
    case "barbekyu": return named("Barbekyu sousu", "sous-barbekyu");
    case "mayonez": return named("Mayonez", "sous-mayonez");
    default: throw new Error(`Çıxarılan qatın adı yoxdur: ${layer}`);
  }
}

/** Pizza qatının adları və kiçik şəkli, wording kimi */
function pizzaWording(layer: string, text: string): [label: string, name: string, pic: string] {
  switch (layer) {
    case "pomidor-sousu": return ["Pomidor sousu", "Pomidor soussuz", "sous-pomidor"];
    case "ranc": return /sezar/i.test(text) ? ["Sezar sousu", "Sezar soussuz", "sous-ranc"] : ["Ranç sousu", "Ranç soussuz", "sous-ranc"];
    case "barbekyu": return ["Barbekyu sousu", "Barbekyu soussuz", "sous-barbekyu"];
    case "sari": return /burger sousu/i.test(text) ? ["Burger sousu", "Burger soussuz", "sous-sari"] : ["Sarı sous", "Sarı soussuz", "sous-sari"];
    case "baffalo": return ["Baffalo sousu", "Baffalo soussuz", "sous-baffalo"];
    case "cili": return ["Şirin çili sousu", "Şirin çili soussuz", "sous-cili"];
    case "mozzarella": return ["Mozzarella", "Mozzarellasız", "mozzarella"];
    case "ikiqat": return ["İkiqat mozzarella", "Mozzarellasız", "mozzarella-2"];
    case "cedar": return !/çedar/i.test(text) ? ["Pendir", "Pendirsiz", "mozzarella-cedar"] : /mozzarella/i.test(text) ? ["Mozzarella və çedar", "Pendirsiz", "mozzarella-cedar"] : ["Çedar", "Çedarsız", "mozzarella-cedar"];
    case "dord": return ["Dörd pendir", "Pendirsiz", "dord-pendir"];
    case "ag-pendir": return ["Ağ pendir", "Ağ pendirsiz", "p-ag-pendir"];
    case "parmezan": return ["Parmezan", "Parmezansız", "parmezan"];
    case "pepperoni": return /salyami/i.test(text) ? ["Salyami", "Salyamisiz", "pepperoni"] : ["Pepperoni", "Pepperonisiz", "pepperoni"];
    case "sosis": return /kolbasa/i.test(text) ? ["Kolbasa", "Kolbasasız", "sosis"] : /sucuq/i.test(text) ? ["Sucuq", "Sucuqsuz", "sosis"] : ["Sosis", "Sosissiz", "sosis"];
    case "toyuq": return ["Toyuq", "Toyuqsuz", "p-toyuq"];
    case "hinduska": return ["Hinduşka", "Hinduşkasız", "hinduska"];
    case "tuna": return ["Tunes", "Tunessiz", "tuna"];
    case "qiyme": return /mal əti,|mal əti\./i.test(text) ? ["Mal əti", "Mal ətsiz", "qiyme"] : /(^|, )ət[,.]/i.test(text) ? ["Ət", "Ətsiz", "qiyme"] : ["Qiymə", "Qiyməsiz", "qiyme"];
    case "tiftik": return /şaurma əti/i.test(text) ? ["Şaurma əti", "Şaurma ətsiz", "tiftik"] : /hisə verilmiş ət/i.test(text) ? ["Hisə verilmiş ət", "Hisə verilmiş ətsiz", "tiftik"] : ["Didilmiş ət", "Didilmiş ətsiz", "tiftik"];
    case "gobelek": return ["Göbələk", "Göbələksiz", "gobelek"];
    case "enginar": return ["Ənginar", "Ənginarsız", "enginar"];
    case "bibor": return /bolqar/i.test(text) ? ["Bolqar bibəri", "Bolqar bibərsiz", "bibor"] : ["Bibər", "Bibərsiz", "bibor"];
    case "sogan": return ["Soğan", "Soğansız", "p-sogan"];
    case "zeytun": return ["Zeytun", "Zeytunsuz", "zeytun"];
    case "xalapenyo": return /xalapenyo/i.test(text) ? ["Xalapenyo", "Xalapenyosuz", "xalapenyo"] : ["Acı bibər", "Acı bibərsiz", "xalapenyo"];
    case "ananas": return ["Ananas", "Ananassız", "ananas"];
    case "qargidali": return ["Qarğıdalı", "Qarğıdalısız", "qargidali"];
    case "reyhan": return /göyərti/i.test(text) ? ["Göyərti", "Göyərtisiz", "reyhan"] : /kahı/i.test(text) ? ["Kahı", "Kahısız", "reyhan"] : ["Reyhan", "Reyhansız", "reyhan"];
    case "pomidor": return ["Pomidor", "Pomidorsuz", "pomidor"];
    case "xiyar": return ["Turşu xiyar", "Turşu xiyarsız", "xiyar"];
    case "fri": return ["Kartof fri", "Kartof frisiz", "fri"];
    default: throw new Error(`Çıxarılan pizza qatının adı yoxdur: ${layer}`);
  }
}

const words = { burger: wording, pizza: pizzaWording, roll: wrapWording, doner: wrapWording };

/** Pizzanın əsası: qab, xəmir və kalzonenin üstü */
const doughs = ["qab", "klassik", "nazik", "kruassan", "bagli"];

/**
 * Hazır burgerin və pizzanın qrupları: resepti olan hər məhsuldan inqrediyent çıxarmaq olur.
 * Burgerdə alt və üst çörək (və ya onları əvəz edən toyuq filesi) qalır, bulkanın arasında ən azı bir içlik olmalıdır.
 * Pizzada xəmir qalır, üstündə (kalzonenin içində) ən azı bir inqrediyent olmalıdır.
 * Rollda və dönərdə lavaş və ya çörək (reseptin birinci sözü) qalır, içində ən azı bir inqrediyent olmalıdır.
 */
export function withRemovals(build: Build, id: string, text: string, recipe: string, groups: Group[] = []): Group[] {
  const mini = isSliders(id);
  const names = (mini ? recipe.replace("cedar", sliderFillings.join(" ")) : recipe).split(" ");
  const wrap = build === "roll" || build === "doner";
  const layers = [...new Set(wrap ? names.slice(1) : build === "pizza"
    ? names.filter((n) => !doughs.includes(n))
    : names.slice(1, -1).filter((n) => n !== "ara" && !(mini && n === "mal")))]; // mini burgerin hər birində kotlet qalır
  const max = wrap || build === "pizza" || (!mini && names[0].startsWith("alt-")) ? layers.length - 1 : layers.length;
  // "Soğansız" əvvəl əlavələrin içində idi. Id-si saxlanır ki, səbətdəki köhnə sətirlər itməsin.
  const oldOnion = groups.flatMap((g) => g.choices).find((c) => c.pic === "sogansiz")?.id;
  const rest = groups.map((g) => (oldOnion && g.choices.some((c) => c.id === oldOnion) ? { ...g, choices: g.choices.filter((c) => c.pic !== "sogansiz") } : g));
  if (max < 1) return rest;
  const choices = layers.map((layer): Choice => {
    const [label, name, pic] = words[build](layer, text);
    return { id: (/^(sogan|halqa)$/.test(layer) && oldOnion) || `${withoutId}-${layer}`, name, label, price: 0, pic, without: layer };
  });
  const at = rest.findIndex((g) => !g.required);
  rest.splice(at < 0 ? rest.length : at, 0, { id: withoutId, name: "Tərkibi", many: true, max, choices });
  return rest;
}
