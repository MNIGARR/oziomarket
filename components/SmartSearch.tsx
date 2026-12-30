"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import type { Item } from "@/lib/catalog";
import { readEvents } from "@/lib/helper";
import { venueIdOf } from "@/lib/order";
import { MAX_QUERY } from "@/lib/smartText";
import { venueOf } from "@/lib/venues";
import Icon from "./Icon";
import ProductCard from "./ProductCard";
import css from "./SmartSearch.module.css";
import ui from "./ui.module.css";

type Found = { text: string; items: Item[] };
/** Geri qayıdanda eyni axtarış modelə ikinci dəfə getmir */
const done = new Map<string, Found>();

/** Axtarış səhifəsinin üstü: süni intellekt yazılan istəyi başa düşüb kataloqdan məhsul seçir. auto: düymə basılmadan başlayır */
export default function SmartSearch({ query, auto }: { query: string; auto: boolean }) {
  const [found, setFound] = useState<Found | null>(null);
  const [busy, setBusy] = useState(auto);
  const [error, setError] = useState("");
  const run = useRef<AbortController | null>(null);

  async function ask() {
    const old = done.get(query);
    run.current?.abort();
    setError("");
    setBusy(!old);
    if (old) return setFound(old);
    const stop = new AbortController();
    run.current = stop;
    let failed = "";
    try {
      const res = await fetch("/api/axtaris", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ query: query.slice(0, MAX_QUERY) }), signal: stop.signal });
      failed = await readEvents(res, (e) => {
        if (e.type === "error") failed = e.text;
        if (e.type !== "found" || stop.signal.aborted) return;
        const next = { text: e.text, items: e.items };
        done.set(query, next);
        setFound(next);
      }) || failed;
    } catch {
      failed = "Əlaqə alınmadı. İnterneti yoxlayıb yenidən cəhd edin.";
    }
    if (stop.signal.aborted) return;
    setError(failed);
    setBusy(false);
  }
  useEffect(() => {
    const start = setTimeout(() => { if (auto || done.has(query)) ask(); });
    return () => { clearTimeout(start); run.current?.abort(); };
    // Hər axtarışda komponent yenidən qurulur (key), ona görə bir dəfə işləyir
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <section className={css.box} aria-labelledby="agilli" aria-busy={busy}>
      <div className={css.head}>
        <h2 id="agilli"><Icon name="sparkle" />Ağıllı axtarış</h2>
        {!found && !busy && !error && <button type="button" className={ui.btn} onClick={ask}>Süni intellektlə axtar</button>}
      </div>
      {!found && !busy && !error && <p className={css.text}>İstədiyinizi öz sözlərinizlə yazın, süni intellekt uyğun məhsulları seçsin.</p>}
      <p className={css.wait} role="status">{busy ? "İstəyinizə uyğun məhsullar seçilir, bir neçə saniyə çəkir…" : found?.text}</p>
      {error && <p className={ui.error} role="alert">{error} <button type="button" className={ui.link} onClick={ask}>Yenidən cəhd et</button></p>}
      {found && found.items.length > 0 && (
        <ul className="p-grid">
          {found.items.map((p) => {
            const venue = venueOf(venueIdOf(p));
            return <ProductCard key={p.id} item={p}>{venue && <Link className="p-venue" href={`/mekan/${venue.id}`}>{venue.name}</Link>}</ProductCard>;
          })}
        </ul>
      )}
    </section>
  );
}
