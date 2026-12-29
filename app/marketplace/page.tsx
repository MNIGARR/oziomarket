import Showcase from "@/components/Showcase";
import VenueList from "@/components/VenueList";
import { sales } from "@/lib/catalog";
import { shopSlides } from "@/lib/products";

export const metadata = { title: "Mağazalar – ozio" };

export default async function Page({ searchParams }: PageProps<"/marketplace">) {
  const { nov } = await searchParams;
  const tag = typeof nov === "string" ? nov : "";
  // Kateqoriya seçib gələn birbaşa siyahını görsün
  return (
    <>
      {!tag && <Showcase slides={shopSlides} />}
      <VenueList kind="magaza" title="Mağazalar" path="/marketplace" tag={tag} sales={sales} />
    </>
  );
}
