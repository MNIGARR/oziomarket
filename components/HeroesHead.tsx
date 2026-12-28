import Link from "next/link";
import css from "./Heroes.module.css";

const crew = ["bot", "hero", "girl", "dog"];

/** Qəhrəmanlar lövhəsi: /qehremanlar səhifəsinin başlığı, home olanda isə ana səhifədən ora keçid */
export default function HeroesHead({ home }: { home?: boolean }) {
  const Title = home ? "h2" : "h1";
  return (
    <header className={css.head} data-home={home || undefined}>
      <div>
        <Title className={css.headTitle}>OZİO Plus Qəhrəmanları</Title>
        <p>Alış-veriş et, qəhrəmanlarını topla!</p>
        {home && <Link className={css.headLink} href="/qehremanlar">Qəhrəmanlara bax</Link>}
      </div>
      <p className={css.crew} aria-hidden="true">{crew.map((id) => <img key={id} src={`/heroes/${id}.webp`} alt="" />)}</p>
    </header>
  );
}
