import Link from "next/link";
import ProductCard from "@/components/ProductCard";
import RecipeCard from "@/components/RecipeCard";
import css from "@/components/Recipes.module.css";
import VenueCard from "@/components/VenueCard";
import { findItems, sales } from "@/lib/catalog";
import { matches } from "@/lib/format";
import { findRecipes } from "@/lib/recipes";
import { venues } from "@/lib/venues";

export const metadata = { title: "Axtarış – ozio" };

const LIMIT = 60;

export default async function Page({ searchParams }: PageProps<"/axtar">) {
  const { q } = await searchParams;
  const query = typeof q === "string" ? q.trim() : "";
  const places = venues.filter((v) => matches(`${v.name} ${v.text}`, query));
  const products = findItems(query);
  const dishes = findRecipes(query);

  return (
    <main className="v-page">
      <h1>{query ? `“${query}”` : "Axtarış"}</h1>
      {places.length > 0 && (
        <section className="s-block">
          <h2>Məkanlar ({places.length})</h2>
          <ul className="v-grid">{places.map((v) => <VenueCard key={v.id} venue={v} sale={sales[v.id]} />)}</ul>
        </section>
      )}
      {products.length > 0 && (
        <section className="s-block">
          <h2>Məhsullar ({products.length})</h2>
          <ul className="p-grid">
            {products.slice(0, LIMIT).map(({ item, venue, others }) => (
              <ProductCard key={item.id} item={item}>
                <Link className="p-venue" href={`/mekan/${venue.id}`}>{venue.name}{others > 0 && ` və daha ${others}`}</Link>
              </ProductCard>
            ))}
          </ul>
          {products.length > LIMIT && <p className="v-empty">İlk {LIMIT} məhsul göstərilir. Axtarışı dəqiqləşdirin.</p>}
        </section>
      )}
      {dishes.length > 0 && (
        <section className="s-block">
          <h2>Reseptlər ({dishes.length})</h2>
          <ul className={css.grid}>{dishes.map((r) => <RecipeCard key={r.id} recipe={r} />)}</ul>
        </section>
      )}
      {query && !places.length && !products.length && !dishes.length && <p className="v-empty">“{query}” üzrə nəticə tapılmadı.</p>}
    </main>
  );
}
