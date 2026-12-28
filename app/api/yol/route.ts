import { pointFrom } from "@/lib/order";
import { routeOf } from "@/lib/roads";

/** {from, to} → {path}: məkandan ünvana küçələrlə yol, tapılmasa null. POST-dur ki, ev ünvanı server jurnalındakı keçidlərə düşməsin. */
export async function POST(request: Request) {
  const body = await request.json().catch(() => null);
  const from = pointFrom(body?.from), to = pointFrom(body?.to);
  if (!from || !to) return Response.json({ path: null }, { status: 400 });
  return Response.json({ path: routeOf(from, to) });
}
