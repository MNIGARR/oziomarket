import type { Mini } from "@/lib/miniHeroes";
import type { Hero } from "@/lib/heroes";
import css from "./Heroes.module.css";

/** Kartın üzü. Şəkildəki lövhə boşdur, ad onun üstünə mətnlə yazılır. */
export const Face = ({ hero: h, lazy }: { hero: Hero | Mini; lazy?: boolean }) => "collection" in h ? (
  <span className={`${css.face} ${css.miniFace}`}>
    <img src={`/heroes/${h.id}.webp`} alt="" width={200} height={200} />
    <strong>{h.name}</strong>
  </span>
) : h.id === "samuray" ? (
  <span className={`${css.face} ${css.samurai}`} role="img" aria-label={h.name}><b>{h.name}</b></span>
) : (
  <span className={css.face}>
    <img src={`/heroes/${h.id}.webp`} alt="" width={410} height={522} loading={lazy ? "lazy" : undefined} />
    <b>{h.name}</b>
  </span>
);

export const Back = () => <span className={css.back}><svg aria-hidden="true"><use href="/icons.svg#logo" /></svg></span>;
