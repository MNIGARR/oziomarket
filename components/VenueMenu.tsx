"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { useCart } from "@/lib/cartStore";
import type { Item } from "@/lib/catalog";
import { matches, money } from "@/lib/format";
import { countOf, linesOf, sumOf } from "@/lib/order";
import type { Category } from "@/lib/sections";
import Icon from "./Icon";
import MenuNav from "./MenuNav";
import MenuTools, { noTune, sift } from "./MenuTools";
import ProductCard from "./ProductCard";

export default function VenueMenu({ venue, categories, items }: { venue: string; categories: Category[]; items: Item[] }) {
  const [query, setQuery] = useState("");
  const [tune, setTune] = useState(noTune);
  const mine = linesOf(venue, useCart().lines);

  const shown = useMemo(() => {
    const all = !query.trim();
    const found = sift(all ? items : items.filter((p) => matches(`${p.name} ${p.text}`, query)), tune);
    const names = categories.flatMap((c) => c.sections);
    return categories
      .map((c) => ({ ...c, sections: c.sections.map((name) => ({ name, id: `bolme-${names.indexOf(name) + 1}`, items: found.filter((p) => p.section === name) })).filter((s) => s.items.length) }))
      .filter((c) => c.sections.length);
  }, [query, tune, categories, items]);

  return (
    <div className="m-menu">
      {shown.length > 0 && <MenuNav categories={shown} />}
      <div className="m-tools">
        <label className="v-search">
          <Icon name="search" />
          <input type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Bu məkanda axtarın..." aria-label="Bu məkanda axtar" />
        </label>
        <MenuTools items={items} tune={tune} onChange={setTune} />
      </div>
      {shown.flatMap((c) => c.sections).map((s) => (
        <section key={s.id} id={s.id}>
          <h2>{s.name}</h2>
          <ul className="p-grid">{s.items.map((p) => <ProductCard key={p.id} item={p} />)}</ul>
        </section>
      ))}
      {!shown.length && <p className="v-empty" role="status">{query.trim() ? `“${query.trim()}” burada yoxdur.` : "Bu seçimə uyğun məhsul yoxdur."}</p>}
      {mine.length > 0 && (
        <Link href="/sebet" className="m-basket"><span>Səbətə bax ({countOf(mine)})</span><span>{money(mine.reduce((n, l) => n + sumOf(l), 0))}</span></Link>
      )}
    </div>
  );
}
