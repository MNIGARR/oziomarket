import { DEMO } from "./heroes";
import { steps, unpaid, type Order, type Point } from "./order";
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

/** Küçələrlə yol. Server cavab verməsə və ya yaxında yol yoxdursa, düz xətt. */
export async function pathOf(from: Point, to: Point): Promise<Point[]> {
  try {
    const res = await fetch("/api/yol", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ from, to }) });
    const { path } = await res.json();
    if (Array.isArray(path) && path.length > 1) return path;
  } catch {
    // şəbəkə yoxdur
  }
  return [from, to];
}

/** Yolun verilmiş hissəsindəki yer (0 əvvəl, 1 son): kuryer uzun və qısa küçələrdə eyni sürətlə gedir */
export function placeOn(path: Point[]) {
  const ends = [0];
  for (let i = 1; i < path.length; i++) ends.push(ends[i - 1] + Math.hypot(path[i][0] - path[i - 1][0], (path[i][1] - path[i - 1][1]) * 0.76));
  return (part: number): Point => {
    const at = part * ends[ends.length - 1];
    const i = Math.max(1, ends.findIndex((n) => n >= at));
    const long = ends[i] - ends[i - 1];
    const t = long ? Math.min(1, (at - ends[i - 1]) / long) : 0;
    const [a, b] = [path[i - 1], path[i]];
    return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
  };
}

/** Kuryerin çatmasına qalan dəqiqə */
export const minutesLeft = (o: Order, v: Venue, now: number) => Math.max(1, Math.ceil((1 - rideOf(o, now)) * (v.time[0] / 2)));
