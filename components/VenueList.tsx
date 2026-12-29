"use client";

import Image from "next/image";
import Link from "next/link";
import { useState } from "react";
import { isOpen } from "@/lib/format";
import { useNow } from "@/lib/useNow";
import { tags, venues, type Kind, type Venue } from "@/lib/venues";
import VenueCard from "./VenueCard";

const sorts: Record<string, { name: string; by: (a: Venue, b: Venue) => number }> = {
  tovsiye: { name: "Tövsiyə olunan", by: () => 0 },
  reytinq: { name: "Reytinqi yüksək", by: (a, b) => b.rate - a.rate },
  vaxt: { name: "Ən tez çatan", by: (a, b) => a.time[0] - b.time[0] },
  haqq: { name: "Çatdırılması ucuz", by: (a, b) => a.fee - b.fee },
  yeni: { name: "Əvvəlcə yenilər", by: (a, b) => Number(!!b.isNew) - Number(!!a.isNew) },
  minimum: { name: "Minimumu az", by: (a, b) => a.min - b.min },
};

/** kind yazılmayanda restoran və mağazalar birlikdə, növ seçimi olmadan göstərilir. order: ilk sıralama */
type Props = { kind?: Kind; title: string; path: string; tag?: string; order?: string; sales: Record<string, number> };

export default function VenueList({ kind, title, path, tag = "", order = "", sales }: Props) {
  const [sort, setSort] = useState(Object.hasOwn(sorts, order) ? order : "tovsiye");
  const [onlyOpen, setOnlyOpen] = useState(false);
  const now = useNow();

  const chips = [{ id: "", name: "Hamısı" }, ...tags.filter((t) => t.kind === kind)];
  const open = (v: Venue) => !now || isOpen(v, now);
  const found = venues
    .filter((v) => (!kind || v.kind === kind) && (!tag || v.tags.includes(tag)) && (!onlyOpen || open(v)))
    // Bağlı məkanlar həmişə sonda
    .sort((a, b) => Number(open(b)) - Number(open(a)) || sorts[sort].by(a, b));

  return (
    <main className="v-page">
      <h1>{title}</h1>

      {kind && <nav className="v-tags" aria-label="Növ">
        {chips.map((t) => (
          <Link key={t.id} href={t.id ? `${path}?nov=${t.id}` : path} scroll={false} aria-current={t.id === tag ? "page" : undefined}>
            <Image src={`/icons/${t.id || `hamisi-${kind}`}.webp`} alt="" width={144} height={144} loading="eager" />
            {t.name}
          </Link>
        ))}
      </nav>}

      <div className="v-tools">
        <span role="status">{found.length} məkan</span>
        <label>
          <input type="checkbox" checked={onlyOpen} onChange={(e) => setOnlyOpen(e.target.checked)} />
          İndi açıq olanlar
        </label>
        <select value={sort} onChange={(e) => setSort(e.target.value)} aria-label="Sıralama">
          {Object.entries(sorts).map(([id, s]) => <option key={id} value={id}>{s.name}</option>)}
        </select>
      </div>

      {found.length ? (
        <ul className="v-grid">{found.map((v) => <VenueCard key={v.id} venue={v} sale={sales[v.id]} />)}</ul>
      ) : (
        <p className="v-empty">Bu seçimə uyğun məkan yoxdur.</p>
      )}
    </main>
  );
}
