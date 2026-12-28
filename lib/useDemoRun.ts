import { useEffect, useState } from "react";
import { runDemo } from "./cartStore";
import { isLive } from "./courier";
import { DEMO } from "./heroes";
import type { Order } from "./order";

/** Nümunə rejimində mərhələləri vaxtla irəlilədir. Saniyədə bir yenilənən vaxtı qaytarır. */
export function useDemoRun(orders: Order[]) {
  const [now, setNow] = useState(0);
  const live = DEMO ? orders.filter(isLive).map((o) => o.no).join(",") : "";
  useEffect(() => {
    if (!live) return;
    const run = () => {
      // Gizli vərəq gözləyir: iki açıq vərəq eyni sifarişi iki dəfə çatdırmasın
      if (document.hidden) return;
      live.split(",").forEach(runDemo);
      setNow(Date.now());
    };
    run();
    const timer = setInterval(run, 1000);
    return () => clearInterval(timer);
  }, [live]);
  return now;
}
