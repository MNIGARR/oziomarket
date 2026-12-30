import type { Item } from "./catalog";
import type { ChefRecipe } from "./chefText";
import type { Verdict } from "./compare";
import type { Status } from "./order";

/* Sİ köməkçinin brauzerlə serverin danışdığı dili. Serverin özü: lib/helperServer.ts, app/api/komekci/route.ts */

/** Köməkçinin göstərdiyi məhsul. choices: ölçü, sous kimi seçimlərin id-ləri, həmişə keçərlidir (choicesValid) */
export type Pick = { item: Item; choices: string[]; qty: number };
/** sebet: birlikdə alınası dəst, cəmi ilə. siyahi: müştəri özü seçsin deyə variantlar */
export type Offer = { kind: "sebet" | "siyahi"; title: string; picks: Pick[]; /** Məhsullar və çatdırılma, manat */ items: number; delivery: number; total: number; notes: string[] };

/** Serverdən gələn hər sətir (NDJSON) */
export type HelperEvent = { type: "text"; text: string } | { type: "status"; text: string } | { type: "offer"; offer: Offer } | /** Kino seansları, id-lər lib/kinozio.ts-dəki kimi */ { type: "shows"; title: string; shows: string[] } | { type: "recipe"; recipe: ChefRecipe } | { type: "verdict"; verdict: Verdict } | { type: "found"; text: string; items: Item[] } | { type: "links"; links: HelperLink[] } | { type: "call"; phone: string; topic: string } | { type: "error"; text: string };

export type Turn = { role: "user" | "assistant"; text: string };
type Count = { id: string; qty: number };
/** Kino bileti (lib/kinoStore.ts), hesabın nömrəsi olmadan */
export type KinoTicket = { no: string; show: string; spots: string[]; people: number; sum: number };
/** shown, shows: söhbətdəki son kartın məhsulları və seansları, "daha ucuzunu tap" kimi davam sualları üçün */
export type HelperAsk = { turns: Turn[]; cart: Count[]; shown: Count[]; shows: string[]; tickets: KinoTicket[]; path: string };

/** Müştəri xidmətlərinin göstərdiyi düymə. "#komekci" söhbəti o biri bölməyə keçirir */
export type HelperLink = { href: string; name: string };
/** Müştəri xidmətlərinə gedən sifariş: ad, telefon və ünvan göndərilmir */
export type SupportOrder = { no: string; venues: string[]; status: Status; at: number; when: string; pay: string; paid?: "gozleyir" | "odenilib"; /** Gəl-al: müştəri özü götürür */ pickup?: boolean; total: number; /** Kuryerə qalan dəqiqə */ left?: number; items: Count[] };
export type SupportAsk = { turns: Turn[]; orders: SupportOrder[]; tickets: KinoTicket[]; user: boolean };

export const MAX_TEXT = 600;
export const MAX_TURNS = 16;

/** Serverin NDJSON axınını oxuyur (brauzerdə). Axın başlamayıbsa, səbəbini qaytarır, yoxsa boş sətir. */
export async function readEvents(res: Response, on: (e: HelperEvent) => void): Promise<string> {
  if (!res.ok || !res.body) return (res.status === 503 || res.status === 429 ? (await res.json()).error : "") || "Alınmadı. Bir az sonra yenidən cəhd edin.";
  const reader = res.body.getReader(), decoder = new TextDecoder();
  for (let rest = ""; ;) {
    const { done, value } = await reader.read();
    if (done) return "";
    const rows = (rest + decoder.decode(value, { stream: true })).split("\n");
    rest = rows.pop()!;
    rows.forEach((row) => on(JSON.parse(row)));
  }
}
