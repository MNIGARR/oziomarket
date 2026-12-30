import Link from "next/link";
import Icon from "@/components/Icon";
import { FilmCard, PlaceCard } from "@/components/KinoCards";
import KinoFlyer from "@/components/KinoFlyer";
import css from "@/components/Kinozio.module.css";
import Rail from "@/components/Rail";
import { DEMO } from "@/lib/heroes";
import { films, places } from "@/lib/kinozio";

export const metadata = { title: "Kinozio – ozio", description: "Bakıda kino göstərilən məkanlar, seanslar və biletlər. Yerinizi 3D zalda seçin." };

export default function Page() {
  return (
    <main className={`v-page ${css.page}`}>
      <div className={css.head}>
        <div>
          <h1>Kinozio</h1>
          <p>Filmi və məkanı seçin, yerinizdən ekranın necə göründüyünə 3D zalda baxın.</p>
        </div>
        <Link href="/kinozio/biletler"><Icon name="document" />Biletlərim</Link>
      </div>
      <KinoFlyer />
      <Rail title="Populyar filmlər">{films.map((f) => <FilmCard key={f.id} film={f} />)}</Rail>
      <section aria-labelledby="mekanlar-basliq">
        <h2 id="mekanlar-basliq">Kino göstərilən məkanlar</h2>
        <ul className={css.places}>{places.map((p) => <PlaceCard key={p.id} place={p} />)}</ul>
      </section>
      {DEMO && <p className={css.note}>Nümunə rejimi: Kinozio gəmisi real məkandır, qalan məkanlar, bütün seanslar və biletlər isə nümunədir. Filmlər Blender Foundation fondunun açıq lisenziyalı filmləridir, <Link href="/sekiller">müəllifləri</Link> ayrıca göstərilib.</p>}
    </main>
  );
}
