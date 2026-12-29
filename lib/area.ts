import land from "./land.json";
import type { Point } from "./order";
import { edgesOf } from "./roads";

/*
 * Sifarişin xəritəsi üçün yolun ətrafı: küçələr, dəniz, göllər və parklar. Yalnız serverdə import et.
 * © OpenStreetMap iştirakçıları (ODbL). land.json-u scripts/yer.mjs qurur.
 */

/** Metrlə [x, y, x, y, ...]: x şərqə, y cənuba, sıfır nöqtəsi yolun ortasıdır */
export type Flat = number[];
export type Area = { path: Flat; /** Yolun üstündəki məkanlar */ stops: Flat; wide: Flat[]; mid: Flat[]; small: Flat[]; land: Flat[]; water: Flat[]; green: Flat[] };

const M = 111_320;
const WIDTH = Math.cos((40.4 * Math.PI) / 180);
/** Xırda küçələr uzun yolda yalnız yolun yaxınlığında göstərilir, metr */
const NEAR = 450;

type Ring = { points: Point[]; box: number[] };
const unpack = (text: string): Ring[] =>
  text.split("\n").map((row) => {
    const n = row.split(" ").map((v) => parseInt(v, 36));
    const points: Point[] = [];
    let [lat, lon] = [0, 0];
    for (let i = 0; i < n.length; i += 2) {
      lat += n[i];
      lon += n[i + 1];
      points.push([lat / 1e5, lon / 1e5]);
    }
    const [y, x] = [points.map((p) => p[0]), points.map((p) => p[1])];
    return { points, box: [Math.min(...y), Math.min(...x), Math.max(...y), Math.max(...x)] };
  });
let rings: { land: Ring[]; water: Ring[]; green: Ring[] } | undefined;

/** Çoxbucaqlını kvadratın içinə kəsir */
function clip(points: number[][], r: number) {
  let out = points;
  for (const [k, sign] of [[0, 1], [0, -1], [1, 1], [1, -1]]) {
    const inside = (p: number[]) => p[k] * sign <= r;
    const old = out;
    out = [];
    old.forEach((b, i) => {
      const a = old.at(i - 1)!;
      if (inside(a) !== inside(b)) {
        const t = (sign * r - a[k]) / (b[k] - a[k]);
        out.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]);
      }
      if (inside(b)) out.push(b);
    });
  }
  return out;
}

export function areaOf(path: Point[], stops: Point[]): Area {
  const [lats, lons] = [path.map((p) => p[0]), path.map((p) => p[1])];
  const [south, north, west, east] = [Math.min(...lats), Math.max(...lats), Math.min(...lons), Math.max(...lons)];
  const [lat, lon] = [(south + north) / 2, (west + east) / 2];
  const local = (p: Point) => [(p[1] - lon) * WIDTH * M, (lat - p[0]) * M];
  const flat = (points: number[][]): Flat => points.flatMap((p) => [Math.round(p[0]), Math.round(p[1])]);
  /** Xəritə istənilən tərəfə çevrilə bilər, ona görə ətraf yolun özündən xeyli genişdir */
  const r = Math.max(900, Math.hypot(north - south, (east - west) * WIDTH) * M * 1.15);
  const [up, side] = [r / M, r / M / WIDTH];

  const way = path.map(local);
  const near = (p: number[]) => way.some((q, i) => {
    const s = way[Math.max(0, i - 1)];
    const [dx, dy] = [q[0] - s[0], q[1] - s[1]];
    const t = Math.min(1, Math.max(0, ((p[0] - s[0]) * dx + (p[1] - s[1]) * dy) / (dx * dx + dy * dy || 1)));
    return Math.hypot(p[0] - s[0] - dx * t, p[1] - s[1] - dy * t) < NEAR;
  });

  const out: Area = { path: flat(way), stops: flat(stops.map(local)), wide: [], mid: [], small: [], land: [], water: [], green: [] };
  for (const { speed, points } of edgesOf()) {
    if (!points.some((p) => Math.abs(p[0] - lat) < up && Math.abs(p[1] - lon) < side)) continue;
    const line = points.map(local);
    if (speed >= 45) out.wide.push(flat(line));
    else if (r > 15_000) continue;
    else if (speed === 40) out.mid.push(flat(line));
    else if (r < 2000 || line.some(near)) out.small.push(flat(line));
  }

  rings ??= { land: unpack(land.land), water: unpack(land.water), green: unpack(land.green) };
  for (const kind of ["land", "water", "green"] as const)
    for (const { points, box } of rings[kind]) {
      if (box[0] > lat + up || box[2] < lat - up || box[1] > lon + side || box[3] < lon - side) continue;
      // Uzaq kadrda bir neçə piksellik park və göl görünmür
      if (kind !== "land" && (box[2] - box[0]) * M < r / 90) continue;
      const ring = clip(points.map(local), r * 1.05);
      if (ring.length > 2) out[kind].push(flat(ring));
    }
  return out;
}
