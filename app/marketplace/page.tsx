import VenueList from "@/components/VenueList";
import { sales } from "@/lib/catalog";

export const metadata = { title: "Mağazalar – ozio" };

export default async function Page({ searchParams }: PageProps<"/marketplace">) {
  const { nov } = await searchParams;
  return <VenueList kind="magaza" title="Mağazalar" path="/marketplace" tag={typeof nov === "string" ? nov : ""} sales={sales} />;
}
