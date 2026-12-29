import { useEffect, useState } from "react";
import type { Tip } from "./recommend";

/** Eyni məhsul təkrar açılanda sorğu getmir */
const known = new Map<string, Tip[]>();

/** Bu məhsullarla yaxşı gedənlər (/api/tovsiye). undefined: hələ yüklənir. Şəbəkə yoxdursa, boş siyahı: bölmə sadəcə görünmür. */
export function useTips(ids: string[]): Tip[] | undefined {
  const key = [...new Set(ids)].sort().join(",");
  const [got, setGot] = useState<{ key: string; tips: Tip[] }>();
  useEffect(() => {
    if (!key || known.has(key)) return;
    const stop = new AbortController();
    fetch(`/api/tovsiye?id=${encodeURIComponent(key)}`, { signal: stop.signal })
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error(String(r.status)))))
      .then((tips: Tip[]) => { known.set(key, tips); setGot({ key, tips }); })
      .catch(() => { if (!stop.signal.aborted) setGot({ key, tips: [] }); });
    return () => stop.abort();
  }, [key]);
  if (!key) return [];
  return known.get(key) ?? (got?.key === key ? got.tips : undefined);
}
