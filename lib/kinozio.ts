/**
 * KİNOZİO. TƏQDİMAT NÜMUNƏSİ: məkanlar, seans vaxtları, qiymətlər və tutulmuş yerlər uydurmadır.
 * Filmlər realdır: Blender Foundation-un açıq lisenziyalı (CC BY) filmləridir, ona görə afişa və treylerlərini göstərmək olar.
 * Real məlumat gələndə yalnız bu fayl dəyişir. Şəkillər: public/kino/{film}/ (scripts/kino.mjs), public/kino/mekan/{məkan}.webp
 */

export type Film = {
  id: string;
  title: string;
  year: number;
  minutes: number;
  genres: string[];
  director: string;
  text: string;
  /** public/kino/{id}/treyler.mp4 var */
  trailer?: boolean;
  /** Treyler faylı yoxdursa, filmin rəsmi YouTube videosu */
  youtube?: string;
};

/** Sıra populyarlığa görədir: flayerdə birinci FLYER film görünür */
export const films: Film[] = [
  { id: "sintel", title: "Sintel", year: 2010, minutes: 15, genres: ["Fentezi", "Macəra"], director: "Colin Levy", trailer: true, text: "Tənha döyüşçü Sintel yaralı bir əjdaha balasını xilas edir və ona bağlanır. Balanı böyük əjdaha qaçıranda Sintel dostunu tapmaq üçün qarlı dağlardan və səhralardan keçən uzun yola çıxır." },
  { id: "sprite-fright", title: "Sprite Fright", year: 2021, minutes: 11, genres: ["Komediya", "Qorxu"], director: "Matthew Luhn, Hjalti Hjálmarsson", youtube: "_cMxraX_5RE", text: "Səs-küylü yeniyetmələr ucqar meşəyə gəzintiyə çıxır və orada sakit göbələk məxluqlarla rastlaşır. Tezliklə məlum olur ki, meşəni incidəni bu balacalar bağışlamır." },
  { id: "tears-of-steel", title: "Tears of Steel", year: 2012, minutes: 12, genres: ["Fantastika", "Döyüş"], director: "Ian Hubert", trailer: true, text: "Gələcəyin Amsterdamında bir qrup döyüşçü və alim köhnə kilsəyə toplaşır. Dünyanı robotlardan qurtarmaq üçün onlar keçmişdəki bir ayrılığı yenidən yaşatmağa çalışırlar." },
  { id: "spring", title: "Spring", year: 2019, minutes: 8, genres: ["Fentezi", "Ailə"], director: "Andy Goralczyk", youtube: "WhWc3b3KhnY", text: "Çoban qız və iti həyatın dövranı davam etsin deyə qədim ruhlarla üz-üzə gəlir. Baharın gəlişi haqqında sözsüz, şeir kimi bir film." },
  { id: "big-buck-bunny", title: "Big Buck Bunny", year: 2008, minutes: 10, genres: ["Komediya", "Ailə"], director: "Sacha Goedegebure", trailer: true, text: "Nəhəng və mehriban dovşan meşədə sakit bir gün keçirmək istəyir. Üç dəcəl gəmirici onun kefini pozanda dovşan hiyləgər bir qisas planı qurur." },
  { id: "charge", title: "Charge", year: 2022, minutes: 4, genres: ["Fantastika", "Döyüş"], director: "Hjalti Hjálmarsson", youtube: "UXqq0ZvbOnk", text: "Enerjinin tükəndiyi gələcəkdə yoxsul bir qoca batareya zavoduna girir. İçəridə onu ölümcül mühafizə robotu gözləyir, çıxış yolu isə yoxdur." },
  { id: "cosmos-laundromat", title: "Cosmos Laundromat", year: 2015, minutes: 12, genres: ["Dram", "Fantastika"], director: "Mathieu Auvray", youtube: "Y-rmzh0PI3c", text: "Kimsəsiz adada yaşayan ümidsiz qoç Frank qəribə satıcı Viktorla tanışır. Viktor ona istədiyi qədər həyat təklif edir." },
  { id: "wing-it", title: "Wing It!", year: 2023, minutes: 4, genres: ["Komediya", "Macəra"], director: "Rik Schutte", youtube: "u9lj-c29dxI", text: "Ciddi mühəndis pişiyin qapısını pilot olmaq arzusu ilə yaşayan it döyür. Bir az sonra hər ikisi idarədən çıxmış kosmik gəmidə havaya qalxır." },
  { id: "coffee-run", title: "Coffee Run", year: 2020, minutes: 3, genres: ["Dram", "Romantika"], director: "Hjalti Hjálmarsson", youtube: "PVGeM40dABA", text: "Kofedən güc alan gənc qadın keçmiş sevgisinin şirin və acı xatirələri arasından qaçır." },
  { id: "elephants-dream", title: "Elephants Dream", year: 2006, minutes: 11, genres: ["Fantastika", "Mistika"], director: "Bassam Kurdali", trailer: true, text: "Qoca Prooq gənc Emoya nəhəng və qəribə bir maşının içini gəzdirir. Amma onların gördüyü dünya eyni deyil." },
];
export const FLYER = 5;
export const filmOf = (id: string) => films.find((f) => f.id === id);
export const pic = (film: string, kind: "afisa" | "fon" | "kadr") => `/kino/${film}/${kind}.webp`;

/* Məkanlar ----------------------------------------------------------------- */

/** zal: kinoteatr, cərgə ilə yerlər. kafe: masalı zal. terras: damda, divanlı masalar. gemi: gəminin salonu, hər pufik bir yerdir */
export type HallKind = "zal" | "kafe" | "terras" | "gemi";
/** Yerlər tək-tək seçilir. Qalanlarında bir masa götürülür */
export const bySeat = (kind: HallKind) => kind === "zal" || kind === "gemi";
export type Place = {
  id: string;
  name: string;
  kind: HallKind;
  address: string;
  text: string;
  /** Bir nəfərin bileti, manat */
  price: number;
  /** Oturacaqların və divarların rəngi */
  seat: string;
  wall: string;
  /** Cərgələrdəki yerlərin (zal) və ya masaların sayı, ekrandan arxaya */
  rows: number[];
  /** Film → başlama saatları. Hər gün eynidir */
  shows: Record<string, string[]>;
};

export const kindName: Record<HallKind, string> = { zal: "Kinoteatr", kafe: "Kinokafe", terras: "Dam terrası", gemi: "Gəmidə kino" };

export const places: Place[] = [
  // Real məkandır (instagram.com/kinozio): salon onun şəkillərinə baxılıb qurulub. Seanslar və tutulmuş yerlər isə nümunədir
  { id: "kinozio", name: "Kinozio gəmisi", kind: "gemi", address: "Bakı Bulvarı", text: "Dəniz üzərində, gəmidə kino. Rəngli pufiklərə yayxanın, adyala bürünün, pəncərədən isə gecə Bakısına baxın.", price: 15, seat: "#f2641c", wall: "#e9dfce", rows: [4, 4, 4, 4, 4, 4], shows: { sintel: ["17:00", "20:00", "22:30"], spring: ["16:00", "19:00"], "big-buck-bunny": ["12:00", "14:00"], "coffee-run": ["18:15", "21:15"], "wing-it": ["13:00", "15:00"], "tears-of-steel": ["21:45"] } },
  { id: "lent-kafe", name: "Lent Kafe", kind: "kafe", address: "Nizami küçəsi, Bakı", text: "Kərpic divarlı kafe. Filmə masa arxasında, kofe və desertlə baxılır.", price: 9, seat: "#b3203f", wall: "#7d4433", rows: [3, 4, 4], shows: { sintel: ["18:00", "21:30"], "coffee-run": ["17:00", "20:30"], spring: ["16:00", "19:30"], "big-buck-bunny": ["12:00", "14:30"], "cosmos-laundromat": ["20:00", "22:30"] } },
  { id: "qala-dami", name: "Qala Damı", kind: "terras", address: "İçərişəhər, Bakı", text: "Üstü örtülü, qızdırıcılı dam terrası. Yumşaq divanlar, adyal və gecə Bakısının mənzərəsi.", price: 14, seat: "#d9c3a0", wall: "#27324a", rows: [2, 3, 3], shows: { sintel: ["19:30"], spring: ["18:30", "21:00"], "tears-of-steel": ["20:15", "22:45"], "cosmos-laundromat": ["19:00", "22:00"] } },
  { id: "qirmizi-zal", name: "Qırmızı Zal", kind: "zal", address: "28 May küçəsi, Bakı", text: "Böyük ekranlı klassik kinoteatr. Arxa cərgələrdə iki nəfərlik masalı yerlər var.", price: 8, seat: "#a5122f", wall: "#3a1119", rows: [8, 10, 10, 10, 10, 10, 4, 4], shows: { sintel: ["15:00", "19:00", "22:00"], "sprite-fright": ["16:30", "20:00", "23:00"], "tears-of-steel": ["17:30", "21:00"], charge: ["18:15", "21:45"], "wing-it": ["11:30", "13:30"], "big-buck-bunny": ["11:00", "13:00"] } },
  { id: "kadr-launj", name: "Kadr Launj", kind: "kafe", address: "Gənclik metrosu yaxınlığı, Bakı", text: "Böyük masalar, dostlarla film gecəsi üçün. Hər cərgədə dörd nəfərlik masa var.", price: 11, seat: "#1e6f6a", wall: "#33414a", rows: [2, 3, 4], shows: { "sprite-fright": ["18:30", "21:15"], charge: ["17:45", "20:45", "23:15"], "elephants-dream": ["19:15", "22:15"], "wing-it": ["12:30", "15:30"] } },
  { id: "ulduz-kino", name: "Ulduz Kino", kind: "zal", address: "Ulduz metrosu yaxınlığı, Bakı", text: "Kiçik və rahat kinozal. Ailəvi gündüz seansları və iki nəfərlik masalı yerlər.", price: 7, seat: "#2c4fa8", wall: "#141c33", rows: [8, 8, 8, 8, 8, 4], shows: { "big-buck-bunny": ["10:30", "12:30", "15:15"], spring: ["11:30", "14:00", "17:00"], "sprite-fright": ["19:45", "22:15"], "elephants-dream": ["18:00", "21:30"], sintel: ["16:15", "20:30"] } },
  { id: "bulvar-dami", name: "Bulvar Damı", kind: "terras", address: "Dənizkənarı Milli Park, Bakı", text: "Dənizə baxan örtülü terras. Axşam seansları, isti çay və alçaq divanlar.", price: 13, seat: "#8d9fc4", wall: "#1f3550", rows: [3, 2, 3], shows: { "tears-of-steel": ["19:45", "22:30"], "coffee-run": ["18:45", "21:15"], charge: ["20:30"], "wing-it": ["17:15", "19:15"] } },
];
export const placeOf = (id: string) => places.find((p) => p.id === id);
export const photoOf = (p: Place) => `/kino/mekan/${p.id}.webp`;
export const placesOf = (film: string) => places.filter((p) => p.shows[film]);

/* Vaxt: Bakı, UTC+4, yay vaxtı yoxdur ---------------------------------------- */

const OFFSET = 4 * 3600e3, DAY = 864e5;
/** Biletlər bu qədər gün əvvəldən satılır */
export const DAYS = 6;
/** "2026-12-30" */
const dayKey = (at: number) => new Date(at + OFFSET).toISOString().slice(0, 10);
export const daysFrom = (now: number) => Array.from({ length: DAYS }, (_, i) => dayKey(now + i * DAY));

const months = ["yanvar", "fevral", "mart", "aprel", "may", "iyun", "iyul", "avqust", "sentyabr", "oktyabr", "noyabr", "dekabr"];
const weekdays = ["bazar", "bazar ertəsi", "çərşənbə axşamı", "çərşənbə", "cümə axşamı", "cümə", "şənbə"];
export const dateName = (day: string) => `${Number(day.slice(8))} ${months[Number(day.slice(5, 7)) - 1]}`;
export const dayName = (day: string, now: number) =>
  day === dayKey(now) ? "Bu gün" : day === dayKey(now + DAY) ? "Sabah" : weekdays[new Date(`${day}T00:00Z`).getUTCDay()].replace(/^./, (c) => c.toLocaleUpperCase("az"));

/* Seanslar ------------------------------------------------------------------ */

export type Show = { id: string; place: Place; film: Film; day: string; time: string; at: number };

const makeShow = (place: Place, film: Film, day: string, time: string): Show => ({
  id: `${place.id}_${film.id}_${day}_${time.replace(":", "")}`, place, film, day, time, at: Date.parse(`${day}T${time}:00+04:00`),
});
export const showsOf = (place: Place, film: Film, day: string) => (place.shows[film.id] ?? []).map((time) => makeShow(place, film, day, time));

/** Ünvandan və yaddaşdan gələn seans: cədvəldə yoxdursa, undefined */
export function showOf(id: string): Show | undefined {
  const [p, f, day, clock] = id.split("_");
  const place = placeOf(p), film = filmOf(f), time = clock?.replace(/^(\d\d)(\d\d)$/, "$1:$2");
  if (!place || !film || !/^\d{4}-\d\d-\d\d$/.test(day) || !place.shows[film.id]?.includes(time)) return;
  const show = makeShow(place, film, day, time);
  return Number.isFinite(show.at) && dayKey(show.at) === day ? show : undefined;
}

/** Filmin ən yaxın seansı */
export const nextShow = (film: Film, now: number) =>
  daysFrom(now).flatMap((day) => placesOf(film.id).flatMap((p) => showsOf(p, film, day))).filter((s) => s.at > now).sort((a, b) => a.at - b.at)[0] as Show | undefined;

/* Zalın planı ----------------------------------------------------------------- */

/** Metrlə. Ekran z = 0-dadır və +z-yə baxır, bottom: alt kənarının hündürlüyü. eye: oturan adamın gözü */
export const screens: Record<HallKind, { wide: number; high: number; bottom: number; eye: number }> = {
  zal: { wide: 10.4, high: 5.85, bottom: 1.3, eye: 1.18 },
  kafe: { wide: 5, high: 2.81, bottom: 1.15, eye: 1.16 },
  terras: { wide: 5.6, high: 3.15, bottom: 1.05, eye: 0.98 },
  gemi: { wide: 3.1, high: 1.74, bottom: 0.92, eye: 1.02 },
};

/** Oturacaq. turn: ekrana baxan istiqamətdən dönmə, radian */
export type Seat = { x: number; z: number; turn: number };
/** Seçilən vahid: tək yer, iki nəfərlik masalı yer və ya masa. y: döşəmənin hündürlüyü */
export type Spot = { id: string; row: number; name: string; x: number; y: number; z: number; seats: Seat[]; table: boolean; /** Bir nəfərin qiyməti */ price: number };

/** Masalı yer adi yerdən bu qədər bahadır */
const LOGE = 4;
const seatAt = (x: number, z: number, wide: number): Seat => ({ x, z, turn: Math.atan2(x, z + wide) * 0.6 });

export function spotsOf(p: Place): Spot[] {
  const { wide } = screens[p.kind];
  if (p.kind === "zal")
    return p.rows.flatMap((n, row) => {
      const y = row * 0.36, loge = n <= 4, z = 6.6 + row * 1.15 + (loge ? 0.35 + (row - p.rows.findIndex((c) => c <= 4)) * 0.4 : 0);
      return Array.from({ length: n }, (_, i): Spot => {
        const half = i < n / 2 ? -1 : 1, from = half < 0 ? n / 2 - 1 - i : i - n / 2;
        // Ortadan keçid var
        const x = half * (loge ? 1.55 + from * 2 : 0.95 + from * 0.68);
        const seats = loge ? [seatAt(x - 0.48, z, wide), seatAt(x + 0.48, z, wide)] : [seatAt(x, z, wide)];
        return { id: `${row + 1}-${i + 1}`, row, name: `${row + 1}${order(row + 1)} cərgə, ${loge ? "masa" : "yer"} ${i + 1}`, x, y, z, seats, table: loge, price: p.price + (loge ? LOGE : 0) };
      });
    });
  if (p.kind === "gemi")
    return p.rows.flatMap((n, row) =>
      Array.from({ length: n }, (_, i): Spot => {
        const id = `${row + 1}-${i + 1}`, half = i < n / 2 ? -1 : 1, from = half < 0 ? n / 2 - 1 - i : i - n / 2;
        // Ortadan keçid var, pufiklər bir az dağınıq durur
        const x = half * (0.8 + from * 1.1) + (chance(`${id}x`) - 0.5) * 0.14, z = 2.9 + row * 1.22 + (chance(`${id}z`) - 0.5) * 0.24;
        return { id, row, name: `${row + 1}${order(row + 1)} cərgə, pufik ${i + 1}`, x, y: 0, z, seats: [seatAt(x, z, wide)], table: false, price: p.price };
      }),
    );
  const far = p.kind === "terras" ? 2.75 : 2.55;
  let no = 0;
  return p.rows.flatMap((n, row) =>
    Array.from({ length: n }, (_, i): Spot => {
      const gap = n > 3 ? 2.35 : 2.75, x = (i - (n - 1) / 2) * gap, y = row * 0.24, z = 4.3 + row * far;
      // Ön cərgədə dörd nəfərlik masalar da var
      const four = p.kind === "kafe" ? (row + i) % 2 === (p.id === "kadr-launj" ? row % 2 : 1) : i % 2 === 1;
      const r = p.kind === "terras" ? 1 : four ? 0.86 : 0.72;
      const seats = (four ? [-78, -27, 27, 78] : [-32, 32]).map((deg) => {
        const a = (deg * Math.PI) / 180;
        return seatAt(x + Math.sin(a) * r, z + Math.cos(a) * r, wide);
      });
      no++;
      return { id: `m${no}`, row, name: `Masa ${no}`, x, y, z, seats, table: true, price: p.price };
    }),
  );
}
/** 1-ci, 3-cü, 6-cı: zalda ən çoxu 9 cərgə olur */
function order(n: number) {
  return `-${["", "ci", "ci", "cü", "cü", "ci", "cı", "ci", "ci", "cu"][n]}`;
}

/** Bu yerdən ekran necə görünür. angle: ekranın gözdə tutduğu bucaq, side: ekranın ortasından yana sapma (dərəcə) */
export function viewOf(kind: HallKind, seat: Seat) {
  const { wide } = screens[kind], deg = 180 / Math.PI;
  const angle = Math.round((Math.atan2(wide / 2 - seat.x, seat.z) - Math.atan2(-wide / 2 - seat.x, seat.z)) * deg);
  const side = Math.round(Math.abs(Math.atan2(seat.x, seat.z)) * deg);
  const text = side > 17 ? "Ekrana bir az yandan baxılır" : angle > 60 ? "Ekran çox yaxındır, bütün görüş sahəsini tutur" : angle >= 33 ? "Ekran tam qarşınızdadır, rahat görünür" : "Ekran bir az uzaqdadır, bütöv görünür";
  return { far: Math.hypot(seat.x, seat.z), angle, text };
}

/** Sətirdən 0–1 arası sabit ədəd */
function chance(s: string) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  h = Math.imul(h ^ (h >>> 15), 2246822507);
  return ((h ^ (h >>> 13)) >>> 0) / 4294967296;
}
/** NÜMUNƏ: başqalarının tutduğu yerlər. Real istifadədə bunu server verir və ödəniş vaxtı yenidən yoxlayır. */
export const takenOf = (show: Show) => new Set(spotsOf(show.place).filter((s) => chance(`${show.id}/${s.id}`) < 0.32).map((s) => s.id));

/** Kinoteatrda və gəmidə bir sifarişlə ən çox bu qədər yer seçilir. Kafe və terrasda bir masa */
export const MAX_SPOTS = 6;
