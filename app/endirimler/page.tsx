import Link from "next/link";
import ProductCard from "@/components/ProductCard";
import { saleFound } from "@/lib/catalog";

export const metadata = { title: "Endirimlər – ozio" };

const found = saleFound();

export default function Page() {
  return (
    <main className="v-page">
      <h1>Bu gün endirimdə</h1>
      <ul className="p-grid s-block">
        {found.map(({ item, venue, others }) => (
          <ProductCard key={item.id} item={item}>
            <Link className="p-venue" href={`/mekan/${venue.id}`}>{venue.name}{others > 0 && ` və daha ${others}`}</Link>
          </ProductCard>
        ))}
      </ul>
    </main>
  );
}
