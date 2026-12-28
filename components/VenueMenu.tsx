"use client";

import Link from "next/link";
import { useState } from "react";
import { useCart } from "@/lib/cartStore";
import type { Item } from "@/lib/catalog";
import { matches, money } from "@/lib/format";
import { countOf, linesOf, sumOf } from "@/lib/order";
import Icon from "./Icon";
import ProductCard from "./ProductCard";

export default function VenueMenu({ venue, sections, items }: { venue: string; sections: string[]; items: Item[] }) {
  const [query, setQuery] = useState("");
  const mine = linesOf(venue, useCart().lines);
  const all = !query.trim();
  const shown = sections
    .map((name, i) => ({ name, id: `bolme-${i + 1}`, items: items.filter((p) => p.section === name && (all || matches(`${p.name} ${p.text}`, query))) }))
    .filter((s) => s.items.length);

  return (
    <div className="m-cols">
      <nav className="m-nav" aria-label="Menyu bölmələri">
        {shown.map((s) => <a key={s.id} href={`#${s.id}`}>{s.name}</a>)}
      </nav>
      <div className="m-list">
        <label className="v-search">
          <Icon name="search" />
          <input type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Bu məkanda axtarın..." aria-label="Bu məkanda axtar" />
        </label>
        {shown.map((s) => (
          <section key={s.id} id={s.id}>
            <h2>{s.name}</h2>
            <ul className="p-grid">{s.items.map((p) => <ProductCard key={p.id} item={p} />)}</ul>
          </section>
        ))}
        {!shown.length && <p className="v-empty" role="status">“{query.trim()}” burada yoxdur.</p>}
        {mine.length > 0 && (
          <Link href="/sebet" className="m-basket"><span>Səbətə bax ({countOf(mine)})</span><span>{money(mine.reduce((n, l) => n + sumOf(l), 0))}</span></Link>
        )}
      </div>
    </div>
  );
}
