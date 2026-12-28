import Link from "next/link";
import { notFound } from "next/navigation";
import Icon from "@/components/Icon";
import TablePage from "@/components/TablePage";
import { itemOf } from "@/lib/catalog";
import { choicesValid, venueIdOf } from "@/lib/order";
import { venueOf } from "@/lib/venues";

export async function generateMetadata({ params }: PageProps<"/masa/[id]">) {
  const item = itemOf((await params).id);
  return item ? { title: `${item.name} masanızda – ozio` } : {};
}

/** Kompüterdəki QR koddan telefonda açılır: ?sec= müştərinin seçimləridir */
export default async function Page({ params, searchParams }: PageProps<"/masa/[id]">) {
  const item = itemOf((await params).id);
  if (!item) notFound();
  const { sec } = await searchParams;
  const asked = typeof sec === "string" && sec ? sec.split(",") : [];
  const chosen = choicesValid(item, asked) ? asked : (item.groups ?? []).filter((g) => g.required).map((g) => g.choices[0].id);
  const venue = venueOf(venueIdOf(item));
  return (
    <main className="v-page">
      <Link className="m-back" href={`/mekan/${venueIdOf(item)}`}><Icon name="arrow" />{venue?.name}</Link>
      <TablePage item={item} chosen={chosen} />
    </main>
  );
}
