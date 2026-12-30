import type { NextRequest } from "next/server";
import { itemOf } from "@/lib/catalog";
import { saveGift, stateOf } from "@/lib/giftFiles";
import { MAX_PHOTO, draftFrom, priceOf, type Good } from "@/lib/gifts";
import { DEMO } from "@/lib/heroes";

/** /api/hediyye?id=a,b: göndərilən hədiyyələr açılıb-açılmayıb. Məktub və ünvan cavabda yoxdur. */
export async function GET(request: NextRequest) {
  const ids = (request.nextUrl.searchParams.get("id") ?? "").split(",").slice(0, 50);
  return Response.json((await Promise.all(ids.map(stateOf))).filter(Boolean));
}

/**
 * Yeni hədiyyə → {id}. Qiyməti server hesablayır.
 * Real qoşulmada əvvəlcə bankdan ödənişin təsdiqi yoxlanmalıdır, ona görə nümunə rejimindən kənarda bağlıdır.
 */
export async function POST(request: Request) {
  if (!DEMO) return Response.json({ error: "odenis" }, { status: 503 });
  const text = await request.text();
  if (text.length > MAX_PHOTO + 10_000) return Response.json({ error: "boyuk" }, { status: 413 });
  let body: unknown = null;
  try {
    body = JSON.parse(text);
  } catch {
    // aşağıda "yanlış" cavabı gedir
  }
  const draft = draftFrom(body);
  if (!draft) return Response.json({ error: "yanlis" }, { status: 400 });
  const { present } = draft;
  const goods = (present.kind === "mehsul" ? present.items : []).flatMap((id): Good[] => {
    const p = itemOf(id);
    return p && !p.out ? [{ id: p.id, name: p.name, image: p.image, price: p.price }] : [];
  });
  if (present.kind === "mehsul" && goods.length !== present.items.length) return Response.json({ error: "bitib" }, { status: 409 });
  const gift = { ...draft, goods, total: priceOf(present, goods).total };
  try {
    const { id, at, total } = await saveGift(gift);
    return Response.json({ id, at, total }, { status: 201 });
  } catch (e) {
    // Disk yalnız oxunandır (Vercel) və ya doludur. Xətanın mətnində hədiyyənin gizli id-si ola bilər, ona görə yalnız kodu yazılır
    const { code, syscall } = e as NodeJS.ErrnoException;
    console.error("Hədiyyə saxlanmadı:", code ?? "naməlum xəta", syscall ?? "");
    return Response.json({ error: "saxlanmadi" }, { status: 503 });
  }
}
