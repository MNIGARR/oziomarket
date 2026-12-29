import VenueList from "@/components/VenueList";
import { sales } from "@/lib/catalog";

export const metadata = { title: "Bütün məkanlar – ozio" };

/** Restoran və mağazalar birlikdə. ?sira= ilk sıralamadır (VenueList.tsx, sorts) */
export default async function Page({ searchParams }: PageProps<"/mekanlar">) {
  const { sira } = await searchParams;
  const order = typeof sira === "string" ? sira : "";
  return <VenueList key={order} title="Bütün məkanlar" path="/mekanlar" order={order} sales={sales} />;
}
