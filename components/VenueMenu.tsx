"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { useMemo, useState } from "react";
import { useCart } from "@/lib/cartStore";
import type { Item } from "@/lib/catalog";
import { MAX_COMPARE, MIN_COMPARE } from "@/lib/compare";
import { matches, money } from "@/lib/format";
import { countOf, linesOf, sumOf } from "@/lib/order";
import type { Category } from "@/lib/sections";
import Icon from "./Icon";
import MenuNav from "./MenuNav";
import MenuTools, { noTune, sift } from "./MenuTools";
import ProductCard from "./ProductCard";

const Compare = dynamic(() => import("./Compare"), { ssr: false });

/** comparable: kartlarda şəklin sol küncündə müqayisə düyməsi (<=>) çıxır, eyni bölmədən 2–4 məhsul yan-yana qoyulur */
export default function VenueMenu({ venue, categories, items, comparable }: { venue: string; categories: Category[]; items: Item[]; comparable?: boolean }) {
  const [query, setQuery] = useState("");
  const [tune, setTune] = useState(noTune);
  const [picked, setPicked] = useState<Item[]>([]);
  const [comparing, setComparing] = useState(false);
  const toggle = (p: Item) => setPicked((now) => {
    if (now.some((x) => x.id === p.id)) return now.filter((x) => x.id !== p.id);
    // Telefonla kabel müqayisə olunmur: başqa bölmədən seçiləndə siyahı təzədən başlayır
    return now[0]?.section === p.section ? [...now, p] : [p];
  });
  const mine = linesOf(venue, useCart().lines);

  const shown = useMemo(() => {
    const all = !query.trim();
    const found = sift(all ? items : items.filter((p) => matches(`${p.name} ${p.text}`, query)), tune);
    const names = categories.flatMap((c) => c.sections);
    return categories
      .map((c) => ({ ...c, sections: c.sections.map((name) => ({ name, id: `bolme-${names.indexOf(name) + 1}`, count: items.filter((p) => p.section === name).length, items: found.filter((p) => p.section === name) })).filter((s) => s.items.length) }))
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
          <ul className="p-grid">{s.items.map((p) => {
            const on = picked.some((x) => x.id === p.id);
            const full = !on && picked.length >= MAX_COMPARE && picked[0].section === p.section;
            return (
              <ProductCard key={p.id} item={p} tool={comparable && s.count > 1 && (
                  <button
                    type="button" className="p-compare" aria-pressed={on} disabled={full} onClick={() => toggle(p)}
                    title={full ? `Ən çox ${MAX_COMPARE} məhsul müqayisə olunur` : on ? "Müqayisədən çıxar" : "Müqayisə et"} aria-label={`${p.name}: müqayisə et`}
                  ><Icon name="compare" /></button>
                )} />
            );
          })}</ul>
        </section>
      ))}
      {!shown.length && <p className="v-empty" role="status">{query.trim() ? `“${query.trim()}” burada yoxdur.` : "Bu seçimə uyğun məhsul yoxdur."}</p>}
      {picked.length > 0 && (
        <div className="m-compare" role="group" aria-label="Müqayisə üçün seçilənlər">
          <ul>{picked.map((p) => <li key={p.id}><button type="button" onClick={() => toggle(p)} aria-label={`${p.name}: müqayisədən çıxar`}><img src={p.image} alt="" width={44} height={44} /><Icon name="close" /></button></li>)}</ul>
          <p role="status">{picked.length < MIN_COMPARE ? "Eyni bölmədən birini də seçin" : <span className="sr">{picked.length} məhsul seçilib</span>}</p>
          {picked.length >= MIN_COMPARE && <button type="button" onClick={() => setComparing(true)}>Müqayisə et</button>}
        </div>
      )}
      {comparing && <Compare items={picked} onClose={() => setComparing(false)} />}
      {mine.length > 0 && (
        <Link href="/sebet" className="m-basket" aria-label={`Səbətə bax: ${countOf(mine)} məhsul, ${money(mine.reduce((n, l) => n + sumOf(l), 0))}`}>
          <i><Icon name="cart" /><small>{countOf(mine)}</small></i>
          Səbətə bax
          <b>{money(mine.reduce((n, l) => n + sumOf(l), 0))}</b>
        </Link>
      )}
    </div>
  );
}
