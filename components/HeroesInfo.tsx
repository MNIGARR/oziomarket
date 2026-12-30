import { heroes } from "@/lib/heroes";
import { RARE_RATE } from "@/lib/heroStore";
import { minis } from "@/lib/miniHeroes";
import { ChestArt } from "./Chest";
import Icon from "./Icon";
import css from "./Heroes.module.css";

/** Kartlar haqqında ümumi məlumat. Saylar, faiz və endirimlər lib/heroes.ts və lib/heroStore.ts-dən gəlir. */
export default function HeroesInfo() {
  return (
    <section className={css.guide} aria-labelledby="kartlar-basliq">
      <div className={css.basics}>
        <h2 id="kartlar-basliq">Kartlar necə işləyir?</h2>
        <div>
          <span className={css.sign}><ChestArt /></span>
          <div>
            <h3>Hər sifariş bir sandıq gətirir</h3>
            <p>Sifariş çatdırılanda sirli sandığı açın. Aldığınız məhsullara uyğun kiçik qəhrəmanlar kolleksiyanıza düşür. Onlar cəmi {minis.length}-dir.</p>
          </div>
        </div>
        <div>
          <b className={css.sign}>{RARE_RATE * 100}%</b>
          <div>
            <h3>Böyük qəhrəmanlar nadir çıxır</h3>
            <p>Qəhrəmanın şərti dolandan sonra hər yeni sandıqdan nadir kart çıxma ehtimalı {RARE_RATE * 100}%-dir. Cəmi {heroes.length} nadir kart var, hər biri yalnız bir dəfə qazanılır.</p>
          </div>
        </div>
        <div>
          <span className={css.sign}><Icon name="cart" /></span>
          <div>
            <h3>Endirim səbətdə özü işləyir</h3>
            <p>Endirim kartı kuponla birlikdə də keçir və bir dəfə istifadə olunur. Spirtli içkilərə endirim yoxdur.</p>
          </div>
        </div>
      </div>
      <div className={css.gains}>
        <h2>Nadir kartlar endirim qazandırır</h2>
        <ul>
          {heroes.filter((h) => !h.collectible).map((h) => (
            <li key={h.id}>
              <img src={`/heroes/${h.id}.webp`} alt="" width={410} height={522} loading="lazy" />
              <p><b>{h.name}</b>{h.gain}</p>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
