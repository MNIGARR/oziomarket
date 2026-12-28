"use client";

import { isOpen } from "@/lib/format";
import { useNow } from "@/lib/useNow";
import type { Venue } from "@/lib/venues";

export default function OpenStatus({ venue }: { venue: Venue }) {
  const now = useNow();
  return now > 0 && !isOpen(venue, now) ? <p className="m-closed">İndi bağlıdır</p> : null;
}
