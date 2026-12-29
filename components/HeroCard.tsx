import type { Hero } from "@/lib/heroes";
import css from "./Heroes.module.css";

/** Kartın üzü. Şəkildəki lövhə boşdur, ad onun üstünə mətnlə yazılır. */
export const Face = ({ hero: h }: { hero: Hero }) => h.id === "samuray" ? (
  <span className={`${css.face} ${css.samurai}`} role="img" aria-label={h.name} />
) : (
  <span className={css.face}>
    <img src={`/heroes/${h.id}.webp`} alt="" width={410} height={522} />
    <b>{h.name}</b>
  </span>
);

export const Back = () => <span className={css.back}><svg aria-hidden="true"><use href="/icons.svg#logo" /></svg></span>;
