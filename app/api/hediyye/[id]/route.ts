import { openGift, readGift, takeGift } from "@/lib/giftFiles";
import { deliveryFrom } from "@/lib/gifts";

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
  // Ünvanı göndərən yazıb: linkdən dəyişdirmək olmaz
  if (gift.delivery) return Response.json({ error: "yazilib" }, { status: 409 });
  const to = gift.present.kind === "bonus" ? null : deliveryFrom(body.to);
  if (gift.present.kind !== "bonus" && !to) return Response.json({ error: "yanlis" }, { status: 400 });
  return (await takeGift(id, to)) ? Response.json({ ok: true }) : Response.json({ error: "alinib" }, { status: 409 });
}
