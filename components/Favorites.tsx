"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { openLogin } from "@/lib/accountStore";
import { fetchItems } from "@/lib/cartStore";
import type { Item } from "@/lib/catalog";
import { dropItems, useFavorites } from "@/lib/favStore";
import { venueIdOf } from "@/lib/order";
import { venueOf, type Venue } from "@/lib/venues";
import ProductCard from "./ProductCard";
import VenueCard from "./VenueCard";
import ui from "./ui.module.css";

export default function Favorites({ sales }: { sales: Record<string, number> }) {
  const { ready, user, venues: venueIds, items: itemIds } = useFavorites();
  /** Kataloqdan gələn məhsullar. null: bu id artıq satılmır */
  const [known, setKnown] = useState<Record<string, Item | null>>({});
  const [failed, setFailed] = useState(false);

  const missing = itemIds.filter((id) => !(id in known)).join(",");
  useEffect(() => {
    if (!missing || failed) return;
    let live = true;
    const asked = missing.split(",");
    fetchItems(asked).then((found) => {
      if (!live) return;
      if (!found) return setFailed(true);
      setKnown((old) => ({ ...old, ...Object.fromEntries(asked.map((id) => [id, found.get(id) ?? null])) }));
    });
    return () => { live = false; };
  }, [missing, failed]);

  if (!ready) return <main className="v-page"><h1>Sevimlilər</h1></main>;

  const places = venueIds.map((id) => venueOf(id)!);
  const items = itemIds.flatMap((id) => known[id] ?? []);
  const gone = itemIds.filter((id) => known[id] === null);
  const grid = (title: string, list: Venue[]) =>
    list.length > 0 && (
      <section className="s-block">
        <h2>{title} ({list.length})</h2>
        <ul className="v-grid">{list.map((v) => <VenueCard key={v.id} venue={v} sale={sales[v.id]} />)}</ul>
      </section>
    );

  if (!places.length && !itemIds.length)
    return (
      <main className="v-page">
        <h1>Sevimlilər</h1>
        <div className={ui.empty}>
          <p>Sevimliləriniz hələ yoxdur. Bəyəndiyiniz restoran, mağaza və ya məhsulun üzərindəki ürəyə basın, burada görünəcək.</p>
          <Link href="/restoranlar" className={ui.btn}>Restoranlara bax</Link>
          <Link href="/marketplace" className={ui.ghost}>Mağazalara bax</Link>
        </div>
      </main>
    );

  return (
    <main className="v-page">
      <h1>Sevimlilər</h1>
      {!user && (
        <p className="fav-note">Hesabınıza daxil olsanız, bu siyahı hesabınızda saxlanacaq. <button type="button" className={ui.link} onClick={() => openLogin()}>Daxil ol</button></p>
      )}
      {grid("Restoranlar", places.filter((v) => v.kind === "restoran"))}
      {grid("Mağazalar", places.filter((v) => v.kind === "magaza"))}
      {itemIds.length > 0 && (
        <section className="s-block">
          <h2>Məhsullar ({itemIds.length - gone.length})</h2>
          <ul className="p-grid">
            {items.map((item) => (
              <ProductCard key={item.id} item={item}>
                <Link className="p-venue" href={`/mekan/${venueIdOf(item)}`}>{venueOf(venueIdOf(item))?.name}</Link>
              </ProductCard>
            ))}
          </ul>
          {failed && <p className="fav-note" role="alert">Məhsulları yükləmək alınmadı. <button type="button" className={ui.link} onClick={() => setFailed(false)}>Yenidən cəhd et</button></p>}
          {gone.length > 0 && <p className="fav-note">{gone.length} məhsul artıq satılmır. <button type="button" className={ui.link} onClick={() => dropItems(gone)}>Siyahıdan sil</button></p>}
        </section>
      )}
    </main>
  );
}
