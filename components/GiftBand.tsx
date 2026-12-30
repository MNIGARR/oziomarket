import Link from "next/link";
import { ready } from "@/lib/bouquet";
import { BOX_PAGE } from "@/lib/box";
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
        <p>Buket və ya qutu yığın, kartına ürək sözlərinizi yazın.</p>
        <div className={css.links}>
          <Link href="/hediyye">Hədiyyə hazırla</Link>
          <Link href={BOX_PAGE} className={css.second}>Qutu yığ</Link>
        </div>
      </div>
      <div className={css.show} aria-hidden="true">
        <div><CardFront small card={{ design, title, text: "", to: "", from: "", at: [50, 50] }} /></div>
        <Bouquet picked={ready[1].picked} paper={ready[1].paper} />
      </div>
    </section>
  );
}
