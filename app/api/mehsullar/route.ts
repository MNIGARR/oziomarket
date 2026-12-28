import type { NextRequest } from "next/server";
import { itemOf } from "@/lib/catalog";

/** /api/mehsullar?id=kfc.qanad,market.sud: səbətdəki məhsulların indiki qiyməti. Tapılmayan id cavabda olmur. */
export function GET(request: NextRequest) {
  const ids = (request.nextUrl.searchParams.get("id") ?? "").split(",").slice(0, 300);
  return Response.json(ids.flatMap((id) => itemOf(id) ?? []));
}
