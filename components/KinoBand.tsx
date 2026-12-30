import Link from "next/link";
import KinoFlyer from "./KinoFlyer";
import css from "./Kinozio.module.css";

/** Ana səhifədən Kinozioya keçid: populyar filmlərin dəyişən flayeri */
export default function KinoBand() {
  return (
    <section className={css.home} aria-labelledby="kinozio-basliq">
      <div className={css.title}>
        <h2 id="kinozio-basliq">Kinozio: bu axşam kinoya</h2>
        <Link href="/kinozio" aria-label="Kinozio: bütün filmlər və məkanlar">Hamısına bax</Link>
      </div>
      <KinoFlyer home />
    </section>
  );
}
