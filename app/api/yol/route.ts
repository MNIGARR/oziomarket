import { areaOf } from "@/lib/area";
import { pointFrom } from "@/lib/order";
import { routeOf } from "@/lib/roads";

/** {from, to} → {found, area}: məkandan ünvana küçələrlə yol və onun ətrafı. found: false olanda yol tapılmayıb, düz xəttdir. POST-dur ki, ev ünvanı server jurnalındakı keçidlərə düşməsin. */
export async function POST(request: Request) {
  const body = await request.json().catch(() => null);
  const from = pointFrom(body?.from), to = pointFrom(body?.to);
  if (!from || !to) return Response.json({ area: null }, { status: 400 });
  const path = routeOf(from, to);
  return Response.json({ found: !!path, area: areaOf(path ?? [from, to]) });
}
