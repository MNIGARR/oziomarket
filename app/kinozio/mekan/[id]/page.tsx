import Link from "next/link";
import { notFound } from "next/navigation";
import Icon from "@/components/Icon";
import KinoShows from "@/components/KinoShows";
import css from "@/components/Kinozio.module.css";
import { money } from "@/lib/format";
import { kindName, photoOf, placeOf, spotsOf } from "@/lib/kinozio";

export async function generateMetadata({ params }: PageProps<"/kinozio/mekan/[id]">) {
  const place = placeOf((await params).id);
  return place ? { title: `${place.name} – Kinozio`, description: place.text } : {};
}

export default async function Page({ params }: PageProps<"/kinozio/mekan/[id]">) {
  const place = placeOf((await params).id);
  if (!place) notFound();
  const spots = spotsOf(place);
  return (
    <main className={`v-page ${css.page}`}>
      <Link className="m-back" href="/kinozio"><Icon name="arrow" />Kinozio</Link>
      <section className={css.venue}>
        <img src={photoOf(place)} alt={`${place.name}, zalın görünüşü`} width={1200} height={750} fetchPriority="high" />
        <div>
          <h1>{place.name}</h1>
          <p>{place.text}</p>
          <ul>
            <li><Icon name="pin" />{place.address}</li>
            <li><Icon name="armchair" />{kindName[place.kind]}, {place.kind === "gemi" ? `${spots.length} pufik` : place.kind === "zal" ? `${spots.flatMap((s) => s.seats).length} yer` : `${spots.length} masa`}</li>
            <li><Icon name="wallet" />Bilet {money(place.price)}-dan</li>
          </ul>
        </div>
      </section>
      <section aria-labelledby="filmler-basliq">
        <h2 id="filmler-basliq">Burada göstərilən filmlər</h2>
        <KinoShows place={place.id} />
      </section>
    </main>
  );
}
