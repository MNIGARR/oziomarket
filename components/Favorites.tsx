"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { openLogin } from "@/lib/accountStore";
import { fetchItems } from "@/lib/cartStore";
import type { Item } from "@/lib/catalog";
import { favOfItem, favOfVenue, noFavTune, noFilters, settle, siftFavs, type Fav } from "@/lib/favFilter";
import { dropItems, useFavorites } from "@/lib/favStore";
import { venueIdOf } from "@/lib/order";
import { useNow } from "@/lib/useNow";
import { venueOf } from "@/lib/venues";
import FavTools from "./FavTools";
import ProductCard from "./ProductCard";
import VenueCard from "./VenueCard";
import ui from "./ui.module.css";

/** Bir sorğuda soruşulan məhsul sayı: server uzun siyahının axırını kəsir (api/mehsullar) */
const PART = 100;

export default function Favorites({ sales }: { sales: Record<string, number> }) {
  const { ready, user, venues: venueIds, items: itemIds } = useFavorites();
  /** Kataloqdan gələn məhsullar. null: bu id artıq satılmır */
  const [known, setKnown] = useState<Record<string, Item | null>>({});
  const [failed, setFailed] = useState(false);

  const [wish, setWish] = useState(noFavTune);
  const now = useNow();

  const missing = itemIds.filter((id) => !(id in known)).slice(0, PART).join(",");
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

  const favs = [
    ...venueIds.map((id) => favOfVenue(venueOf(id)!, sales[id])),
    ...itemIds.flatMap((id) => known[id] ?? []).map((item) => favOfItem(item, venueOf(venueIdOf(item))!)),
  ];
  const gone = itemIds.filter((id) => known[id] === null);
  const tune = settle(wish, favs);
  const { items, restaurants, shops } = siftFavs(favs, tune, now);
  const count = items.length + restaurants.length + shops.length;
  const loading = !!missing && !failed;
  const grid = (title: string, list: Fav[]) =>
    list.length > 0 && (
      <section className="s-block">
        <h2>{title} ({list.length})</h2>
        <ul className="v-grid">{list.map(({ venue: v }) => <VenueCard key={v.id} venue={v} sale={sales[v.id]} />)}</ul>
      </section>
    );

  if (!venueIds.length && !itemIds.length)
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
      {favs.length > 0 && <FavTools favs={favs} tune={tune} now={now} count={count} onChange={(part) => setWish({ ...tune, ...part })} />}
      {items.length > 0 && (
        <section className="s-block">
          <h2>Məhsullar ({items.length})</h2>
          <ul className="p-grid">
            {items.map(({ item, venue }) => (
              <ProductCard key={item!.id} item={item!}>
                <Link className="p-venue" href={`/mekan/${venue.id}`}>{venue.name}</Link>
              </ProductCard>
            ))}
          </ul>
        </section>
      )}
      {loading && <p className="fav-note" role="status">Məhsullar yüklənir...</p>}
      {failed && <p className="fav-note" role="alert">Məhsulları yükləmək alınmadı. <button type="button" className={ui.link} onClick={() => setFailed(false)}>Yenidən cəhd et</button></p>}
      {gone.length > 0 && <p className="fav-note">{gone.length} məhsul artıq satılmır. <button type="button" className={ui.link} onClick={() => dropItems(gone)}>Siyahıdan sil</button></p>}
      {grid("Restoranlar", restaurants)}
      {grid("Mağazalar", shops)}
      {!count && !loading && favs.length > 0 && (
        <div className={ui.empty}>
          <p>{tune.query.trim() ? `Sevimlilərinizdə “${tune.query.trim()}” üzrə nəticə tapılmadı.` : "Bu seçimə uyğun sevimli yoxdur."}</p>
          <button type="button" className={ui.btn} onClick={() => setWish({ ...tune, ...noFilters, tab: "", query: "" })}>Hamısını göstər</button>
        </div>
      )}
    </main>
  );
}
