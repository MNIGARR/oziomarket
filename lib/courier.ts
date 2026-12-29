import type { Area, Flat } from "./area";
import { DEMO } from "./heroes";
import { steps, timeOf, unpaid, venuesOf, type Order, type Point } from "./order";
import { venues, type Venue } from "./venues";

/**
 * NÜMUNƏ: məkanların yeri və kuryerin hərəkəti uydurmadır, mərhələlər vaxtla özü dəyişir.
 * Real istifadədə məkanın yeri bazadan, kuryerin yeri onun telefonundan server vasitəsilə gəlməlidir.
 */
export const BAKU: Point = [40.3893, 49.8474];

const spots: Point[] = [
  [40.3797, 49.8486], [40.3793, 49.8302], [40.3753, 49.8146], [40.4004, 49.8515], [40.4029, 49.8706],
  [40.366, 49.8317], [40.412, 49.8139], [40.4247, 49.8245], [40.404, 49.808], [40.3899, 49.8025],
];
export const pointOf = (v: Venue): Point => spots[Math.max(0, venues.findIndex((x) => x.id === v.id)) % spots.length];

/** Hər mərhələ nümunədə nə qədər çəkir, saniyə */
export const LASTS = { qebul: 20, hazirlanir: 20, yolda: 90 };

export const isLive = (o: Order) => o.status !== "legv" && o.status !== "catdirildi" && !unpaid(o);

/** Vaxtı çatmış növbəti mərhələ. Saatı seçilmiş sifariş özü yola çıxmır. */
export function dueStep(o: Order, now: number) {
  if (!DEMO || !o.stepAt || !isLive(o) || (!o.asap && o.status !== "yolda")) return null;
  const at = o.stepAt + LASTS[o.status as keyof typeof LASTS] * 1000;
  return now >= at ? { status: steps[steps.indexOf(o.status as (typeof steps)[number]) + 1], at } : null;
}

/** Kuryer yolun hansı hissəsindədir: 0 məkanda, 1 ünvanda */
export const rideOf = (o: Order, now: number) =>
  o.status === "yolda" && o.stepAt ? Math.min(1, Math.max(0, (now - o.stepAt) / (LASTS.yolda * 1000))) : 0;

/** Küçələrlə yol və ətrafının xəritəsi. found: false olanda yol tapılmayıb, düz xəttdir. Server cavab verməsə, null. */
export async function areaBetween(from: Point, to: Point): Promise<{ found: boolean; area: Area } | null> {
  try {
    const res = await fetch("/api/yol", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ from, to }) });
    return res.ok ? await res.json() : null;
  } catch {
    // şəbəkə yoxdur
    return null;
  }
}

/** Yolun uzunluğu (metr) və əvvəlindən verilmiş məsafədəki yer: kuryer uzun və qısa küçələrdə eyni sürətlə gedir */
export function trackOf(path: Flat) {
  const ends = [0];
  for (let i = 2; i < path.length; i += 2) ends.push(ends.at(-1)! + Math.hypot(path[i] - path[i - 2], path[i + 1] - path[i - 1]));
  const length = ends.at(-1)!;
  const at = (meters: number) => {
    const d = Math.min(length, Math.max(0, meters));
    const i = Math.max(1, ends.findIndex((n) => n >= d));
    const t = (d - ends[i - 1]) / (ends[i] - ends[i - 1] || 1);
    const k = i * 2;
    return { x: path[k - 2] + (path[k] - path[k - 2]) * t, z: path[k - 1] + (path[k + 1] - path[k - 1]) * t };
  };
  return { length, at };
}

/** Kuryerin çatmasına qalan dəqiqə */
export const minutesLeft = (o: Order, now: number) => Math.max(1, Math.ceil((1 - rideOf(o, now)) * (timeOf(venuesOf(o))[0] / 2)));
