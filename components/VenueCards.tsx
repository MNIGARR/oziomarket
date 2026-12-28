"use client";

import { isOpen } from "@/lib/format";
import { useNow } from "@/lib/useNow";
import type { Venue } from "@/lib/venues";
import VenueCard from "./VenueCard";

/** Kartlar (<ul> içində): bağlı məkanlar sona düşür, ilk max qədəri göstərilir */
export default function VenueCards({ venues, sales, max }: { venues: Venue[]; sales: Record<string, number>; max: number }) {
  const now = useNow();
  const sorted = now ? [...venues].sort((a, b) => Number(isOpen(b, now)) - Number(isOpen(a, now))) : venues;
  // key sıra nömrəsidir: kartlar yer dəyişəndə brauzer sıranı köhnə kartın arxasınca sürüşdürməsin
  return sorted.slice(0, max).map((v, i) => <VenueCard key={i} venue={v} sale={sales[v.id]} />);
}
