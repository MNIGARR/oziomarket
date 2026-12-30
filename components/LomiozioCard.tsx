import Link from "next/link";
import Icon from "./Icon";
import css from "./Lomiozio.module.css";

/** Ana səhifədən limon ağacına keçid */
export default function LomiozioCard() {
  return (
    <Link href="/lomiozio" className={css.card}>
      <img src="/lomiozio/card.webp" width={700} height={1080} alt="" loading="lazy" />
      <h2>Lomiozio</h2>
      <p>Limon ağacı böyüt, bonus yığ!</p>
      <span className={css.go}><Icon name="arrow" /></span>
    </Link>
  );
}
