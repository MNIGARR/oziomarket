import type { Group } from "./venues";

/**
 * Alsovve hədiyyə qutusu (/hediyye/qutu). Səbətdə adi məhsuldur: ölçü, içlik, lent və hər məhsulun sayı onun seçimləridir (lib/menus.ts).
 * Qiymətlər NÜMUNƏDİR, hamısı bu fayldan dəyişir. Şəkillər: scripts/blender/qutu.py.
 * Seçimlərin id-si səbətdə və köhnə sifarişlərdə saxlanır: mövcud id-ləri dəyişməyin.
 */
export const BOX = "alsovve.qutu";
export const BOX_PAGE = "/hediyye/qutu";

export type SizeId = "kicik" | "orta" | "boyuk";
/** max: qutuya sığan məhsul sayı */
export const sizes: { id: SizeId; name: string; fits: string; cm: string; max: number; price: number }[] = [
  { id: "kicik", name: "Kiçik", fits: "3–5", cm: "20 × 15 × 8 sm", max: 5, price: 9 },
  { id: "orta", name: "Orta", fits: "5–8", cm: "25 × 20 × 10 sm", max: 8, price: 12 },
  { id: "boyuk", name: "Böyük", fits: "8–12", cm: "30 × 25 × 12 sm", max: 12, price: 16 },
];
const MOST = Math.max(...sizes.map((s) => s.max));

export const kinds = [
  { id: "", name: "Hamısı", icon: "" },
  { id: "sokolad", name: "Şokolad", icon: "cookie" },
  { id: "sam", name: "Şam", icon: "flame" },
  { id: "kosmetika", name: "Kosmetika", icon: "drop" },
  { id: "oyuncaq", name: "Oyuncaq", icon: "puzzle" },
  { id: "aksesuar", name: "Aksesuar", icon: "sparkle" },
  { id: "sirniyyat", name: "Şirniyyat", icon: "cake" },
];

/** wide: qutuda tutduğu en, sm. tall: arxa sıraya keçmə növbəsi, böyük olan arxada durur. */
export type Good = { id: string; name: string; price: number; unit: string; text: string; kinds: string[]; wide: number; tall: number };
export const goods: Good[] = [
  { id: "rocher", name: "Ferrero Rocher", price: 14.9, unit: "6 ədəd", text: "Bütöv fındıqlı, vaflili şokolad konfetləri, lentli şəffaf qutuda.", kinds: ["sokolad", "sirniyyat"], wide: 8.4, tall: 9 },
  { id: "sam", name: "Aromatik şam", price: 9.9, unit: "1 ədəd", text: "Vanil və qızılgül ətirli, şüşə stəkanda.", kinds: ["sam"], wide: 7.8, tall: 6 },
  { id: "krem", name: "Əl kremi", price: 12.9, unit: "75 ml", text: "Əlləri yumşaldan, tez hopan krem.", kinds: ["kosmetika"], wide: 6.4, tall: 10 },
  { id: "parfum", name: "Parfüm (mini)", price: 19.9, unit: "15 ml", text: "Çantaya sığan kiçik flakon.", kinds: ["kosmetika"], wide: 6, tall: 7 },
  { id: "ayi", name: "Oyuncaq ayı", price: 24.9, unit: "1 ədəd", text: "Yumşaq, boynu bantlı balaca ayı.", kinds: ["oyuncaq"], wide: 8, tall: 11 },
  { id: "sokolad", name: "Şokolad (Artizan)", price: 8.9, unit: "1 ədəd", text: "Yaqut və tünd şokolad, üstündə badam, püstə və gül ləçəkləri.", kinds: ["sokolad"], wide: 7, tall: 8 },
  { id: "bomba", name: "Vanna bombası", price: 7.9, unit: "1 ədəd", text: "Suda köpüklənir, vannaya rəng və ətir verir.", kinds: ["kosmetika"], wide: 6.6, tall: 3 },
  { id: "maska", name: "Üz maskası", price: 6.9, unit: "3 ədəd", text: "Nəmləndirici parça maskalar.", kinds: ["kosmetika"], wide: 9, tall: 8.5 },
  { id: "rezin", name: "Saç rezini (Scrunchie)", price: 4.9, unit: "1 ədəd", text: "Bordo məxmərdən, saçı dartmır.", kinds: ["aksesuar"], wide: 8.6, tall: 1 },
  { id: "kart", name: "Təbrik kartı", price: 2.9, unit: "1 ədəd", text: "Ürəkli, qatlanan təbrik kartı.", kinds: ["aksesuar"], wide: 9, tall: 2 },
];
export const CARD = "kart";

export const papers = [
  { id: "cehrayi", name: "Çəhrayı" },
  { id: "krem", name: "Krem" },
  { id: "bordo", name: "Bordo" },
  { id: "benovseyi", name: "Bənövşəyi" },
];
export const ribbons = [
  { id: "bordo", name: "Bordo" },
  { id: "cehrayi", name: "Çəhrayı" },
  { id: "qizili", name: "Qızılı" },
  { id: "qara", name: "Qara" },
];

export const MAX_MESSAGE = 200;
export type Box = { size: SizeId; items: Record<string, number>; paper: string; ribbon: string; message: string };

/** Səhifə ilk dəfə açılanda nümunə kimi görünən qutu */
export const sample: Box = { size: "orta", items: { rocher: 1, sam: 1, krem: 1, rezin: 1, kart: 1 }, paper: "cehrayi", ribbon: "bordo", message: "" };

const round = (n: number) => Math.round(n * 100) / 100;
export const sizeOf = (id: string) => sizes.find((s) => s.id === id) ?? sizes[1];
export const countIn = (b: Box) => goods.reduce((n, g) => n + (b.items[g.id] ?? 0), 0);
export const boxPrice = (b: Box) => round(goods.reduce((n, g) => n + g.price * (b.items[g.id] ?? 0), sizeOf(b.size).price));

/** Yaddaşdan gələn qutu: tanınmayan və sığmayan hissələr atılır */
export function boxFrom(v: any): Box {
  if (!v || typeof v !== "object") return sample;
  const size = sizeOf(v.size), items: Record<string, number> = {};
  let left = size.max;
  for (const g of goods) {
    const n = Math.min(left, Number.isInteger(v.items?.[g.id]) ? Math.max(0, v.items[g.id]) : 0);
    if (n) items[g.id] = n;
    left -= n;
  }
  return {
    size: size.id, items,
    paper: papers.find((p) => p.id === v.paper)?.id ?? sample.paper,
    ribbon: ribbons.find((r) => r.id === v.ribbon)?.id ?? sample.ribbon,
    message: typeof v.message === "string" ? v.message.slice(0, MAX_MESSAGE) : "",
  };
}

/* Səbət -------------------------------------------------------------------- */

/** Say da seçimdir: "rocher-2" → "Ferrero Rocher × 2". Hər məhsuldan bir seçim olur, ona görə səbətin yoxlaması olduğu kimi işləyir. */
export const boxGroups: Group[] = [
  { id: "olcu", name: "Qutunun ölçüsü", required: true, choices: sizes.map((s) => ({ id: `olcu-${s.id}`, name: `${s.name} qutu (${s.cm})`, price: s.price, image: `/foods/alsovve/qutu-${s.id}.webp` })) },
  { id: "iclik", name: "Doldurma kağızı", required: true, choices: papers.map((p) => ({ id: `iclik-${p.id}`, name: `${p.name.toLocaleLowerCase("az")} kağız`, price: 0 })) },
  { id: "lent", name: "Qutu lenti", required: true, choices: ribbons.map((r) => ({ id: `lent-${r.id}`, name: `${r.name.toLocaleLowerCase("az")} lent`, price: 0 })) },
  ...goods.map((g): Group => ({ id: g.id, name: g.name, choices: Array.from({ length: MOST }, (_, i) => ({ id: `${g.id}-${i + 1}`, name: i ? `${g.name} × ${i + 1}` : g.name, price: round(g.price * (i + 1)) })) })),
];
export const boxChoices = (b: Box) => [`olcu-${b.size}`, `iclik-${b.paper}`, `lent-${b.ribbon}`, ...goods.flatMap((g) => (b.items[g.id] ? [`${g.id}-${b.items[g.id]}`] : []))];
