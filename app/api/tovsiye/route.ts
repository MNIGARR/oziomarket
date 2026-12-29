import type { NextRequest } from "next/server";
import { recommend } from "@/lib/recommend";

/** /api/tovsiye?id=kfc.qanad,kfc.fri: bu məhsullarla yaxşı gedənlər, ən uyğunu əvvəldə → [{item, why}] */
export function GET(request: NextRequest) {
  const ids = (request.nextUrl.searchParams.get("id") ?? "").split(",").slice(0, 50);
  return Response.json(recommend(ids));
}
