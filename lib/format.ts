import type { Venue } from "./venues";

export const money = (n: number) =>
  `${n.toFixed(2).replace(/\.00$/, "").replace(".", ",").replace(/\B(?=(\d{3})+(?!\d))/g, "\u00a0")}\u00a0₼`;

export const rateText = (v: Venue) => v.rate.toFixed(1).replace(".", ",");

const clock = (hour: number) => `${String(hour % 24).padStart(2, "0")}:00`;
export const hoursText = ({ hours: [from, to] }: Venue) => (from === 0 && to === 24 ? "24 saat" : `${clock(from)}–${clock(to)}`);

/** Bakı saatı ilə (UTC+4, yay vaxtı yoxdur) */
export function isOpen({ hours: [from, to] }: Venue, at: number) {
  const hour = new Date(at + 4 * 3600e3).getUTCHours();
  return hour >= from && hour < to;
}

const letters: Record<string, string> = { ə: "e", ı: "i", ö: "o", ü: "u", ğ: "g", ş: "s", ç: "c" };
/** "Ət məhsulları" → "et mehsullari": Azərbaycan hərfləri olmadan da tapılsın */
export const fold = (s: string) => s.toLocaleLowerCase("az").replace(/[əıöüğşç]/g, (c) => letters[c]).trim();

const words = (s: string) => ` ${fold(s).replace(/[^a-z0-9]+/g, " ").trim()}`;
/** Sözün əvvəlinə görə axtarış: "kola" → "Kola" tapılır, "şokolad" yox */
export const matches = (text: string, query: string) => words(query) !== " " && words(text).includes(words(query));
