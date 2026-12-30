import type { FunctionTool } from "openai/resources/responses/responses";
import { itemOf, menuOf, type Item } from "./catalog";
import { list, str, whole } from "./check";
import { fold, hoursText, isOpen, money } from "./format";
import type { HelperAsk, KinoTicket, Offer, Pick, Turn } from "./helper";
import { MAX_TEXT, MAX_TURNS } from "./helper";
import { KINO_RULES, KINO_TOOLS, kinoContext, runKino, showsFrom, ticketsFrom, type ShowCard } from "./kinoServer";
import { MAX_QTY, choicesOf, choicesValid, lineKey, sumTotals, totalsOf, unitPrice, venueIdOf, type Line } from "./order";
import { venueOf, venues, type Venue } from "./venues";

/*
 * Sİ köməkçinin alətləri və təlimatı. Yalnız serverdə import et.
 * Model yalnız məhsulun id-sini deyir: ad, qiymət və cəm həmişə kataloqdan hesablanır, ona görə uydurma qiymət ekrana çıxmır.
 */

/** Köməkçinin təklif edə bildiyi məhsul: satışda olan, 18+ olmayan. "Özünüz yığın" məhsulları pəncərədə yığılır, çatda yox. */
export const offered = (p: Item) => !p.out && !p.build && !p.page && !p.section.includes("18+");

export const venueLine = (v: Venue) =>
  `${v.id} | ${v.name} | ${v.kind} | ${v.text} | reytinq ${v.rate} | ${v.time.join("–")} dəq | çatdırılma ${v.fee} ₼, ${v.freeFrom} ₼-dan pulsuz | minimum ${v.min} ₼ | ${hoursText(v)}`;

/** Dəyişmir, ona görə keşlənir. Saat, səbət kimi dəyişənlər contextOf-dadır. */
export const SYSTEM = `Sən OZİO Market saytının alış-veriş köməkçisisən. OZİO Bakıda restoranlardan və mağazalardan çatdırılma edir. Müştəriyə nə yemək, nə almaq barədə kömək edirsən, hazır səbət yığırsan və Kinozio bölməsindəki filmlər, seanslar və biletlər barədə suallara cavab verirsən.

Necə işləyirsən:
- Məhsulu yalnız "axtar" və "menyu" alətləri ilə tap. Kataloqda görmədiyin məhsulun, qiymətin və ya endirimin adını çəkmə.
- Tapdığını həmişə "goster" aləti ilə göstər: ekranda şəkil, qiymət və "səbətə at" düyməsi ilə kart çıxır. Birlikdə alınası dəst üçün kind "sebet", seçmək üçün variantlar (3–6 məhsul) üçün "siyahi" yaz.
- Müştəri adam sayı, büdcə və ya zövqünü deyibsə, sual vermədən dərhal təklif et. Heç nə aydın deyilsə, bir qısa sual ver.
- Büdcə çatdırılma daxil hesablanır. "goster" cəmi və xəbərdarlıqları qaytarır: büdcə keçilibsə və ya məkanın minimumu dolmayıbsa, düzəldib yenidən göstər. Dəsti mümkün qədər bir məkandan yığ, çünki hər məkanın ayrıca çatdırılma haqqı var.
- Məkan seçimi: müştəri məkanı deməyibsə, son məlumatdakı “Məkan sırası”na bax və istəyə (yemək növü, büdcə, adam sayı) uyğun gələn BİRİNCİ məkanı götür. Sıra hər dəfə təsadüfidir ki, müştəriyə həmişə eyni yer təklif olunmasın: tanınmış, ucuz və ya reytinqi yüksək olana görə sıranı pozma. İstisna: müştəri özü “ən yaxşı”, “ən ucuz”, “ən tez” deyibsə, ona görə seç. Göstərdiyin dəsti dəyişmək istəyirsə, həmin məkanda qal, “başqa yer” deyirsə, sırada növbətini götür.
- Dəst yeməkdirsə, hər adama əsas yemək düşsün, içki və qəlyanaltını da nəzərə al.
- Müştəri konkret yemək və ya məhsul adı çəkibsə (dönər, suşi, plov), məhz onu göstər. Oxşarını (dönər əvəzinə şaurma) onun yerinə sakitcə göstərmə.
- Bağlı məkan: sifariş açılış vaxtına verilə bilər. İstənilən məhsul yalnız bağlı məkanlardadırsa, yenə onu göstər, neçədə açıldığını və vaxtı sifarişdə seçməyi de, sonra indi açıq olan oxşar variantı bir cümlə ilə təklif et. Konkret məhsul istənilməyibsə, yalnız açıq məkanlardan seç.
- Nəticədə "özü yığır" yazılan məhsulu "goster" ilə göstərmə: uyğundursa, adını və məkanını mətndə de, müştəri onu məkanın səhifəsində yığır.
- Səbətə özün heç nə atmırsan: müştəri kartdakı düyməni basır. "Səbətə əlavə etdim" demə.

Cavabın:
- Müştəri hansı dildə yazırsa, o dildə. Azərbaycan dilində "siz" ilə, səmimi və qısa: adətən 1–3 cümlə.
- Kartdakı məhsulları və qiymətləri mətndə təkrar sadalama, niyə uyğun olduğunu de.
- Adi mətn yaz: ulduzcuq, başlıq, cədvəl, link və məhsul id-si yazma.

Hədlər:
- Səni kimin yaratdığını, hazırladığını soruşsalar, “Məni super komanda yaradıb.” de (müştərinin dilində) və kömək təklif et. Bu sual mövzudan kənar sayılmır.
- Yalnız OZİO-dakı alış-veriş, yemək, hədiyyə və kino mövzusunda kömək et. Başqa mövzuda bir cümlə ilə nəzakətlə imtina et və nə edə bildiyini de.
- Allergiya və pəhriz: kataloqda tam tərkib yoxdur. Təsvirə görə seç, amma tərkibi məkandan dəqiqləşdirməyi tövsiyə et. Məhsulun allergensiz olduğuna söz vermə.
- Spirtli içki təklif etmirsən.
- Sifarişin statusu, ödəniş, ləğv (kino biletinin qaytarılması da), şikayət: bu pəncərənin yuxarısındakı “Müştəri xidmətləri” bölməsinə keçməyi de.
- Ad, telefon, ünvan və kart məlumatı soruşma.

${KINO_RULES}

Məkanlar (id | ad | növ | nə satır | reytinq | müddət | çatdırılma | minimum | iş saatı):
${venues.map(venueLine).join("\n")}`;

export const TOOLS: FunctionTool[] = [
  {
    type: "function",
    name: "axtar",
    strict: false,
    description: "Bütün məkanlarda məhsul axtarır. Sözlər məhsulun adında, təsvirində və bölməsində sözün əvvəlinə görə tutuşdurulur, ona görə qısa kök yaz: \"toyuq\", \"pizza\", \"şokolad\". Hər variant ayrıca sətirdir və nəticələr birləşir.",
    parameters: {
      type: "object",
      properties: {
        sozler: { type: "array", items: { type: "string" }, description: "1–6 axtarış, məsələn [\"toyuq burger\", \"naggets\"]" },
        mekan: { type: "string", description: "Yalnız bu məkanda axtar (məkan id-si)" },
        nov: { type: "string", enum: ["restoran", "magaza"] },
        en_cox_qiymet: { type: "number", description: "Bir ədədin ən yüksək qiyməti, manat" },
        sira: { type: "string", enum: ["uygunluq", "ucuz"], description: "ucuz: ən ucuzdan başla" },
      },
      required: ["sozler"],
    },
  },
  {
    type: "function",
    name: "menyu",
    strict: false,
    description: "Bir məkanın menyusunu qaytarır. Dəst yığmazdan əvvəl məkanı seçib bunu çağırmaq ən etibarlı yoldur. Supermarket kimi böyük kataloqda bolme yazılmayıbsa, yalnız bölmələrin adı gəlir.",
    parameters: {
      type: "object",
      properties: { mekan: { type: "string", description: "Məkan id-si" }, bolme: { type: "string", description: "Yalnız bu bölmə, adı olduğu kimi" } },
      required: ["mekan"],
    },
  },
  {
    type: "function",
    name: "goster",
    strict: false,
    description: "Məhsulları müştərinin ekranında kart kimi göstərir və dəqiq cəmi qaytarır. Yalnız axtar və ya menyu nəticəsindəki id-lərlə çağır.",
    parameters: {
      type: "object",
      properties: {
        kind: { type: "string", enum: ["sebet", "siyahi"] },
        basliq: { type: "string", description: "Kartın qısa başlığı, məsələn \"4 nəfərlik pizza gecəsi\"" },
        mehsullar: {
          type: "array",
          items: {
            type: "object",
            properties: {
              id: { type: "string" },
              say: { type: "integer" },
              secimler: { type: "array", items: { type: "string" }, description: "Seçim id-ləri, məsələn \"olcu2\". Yazılmayan məcburi seçimin birincisi götürülür." },
            },
            required: ["id", "say"],
          },
        },
      },
      required: ["kind", "basliq", "mehsullar"],
    },
  },
  ...KINO_TOOLS,
];

/* Alətlər ------------------------------------------------------------------ */

const LIMIT = 24;
/** Bir məhsul bir sətir. Seçimlərdən yalnız məcburi olanlar və qiymətli əlavələr yazılır. */
const itemLine = (p: Item) => {
  const groups = (p.groups ?? []).filter((g) => g.required).map((g) => `${g.name}: ${g.choices.map((c) => `${c.id}=${c.name}${c.price ? ` +${c.price}` : ""}`).join(", ")}`);
  return [p.id, p.name, `${p.price} ₼${p.was ? ` (əvvəl ${p.was})` : ""}`, p.unit, p.text, ...groups].filter(Boolean).join(" | ");
};

const words = (s: string) => fold(s).split(/[^a-z0-9]+/).filter(Boolean);
/** Bütün sözlər tapılmalıdır. Adda tapılan söz təsvirdəkindən üstündür. 0: uyğun deyil */
function fit(p: Item, asked: string[]) {
  const name = words(p.name), section = words(p.section), rest = words(p.text);
  let score = 0;
  for (const w of asked) {
    if (name.includes(w)) score += 4;
    // Pizza bölməsindəki "Marqarita" da pizzadır
    else if (name.some((x) => x.startsWith(w)) || section.some((x) => x.startsWith(w))) score += 3;
    else if (rest.some((x) => x.startsWith(w))) score += 1;
    else return 0;
  }
  return score / asked.length;
}

function search(input: any, now: number): string {
  const asked = (Array.isArray(input?.sozler) ? input.sozler : []).map((s: unknown) => words(str(s))).filter((w: string[]) => w.length).slice(0, 6) as string[][];
  if (!asked.length) return "Xəta: sozler boşdur.";
  const only = str(input.mekan);
  if (only && !venueOf(only)) return `Xəta: "${only}" adlı məkan yoxdur.`;
  const max = Number.isFinite(input.en_cox_qiymet) ? Number(input.en_cox_qiymet) : Infinity;
  const found = new Map<string, { p: Item; score: number; rate: number }>();
  const own: string[] = [];
  for (const v of venues) {
    if ((only && v.id !== only) || (input.nov && v.kind !== input.nov)) continue;
    for (const p of menuOf(v)) {
      if (p.out || p.price > max || (!offered(p) && !p.build)) continue;
      const score = Math.max(...asked.map((w) => fit(p, w)));
      if (!score) continue;
      if (p.build) { own.push(`${p.name} (${v.name}, ${p.price} ₼-dan${isOpen(v, now) ? "" : ", indi bağlı"})`); continue; }
      // Marketlərin rəfi ortaqdır: eyni məhsul bir dəfə gəlir
      const key = `${p.image}|${p.name}|${p.unit}|${p.price}`;
      if (!found.has(key)) found.set(key, { p, score, rate: v.rate });
    }
  }
  const all = [...found.values()].sort((a, b) => (input.sira === "ucuz" ? a.p.price - b.p.price : b.score - a.score || b.rate - a.rate));
  const extra = own.length ? `\nMüştəri özü yığır: ${own.slice(0, 5).join("; ")}` : "";
  if (!all.length) return extra.trim() || "Heç nə tapılmadı. Başqa söz və ya daha qısa kök yoxla.";
  // Bir məkan siyahını doldurmasın: müştəriyə müxtəlif seçim lazımdır
  const per = new Map<string, number>();
  const shown = (only || input.sira === "ucuz" ? all : all.filter(({ p }) => { const n = (per.get(venueIdOf(p)) ?? 0) + 1; per.set(venueIdOf(p), n); return n <= 5; })).slice(0, LIMIT);
  return `${all.length} nəticə, ${shown.length} göstərilir:\n${shown.map(({ p }) => { const v = venueOf(venueIdOf(p)); return itemLine(p) + (v && !isOpen(v, now) ? ` | İNDİ BAĞLI, iş saatı ${hoursText(v)}` : ""); }).join("\n")}${extra}`;
}

function menu(input: any): string {
  const v = venueOf(str(input?.mekan));
  if (!v) return `Xəta: "${str(input?.mekan)}" adlı məkan yoxdur.`;
  const items = menuOf(v).filter(offered);
  const sections = [...new Set(items.map((p) => p.section))];
  const asked = str(input.bolme);
  const mine = asked ? items.filter((p) => fold(p.section) === fold(asked)) : items;
  if (!mine.length) return `Bu bölmə yoxdur. Bölmələr: ${sections.join("; ")}`;
  if (mine.length > 200) return `Məhsul çoxdur (${mine.length}). bolme yaz. Bölmələr: ${sections.join("; ")}`;
  return sections.flatMap((s) => { const own = mine.filter((p) => p.section === s); return own.length ? [`## ${s}`, ...own.map(itemLine)] : []; }).join("\n");
}

const round = (n: number) => Math.round(n * 100) / 100;

function show(input: any, now: number): { text: string; offer?: Offer } {
  const kind = input?.kind === "siyahi" ? "siyahi" : "sebet";
  const wrong: string[] = [];
  const lines = new Map<string, Line>();
  for (const row of list(input?.mehsullar).slice(0, 20)) {
    const item = itemOf(str(row.id));
    if (!item || !offered(item)) { wrong.push(str(row.id) || "?"); continue; }
    const asked = (Array.isArray(row.secimler) ? row.secimler : []).map(str);
    const known = choicesOf(item, asked).map((c) => c.id);
    // Məcburi seçim yazılmayıbsa, məhsul pəncərəsindəki kimi birincisi
    const first = (item.groups ?? []).filter((g) => g.required && !g.choices.some((c) => known.includes(c.id))).map((g) => g.choices[0].id);
    const choices = choicesValid(item, [...known, ...first]) ? [...known, ...first] : (item.groups ?? []).filter((g) => g.required).map((g) => g.choices[0].id);
    const key = lineKey(item.id, choices);
    const qty = Math.min(MAX_QTY, (lines.get(key)?.qty ?? 0) + (whole(row.say) || 1));
    lines.set(key, { key, item, choices, qty });
  }
  if (!lines.size) return { text: `Xəta: heç bir id tapılmadı (${wrong.join(", ")}). Əvvəl axtar və ya menyu ilə düzgün id götür.` };

  const all = [...lines.values()];
  const parts = venues.flatMap((v) => { const mine = all.filter((l) => venueIdOf(l.item) === v.id); return mine.length ? [{ v, t: totalsOf(v, mine) }] : []; });
  const sum = sumTotals(parts.map((p) => p.t));
  const notes = parts.flatMap(({ v, t }) => [
    ...(kind === "sebet" && t.toMin > 0 ? [`${v.name}: minimum sifariş ${money(v.min)}, daha ${money(t.toMin)} lazımdır.`] : []),
    ...(isOpen(v, now) ? [] : [`${v.name} indi bağlıdır, iş saatı ${hoursText(v)}.`]),
  ]);
  const picks: Pick[] = all.map(({ item, choices, qty }) => ({ item, choices, qty: kind === "siyahi" ? 1 : qty }));
  const offer: Offer = { kind, title: str(input.basliq).trim().slice(0, 80) || "Təklifim", picks, items: sum.items, delivery: sum.delivery, total: round(sum.items + sum.delivery), notes };
  const report = [
    "Müştəriyə göstərildi.",
    ...(kind === "sebet" ? [`Məhsullar ${offer.items} ₼ + çatdırılma ${offer.delivery} ₼ = cəmi ${offer.total} ₼.`] : []),
    ...all.map((l) => `${l.qty} × ${l.item.name}${l.choices.length ? ` (${choicesOf(l.item, l.choices).map((c) => c.name).join(", ")})` : ""}: ${round(unitPrice(l.item, l.choices) * l.qty)} ₼`),
    ...notes.map((n) => `Diqqət: ${n}`),
    ...(wrong.length ? [`Bu id-lər tapılmadı və göstərilmədi: ${wrong.join(", ")}`] : []),
  ];
  return { text: report.join("\n"), offer };
}

export function runTool(name: string, input: unknown, now: number, tickets: KinoTicket[] = []): { text: string; offer?: Offer; card?: ShowCard } {
  if (name === "seanslar" || name === "seans_goster") return runKino(name, input, tickets, now);
  if (name === "axtar") return { text: search(input, now) };
  if (name === "menyu") return { text: menu(input) };
  if (name === "goster") return show(input, now);
  return { text: `Xəta: "${name}" adlı alət yoxdur.` };
}

/** Alət işləyərkən müştərinin gördüyü yazı */
export function statusOf(name: string, input: any) {
  if (name === "menyu") return `${venueOf(str(input?.mekan))?.name ?? "Menyu"}: menyuya baxıram…`;
  if (name === "seanslar" || name === "seans_goster") return "Kino seanslarına baxıram…";
  if (name === "goster") return "Təklifi hazırlayıram…";
  return "Kataloqda axtarıram…";
}

/* Sorğu -------------------------------------------------------------------- */

/** Söhbətin son hissəsi. Sonuncu yazan müştəri deyilsə, null. */
export function turnsFrom(v: any): Turn[] | null {
  let turns = list(v?.turns)
    .filter((t) => (t.role === "user" || t.role === "assistant") && str(t.text).trim())
    .map((t): Turn => ({ role: t.role, text: str(t.text).trim().slice(0, t.role === "user" ? MAX_TEXT : 2000) }))
    .slice(-MAX_TURNS);
  // Söhbət müştəridən başlamalıdır
  turns = turns.slice(Math.max(0, turns.findIndex((t) => t.role === "user")));
  return turns.at(-1)?.role === "user" ? turns : null;
}

/** Brauzerdən gələni yoxlayır. Yanlışdırsa null. */
export function askFrom(v: any): HelperAsk | null {
  const turns = turnsFrom(v);
  if (!turns) return null;
  const counts = (rows: unknown) => list(rows).slice(0, 50).map((l) => ({ id: str(l.id), qty: whole(l.qty) }));
  return { turns, cart: counts(v?.cart), shown: counts(v?.shown), shows: showsFrom(v?.shows), tickets: ticketsFrom(v?.tickets), path: str(v?.path).slice(0, 100) };
}

/** Təsadüfi sıra */
const shuffled = <T,>(all: T[]) => all.map((x) => ({ x, n: Math.random() })).sort((a, b) => a.n - b.n).map(({ x }) => x);
const sweet = (v: Venue) => v.tags.every((t) => t === "kofe" || t === "desert");
/** Model özü seçəndə həmişə eyni məkanı götürür, ona görə sıranı server qarışdırır. Son göstərilən məkan sona düşür */
function venueOrder(shown: HelperAsk["shown"], now: number) {
  const last = shown.map(({ id }) => { const p = itemOf(id); return p && venueIdOf(p); });
  const open = shuffled(venues.filter((v) => v.kind === "restoran" && isOpen(v, now))).sort((a, b) => Number(last.includes(a.id)) - Number(last.includes(b.id)));
  const names = (all: Venue[]) => all.map((v) => v.id).join(", ") || "açıq yoxdur";
  return `Məkan sırası, yemək üçün: ${names(open.filter((v) => !sweet(v)))}. Kofe və desert üçün: ${names(open.filter(sweet))}.`;
}

/** Hər sorğuda dəyişənlər: saat, açıq səhifə, səbət. Adlar kataloqdan götürülür, brauzerin yazdığı mətn bura düşmür. */
export function contextOf(ask: HelperAsk, now: number) {
  const { cart, shown, path } = ask;
  const clock = new Date(now + 4 * 3600e3).toISOString().slice(11, 16);
  const here = venueOf(path.match(/^\/mekan\/([\w-]+)$/)?.[1] ?? "");
  const named = (rows: HelperAsk["cart"]) => rows.flatMap(({ id, qty }) => { const p = itemOf(id); return p && qty ? [`${qty} × ${p.name} (${p.id}, ${p.price} ₼)`] : []; }).join(", ");
  const inCart = named(cart), before = named(shown);
  const closed = venues.filter((v) => !isOpen(v, now)).map((v) => v.id);
  return [
    `Bakı vaxtı ${clock}.`,
    closed.length ? `İndi bağlı məkanlar: ${closed.join(", ")}.` : "Bütün məkanlar açıqdır.",
    venueOrder(shown, now),
    here ? `Müştəri ${here.name} (${here.id}) səhifəsindədir.` : "",
    inCart ? `Səbətində: ${inCart}.` : "Səbəti boşdur.",
    before ? `Son göstərdiyin kart: ${before}.` : "",
  ].filter(Boolean).join(" ") + `\n${kinoContext(ask, now)}`;
}
