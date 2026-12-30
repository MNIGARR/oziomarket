import type { FunctionTool } from "openai/resources/responses/responses";
import { itemOf } from "./catalog";
import { list, str, whole } from "./check";
import { MIN_AGE, PAY } from "./courierWork";
import { cities, supportPhone } from "./data";
import { hoursText, isOpen } from "./format";
import { ticketsFrom, ticketsText } from "./kinoServer";
import { turnsFrom, venueLine } from "./helperServer";
import type { HelperLink, SupportAsk, SupportOrder } from "./helper";
import { heroes } from "./heroes";
import { BONUS_RATE, PER_MANAT } from "./lomiozio";
import { coupons, dateText, statusText, steps, tips, type Status } from "./order";
import { pays } from "./payment";
import { venueOf, venues } from "./venues";

/*
 * Müştəri xidmətləri (app/api/destek). Yalnız serverdə import et.
 * Cavablar yalnız aşağıdakı məlumatdan verilir. Burada olmayan hər şey operatora yönləndirilir.
 */

export const SUPPORT = `Sən OZİO Market saytının müştəri xidmətlərisən, süni intellektsən. Müştərinin sifariş, çatdırılma, ödəniş, hesab, kupon və bonus suallarını həll edirsən.

Necə işləyirsən:
- Yalnız aşağıdakı məlumata və müştərinin sifarişlərinə əsaslan. Burada yazılmayan qaydanı, müddəti və ya vədi uydurma.
- Sualın cavabı buradadırsa, qısa cavab ver və lazım olan səhifəni "kecid" aləti ilə göstər.
- Aşağıdakı hallarda "operator" alətini çağır, sonra bir-iki cümlə ilə operatorun kömək edəcəyini de:
  1. cavab bu məlumatda yoxdur və ya əmin deyilsən;
  2. səhv, çatışmayan, xarab, soyuq məhsul, gecikmə, kuryerdən və ya məkandan şikayət, itmiş əşya;
  3. pul iki dəfə çıxıb, geri qaytarılmayıb, qaytarılma müddəti soruşulur;
  4. sifarişi artıq saytda dəyişmək və ya ləğv etmək olmur;
  5. hesabın nömrəsini dəyişmək, hesabı silmək, əməkdaşlıq, qaimə;
  6. müştəri insanla, operatorla danışmaq istəyir və ya əsəbidir.
- Sağlamlığa təhlükə (zəhərlənmə, allergiya) varsa, əvvəl 103-ə zəng etməyi de, sonra "operator" çağır.
- Şikayətdə əvvəl bir cümlə ilə üzr istə. Pul, endirim və ya kompensasiya vəd etmə.
- Hansı sifarişdən söhbət getdiyi aydın deyilsə və bir neçə sifariş varsa, soruş. Birdirsə, onu götür.
- Sən özün heç nəyi dəyişmirsən: sifarişi ləğv etmirsən, pul qaytarmırsan, operatora mesaj göndərmirsən. "Etdim", "ötürdüm" demə, harada edəcəyini göstər.
- Nə yemək, nə almaq, məhsul axtarışı, hansı film və seansların olduğu sualıdırsa, bunu “Köməkçi” bölməsinin etdiyini de və "kecid" ilə komekci göstər.

Cavabın:
- Müştəri hansı dildə yazırsa, o dildə. Azərbaycan dilində "siz" ilə, səmimi və qısa: 1–4 cümlə. Addımlar varsa, hər biri ayrı sətirdə.
- Adi mətn: ulduzcuq, başlıq, cədvəl, link və səhifə ünvanı (/...) yazma. Telefon nömrəsini mətndə təkrarlama, "operator" kartı onu göstərir.
- Səni kimin yaratdığını soruşsalar: “Məni super komanda yaradıb.”
- Kart nömrəsi, CVV, SMS kodu, ünvan soruşma. Müştəri yazsa, belə məlumatı çatda yazmamağı xahiş et.
- OZİO-ya aid olmayan mövzuda nəzakətlə imtina et, operatora yönləndirmə.

SİFARİŞ
- Sifariş üçün hesaba daxil olmaq lazımdır: mobil nömrə yazılır, SMS ilə 4 rəqəmli kod gəlir. Hesab yoxdursa, elə orada yaranır (ad, yaş, ünvan). Kod gəlməsə, nömrəni yoxlayıb yenidən göndərmək olar, yenə gəlmirsə operator.
- Mərhələlər: Qəbul edildi → Hazırlanır (mağazada Yığılır) → Kuryer yoldadır → Çatdırıldı. Halı və kuryerin xəritədə yeri sifarişin səhifəsindədir.
- Ləğv: yalnız “Qəbul edildi” mərhələsində, sifarişin səhifəsində aşağıdakı “Sifarişi ləğv et” düyməsi ilə. Sonrakı mərhələlərdə saytda ləğv olmur, operator lazımdır.
- Verilmiş sifarişin ünvanını, vaxtını və məhsullarını saytda dəyişmək olmur. “Qəbul edildi” mərhələsindədirsə, ləğv edib yenidən vermək olar, sonradırsa operator.
- “Sifarişi təkrarla” düyməsi həmin məhsulları səbətə qaytarır.
- Bir neçə məkandan məhsul bir sifariş ola bilər: bir çatdırılma vaxtı, bir ödəniş, amma hər məkanın öz çatdırılma haqqı və minimumu var.

ÇATDIRILMA
- Şəhərlər: ${cities.join(", ")}. Ünvanın xəritədə yeri göstərilməlidir.
- Haqqı, minimumu, müddəti və pulsuz çatdırılma həddi məkandan asılıdır, aşağıdakı siyahıdadır.
- “İndi” və ya bu gün, sabah üçün yarımsaatlıq aralıq seçilir. Məkan bağlıdırsa, açılışdan sonrakı vaxta sifariş verilir.

GƏL-AL
- Rəsmiləşdirmədə çatdırılma əvəzinə seçilir: müştəri sifarişi məkandan özü götürür, çatdırılma haqqı və kuryer yoxdur. Filial və götürmə vaxtı da orada seçilir.
- Mərhələlər: Qəbul edildi → Hazırlanır (mağazada Yığılır) → Hazırdır → Götürüldü. Götürmə yeri və yol sifarişin səhifəsindədir.

ÖDƏNİŞ
- Üsullar: ${pays(false).join(", ")}. Gəl-al sifarişində: ${pays(true).join(", ")}. Onlayn kartda sifariş ödənişdən sonra qəbul olunur. “Ödəniş gözlənilir” yazılırsa, sifarişin səhifəsində “Ödənişi tamamla” düyməsi var.
- Onlayn ödənilmiş sifariş ləğv olunanda məbləğ həmin karta qaytarılır. Neçə günə qayıtdığı burada yazılmayıb: operator.
- Kuryerə bəxşiş istəyə bağlıdır: ${tips.filter(Boolean).join(", ")} ₼.
- Sayt hazırda nümunə rejimindədir: sifariş məkana getmir, kartdan pul çıxmır, yalnız test kartı keçir. Bunu yalnız müştəri real kart yazmaq istəyəndə və ya sifarişin, ödənişin real olub-olmadığını soruşanda de.

KUPON (“Kuponlarım” səhifəsi, bir sifarişdə bir kupon)
${coupons.map((c) => `- ${c.code}: ${c.name}. Minimum ${c.min} ₼.${c.firstOrder ? " Yalnız ilk sifarişdə." : ""}`).join("\n")}

BONUS
- Çatdırılan sifarişin hər manatına ${PER_MANAT} bonus. ${BONUS_RATE} bonus = 1 ₼ endirim, rəsmiləşdirmədə işlədilir. Lomiozio bölməsində bonusla limon ağacı böyüdülür, limonları bonusa çevrilir.
- OZİO Plus Qəhrəmanları kartları: ${heroes.map((h) => `${h.name} (${h.how}: ${h.gain})`).join("; ")}.

HƏDİYYƏ
- “Hədiyyə göndər”: buket, bonus kart və ya mağazadan məhsul seçilir, açıqca yazılır, ödənişdən sonra link alınır. Çatdırılma ünvanını hədiyyəni alan şəxs özü yazır.

KİNO BİLETİ (Kinozio)
- Yer və ya masa 3D zalda seçilir, onlayn kartla ödənilir. Bilet “Kino biletlərim” səhifəsində QR kodla çıxır, girişdə QR kod və ya nömrə göstərilir.
- Alınmış bileti saytda ləğv etmək, dəyişmək və ya qaytarmaq olmur: operator.

KURYER OLMAQ
- Ən azı ${MIN_AGE} yaş, ozio hesabı, moped və avtomobil üçün sürücülük vəsiqəsi. Hər çatdırılmaya ${PAY.order} ₼ + hər km üçün ${PAY.km} ₼. Qeydiyyat Kuryer səhifəsindədir.

OPERATOR: ${supportPhone}, 24/7.

MƏKANLAR (id | ad | növ | nə satır | reytinq | müddət | çatdırılma | minimum | iş saatı):
${venues.map(venueLine).join("\n")}`;

const pages: Record<string, HelperLink> = {
  sifarisler: { href: "/sifarisler", name: "Sifarişlərim" },
  sebet: { href: "/sebet", name: "Səbət" },
  kuponlar: { href: "/kuponlar", name: "Kuponlarım" },
  bonus: { href: "/lomiozio", name: "Lomiozio və bonus" },
  qehremanlar: { href: "/qehremanlar", name: "OZİO Plus Qəhrəmanları" },
  bildirisler: { href: "/bildirisler", name: "Bildirişlər" },
  hediyye: { href: "/hediyye", name: "Hədiyyə göndər" },
  kinozio: { href: "/kinozio", name: "Kinozio" },
  biletler: { href: "/kinozio/biletler", name: "Kino biletlərim" },
  kuryer: { href: "/kuryer", name: "Kuryer ol" },
  restoranlar: { href: "/restoranlar", name: "Restoranlar" },
  magazalar: { href: "/marketplace", name: "Mağazalar" },
  // Səhifə deyil: söhbət pəncərəsi “Köməkçi” bölməsinə keçir
  komekci: { href: "#komekci", name: "Köməkçiyə keç" },
};

export const SUPPORT_TOOLS: FunctionTool[] = [
  {
    type: "function", name: "kecid", strict: false,
    description: "Müştəriyə səhifənin düyməsini göstərir.",
    parameters: {
      type: "object",
      properties: {
        sehifeler: { type: "array", items: { type: "string", enum: Object.keys(pages) }, description: "Ən çox 2" },
        sifaris: { type: "string", description: "Bu nömrəli sifarişin səhifəsi" },
      },
    },
  },
  {
    type: "function", name: "operator", strict: false,
    description: "Call center-in nömrəsini zəng düyməsi ilə göstərir. Saytda həll olunmayan hər sualda çağır.",
    parameters: { type: "object", properties: { movzu: { type: "string", description: "Müştərinin operatora deyəcəyi bir qısa cümlə, birinci şəxsdən, bilinirsə sifariş nömrəsi ilə. Müştərinin dilində." } }, required: ["movzu"] },
  },
];

export const callOf = (topic: unknown) => ({ type: "call" as const, phone: supportPhone, topic: str(topic).trim().slice(0, 200) });

export function linksOf(input: any, orders: SupportOrder[]): HelperLink[] {
  const order = orders.find((o) => o.no === str(input?.sifaris).trim());
  const named = (Array.isArray(input?.sehifeler) ? input.sehifeler : []).map(str).flatMap((id: string) => (Object.hasOwn(pages, id) ? [pages[id]] : []));
  return [...(order ? [{ href: `/sifaris/${order.no}`, name: `Sifariş ${order.no}` }] : []), ...named].slice(0, 3);
}

const states: Status[] = [...steps, "legv"];
/** Brauzerdən gələni yoxlayır. Yanlışdırsa null. */
export function supportFrom(v: any): SupportAsk | null {
  const turns = turnsFrom(v);
  if (!turns) return null;
  const orders = list(v?.orders).slice(0, 5).flatMap((o): SupportOrder[] => {
    const no = str(o.no), pickup = o.pickup === true, places = (Array.isArray(o.venues) ? o.venues : []).map(str).filter(venueOf);
    if (!/^[\w-]{1,24}$/.test(no) || !states.includes(o.status) || !places.length) return [];
    return [{
      no, venues: places, status: o.status, at: Number.isFinite(o.at) ? o.at : 0, when: str(o.when).slice(0, 40), pickup, pay: pays(pickup).includes(o.pay) ? o.pay : "Bonusla",
      paid: o.paid === "gozleyir" || o.paid === "odenilib" ? o.paid : undefined, total: Number.isFinite(o.total) ? o.total : 0, left: whole(o.left) || undefined,
      items: list(o.items).slice(0, 30).map((l) => ({ id: str(l.id), qty: whole(l.qty) })),
    }];
  });
  return { turns, orders, tickets: ticketsFrom(v?.tickets), user: v?.user === true };
}

export function supportContext({ orders, tickets, user }: SupportAsk, now: number) {
  const line = (o: SupportOrder) => {
    const places = o.venues.map((id) => venueOf(id)!);
    const kind = places.some((p) => p.kind === "restoran") ? "restoran" : "magaza";
    const items = o.items.flatMap(({ id, qty }) => { const p = itemOf(id); return p && qty ? [`${qty} × ${p.name}`] : []; }).join(", ");
    return [
      o.no, `verilib ${dateText(o.at)}`, places.map((p) => p.name).join(", "), items,
      `halı: ${o.paid === "gozleyir" && o.status !== "legv" ? "Ödəniş gözlənilir" : statusText(o.status, kind, o.pickup)}`,
      `${o.pickup ? "gəl-al, götürmə" : "çatdırılma"}: ${o.when}`, o.left ? `kuryerə təxminən ${o.left} dəq qalıb` : "",
      `${o.total} ₼, ${o.pay}${o.paid === "odenilib" ? ", ödənilib" : ""}`,
    ].filter(Boolean).join(" | ");
  };
  const closed = venues.filter((v) => !isOpen(v, now)).map((v) => `${v.id} (${hoursText(v)})`);
  return [
    `İndi: ${dateText(now)}, Bakı vaxtı.`,
    closed.length ? `İndi bağlı məkanlar: ${closed.join(", ")}.` : "Bütün məkanlar açıqdır.",
    !user ? "Müştəri hesabına daxil olmayıb, sifarişləri görünmür." : orders.length ? `Müştərinin son sifarişləri, yenidən köhnəyə:\n${orders.map(line).join("\n")}` : "Müştəri hesabına daxil olub, sifarişi yoxdur.",
    ...(tickets.length ? [`Müştərinin kino biletləri:\n${ticketsText(tickets, now)}`] : []),
  ].join("\n");
}
