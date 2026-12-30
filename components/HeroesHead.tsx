import Link from "next/link";
import { heroOf } from "@/lib/heroes";
import { Face } from "./HeroCard";
import css from "./Heroes.module.css";

const crew = ["sebet", "aspaz", "cevik", "ulduz"];

/** Qəhrəmanlar lövhəsi: /qehremanlar səhifəsinin başlığı, home olanda isə ana səhifədən ora keçid */
export default function HeroesHead({ home }: { home?: boolean }) {
  const Title = home ? "h2" : "h1";
  return (
    <header className={css.head} data-home={home || undefined}>
      <div>
        <Title className={css.headTitle}>OZİO Plus Qəhrəmanları</Title>
        <p>{home ? "Qəhrəmanlarını topla, nadir kartlarla endirim qazan!" : "Alış-veriş et, qəhrəmanlarını topla!"}</p>
        {home && <Link className={css.headLink} href="/qehremanlar">Qəhrəmanlara bax</Link>}
      </div>
      <p className={css.crew} aria-hidden="true">{crew.map((id) => <Face key={id} hero={heroOf(id)!} lazy={home} />)}</p>
    </header>
  );
}
