import { itemOf, menuOf, type Item } from "./catalog";
import { fold } from "./format";
import { venueIdOf } from "./order";
import { venueOf } from "./venues";

/**
 * Tövsiyə: "Bununla yaxşı gedir". Yalnız serverdə import et (kataloqu oxuyur).
 * Məhsulun növü bölməsindən və adından tapılır, hər növün yanına nəyin yaraşdığı aşağıdakı cədvəldədir.
 * NÜMUNƏ: xallar əl ilə yazılıb, müştəri statistikası deyil. Real sifarişlər yığılanda PAIRS onların əsasında hesablanmalıdır.
 */
export type Tip = { item: Item; why: string };

type Rule = [RegExp, string];
const first = (rules: Rule[], text: string) => rules.find(([r]) => r.test(text))?.[1];

/** Bölmənin adı növü dəqiq deyirsə. Hərflər sadələşdirilib (fold): "Şorba" → "sorba". Birinci uyğun gələn götürülür. */
const SECTIONS: Rule[] = [
  [/18\+/, "spirtli"], [/ozunuz yigin/, "yigma"],
  // Olivia: heyvanlardan əvvəl, çünki "şampun" orada da var
  [/^hediyye destleri$/, "k-hediyye"], [/^parfumeriya$/, "k-etir"], [/^kirpikler ucun tus$/, "k-tus"], [/^tonal kremler$/, "k-tonal"], [/^dodaq boyalari$/, "k-dodaq"], [/^uz ucun kremler$/, "k-uz"], [/^serumlar$/, "k-serum"], [/^maskalar$/, "k-maska"], [/^sampunlar$/, "k-sampun"], [/^sac ucun maskalar$/, "k-sac"], [/^el ucun kremler$/, "k-el"], [/^bedene qulluq$/, "k-beden"], [/^usaqlar ucun$/, "k-usaq"], [/^kisiler ucun$/, "k-kisi"],
  // Heyvanlar
  [/^it ucun (quru|konserv)/, "it-yem"], [/^it ucun lezzet/, "it-lezzet"], [/^pisik ucun quru/, "pisik-quru"], [/^pisik ucun konserv/, "pisik-yas"], [/^pisik ucun lezzet/, "pisik-lezzet"], [/^pisik qumu/, "qum"], [/sampun|daraq|gigiyena ve temizlik|gene ve bire/, "heyvan-qulluq"],
  // Texnika
  [/^telefon/, "telefon"], [/^ipad/, "ipad"], [/klaviatura/, "klaviatura"], [/^sican/, "sican"], [/powerbank/, "powerbank"], [/simsiz/, "simsiz"], [/sarj adapteri/, "adapter"], [/^kabel/, "kabel"], [/^hab ve/, "hab"],
  // Supermarket
  [/sud ve kere/, "sud"], [/corek ve kruassan/, "m-corek"], [/baliq ve deniz/, "m-baliq"], [/^cay$/, "m-cay"], [/^kofe$/, "KOFE"], [/^su$/, "m-su"], [/sire ve kompot/, "m-sire"], [/qazli icki/, "m-qazli"], [/cips/, "cips"], [/sokolad ve konfet/, "konfet"], [/pecenye, vafli/, "m-pecenye"], [/murebbe/, "murebbe"], [/seher yemeyi ve bar/, "topa"], [/^makaron/, "makaron"], [/duyu, yarma/, "yarma"], [/^un ve/, "un"], [/bisirmek ucun/, "bisirme"], [/sous ve tomat/, "tomat"], [/edviyyat/, "edviyyat"], [/^konserv/, "konserv"], [/tez hazirlanan/, "tez"], [/bitki yagi/, "yag"], [/camasir/, "camasir"], [/temizlik/, "temizlik"], [/ev ve defterxana/, "ev-xirda"],
  // Restoran
  [/happy meal|usaq menyusu/, "usaq"], [/kombo|menyu ve qutu|king boks|family|paylasmaq|setler/, "kombo"], [/basket|sebet/, "toyuq"],
  [/evde? kofe|eve kofe/, "eve-kofe"], [/stekan ve aksesuar/, "stekan"],
  [/^sous/, "sous"], [/tort|desert|^sirniyyat$|rulet|donat|dondurma|pecenye|qutuda \(|ozunuzle goturun|dilim|^qutuda$/, "desert"],
  [/isti kofe|isti icki|mccaf|movsumi/, "isti"], [/cay, matcha|matcha/, "isti"], [/^kofe/, "isti"], [/soyuq kofe|frappuccino|milkseyk|smuzi|chillata/, "sirin-icki"], [/icki|limonad|sire|refresha/, "icki"],
  [/seher yemeyi/, "seher"], [/pizza|cilili/, "pizza"], [/pide|lahmacun/, "pide"], [/burger/, "burger"], [/papadias|sendvic|tvister|^rol$|bukme|saurma|doner|kruassan ve simit/, "sendvic"],
  [/kartof|qelyanalti/, "yan"], [/sorba$|^sorba/, "sorba"], [/^salat|poke|kasa ve/, "salat"], [/pasta/, "pasta"], [/^qelyan/, "yan"], [/toyuq yemek|et yemek|et, baliq|panir|merci|baliq ve krevet|biryani/, "yemek"], [/toyuq|dum/, "toyuq"], [/kabab/, "yemek"], [/^duyu/, "duyu"], [/^corek/, "corek"], [/^roll$/, "susi"],
  // Digər mağazalar
  [/qizilgul|buket|qarisiq ve/, "gul"], [/makiyaj/, "makiyaj"], [/^aksesuar$/, "aksesuar"], [/deriye/, "baxim"], [/etir/, "etir"], [/krossovka/, "krossovka"], [/^top/, "top"], [/velosiped/, "fitnes"], [/gezinti/, "gezinti"], [/mebel/, "mebel"], [/^metbex/, "qab"], [/yataq/, "dekor"], [/kitab/, "kitab"], [/defterxana/, "defter"], [/kicikler|oyun/, "oyuncaq"], [/terevez/, "terevez"], [/^goyerti/, "goyerti"], [/meyve/, "meyve"],
];
/** Bu bölmələr qarışıqdır ("Şirniyyat və içki"), məhsulun öz adı daha dəqiqdir */
const MIXED = /^(sirniyyat ve icki|salat ve sirniyyat|pasta ve salat|qelyanalti ve s(orba|alat)|xemir ve sorba|seher ve smuzi)$/;
const NAMES: Rule[] = [
  [/\b[ck]ola|fanta|sprite|limonad|ayran$|^su$|lassi|kompot/, "icki"], [/\bcay$|kofe|latte|amerikano/, "isti"], [/smuzi|kokteyl/, "sirin-icki"],
  [/brauni|maffin|tort|kunefe|curros|paxlava|sekerbura|cizkeyk|panna|tiramisu/, "desert"], [/salat|tabule|poke|kapreze/, "salat"], [/sorba|dovga|dusbere|xarco|ramen|minestrone/, "sorba"],
  [/naan|corek|pita/, "corek"], [/pasta|lazanya|spagetti/, "pasta"], [/fri|halqa|qanad|samosa|quakamole|humus|turs|kolslo|pure|brusketta|lobio|gyoza|tempura/, "yan"], [/tost|beygl|qranola|omlet/, "seher"], [/lahmacun|qutab/, "pide"], [/pizza|kalzone/, "pizza"],
];
const BUILDS: Record<string, string> = { burger: "burger", pizza: "pizza", roll: "sendvic", doner: "sendvic" };
/** Bölmənin içində fərqi olan məhsullar */
const FINE: Record<string, Rule[]> = {
  icki: [[/kofe|latte|amerikano|kapucino/, "isti"], [/red bull|enerji/, "enerji"]],
  isti: [[/portagal|sire/, "icki"], [/kokteyl/, "sirin-icki"]],
  "sirin-icki": [[/mokka|kofe|latte|amerikano|espresso|kapucino|frapp/, "soyuq-kofe"]],
  desert: [[/hinduska|vetcina|pendirli (kruassan|simit)/, "seher"]],
  yan: [[/kalzone/, "pizza"]],
  salat: [[/^poke| poke/, "poke"]],
  stekan: [[/filtr/, "filtr"]],
  sud: [[/qatilasdirilmis/, "bisirme"], [/yagi|spred|marqarin/, "kere"], [/kesmik|pendir/, "pendir"]],
  "m-corek": [[/kruassan/, "m-pecenye"]],
  "m-qazli": [[/red bull|enerji|bizon|hell|monster/, "enerji"]],
  konfet: [[/orbit|dirol|saqqiz|eclipse/, "saqqiz"]],
  un: [[/seker|sirinles/, "seker"]],
  edviyyat: [[/xas-xas|darcin|vanil/, "bisirme"]],
  "ev-xirda": [[/defter|qelem|lovhe|qovluq|kagiz a4/, "yazi"]],
  aksesuar: [[/iphone qabi|qoruyucu suse/, "telefon-qab"]],
  ipad: [[/pencil/, "pencil"]],
  klaviatura: [[/trackpad/, "sican"]],
  simsiz: [[/avtomobil|ondrive/, "avto"]],
  etir: [[/kirpik|makiyaj/, "makiyaj"]],
  fitnes: [[/velosiped/, "velo"]],
  defter: [[/qelem|karandas|flomaster/, "qelem"], [/qayci|yapisqan|skotc|zimba|pergar/, "xirdavat"]],
  yarma: [[/duyu/, "m-duyu"]],
  "heyvan-qulluq": [[/qum|tualet/, "pisik-qulluq"], [/pisik/, "pisik-cimme"], [/it(ler)? ucun/, "it-qulluq"]],
};

const roles = new Map<string, string>();
export function roleOf(p: Item): string {
  const known = roles.get(p.id);
  if (known !== undefined) return known;
  const section = fold(p.section), name = fold(p.name);
  let role = p.build ? BUILDS[p.build] : (MIXED.test(section) && first(NAMES, name)) || first(SECTIONS, section) || first(NAMES, name) || (venueOf(venueIdOf(p))?.kind === "restoran" ? "yemek" : "");
  // Sous bəzən əsas yeməklərin bölməsindədir
  if (venueOf(venueIdOf(p))?.kind === "restoran" && / sousu?$/.test(name)) role = "sous";
  // "Kofe" həm kafenin, həm də supermarketin bölməsidir
  if (role === "KOFE") role = venueOf(venueIdOf(p))?.tags.includes("supermarket") ? "m-kofe" : "isti";
  role = first(FINE[role] ?? [], name) ?? role;
  roles.set(p.id, role);
  return role;
}

/** Növ → yanına yaraşan növlər: [növ, xal 0–100, səbəb]. Cədvəldə olmayan növə (məsələn, spirtli içkiyə) heç nə təklif olunmur. */
type Pair = [role: string, score: number, why: string];
const DRINK = "Sərin içki";
const SWEET = "Yeməkdən sonra şirin";
const meal = (yan: string): Pair[] => [["yan", 95, yan], ["icki", 92, DRINK], ["sous", 80, "Yanında sous"], ["desert", 66, SWEET], ["salat", 55, "Yüngül əlavə"], ["sorba", 40, "Başlanğıc üçün"]];
const PAIRS: Record<string, Pair[]> = {
  burger: meal("Burgerin yanında"),
  toyuq: meal("Toyuğun yanında"),
  sendvic: meal("Yanında qəlyanaltı"),
  pizza: [["icki", 95, DRINK], ["yan", 88, "Pizzanın yanında"], ["sous", 84, "Kənarları batırmaq üçün"], ["salat", 62, "Yüngül əlavə"], ["desert", 66, SWEET]],
  pide: [["icki", 95, DRINK], ["sorba", 82, "Başlanğıc üçün"], ["salat", 78, "Yüngül əlavə"], ["desert", 66, SWEET], ["sous", 45, "Yanında sous"]],
  pasta: [["salat", 90, "Pastanın yanında"], ["icki", 86, DRINK], ["yan", 74, "Başlanğıc üçün"], ["desert", 72, SWEET], ["sorba", 50, "Başlanğıc üçün"]],
  yemek: [["corek", 92, "Yeməyin yanında"], ["duyu", 90, "Qarnir kimi"], ["icki", 86, DRINK], ["salat", 78, "Yüngül əlavə"], ["yan", 70, "Yanında qəlyanaltı"], ["sorba", 60, "Başlanğıc üçün"], ["desert", 62, SWEET], ["yemek", 45, "Süfrəni tamamlayın"], ["isti", 40, "Yeməkdən sonra"]],
  susi: [["yemek", 80, "İsti yeməklə tamamlayın"], ["yan", 90, "Rollun yanında"], ["sorba", 85, "Başlanğıc üçün"], ["icki", 80, DRINK]],
  salat: [["sorba", 84, "Salatla birlikdə"], ["icki", 88, DRINK], ["sirin-icki", 72, "Yanında içki"], ["sendvic", 70, "Daha doyumlu olsun"], ["yan", 60, "Yanında qəlyanaltı"], ["seher", 55, "Yanında"], ["desert", 58, SWEET], ["pizza", 50, "Əsas yemək"], ["pasta", 50, "Əsas yemək"]],
  sorba: [["corek", 90, "Şorbanın yanında"], ["salat", 85, "Yüngül əlavə"], ["yemek", 70, "Əsas yemək"], ["pide", 72, "Əsas yemək"], ["icki", 66, DRINK], ["yan", 60, "Yanında qəlyanaltı"]],
  corek: [["yemek", 95, "Çörəklə yaxşı gedir"], ["salat", 60, "Yanında salat"], ["icki", 70, DRINK]],
  duyu: [["yemek", 95, "Düyü ilə yaxşı gedir"], ["corek", 70, "Yanında çörək"], ["icki", 72, DRINK]],
  yan: [["burger", 86, "Əsas yemək"], ["toyuq", 80, "Əsas yemək"], ["pizza", 82, "Əsas yemək"], ["sendvic", 78, "Əsas yemək"], ["yemek", 76, "Əsas yemək"], ["pasta", 74, "Əsas yemək"], ["sous", 90, "Batırmaq üçün"], ["icki", 88, DRINK]],
  sous: [["yan", 95, "Sousla yaxşı gedir"], ["toyuq", 88, "Sousla yaxşı gedir"], ["burger", 72, "Əsas yemək"], ["pizza", 76, "Əsas yemək"], ["sendvic", 70, "Əsas yemək"], ["icki", 66, DRINK]],
  kombo: [["desert", 92, SWEET], ["sous", 86, "Komboya əlavə sous"], ["yan", 64, "Bölüşmək üçün"], ["sirin-icki", 60, "Şirin içki"], ["icki", 45, "Əlavə içki"]],
  usaq: [["desert", 92, "Uşaqlar üçün şirin"], ["sirin-icki", 80, "Şirin içki"], ["icki", 62, "Uşaq üçün içki"], ["yan", 58, "Bölüşmək üçün"]],
  seher: [["isti", 96, "Səhər yeməyinin yanında"], ["icki", 66, "Yanında sərin içki"], ["soyuq-kofe", 74, "Səhər kofesi"], ["desert", 66, "Kofenin yanında"], ["sirin-icki", 60, "Yanında içki"]],
  isti: [["desert", 95, "İsti içkinin yanında"], ["seher", 82, "Səhər üçün"], ["sendvic", 76, "Daha doyumlu olsun"], ["stekan", 50, "Özünüzlə aparmaq üçün"], ["eve-kofe", 46, "Evdə dəmləmək üçün"]],
  "sirin-icki": [["desert", 90, "İçkinin yanında"], ["sendvic", 80, "Daha doyumlu olsun"], ["seher", 76, "Səhər üçün"], ["yan", 66, "Yanında qəlyanaltı"], ["burger", 60, "Əsas yemək"]],
  icki: [["burger", 84, "Əsas yemək"], ["pizza", 82, "Əsas yemək"], ["sendvic", 80, "Əsas yemək"], ["toyuq", 78, "Əsas yemək"], ["yemek", 78, "Əsas yemək"], ["yan", 88, "İçkinin yanında"], ["desert", 70, "Yanında şirin"]],
  desert: [["isti", 96, "Şirinin yanında"], ["sirin-icki", 80, "Yanında içki"], ["icki", 66, DRINK], ["soyuq-kofe", 80, "Yanında soyuq kofe"], ["desert", 50, "Bölüşmək üçün"]],
  "eve-kofe": [["stekan", 92, "Kofe üçün"], ["filtr", 90, "Kofe dəmləmək üçün"], ["desert", 80, "Kofenin yanında"], ["yan", 50, "Kofenin yanında"]],
  stekan: [["eve-kofe", 95, "Evdə dəmləmək üçün"], ["isti", 76, "İndi içmək üçün"], ["desert", 70, "Kofenin yanında"]],

  filtr: [["eve-kofe", 96, "Filtrlə dəmləmək üçün"], ["stekan", 84, "Kofe üçün"]],
  kere: [["m-corek", 95, "Üstünə yaxmaq üçün"], ["murebbe", 86, "Səhər süfrəsi üçün"], ["un", 70, "Xəmir üçün"]],
  pendir: [["m-corek", 95, "Səhər süfrəsi üçün"], ["murebbe", 82, "Səhər süfrəsi üçün"], ["m-cay", 80, "Səhər süfrəsi üçün"]],
  seker: [["m-cay", 88, "Çay süfrəsi üçün"], ["un", 84, "Xəmir üçün"], ["bisirme", 80, "Şirniyyat bişirmək üçün"]],
  saqqiz: [["konfet", 70, "Yanında şirin"], ["m-su", 66, "Yol üçün"]],
  yazi: [["yazi", 80, "Dərs və iş üçün"]],
  sud: [["topa", 92, "Südlə səhər yeməyi"], ["m-corek", 86, "Səhər süfrəsi üçün"], ["m-kofe", 76, "Südlü kofe üçün"], ["murebbe", 72, "Səhər süfrəsi üçün"], ["un", 50, "Xəmir üçün"]],
  "m-corek": [["kere", 94, "Çörəyin üstünə"], ["pendir", 86, "Çörəyin üstünə"], ["murebbe", 90, "Çörəyin üstünə"], ["m-cay", 78, "Səhər süfrəsi üçün"], ["konserv", 60, "Sendviç üçün"]],
  topa: [["sud", 96, "Südlə səhər yeməyi"], ["m-sire", 74, "Səhər süfrəsi üçün"], ["murebbe", 62, "Səhər süfrəsi üçün"], ["m-kofe", 60, "Səhər süfrəsi üçün"]],
  murebbe: [["m-corek", 95, "Üstünə yaxmaq üçün"], ["m-cay", 88, "Çayla yaxşı gedir"], ["kere", 80, "Səhər süfrəsi üçün"]],
  "m-cay": [["m-pecenye", 94, "Çayın yanında"], ["konfet", 88, "Çayın yanında"], ["murebbe", 82, "Çayın yanında"], ["seker", 60, "Çay süfrəsi üçün"]],
  "m-kofe": [["m-pecenye", 92, "Kofenin yanında"], ["konfet", 88, "Kofenin yanında"], ["sud", 80, "Südlü kofe üçün"]],
  "m-pecenye": [["m-cay", 95, "Çayla yaxşı gedir"], ["m-kofe", 86, "Kofe ilə yaxşı gedir"], ["sud", 80, "Südlə yaxşı gedir"]],
  konfet: [["m-cay", 92, "Çayla yaxşı gedir"], ["m-kofe", 88, "Kofe ilə yaxşı gedir"], ["m-pecenye", 64, "Çay süfrəsi üçün"]],
  "m-su": [["m-sire", 70, "Süfrə üçün"], ["cips", 62, "Qəlyanaltı"], ["m-cay", 58, "Dəmləmək üçün"]],
  "m-sire": [["m-pecenye", 84, "Şirənin yanında"], ["cips", 74, "Qəlyanaltı"], ["m-su", 60, "Süfrə üçün"], ["topa", 58, "Səhər süfrəsi üçün"]],
  "m-qazli": [["cips", 96, "Film gecəsi üçün"], ["konfet", 72, "Yanında şirin"], ["tez", 60, "Tez qəlyanaltı"]],
  cips: [["m-qazli", 96, "Çipsin yanında"], ["m-sire", 74, "Yanında içki"], ["konfet", 66, "Film gecəsi üçün"], ["tomat", 58, "Batırmaq üçün"]],
  makaron: [["tomat", 96, "Makaron üçün sous"], ["yag", 78, "Bişirmək üçün"], ["edviyyat", 76, "Dad üçün"], ["kere", 66, "Bişirmək üçün"], ["pendir", 64, "Üstünə"]],
  "m-duyu": [["edviyyat", 88, "Dad üçün"], ["kere", 90, "Plov üçün yağ"], ["yag", 76, "Bişirmək üçün"], ["konserv", 58, "Yanında"]],
  yarma: [["kere", 86, "Bişirmək üçün"], ["yag", 80, "Bişirmək üçün"], ["edviyyat", 78, "Dad üçün"], ["konserv", 56, "Yanında"]],
  un: [["bisirme", 96, "Xəmir üçün"], ["seker", 84, "Xəmir üçün"], ["kere", 80, "Xəmir üçün"], ["yag", 70, "Xəmir üçün"], ["murebbe", 60, "İçlik üçün"]],
  bisirme: [["un", 96, "Xəmir üçün"], ["seker", 84, "Xəmir üçün"], ["kere", 82, "Xəmir üçün"], ["konfet", 62, "Bəzəmək üçün"]],
  tomat: [["makaron", 96, "Sousla yaxşı gedir"], ["edviyyat", 78, "Dad üçün"], ["cips", 60, "Batırmaq üçün"], ["yag", 58, "Bişirmək üçün"]],
  edviyyat: [["m-duyu", 86, "Bişirmək üçün"], ["yag", 80, "Bişirmək üçün"], ["tomat", 76, "Sous üçün"], ["makaron", 70, "Bişirmək üçün"]],
  yag: [["makaron", 80, "Bişirmək üçün"], ["edviyyat", 84, "Bişirmək üçün"], ["un", 78, "Xəmir üçün"], ["m-duyu", 74, "Bişirmək üçün"]],
  konserv: [["m-corek", 88, "Yanında çörək"], ["makaron", 80, "Tez şam yeməyi üçün"], ["yag", 58, "Salat üçün"], ["m-duyu", 62, "Qarnir kimi"]],
  "m-baliq": [["m-duyu", 84, "Qarnir kimi"], ["edviyyat", 80, "Dad üçün"], ["m-corek", 74, "Yanında çörək"], ["yag", 62, "Bişirmək üçün"]],
  tez: [["m-qazli", 82, "Yanında içki"], ["tomat", 80, "Yanında sous"], ["cips", 66, "Qəlyanaltı"], ["m-corek", 60, "Yanında çörək"]],
  camasir: [["temizlik", 90, "Ev təmizliyi üçün"], ["ev-xirda", 58, "Ev üçün"]],
  temizlik: [["camasir", 88, "Ev təmizliyi üçün"], ["ev-xirda", 72, "Ev üçün"]],
  "ev-xirda": [["temizlik", 86, "Ev üçün"], ["m-su", 58, "Piknik üçün"], ["m-sire", 56, "Piknik üçün"]],

  "it-yem": [["it-lezzet", 95, "İtiniz üçün mükafat"], ["it-qulluq", 80, "İtiniz üçün qulluq"], ["it-yem", 62, "Yemi dəyişmək üçün"]],
  "it-lezzet": [["it-yem", 95, "Gündəlik yem"], ["it-qulluq", 78, "İtiniz üçün qulluq"]],
  "it-qulluq": [["it-lezzet", 90, "İtiniz üçün mükafat"], ["it-yem", 80, "Gündəlik yem"]],
  "pisik-quru": [["pisik-yas", 92, "Quru yemə əlavə"], ["qum", 88, "Pişik tualeti üçün"], ["pisik-lezzet", 86, "Pişiyiniz üçün ləzzət"], ["pisik-qulluq", 64, "Pişiyiniz üçün qulluq"]],
  "pisik-yas": [["pisik-quru", 92, "Gündəlik yem"], ["pisik-lezzet", 86, "Pişiyiniz üçün ləzzət"], ["qum", 84, "Pişik tualeti üçün"]],
  "pisik-lezzet": [["pisik-yas", 90, "Yaş yem"], ["pisik-quru", 88, "Gündəlik yem"], ["qum", 78, "Pişik tualeti üçün"]],
  qum: [["pisik-qulluq", 94, "Tualetin təmizliyi üçün"], ["pisik-yas", 80, "Pişiyiniz üçün"], ["pisik-lezzet", 76, "Pişiyiniz üçün ləzzət"]],
  "pisik-qulluq": [["qum", 94, "Pişik tualeti üçün"], ["pisik-lezzet", 80, "Pişiyiniz üçün ləzzət"], ["pisik-yas", 72, "Pişiyiniz üçün"]],
  "pisik-cimme": [["pisik-lezzet", 90, "Pişiyiniz üçün ləzzət"], ["pisik-yas", 78, "Pişiyiniz üçün"], ["qum", 72, "Pişik tualeti üçün"]],
  "heyvan-qulluq": [["heyvan-qulluq", 80, "Qulluq üçün"]],

  pencil: [["klaviatura", 88, "iPad-lə yazmaq üçün"], ["adapter", 76, "Şarj üçün"], ["ipad", 74, "Pencil üçün iPad"]],
  aksesuar: [["kabel", 80, "Qoşmaq üçün"], ["powerbank", 78, "Yolda şarj üçün"], ["adapter", 72, "Şarj üçün"]],
  avto: [["kabel", 95, "Maşında şarj üçün"], ["powerbank", 82, "Yolda şarj üçün"]],
  telefon: [["adapter", 98, "Sürətli şarj üçün"], ["telefon-qab", 96, "iPhone-u qorumaq üçün"], ["powerbank", 86, "Yolda şarj üçün"], ["simsiz", 78, "Simsiz şarj üçün"], ["kabel", 66, "Ehtiyat kabel"], ["avto", 60, "Maşında şarj üçün"]],
  "telefon-qab": [["telefon-qab", 90, "Telefonu qorumaq üçün"], ["simsiz", 80, "Simsiz şarj üçün"], ["powerbank", 76, "Yolda şarj üçün"]],
  ipad: [["pencil", 98, "Yazmaq və çəkmək üçün"], ["klaviatura", 92, "iPad-lə yazmaq üçün"], ["adapter", 86, "Sürətli şarj üçün"], ["hab", 80, "Əlavə portlar üçün"], ["sican", 74, "iPad ilə işləmək üçün"], ["powerbank", 68, "Yolda şarj üçün"]],
  klaviatura: [["sican", 96, "Klaviatura ilə dəst"], ["hab", 76, "Əlavə portlar üçün"], ["kabel", 66, "Qoşmaq üçün"]],
  sican: [["klaviatura", 96, "Siçanla dəst"], ["hab", 76, "Əlavə portlar üçün"], ["kabel", 60, "Qoşmaq üçün"]],
  powerbank: [["kabel", 96, "Şarj etmək üçün"], ["adapter", 86, "Powerbank-ı doldurmaq üçün"], ["simsiz", 66, "Evdə şarj üçün"]],
  adapter: [["kabel", 98, "Adapterə kabel"], ["powerbank", 80, "Yolda şarj üçün"], ["simsiz", 70, "Simsiz şarj üçün"]],
  simsiz: [["adapter", 96, "Qoşmaq üçün"], ["powerbank", 80, "Yolda şarj üçün"], ["kabel", 74, "Ehtiyat kabel"]],
  kabel: [["adapter", 98, "Kabelə adapter"], ["powerbank", 84, "Yolda şarj üçün"], ["hab", 66, "Əlavə portlar üçün"]],
  hab: [["kabel", 88, "Qoşmaq üçün"], ["klaviatura", 80, "İş masası üçün"], ["sican", 78, "İş masası üçün"], ["adapter", 72, "Şarj üçün"]],

  "k-tus": [["k-tonal", 94, "Makiyajı tamamlayın"], ["k-dodaq", 92, "Makiyajı tamamlayın"], ["k-uz", 70, "Makiyajdan əvvəl"], ["k-etir", 64, "Obraza əlavə"]],
  "k-tonal": [["k-uz", 94, "Tonal kremdən əvvəl"], ["k-tus", 92, "Makiyajı tamamlayın"], ["k-dodaq", 90, "Makiyajı tamamlayın"], ["k-serum", 66, "Dəriyə qulluq"]],
  "k-dodaq": [["k-tus", 94, "Makiyajı tamamlayın"], ["k-tonal", 92, "Makiyajı tamamlayın"], ["k-etir", 72, "Obraza əlavə"], ["k-uz", 62, "Dəriyə qulluq"]],
  "k-uz": [["k-serum", 96, "Kremdən əvvəl serum"], ["k-maska", 88, "Həftəlik qulluq"], ["k-el", 70, "Əllərə qulluq"], ["k-tonal", 62, "Kremdən sonra"]],
  "k-serum": [["k-uz", 96, "Serumdan sonra krem"], ["k-maska", 88, "Həftəlik qulluq"], ["k-el", 62, "Əllərə qulluq"]],
  "k-maska": [["k-serum", 94, "Maskadan sonra serum"], ["k-uz", 90, "Maskadan sonra krem"], ["k-maska", 74, "Başqa maska"], ["k-beden", 62, "Bədənə qulluq"]],
  "k-sampun": [["k-sac", 98, "Şampundan sonra maska"], ["k-beden", 78, "Bədənə qulluq"], ["k-el", 60, "Əllərə qulluq"]],
  "k-sac": [["k-sampun", 98, "Maska ilə şampun"], ["k-beden", 78, "Bədənə qulluq"], ["k-maska", 64, "Üz üçün maska"]],
  "k-el": [["k-beden", 90, "Bədənə qulluq"], ["k-uz", 84, "Üzə qulluq"], ["k-el", 70, "Başqa ətirlə"], ["k-maska", 62, "Həftəlik qulluq"]],
  "k-beden": [["k-el", 92, "Əllərə qulluq"], ["k-sampun", 80, "Saça qulluq"], ["k-beden", 72, "Bədənə qulluq"], ["k-etir", 64, "Duşdan sonra"]],
  "k-etir": [["k-beden", 84, "Bədənə qulluq"], ["k-el", 76, "Çantada olsun"], ["k-dodaq", 70, "Obrazı tamamlayın"], ["k-hediyye", 62, "Hədiyyə üçün"]],
  "k-hediyye": [["k-etir", 88, "Hədiyyəyə əlavə"], ["k-el", 82, "Hədiyyəyə əlavə"], ["k-maska", 74, "Hədiyyəyə əlavə"], ["k-hediyye", 66, "Başqa hədiyyə"]],
  "k-usaq": [["k-usaq", 92, "Uşaqlar üçün"], ["k-el", 58, "Əllərə qulluq"]],
  "k-kisi": [["k-kisi", 92, "Kişilər üçün"], ["k-sampun", 70, "Saça qulluq"]],
  makiyaj: [["makiyaj", 90, "Makiyajı tamamlayın"], ["etir", 70, "Obraza əlavə"]],
  baxim: [["baxim", 90, "Baxımı tamamlayın"], ["etir", 78, "Rahatlıq üçün"]],
  etir: [["baxim", 88, "Dəriyə baxım"], ["makiyaj", 84, "Obrazı tamamlayın"], ["etir", 70, "Eyni ruhda"]],
  krossovka: [["top", 86, "Oyun üçün"], ["krossovka", 60, "Oxşar model"]],
  top: [["krossovka", 88, "Oyun üçün"], ["fitnes", 78, "Məşq üçün"], ["gezinti", 74, "Məşqə aparmaq üçün"], ["top", 66, "Başqa oyun üçün"]],
  velo: [["velo", 95, "Velosiped üçün"], ["gezinti", 84, "Yola götürmək üçün"], ["fitnes", 60, "Məşq üçün"]],
  fitnes: [["fitnes", 86, "Məşqi tamamlayın"], ["gezinti", 84, "Məşqə aparmaq üçün"], ["top", 60, "Aktiv istirahət üçün"]],
  gezinti: [["gezinti", 92, "Gəzinti üçün"], ["fitnes", 74, "Aktiv istirahət üçün"], ["top", 66, "Açıq havada oyun"]],
  mebel: [["dekor", 90, "Otağa rahatlıq"], ["mebel", 82, "Otağı tamamlayın"]],
  qab: [["qab", 92, "Mətbəx üçün"], ["dekor", 60, "Ev üçün"]],
  dekor: [["dekor", 90, "Evə rahatlıq"], ["mebel", 80, "Otağı tamamlayın"]],
  kitab: [["qelem", 82, "Qeyd götürmək üçün"], ["defter", 80, "Qeydlər üçün"], ["kitab", 78, "Oxumağa davam edin"]],
  defter: [["qelem", 96, "Yazmaq üçün"], ["xirdavat", 80, "Dərs üçün"], ["defter", 78, "Dərs üçün"], ["kitab", 62, "Oxumaq üçün"]],
  qelem: [["defter", 96, "Yazmaq üçün"], ["qelem", 74, "Dərs üçün"], ["kitab", 60, "Oxumaq üçün"]],
  xirdavat: [["defter", 90, "Dərs üçün"], ["qelem", 88, "Dərs üçün"]],
  oyuncaq: [["oyuncaq", 90, "Birlikdə oynamaq üçün"]],
  terevez: [["goyerti", 94, "Süfrəni tamamlayın"], ["terevez", 90, "Süfrəni tamamlayın"], ["meyve", 66, "Süfrə üçün"]],
  goyerti: [["terevez", 96, "Göyərti ilə yaxşı gedir"], ["goyerti", 74, "Süfrəni tamamlayın"]],
  meyve: [["meyve", 92, "Meyvə süfrəsi üçün"], ["terevez", 58, "Süfrə üçün"]],
};
// Soyuq kofe və poke bir növün variantıdır: uşaq menyusuna kofe, burgerə ikinci əsas yemək düşməsin deyə ayrılıb
PAIRS["soyuq-kofe"] = PAIRS["sirin-icki"];
PAIRS.poke = PAIRS.salat;
PAIRS.enerji = [["cips", 90, "Yanında qəlyanaltı"], ["konfet", 70, "Yanında şirin"], ...PAIRS.icki];
/** Bu növlərin yanına öz mağazasında heç nə yoxdur: başqa məkandan seçilmiş məhsullar */
const ACROSS: Record<string, [id: string, why: string][]> = {
  gul: [["sirniyyat.tort", "Güllərin yanına tort"], ["oyuncaq.ayi", "Buketlə birgə hədiyyə"], ["loccitane.lavanda", "Hədiyyəyə əlavə"], ["sirniyyat.paxlava", "Güllərin yanına şirniyyat"], ["olivia.vacay", "Hədiyyəyə əlavə"]],
};

/** Səbətdə bunlardan biri varsa, ikinci əsas yemək təklif olunmur */
const MAINS = new Set("burger pizza toyuq sendvic pide pasta yemek kombo susi".split(" "));

const STOP = new Set("ile ucun eded kicik boyuk orta klassik ozunuz".split(" "));
const words = (p: Item) => new Set(fold(p.name).split(/[^a-z0-9]+/).filter((w) => w.length > 3 && !STOP.has(w)));
/** Eyni xallı məhsullardan hər dəfə eynisi, amma hər əsas məhsula görə fərqlisi seçilsin */
const chance = (text: string) => {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619);
  return ((h ^ (h >>> 13)) >>> 0) / 2 ** 32;
};

/** Yaş qrupu və cins: bala üçün yemə yaşlı it yemi təklif olunmasın */
const young = (p: Item) => /puppy|kitten|junior|baby|bala/.test(fold(p.name));

/** Galaxy A56-da simsiz şarj göstərilməyib. iPhone üçün olan qab və şüşə başqa telefona, Lightning kabel isə USB-C-li heç bir yeni telefona təklif olunmur */
const fitsPhone = (phone: Item, p: Item) => !(/a56/i.test(phone.name) && roleOf(p) === "simsiz") && !/lightning|macbook|ekran|hdmi|thunderbolt/i.test(`${p.name} ${p.text}`) && (/iphone/i.test(phone.name) || !/iphone/i.test(`${p.name} ${p.text}`));

function scoreOf(seed: Item, p: Item, pair: Pair) {
  let score = pair[1] + chance(`${seed.id}|${p.id}`) * 8;
  const mine = words(seed);
  const same = [...words(p)].filter((w) => mine.has(w)).length;
  // Texnika və yemdə eyni marka üstünlükdür, yeməkdə isə eyni dad təkrardır
  const brand = /^(ispace|zoosevimliler|olivia)$/.test(venueIdOf(p));
  score += brand ? Math.min(same, 2) * 7 : same * -5;
  // Əlavə əsas məhsuldan xeyli baha olmasın
  if (p.price > seed.price * 1.5) score -= Math.min(18, (p.price / seed.price - 1.5) * 6);
  if (p.was) score += 3;
  if (venueIdOf(p) === "zoosevimliler" && young(p) !== young(seed)) score -= 15;
  return score;
}

/**
 * Səbətdəki və ya açılmış məhsullara uyğun gələnlər. seeds-in özləri və onların artıq doldurduğu növlər çıxmır:
 * burgerlə fri varsa, sıra içki və desertindir. Hər növdən əvvəl bir məhsul, sonra ikincisi.
 */
export function recommend(ids: string[], max = 6): Tip[] {
  const seeds = [...new Set(ids)].flatMap((id) => itemOf(id) ?? []);
  const have = new Set(seeds.map((p) => p.id));
  const names = new Set(seeds.map((p) => p.name));
  const filled = new Set(seeds.map(roleOf));
  const fed = seeds.length > 1 && [...filled].some((r) => MAINS.has(r));
  const best = new Map<string, { tip: Tip; role: string; score: number }>();
  const offer = (item: Item, role: string, score: number, why: string) => {
    if (item.out || have.has(item.id) || names.has(item.name) || role === "spirtli") return;
    const old = best.get(item.id);
    // Səbətdəki bir neçə məhsula uyğun gələn yuxarı qalxır
    if (old) {
      if (score > old.score) old.tip.why = why;
      old.score = Math.max(old.score, score) + 4;
    } else best.set(item.id, { tip: { item, why }, role, score });
  };
  for (const seed of seeds) {
    const role = roleOf(seed);
    for (const [id, why] of ACROSS[role] ?? []) {
      const item = itemOf(id);
      if (item) offer(item, item.id, 80 + chance(`${seed.id}|${id}`) * 8, why);
    }
    const pairs = new Map((PAIRS[role] ?? []).map((p) => [p[0], p]));
    for (const p of menuOf(venueOf(venueIdOf(seed))!)) {
      const pair = pairs.get(roleOf(p));
      if (pair?.[0] === "duyu" && /biryani|plov|kicdi/.test(fold(seed.name))) continue;
      if (!pair || p.build || (fed && MAINS.has(pair[0])) || (pair[0] !== role && filled.has(pair[0]))) continue;
      if (role === "telefon" && !fitsPhone(seed, p)) continue;
      offer(p, pair[0], scoreOf(seed, p, pair), pair[2]);
    }
  }

  const left = [...best.values()].sort((a, b) => b.score - a.score);
  const out: Tip[] = [];
  const taken = new Map<string, number>();
  // Üçüncü eyni növ yalnız kiçik menyuda, sıra çox qısa qalanda
  for (let round = 1; round <= (out.length < 3 ? 3 : 2); round++)
    for (const x of left) {
      if (out.length >= max) return out;
      if ((taken.get(x.role) ?? 0) >= round || names.has(x.tip.item.name)) continue;
      taken.set(x.role, (taken.get(x.role) ?? 0) + 1);
      names.add(x.tip.item.name);
      out.push(x.tip);
    }
  return out;
}
