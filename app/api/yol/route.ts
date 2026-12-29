import { areaOf } from "@/lib/area";
import { pointFrom, type Point } from "@/lib/order";
import { routeOf } from "@/lib/roads";

/** {stops, to} → {found, area}: məkanlardan keçib ünvana gedən küçələr və onların ətrafı. found: false olanda yolun bir hissəsi tapılmayıb, düz xəttdir. POST-dur ki, ev ünvanı server jurnalındakı keçidlərə düşməsin. */
export async function POST(request: Request) {
  const body = await request.json().catch(() => null);
  const to = pointFrom(body?.to);
  const stops: (Point | undefined)[] = Array.isArray(body?.stops) ? body.stops.slice(0, 20).map(pointFrom) : [];
  const points = [...stops, to].filter((p) => p !== undefined);
  if (!to || !stops.length || points.length <= stops.length) return Response.json({ area: null }, { status: 400 });
  const legs = points.slice(1).map((p, i) => ({ from: points[i], to: p, path: routeOf(points[i], p) }));
  const path = legs.flatMap((l, i) => (l.path ?? [l.from, l.to]).slice(i ? 1 : 0));
  return Response.json({ found: legs.every((l) => l.path), area: areaOf(path, points.slice(0, -1)) });
}
