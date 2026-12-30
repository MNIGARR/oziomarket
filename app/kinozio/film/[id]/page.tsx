import Link from "next/link";
import { notFound } from "next/navigation";
import Icon from "@/components/Icon";
import KinoShows from "@/components/KinoShows";
import KinoSwitch from "@/components/KinoSwitch";
import KinoTrailer from "@/components/KinoTrailer";
import css from "@/components/Kinozio.module.css";
import ui from "@/components/ui.module.css";
import { filmOf, pic, placeOf } from "@/lib/kinozio";

export async function generateMetadata({ params }: PageProps<"/kinozio/film/[id]">) {
  const film = filmOf((await params).id);
  return film ? { title: `${film.title} – Kinozio`, description: film.text } : {};
}

/** ?mekan=: film məkanın səhifəsindən açılıb, həmin məkanın seansları birincidir */
export default async function Page({ params, searchParams }: PageProps<"/kinozio/film/[id]">) {
  const film = filmOf((await params).id);
  if (!film) notFound();
  const { mekan } = await searchParams;
  const place = typeof mekan === "string" ? placeOf(mekan) : undefined;
  return (
    <main className={`v-page ${css.page}`}>
      <Link className="m-back" href={place ? `/kinozio/mekan/${place.id}` : "/kinozio"}><Icon name="arrow" />{place?.name ?? "Kinozio"}</Link>
      <KinoSwitch film={film.id} place={place?.id} />
      <section className={css.top}>
        <img className={css.back} src={pic(film.id, "fon")} alt="" />
        <img className={css.poster} src={pic(film.id, "afisa")} alt={`${film.title}, afişa`} width={600} height={900} fetchPriority="high" />
        <div>
          <h1>{film.title}</h1>
          <p className={css.meta}>{film.genres.join(", ")} · {film.year} · {film.minutes} dəq</p>
          <p className={css.about}>{film.text}</p>
          <p className={css.meta}>Rejissor: {film.director}</p>
          <a className={ui.btn} href="#seanslar">Seanslara bax</a>
        </div>
      </section>
      <div className={css.two}>
        <section id="seanslar" aria-labelledby="seans-basliq">
          <h2 id="seans-basliq">Seanslar</h2>
          <KinoShows film={film.id} first={place?.id} />
        </section>
        <section aria-labelledby="treyler-basliq">
          <h2 id="treyler-basliq">{film.trailer ? "Treyler" : "Video"}</h2>
          <KinoTrailer film={film} />
        </section>
      </div>
    </main>
  );
}
