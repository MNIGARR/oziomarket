import { openGift, readGift, takeGift } from "@/lib/giftFiles";
import type { Delivery } from "@/lib/gifts";
import { phoneOf } from "@/lib/order";
import { str } from "@/lib/check";

const line = (v: unknown, max: number) => str(v).trim().slice(0, max);

function deliveryFrom(v: any): Delivery | null {
  const to = { name: line(v?.name, 60), phone: phoneOf(str(v?.phone)) ?? "", address: line(v?.address, 200), when: line(v?.when, 60) };
  return to.name.length > 1 && to.phone && to.address.length > 3 && to.when ? to : null;
}

/** {is: "ac"}: məktub açıldı. {is: "al", to}: hədiyyə götürüldü, yalnız bir dəfə olur (ikincidə 409). */
export async function POST(request: Request, { params }: RouteContext<"/api/hediyye/[id]">) {
  const { id } = await params;
  const gift = await readGift(id);
  if (!gift) return Response.json({ error: "yoxdur" }, { status: 404 });
  const body = await request.json().catch(() => null);
  if (body?.is === "ac") {
    await openGift(id);
    return Response.json({ ok: true });
  }
  if (body?.is !== "al") return Response.json({ error: "yanlis" }, { status: 400 });
  const to = gift.present.kind === "bonus" ? null : deliveryFrom(body.to);
  if (gift.present.kind !== "bonus" && !to) return Response.json({ error: "yanlis" }, { status: 400 });
  return (await takeGift(id, to)) ? Response.json({ ok: true }) : Response.json({ error: "alinib" }, { status: 409 });
}
