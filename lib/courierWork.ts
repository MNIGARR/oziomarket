import { isOpen } from "./format";
import { venueOf, venues } from "./venues";

/**
 * Kuryer işinin şərtləri. NÜMUNƏ: haqlar, sürət və sifariş sayı uydurmadır, real tariflər təsdiqlənəndə yalnız bu fayl dəyişir.
 * Sifariş təklifləri də nümunədir: real istifadədə onları server göndərməlidir.
 */
export const PAY = { order: 2, km: 0.5 };
export const MIN_AGE = 18;

/** licence: sürücülük vəsiqəsi lazımdır. perHour: saatda orta sifariş, km: orta məsafə, max: ən uzaq təklif */
export const vehicles = [
  { id: "piyada", name: "Piyada", icon: "walk", licence: false, perHour: 2, km: 1, max: 1.5 },
  { id: "velosiped", name: "Velosiped", icon: "bicycle", licence: false, perHour: 2, km: 2, max: 3.5 },
  { id: "moped", name: "Moped", icon: "moped", licence: true, perHour: 3, km: 3, max: 6 },
  { id: "avtomobil", name: "Avtomobil", icon: "car", licence: true, perHour: 2, km: 5, max: 9 },
] as const;
export type Vehicle = (typeof vehicles)[number];
export type VehicleId = Vehicle["id"];
export const vehicleOf = (id: unknown) => vehicles.find((v) => v.id === id);

const round = (n: number) => Math.round(n * 100) / 100;
export const payFor = (km: number) => round(PAY.order + PAY.km * km);
/** Dörd həftənin təxmini qazancı */
export const monthly = (v: Vehicle, hours: number, days: number) => Math.round(payFor(v.km) * v.perHour * hours * days * 4);

export const kmText = (km: number) => `${km.toFixed(1).replace(".", ",").replace(",0", "")}\u00a0km`;

/** teklif: hələ qəbul edilməyib. goturulur: kuryer məkana gedir. yolda: müştəriyə aparır */
export const jobSteps = ["teklif", "goturulur", "yolda"] as const;
export type Job = { id: string; venue: string; street: string; km: number; pay: number; step: (typeof jobSteps)[number] };

const streets = ["Nizami küçəsi 96", "Füzuli küçəsi 41", "Təbriz küçəsi 28", "28 May küçəsi 10", "Bülbül prospekti 33", "Səməd Vurğun küçəsi 54", "Xaqani küçəsi 19", "Atatürk prospekti 62"];
const pick = <T,>(list: readonly T[]) => list[Math.floor(Math.random() * list.length)];

/** İndi açıq olan məkandan nümunə sifariş. Eyni məkan ardıcıl gəlmir. */
export function makeJob(vehicle: VehicleId, last?: string): Job | null {
  const now = Date.now();
  const open = venues.filter((v) => v.logo && v.id !== last && isOpen(v, now));
  const max = vehicleOf(vehicle)!.max;
  if (!open.length) return null;
  const km = Math.round((0.5 + Math.random() * (max - 0.5)) * 10) / 10;
  return { id: `k${now.toString(36)}`, venue: pick(open).id, street: pick(streets), km, pay: payFor(km), step: "teklif" };
}

/** Yaddaşdan gələn iş. Haqq məsafədən yenidən hesablanır. */
export function jobFrom(v: any): Job | null {
  const km = Number(v?.km);
  if (!v || typeof v.id !== "string" || !venueOf(v.venue) || typeof v.street !== "string" || !(km > 0 && km < 50) || !jobSteps.includes(v.step)) return null;
  return { id: v.id, venue: v.venue, street: v.street, km, pay: payFor(km), step: v.step };
}
