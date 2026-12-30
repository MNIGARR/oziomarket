import type { FunctionTool } from "openai/resources/responses/responses";
import { list, str, whole } from "./check";
import { fold } from "./format";
import type { KinoTicket } from "./helper";
import { DAYS, MAX_SPOTS, dateName, dayName, daysFrom, filmOf, films, kindName, placeOf, places, showOf, showsOf, spotsOf, takenOf, type Show } from "./kinozio";

/*
 * Sİ köməkçinin kino hissəsi (Kinozio). Yalnız serverdə import et.
 * Model yalnız seansın id-sini deyir: film, vaxt, qiymət və boş yerlər həmişə cədvəldən (lib/kinozio.ts) götürülür.
 */

export const KINO_RULES = `Kino (Kinozio bölməsi):
- Film, seans, kino məkanı, bilet qiyməti və boş yer suallarına da cavab verirsən. Seansları və boş yerləri yalnız "seanslar" aləti ilə öyrən, yaddaşdan saat və qiymət demə.
- Müştəri gün deməyibsə, bu günü yoxla. Bu günün seansları bitibsə, bunu de və sabahkıları göstər.
- Tapdığın uyğun seansları "seans_goster" ilə göstər (ən çox 6, müxtəlif film və ya məkan): kartda afişa, vaxt, qiymət və “Bilet al” düyməsi olur. Mətndə hamısını sadalama. Siyahıda daha çox seans varsa, qısaca de.
- Yalnız bir fakt soruşulursa (film nə haqdadır, neçə dəqiqədir, rejissoru kimdir, məkan haradadır), aşağıdakı siyahıdan birbaşa cavab ver.
- Siyahıda olmayan film Kinozio-da yoxdur: bunu de və oxşarını təklif et. Yaş həddi, dil, altyazı barədə məlumat yoxdur, uydurma.
- Bilet: “Bilet al” düyməsi 3D zalı açır, yer və ya masa seçilir, onlayn kartla ödənilir, bilet “Kino biletlərim” səhifəsində QR kodla çıxır. Hesaba daxil olmaq lazımdır. Biletlər bu gün daxil ${DAYS} günlük satılır. Daha uzaq gün üçün satışın nə vaxt açılacağını hesablama, satışda olan son günü de. Seans başlayandan sonra satılmır. Kinoteatrda bir sifarişdə ən çox ${MAX_SPOTS} yer, kafe və terrasda bir masa. Biletin özünü sən almırsan və yer saxlamırsan.
- Müştərinin öz bileti barədə sualına (nə vaxt, harada, hansı yer) son məlumatdakı biletlərə görə cavab ver.
- Müştəri istəsə, filmə qəlyanaltı da təklif et, amma kinoya yemək gətirməyin icazəli olduğunu demə.
- Kino məkanları və seanslar nümunədir. Bunu yalnız real olub-olmadığını soruşanda de.

Filmlər (id | ad | il | müddət | janr | rejissor | haqqında):
${films.map((f) => `${f.id} | ${f.title} | ${f.year} | ${f.minutes} dəq | ${f.genres.join(", ")} | ${f.director} | ${f.text}`).join("\n")}

Kino məkanları (id | ad | növ | ünvan | bir nəfərin bileti | haqqında):
${places.map((p) => `${p.id} | ${p.name} | ${kindName[p.kind]} | ${p.address} | ${p.price} ₼-dan | ${p.text}`).join("\n")}`;

export const KINO_TOOLS: FunctionTool[] = [
  {
    type: "function", name: "seanslar", strict: false,
    description: "Kinozio-da hələ başlamamış seansları qaytarır: film, məkan, saat, qiymət, boş yer. Filtrsiz çağırılsa, günün bütün seansları gəlir.",
    parameters: {
      type: "object",
      properties: {
        gun: { type: "string", description: "YYYY-MM-DD. Yazılmasa, bu gün" },
        film: { type: "string", description: "Film id-si" },
        mekan: { type: "string", description: "Kino məkanının id-si" },
        janr: { type: "string", description: "Məsələn: Komediya" },
        saatdan: { type: "string", description: "HH:MM, bu saatdan tez başlamasın" },
        saatadek: { type: "string", description: "HH:MM, bu saatdan gec başlamasın" },
        nefer: { type: "integer", description: "Neçə nəfərdir: yalnız bu qədər adamın sığdığı seanslar" },
        en_cox_qiymet: { type: "number", description: "Bir nəfərin bileti ən çox, manat" },
      },
    },
  },
  {
    type: "function", name: "seans_goster", strict: false,
    description: "Seansları müştərinin ekranında “Bilet al” düyməli kart kimi göstərir. Yalnız seanslar nəticəsindəki id-lərlə çağır.",
    parameters: {
      type: "object",
      properties: { basliq: { type: "string", description: "Kartın qısa başlığı, məsələn \"Bu axşamın komediyaları\"" }, idler: { type: "array", items: { type: "string" }, description: "Ən çox 6 seans id-si" } },
      required: ["basliq", "idler"],
    },
  },
];

const MOST = 6;
/** Boş yerlər. Müştərinin bu brauzerdə aldığı yerlər də tutulub */
function freeOf(show: Show, tickets: KinoTicket[]) {
  const taken = takenOf(show), mine = tickets.filter((t) => t.show === show.id).flatMap((t) => t.spots);
  return spotsOf(show.place).filter((s) => !taken.has(s.id) && !mine.includes(s.id));
}
/** Bir sifarişlə neçə nəfər sığır: kinoteatrda ən çox MAX_SPOTS yer, kafe və terrasda bir masa */
const roomOf = (show: Show, free: ReturnType<typeof freeOf>) =>
  free.map((s) => s.seats.length).sort((a, b) => b - a).slice(0, show.place.kind === "zal" ? MAX_SPOTS : 1).reduce((n, x) => n + x, 0);

function showLine(s: Show, tickets: KinoTicket[]) {
  const free = freeOf(s, tickets), tables = free.filter((x) => x.table), seats = free.length - tables.length;
  const sizes = [...new Set(tables.map((x) => x.seats.length))].sort().map((n) => `${tables.filter((x) => x.seats.length === n).length} ədəd ${n} nəfərlik masa`);
  const prices = [...new Set(free.map((x) => x.price))].sort((a, b) => a - b);
  return `${s.id} | ${s.film.title} | ${s.place.name} | ${s.time} | nəfərə ${prices.join(" və ya ") || s.place.price} ₼ | boş: ${[seats ? `${seats} yer` : "", ...sizes].filter(Boolean).join(", ") || "yoxdur"}`;
}

const clockOf = (v: unknown) => (/^\d{1,2}:\d\d$/.test(str(v)) ? str(v).padStart(5, "0") : "");

function find(input: any, tickets: KinoTicket[], now: number): string {
  const days = daysFrom(now), day = str(input?.gun) || days[0];
  if (!days.includes(day)) return `Xəta: ${day} üçün satış yoxdur. Seanslar yalnız bu günlər üçündür: ${days.join(", ")}.`;
  const film = str(input?.film), place = str(input?.mekan), genre = fold(str(input?.janr));
  if (film && !filmOf(film)) return `Xəta: "${film}" adlı film yoxdur.`;
  if (place && !placeOf(place)) return `Xəta: "${place}" adlı kino məkanı yoxdur.`;
  const from = clockOf(input?.saatdan), till = clockOf(input?.saatadek), people = whole(input?.nefer), max = Number.isFinite(input?.en_cox_qiymet) ? Number(input.en_cox_qiymet) : Infinity;
  const fits = (d: string) =>
    places.filter((p) => !place || p.id === place)
      .flatMap((p) => films.filter((f) => (!film || f.id === film) && (!genre || f.genres.some((g) => fold(g) === genre))).flatMap((f) => showsOf(p, f, d)))
      .filter((s) => (!from || s.time >= from) && (!till || s.time <= till) && s.place.price <= max)
      .sort((a, b) => a.at - b.at);
  const open = (d: string) => fits(d).filter((s) => { if (s.at <= now) return false; const free = freeOf(s, tickets); return free.length > 0 && roomOf(s, free) >= people; });
  const found = open(day), title = `${dayName(day, now)}, ${dateName(day)}`;
  if (found.length) return `${title}: ${found.length} seans.\n${found.map((s) => showLine(s, tickets)).join("\n")}`;
  const gone = fits(day).filter((s) => s.at <= now).length;
  const next = days.find((d) => d > day && open(d).length);
  return `${title}: uyğun seans yoxdur${gone ? ` (${gone} uyğun seans artıq başlayıb)` : ""}. ${next ? `Ən yaxın uyğun gün ${next}:\n${open(next).slice(0, 12).map((s) => showLine(s, tickets)).join("\n")}` : "Başqa günlərdə də yoxdur, filtri dəyiş."}`;
}

export type ShowCard = { title: string; shows: string[] };

function card(input: any, tickets: KinoTicket[], now: number): { text: string; card?: ShowCard } {
  const days = daysFrom(now), ids = [...new Set((Array.isArray(input?.idler) ? input.idler : []).map(str))] as string[];
  const shows = ids.flatMap((id) => { const s = showOf(id); return s && s.at > now && days.includes(s.day) ? [s] : []; }).slice(0, MOST).sort((a, b) => a.at - b.at);
  if (!shows.length) return { text: "Xəta: heç bir seans tapılmadı. Əvvəl \"seanslar\" ilə düzgün id götür." };
  return { text: `Müştəriyə göstərildi:\n${shows.map((s) => `${dayName(s.day, now)} | ${showLine(s, tickets)}`).join("\n")}`, card: { title: str(input.basliq).trim().slice(0, 80) || "Seanslar", shows: shows.map((s) => s.id) } };
}

export const runKino = (name: string, input: unknown, tickets: KinoTicket[], now: number): { text: string; card?: ShowCard } =>
  name === "seanslar" ? { text: find(input, tickets, now) } : card(input, tickets, now);

/* Sorğu -------------------------------------------------------------------- */

/** Brauzerdən gələn biletlər: seansı və yerləri cədvəldə olmayan atılır */
export const ticketsFrom = (v: unknown): KinoTicket[] =>
  list(v).slice(0, 10).flatMap((t) => {
    const show = showOf(str(t.show)), known = show ? spotsOf(show.place).map((s) => s.id) : [];
    const spots = (Array.isArray(t.spots) ? t.spots.map(str) : []).filter((s: string) => known.includes(s));
    return spots.length && /^K\d{6}$/.test(str(t.no)) ? [{ no: t.no, show: show!.id, spots, people: whole(t.people), sum: Number.isFinite(t.sum) ? t.sum : 0 }] : [];
  });
export const showsFrom = (v: unknown) => (Array.isArray(v) ? v.map(str) : []).filter((id) => showOf(id)).slice(0, MOST);

export function ticketsText(tickets: KinoTicket[], now: number) {
  return tickets.map((t) => {
    const s = showOf(t.show)!, names = spotsOf(s.place).filter((x) => t.spots.includes(x.id)).map((x) => x.name);
    const state = now > s.at + s.film.minutes * 60e3 ? "seans bitib" : now >= s.at ? "seans gedir" : "hələ başlamayıb";
    return `${t.no} | ${s.film.title} | ${dayName(s.day, now)}, ${dateName(s.day)}, ${s.time} | ${s.place.name}, ${s.place.address} | ${names.join("; ")} | ${t.people} nəfər, ${t.sum} ₼ | ${state}`;
  }).join("\n");
}

/** Açıq kino səhifəsi, tarixlər, son göstərilən seanslar və biletlər */
export function kinoContext({ path, shows, tickets }: { path: string; shows: string[]; tickets: KinoTicket[] }, now: number) {
  const [, kind, id = ""] = path.match(/^\/kinozio(?:\/(film|mekan)\/([\w-]+))?/) ?? [];
  const film = kind === "film" && filmOf(id), place = kind === "mekan" && placeOf(id);
  return [
    `Günlər: ${daysFrom(now).map((d) => `${d} (${dayName(d, now)})`).join(", ")}.`,
    film ? `Müştəri ${film.title} (${film.id}) filminin səhifəsindədir.` : place ? `Müştəri ${place.name} (${place.id}) kino məkanının səhifəsindədir.` : path.startsWith("/kinozio") ? "Müştəri Kinozio bölməsindədir." : "",
    shows.length ? `Son göstərdiyin seanslar: ${shows.join(", ")}.` : "",
    tickets.length ? `Müştərinin kino biletləri:\n${ticketsText(tickets, now)}` : "Müştərinin kino bileti görünmür (almayıb və ya hesabına daxil olmayıb).",
  ].filter(Boolean).join("\n");
}
