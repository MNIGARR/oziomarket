import Link from "next/link";
import { ready } from "@/lib/bouquet";
import { designs } from "@/lib/gifts";
import Bouquet from "./Bouquet";
import { CardFront } from "./Postcard";
import css from "./Gift.module.css";

const { id: design, title } = designs[0];

/** Ana səhifədən hədiyyə hazırlamağa keçid */
export default function GiftBand() {
  return (
    <section className={css.band} aria-labelledby="hediyye-basliq">
      <div>
        <h2 id="hediyye-basliq">Sevdiyinizə hədiyyə göndərin</h2>
        <p>Buket yığın və ya bonus kart seçin, açıqcaya ürək sözlərinizi yazın.</p>
        <Link href="/hediyye">Hədiyyə hazırla</Link>
      </div>
      <div className={css.show} aria-hidden="true">
        <div><CardFront small card={{ design, title, text: "", to: "", from: "", at: [50, 50] }} /></div>
        <Bouquet picked={ready[1].picked} paper={ready[1].paper} />
      </div>
    </section>
  );
}
