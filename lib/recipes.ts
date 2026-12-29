import { itemOf, type Item } from "./catalog";
import { matches } from "./format";

/**
 * Viral reseptlər. Kataloqu oxuyur, ona görə yalnız serverdə import et (tipdən başqa).
 * Şəkillər: public/recipes/{id}.webp (4:3, səhifə) və {id}-s.webp (4:5, kart). Müəllifləri lib/photos.json-dadır.
 * Addımlarda miqdar yazma: porsiya dəyişəndə yalnız ərzaq siyahısı yenidən hesablanır.
 */
export type Ingredient = {
  name: string;
  /** serves nəfərlik miqdar. 0: dadına görə */
  amount: number;
  unit: string;
  /** Kataloq məhsulu. Yoxdursa və ya bitibsə, müştəri özü alır */
  item?: Item;
  /** Bir qablaşdırmada neçə unit var */
  pack: number;
  /** Çox evdə olan ərzaq: siyahıda işarəsiz gəlir */
  stock?: boolean;
  /** Müştəri evdə olduğunu yazıb (components/HomeChef.tsx) */
  have?: boolean;
};
export type Step = { text: string; /** Taymer, dəqiqə */ timer?: number };
export type Recipe = {
  id: string;
  name: string;
  kind: "yemek" | "desert";
  /** Harada və nə vaxt məşhurlaşıb */
  origin: string;
  /** Kartdakı nişan */
  badge: string;
  text: string;
  /** Hazırlıq və bişmə, dəqiqə */
  time: number;
  /** Soyuducuda və s. gözləmə */
  wait?: string;
  serves: number;
  warning?: string;
  ingredients: Ingredient[];
  steps: Step[];
};

/** OZİO-da satılan ərzaq. pack: bir qablaşdırmada neçə unit var */
const buy = (name: string, amount: number, unit: string, id: string, pack: number, stock?: boolean): Ingredient => {
  const item = itemOf(id);
  return { name, amount, unit, pack, stock, item: item?.out ? undefined : item };
};
/** OZİO-da hələ olmayan ərzaq */
const own = (name: string, amount = 0, unit = ""): Ingredient => ({ name, amount, unit, pack: 1 });

export const recipes: Recipe[] = [
  {
    id: "qatiqli-tiramisu", name: "Qatıqlı tiramisu", kind: "desert", origin: "TikTok, 2026", badge: "2026",
    text: "Bu ilin viral deserti: maskarpone əvəzinə süzmə qatıq, savoyardi əvəzinə adi peçenye. Sobaya ehtiyac yoxdur, bütün işi soyuducu görür.",
    time: 10, wait: "4 saat soyuducuda", serves: 2,
    ingredients: [
      own("Süzmə qatıq", 400, "q"),
      own("Qaynar su", 100, "ml"),
      buy("Sadə peçenye", 100, "q", "market.277", 175),
      buy("Həll olunan kofe", 1, "xörək qaşığı", "market.035", 9),
      own("Bal", 2, "xörək qaşığı"),
      own("Kakao", 1, "xörək qaşığı"),
    ],
    steps: [
      { text: "Kofeni qaynar suda həll edin və soyumağa qoyun." },
      { text: "Qatığı balla hamar krem alınana qədər qarışdırın." },
      { text: "Peçenyeləri bir-bir kofeyə batırıb dərhal çıxarın. Çox saxlasanız, dağılar." },
      { text: "Stəkanlara növbə ilə bir qat peçenye, bir qat qatıq yığın. Üst qat qatıq olsun." },
      { text: "Üstünü örtüb ən azı 4 saat soyuducuda saxlayın: peçenye yumşalıb keksə oxşayacaq." },
      { text: "Süfrəyə verməzdən əvvəl üstünə kakao ələyin." },
    ],
  },
  {
    id: "tike-kabab", name: "Tikə kabab", kind: "yemek", origin: "Azərbaycan mətbəxi", badge: "Klassika",
    text: "Manqalın başında yığılmağın səbəbi. Sirri sadədir: yaxşı ət, soğan və alovsuz, qızmar köz.",
    time: 40, wait: "3 saat soyuducuda", serves: 4,
    warning: "Manqalı yalnız açıq havada yandırın, közü evə gətirməyin: dəm qazının iyi yoxdur və zəhərləyir. Közü axırda su ilə tam söndürün.",
    ingredients: [
      own("Quzu əti, sümüksüz", 1000, "q"),
      own("Baş soğan", 4, "ədəd"),
      own("Sumaq", 1, "xörək qaşığı"),
      own("Duz"),
      buy("Üyüdülmüş qara istiot", 1, "çay qaşığı", "market.209", 40, true),
      buy("Pomidor", 600, "q", "goyerti.pomidor", 1000),
      buy("Yaşıl reyhan", 1, "dəstə", "goyerti.reyhan", 1),
      own("Lavaş", 4, "ədəd"),
    ],
    steps: [
      { text: "Əti eyni ölçülü tikələrə doğrayın ki, hamısı birlikdə bişsin." },
      { text: "Soğanın yarısını halqa-halqa doğrayıb duzla ovun, suyu çıxsın. Ətə istiotla birlikdə qatıb soyuducuya qoyun.", timer: 180 },
      { text: "Kömürü yandırın və alov sönüb közün üstü ağ küllə örtülənə qədər gözləyin.", timer: 25 },
      { text: "Əti şişlərə sıx keçirin. Soğanı çıxarın: közdə tez yanır." },
      { text: "Şişləri közün üstünə düzün və tez-tez çevirin. Alov qalxsa, üstünə azca su səpin.", timer: 12 },
      { text: "Pomidorları da şişə keçirib qabığı qaralana qədər közdə bişirin.", timer: 6 },
      { text: "Kababı lavaşın üstünə çəkin, bir neçə dəqiqə dincəlsin. Qalan soğan, sumaq və reyhanla verin.", timer: 3 },
    ],
  },
  {
    id: "pizza-marqarita", name: "Marqarita pizzası", kind: "yemek", origin: "İtaliya mətbəxi", badge: "Klassika",
    text: "Nazik xəmir, pomidor, mozzarella və reyhan. Az ərzaqla ən məşhur pizza, evdəki adi sobada da alınır.",
    time: 35, wait: "1 saat xəmirin gəlməsi", serves: 2,
    ingredients: [
      own("Un", 250, "q"),
      own("Quru maya", 1, "çay qaşığı"),
      own("Ilıq su", 160, "ml"),
      own("Mozzarella", 200, "q"),
      own("Duz"),
      buy("Tomat püresi", 120, "q", "market.161", 370),
      buy("Pomidor", 200, "q", "goyerti.pomidor", 1000),
      buy("Yaşıl reyhan", 0.5, "dəstə", "goyerti.reyhan", 1),
      buy("Zeytun yağı", 2, "xörək qaşığı", "market.425", 50, true),
    ],
    steps: [
      { text: "Unu, mayanı və duzu qarışdırın, ilıq su və yağın yarısını əlavə edib hamar xəmir yoğurun.", timer: 10 },
      { text: "Xəmirin üstünü örtüb isti yerdə iki dəfə böyüyənə qədər saxlayın.", timer: 60 },
      { text: "Sobanı boş tava ilə birlikdə ən yüksək dərəcəyə qızdırın." },
      { text: "Xəmiri əllə ortadan kənara açın, kənarı bir az qalın qalsın." },
      { text: "Tomat püresini yayın, mozzarellanı didib səpin, pomidoru dilimləyib düzün." },
      { text: "Qızmış tavada kənarı qızarana və pendir qaynayana qədər bişirin.", timer: 10 },
      { text: "Sobadan çıxandan sonra reyhan düzün və qalan yağı gəzdirin." },
    ],
  },
  {
    id: "xiyar-salati", name: "Bütöv xiyar salatı", kind: "yemek", origin: "TikTok, 2024", badge: "2024",
    text: "Kanadalı Logan Moffitt “bütöv xiyarı yeməyin ən yaxşı yolu” adlı videosu ilə milyonlarla insana bir oturuşa bir xiyar yedizdirdi. Xırtıldayan, acılı və turşməzə.",
    time: 10, serves: 2,
    ingredients: [
      buy("Xiyar", 400, "q", "goyerti.xiyar", 1000),
      buy("Göy soğan", 0.5, "dəstə", "goyerti.gem-sogan", 1),
      buy("Pul bibər", 1, "çay qaşığı", "market.210", 25, true),
      buy("Şəkər tozu", 1, "çay qaşığı", "market.147", 160, true),
      own("Soya sousu", 2, "xörək qaşığı"),
      own("Düyü sirkəsi", 1, "xörək qaşığı"),
      own("Küncüt yağı", 1, "xörək qaşığı"),
      own("Sarımsaq", 1, "diş"),
      own("Küncüt", 1, "xörək qaşığı"),
      own("Duz"),
    ],
    steps: [
      { text: "Xiyarları yuyun, bıçağın yastı tərəfi ilə yüngülcə əzin və iri tikələrə doğrayın. Əzilmiş xiyar sousu daha yaxşı çəkir." },
      { text: "Üzərinə bir çimdik duz səpib gözləyin, sonra yığılan suyu süzün.", timer: 5 },
      { text: "Sarımsağı əzin, göy soğanı xırda doğrayın." },
      { text: "Soya sousu, sirkə, küncüt yağı, şəkər, pul bibər və sarımsağı qarışdırın." },
      { text: "Hamısını qapaqlı qaba yığıb yaxşıca silkələyin. Küncüt səpib dərhal yeyin." },
    ],
  },
  {
    id: "tanhulu", name: "Tanhulu", kind: "desert", origin: "TikTok, 2024", badge: "2024",
    text: "Şimali Çinin küçə şirniyyatı, TikTok-da isə “şüşə meyvə”. Şəkər qabığı dişin altında şüşə kimi çatlayır, içindən şirəli meyvə çıxır.",
    time: 25, serves: 3,
    warning: "Şəkər siropu 150 dərəcəyə qədər qızır və dəridə ağır yanıq yaradır. Uşaqlarla birlikdə hazırlamayın və şəkəri mikrodalğalı sobada əritməyin.",
    ingredients: [
      buy("Üzüm", 300, "q", "goyerti.uzum", 1000),
      buy("Şəkər tozu", 200, "q", "market.147", 800),
      own("Su", 100, "ml"),
      own("Taxta çöp şiş", 6, "ədəd"),
    ],
    steps: [
      { text: "Üzümü yuyun və tam qurudun. Şəkər nəm meyvəyə yapışmır." },
      { text: "Gilələri çöp şişlərə keçirin, perqament kağızı və bir kasa buzlu su hazırlayın." },
      { text: "Qalın dibli qazanda şəkəri su ilə orta odda qaynadın. Qarışdırmayın, yoxsa şəkər kristallaşar.", timer: 10 },
      { text: "Siropdan buzlu suya bir damcı salın. Dərhal bərkiyib çatlayırsa, hazırdır. Yumşaqdırsa, bir az da qaynadın." },
      { text: "Odu söndürün. Şişi siropda tez çevirin, artığını süzdürüb perqamentə qoyun." },
      { text: "Şəkər bərkiyənə qədər gözləyin və dərhal yeyin: soyuducuda qabıq əriyir.", timer: 3 },
    ],
  },
  {
    id: "dubay-sokoladi", name: "Dubay şokoladı", kind: "desert", origin: "TikTok, 2023", badge: "2023",
    text: "Dubaydakı FIX şirniyyat evinin püstəli, xırtıldayan kadayıflı şokoladı bir TikTok videosundan sonra dünyanı gəzdi. Evdə qəlib əvəzinə adi kiçik qab da olar.",
    time: 40, wait: "1 saat soyuducuda", serves: 4,
    ingredients: [
      buy("Südlü şokolad", 300, "q", "sirniyyat.sokolad2", 100),
      own("Püstə", 150, "q"),
      buy("Kərə yağı", 30, "q", "market.430", 180),
      own("Kadayıf", 100, "q"),
      own("Tahin", 1, "xörək qaşığı"),
      buy("Günəbaxan yağı", 2, "xörək qaşığı", "market.415", 130, true),
    ],
    steps: [
      { text: "Püstəni qabıqdan təmizləyin, duzunu silkələyin. Blenderdə günəbaxan yağı ilə birlikdə hamar krem alınana qədər çəkin." },
      { text: "Kadayıfı xırda doğrayın və kərə yağında daim qarışdıraraq qızılı olana qədər qovurun.", timer: 8 },
      { text: "Kadayıfı soyudun, püstə kremi və tahinlə qarışdırın." },
      { text: "Şokoladı su hamamında əridin. Üçdə birini qəlibin dibinə və divarlarına yaxıb bərkiyənə qədər soyuducuya qoyun.", timer: 10 },
      { text: "İçliyi bərabər yayın, qalan şokoladı üstünə töküb hamarlayın." },
      { text: "Soyuducuda tam bərkidin, sonra qəlibdən çıxarıb tikələrə bölün.", timer: 60 },
    ],
  },
  {
    id: "feta-makaronu", name: "Sobada feta makaronu", kind: "yemek", origin: "TikTok, 2021", badge: "2021",
    text: "Finlandiyalı bloger Jenni Häyrinen bu resepti 2019-cu ildə paylaşdı. 2021-də isə resept TikTok-a düşdü və mağazalarda feta qıtlığı yaratdı. Bütün işi soba görür.",
    time: 40, serves: 4,
    ingredients: [
      own("Feta", 200, "q"),
      buy("Pomidor", 600, "q", "goyerti.pomidor", 1000),
      buy("Qısa makaron", 350, "q", "market.256", 500),
      buy("Reyhan", 0.5, "dəstə", "goyerti.reyhan", 1),
      buy("Zeytun yağı", 5, "xörək qaşığı", "market.425", 50, true),
      buy("Pul bibər", 1, "çay qaşığı", "market.210", 25, true),
      own("Sarımsaq", 3, "diş"),
      own("Duz və qara istiot"),
    ],
    steps: [
      { text: "Sobanı 200 dərəcəyə qızdırın. Çeri pomidoru bütöv saxlayın, iri pomidoru tikələrə doğrayın." },
      { text: "Pomidoru və sarımsağı qaba yığın, fetanı ortasına qoyun. Üstünə zeytun yağı gəzdirin, pul bibər və qara istiot səpin." },
      { text: "Qabı sobaya qoyun, pomidorlar çatlayana və fetanın üstü qızarana qədər bişirin.", timer: 30 },
      { text: "Bu arada makaronu duzlu suda, paketdə yazılan vaxta uyğun qaynadın. Süzməzdən əvvəl suyundan bir stəkan saxlayın.", timer: 10 },
      { text: "Fetanı və pomidoru çəngəllə əzib krem kimi sous düzəldin." },
      { text: "Makaronu əlavə edib qarışdırın. Sous qatıdırsa, saxladığınız sudan tökün. Üstünə reyhan səpin." },
    ],
  },
  {
    id: "qargidali-qabirgasi", name: "Qarğıdalı qabırğası", kind: "yemek", origin: "TikTok, 2021", badge: "2021",
    text: "Dörd yerə bölünən qarğıdalı bişəndə bükülür və qabırğaya oxşayır, elə qabırğa kimi də əllə yeyilir. 2021-də TikTok-un, sonra isə restoranların sevimlisi oldu.",
    time: 40, serves: 3,
    warning: "Çiy qıça çox bərkdir və bıçaq sürüşə bilər. Əvvəlcə qaynadın, sonra dik qoyub iti, ağır bıçaqla ehtiyatla kəsin.",
    ingredients: [
      own("Qarğıdalı", 3, "qıça"),
      buy("Kərə yağı", 50, "q", "market.430", 180),
      buy("Kartof ədviyyatı", 2, "çay qaşığı", "market.206", 10),
      buy("Pul bibər", 1, "çay qaşığı", "market.210", 25, true),
      own("Duz"),
    ],
    steps: [
      { text: "Qarğıdalını təmizləyin və qaynar suda bir az yumşaldın.", timer: 8 },
      { text: "Soyudun, qurulayın və hər qıçanı uzununa dörd yerə bölün." },
      { text: "Kərə yağını əridin, ədviyyat, pul bibər və duzla qarışdırın. Bir az saxlayın, qalanını qarğıdalıya çəkin." },
      { text: "Sobada və ya aeroqrildə 200 dərəcədə, kənarları bükülüb qızarana qədər bişirin.", timer: 20 },
      { text: "Saxladığınız ədviyyatlı yağı üstünə gəzdirib isti-isti verin." },
    ],
  },
  {
    id: "dalgona", name: "Dalgona kofesi", kind: "desert", origin: "TikTok, 2020", badge: "2020",
    text: "Karantin günlərinin simvolu: kofe, şəkər və su krem olana qədər çalınır. Adını Koreyanın dalgona karamelindən götürüb.",
    time: 10, serves: 2,
    ingredients: [
      buy("Həll olunan kofe", 2, "xörək qaşığı", "market.035", 9),
      buy("Süd", 400, "ml", "market.268", 1000),
      buy("Şəkər tozu", 2, "xörək qaşığı", "market.147", 55, true),
      own("Qaynar su", 2, "xörək qaşığı"),
      own("Buz", 8, "kub"),
    ],
    steps: [
      { text: "Kofe, şəkər və qaynar suyu dərin kasaya tökün. Üçü də bərabər miqdarda olmalıdır." },
      { text: "Mikserlə açıq rəngli, qatı krem alınana qədər çalın. Əllə çalsanız, 10 dəqiqədən çox çəkəcək.", timer: 4 },
      { text: "Stəkanlara buz və soyuq süd tökün." },
      { text: "Kremi qaşıqla südün üstünə yığın. İçməzdən əvvəl qarışdırın." },
    ],
  },
  {
    id: "gigi-makaronu", name: "Gigi Hadid makaronu", kind: "yemek", origin: "Instagram, 2020", badge: "2020",
    text: "Model Gigi Hadid acılı pomidorlu-qaymaqlı makaronunu Instagram-da göstərdi, bir neçə günə hamı onu bişirməyə başladı. Orijinalda bir qaşıq araq da var, bizim variant onsuzdur.",
    time: 20, serves: 2,
    ingredients: [
      buy("Qısa makaron", 220, "q", "market.256", 500),
      buy("Tomat pastası", 4, "xörək qaşığı", "market.153", 20),
      own("Parmezan", 30, "q"),
      buy("Reyhan", 0.5, "dəstə", "goyerti.reyhan", 1),
      buy("Zeytun yağı", 2, "xörək qaşığı", "market.425", 50, true),
      buy("Kərə yağı", 15, "q", "market.430", 180, true),
      buy("Pul bibər", 1, "çay qaşığı", "market.210", 25, true),
      own("Qaymaq, 20%", 120, "ml"),
      own("Soğan", 0.5, "baş"),
      own("Sarımsaq", 1, "diş"),
      own("Duz"),
    ],
    steps: [
      { text: "Makaronu duzlu suda, paketdə yazılan vaxta uyğun qaynadın. Süzməzdən əvvəl suyundan bir az saxlayın.", timer: 10 },
      { text: "Zeytun yağında xırda doğranmış soğanı və sarımsağı yumşalana qədər qızardın.", timer: 4 },
      { text: "Tomat pastasını əlavə edib rəngi tündləşənə qədər qovurun.", timer: 3 },
      { text: "Odu azaldın, qaymağı və pul bibəri qatıb hamar sous alınana qədər qarışdırın." },
      { text: "Makaronu, kərə yağını və saxladığınız sudan bir az əlavə edin, sous parıldayana qədər qarışdırın." },
      { text: "Parmezanı sürtgəcdən keçirib reyhanla birlikdə üstünə səpin." },
    ],
  },
  {
    id: "pankek-siyigi", name: "Kasada mini pankeklər", kind: "desert", origin: "TikTok, 2020", badge: "2020",
    text: "Qəpik boyda pankeklər kasaya yığılır və südlü lopa kimi qaşıqla yeyilir. Uşaqlarla birlikdə hazırlamaq üçün ən əyləncəli resept.",
    time: 25, serves: 2,
    ingredients: [
      buy("Un", 150, "q", "market.167", 1000),
      buy("Süd", 180, "ml", "market.268", 1000),
      buy("Qabartma tozu", 1, "çay qaşığı", "market.188", 3),
      buy("Pankek siropu", 2, "xörək qaşığı", "market.052", 47),
      buy("Şəkər tozu", 1, "xörək qaşığı", "market.147", 55, true),
      buy("Kərə yağı", 20, "q", "market.430", 180, true),
      own("Yumurta", 1, "ədəd"),
    ],
    steps: [
      { text: "Un, şəkər və qabartma tozunu qarışdırın. Süd və yumurtanı əlavə edib xama qatılığında xəmir hazırlayın." },
      { text: "Xəmiri dincə qoyun, sonra sous butulkasına və ya paketə tökün. Paketin küncünü sonda azca kəsin.", timer: 5 },
      { text: "Tavanı zəif odda qızdırıb yüngülcə yağlayın və qəpik boyda damlalar salın." },
      { text: "Üstündə qabarcıqlar görünəndə çevirin, daha yarım dəqiqə bişirin." },
      { text: "Kasaya yığın, üstünə kərə yağı və sirop əlavə edin." },
    ],
  },
  {
    id: "cilbir", name: "Çılbır", kind: "yemek", origin: "Osmanlı mətbəxi", badge: "Klassika",
    text: "Osmanlı sarayında da bişirilən bu yemək internetdə “Turkish eggs” adı ilə ikinci həyatını yaşayır: sarımsaqlı qatıq, sarısı axan yumurta və qızdırılmış bibərli yağ.",
    time: 15, serves: 2,
    ingredients: [
      own("Süzmə qatıq", 300, "q"),
      own("Yumurta", 4, "ədəd"),
      buy("Kərə yağı", 40, "q", "market.430", 180),
      buy("Pul bibər", 1, "çay qaşığı", "market.210", 25),
      own("Sarımsaq", 1, "diş"),
      own("Sirkə", 1, "xörək qaşığı"),
      own("Duz"),
    ],
    steps: [
      { text: "Qatığı əzilmiş sarımsaq və duzla qarışdırın, boşqablara yayın. Otaq temperaturunda olsun." },
      { text: "Suyu qaynama həddinə çatdırın, sirkə əlavə edin. Yumurtaları bir-bir kasaya sındırıb ehtiyatla suya salın." },
      { text: "Ağı bərkiyənə qədər bişirin, sarısı duru qalsın.", timer: 3 },
      { text: "Yumurtaları kəfgirlə çıxarıb süzdürün və qatığın üstünə qoyun." },
      { text: "Kərə yağını köpüklənənə qədər qızdırın, oddan götürüb pul bibər qatın və dərhal yumurtaların üstünə tökün. Qızardılmış çörəklə verin." },
    ],
  },
];

export const recipeOf = (id: string) => recipes.find((r) => r.id === id);

/** Süzgəclər: /reseptler?nov={id} */
export const recipeTags: { id: string; name: string; has: (r: Recipe) => boolean }[] = [
  { id: "", name: "Hamısı", has: () => true },
  { id: "yemek", name: "Yemək", has: (r) => r.kind === "yemek" },
  { id: "desert", name: "Desert və içki", has: (r) => r.kind === "desert" },
  { id: "tez", name: "15 dəqiqəyədək", has: (r) => r.time <= 15 && !r.wait },
];

/** Ad və ərzaqla axtarış: "feta", "kofe" */
export const findRecipes = (query: string) => recipes.filter((r) => matches([r.name, ...r.ingredients.map((i) => i.name)].join(" "), query));
