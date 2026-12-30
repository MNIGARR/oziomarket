import type { Area, Flat } from "./area";
import branches from "./branches.json";
import { DEMO } from "./heroes";
import { steps, timeOf, unpaid, venuesOf, type Order, type Point } from "./order";
import { venues, type Venue } from "./venues";

/**
 * Tanınmış markaların filialları əsldir (lib/branches.json, OpenStreetMap). Uydurma məkanların yeri və kuryerin hərəkəti
 * NÜMUNƏDİR, mərhələlər vaxtla özü dəyişir. Real istifadədə hazırlayan filial bazadan, kuryerin yeri onun telefonundan gəlməlidir.
 */
export const BAKU: Point = [40.3893, 49.8474];

const spots: Point[] = [
  [40.3797, 49.8486], [40.3793, 49.8302], [40.3753, 49.8146], [40.4004, 49.8515], [40.4029, 49.8706],
  [40.366, 49.8317], [40.412, 49.8139], [40.4247, 49.8245], [40.404, 49.808], [40.3899, 49.8025],
];
const meters = (a: Point, b: Point) => Math.hypot(a[0] - b[0], (a[1] - b[1]) * 0.7615) * 111_320;
const nearest = <T,>(list: T[], at: (x: T) => Point, to: Point) => list.reduce((a, b) => (meters(at(b), to) < meters(at(a), to) ? b : a));

export const branchesOf = (v: Venue): Point[] =>
  (branches as unknown as Record<string, Point[]>)[v.id] ?? [spots[Math.max(0, venues.findIndex((x) => x.id === v.id)) % spots.length]];
/** Məkanın ünvana ən yaxın filialı */
export const pointOf = (v: Venue, to: Point): Point => nearest(branchesOf(v), (p) => p, to);
/** İki yer arasında düz xətlə məsafə, km */
export const kmBetween = (a: Point, b: Point) => meters(a, b) / 1000;

export type Stop = { at: Point; venues: Venue[] };
/** Kuryerin girdiyi yerlər, yol sırası ilə: ünvana ən uzaq məkandan başlayır, sonra hər dəfə ən yaxınına gedir. Bir binadakı məkanlar bir dayanacaqdır. */
export function stopsOf(o: Order): Stop[] {
  const to = o.to ?? BAKU;
  let left: Stop[] = [];
  for (const v of venuesOf(o)) {
    const at = pointOf(v, to);
    const same = left.find((s) => meters(s.at, at) < 150);
    if (same) same.venues.push(v);
    else left.push({ at, venues: [v] });
  }
  const out: Stop[] = [];
  while (left.length) {
    const next: Stop = out.length ? nearest(left, (s) => s.at, out.at(-1)!.at) : left.reduce((a, b) => (meters(b.at, to) > meters(a.at, to) ? b : a));
    out.push(next);
    left = left.filter((s) => s !== next);
  }
  return out;
}

/** Hər mərhələ nümunədə nə qədər çəkir, saniyə */
export const LASTS = { qebul: 20, hazirlanir: 20, yolda: 90 };

export const isLive = (o: Order) => o.status !== "legv" && o.status !== "catdirildi" && !unpaid(o);

/** Vaxtı çatmış növbəti mərhələ. Saatı seçilmiş sifariş özü yola çıxmır, gəl-al sifarişi isə özü götürülmüş sayılmır. */
export function dueStep(o: Order, now: number) {
  if (!DEMO || !o.stepAt || !isLive(o) || (o.pickup ? !o.asap || o.status === "yolda" : !o.asap && o.status !== "yolda")) return null;
  const at = o.stepAt + LASTS[o.status as keyof typeof LASTS] * 1000;
  return now >= at ? { status: steps[steps.indexOf(o.status as (typeof steps)[number]) + 1], at } : null;
}

/** Kuryer yolun hansı hissəsindədir: 0 məkanda, 1 ünvanda */
export const rideOf = (o: Order, now: number) =>
  o.status === "yolda" && o.stepAt ? Math.min(1, Math.max(0, (now - o.stepAt) / (LASTS.yolda * 1000))) : 0;

/** Məkanlardan ünvana küçələrlə yol və ətrafının xəritəsi. found: false olanda yol tapılmayıb, düz xəttdir. Server cavab verməsə, null. */
export async function areaBetween(stops: Point[], to: Point): Promise<{ found: boolean; area: Area } | null> {
  try {
    const res = await fetch("/api/yol", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ stops, to }) });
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
