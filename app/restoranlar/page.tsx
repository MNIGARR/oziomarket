import Showcase from "@/components/Showcase";
import VenueList from "@/components/VenueList";
import { sales } from "@/lib/catalog";
import { slides } from "@/lib/products";

export const metadata = { title: "Restoranlar – ozio" };

export default async function Page({ searchParams }: PageProps<"/restoranlar">) {
  const { nov } = await searchParams;
  const tag = typeof nov === "string" ? nov : "";
  // Kateqoriya seçib gələn birbaşa siyahını görsün
  return (
    <>
      {!tag && <Showcase slides={slides} />}
      <VenueList kind="restoran" title="Restoranlar" path="/restoranlar" tag={tag} sales={sales} />
    </>
  );
}
