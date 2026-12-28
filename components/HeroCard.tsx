import { gainText, type CardState, type Hero } from "@/lib/heroes";
import Icon from "./Icon";
import css from "./Heroes.module.css";

/** Kartın üzü: siyahıda, pəncərədə və sandıqdan çıxanda eynidir */
export function Face({ hero: h, state = "ready" }: { hero: Hero; state?: CardState }) {
  return (
    <span className={css.face} data-size={h.size} data-state={state}>
      <img src={`/heroes/${h.id}.webp`} alt="" loading="lazy" />
      <b className={css.gain}>{gainText(h)}</b>
      {state === "locked" && <i className={css.lock}><Icon name="lock" /></i>}
      <span className={css.plate}>
        <b>{h.name}</b>
        <span>{h.power}</span>
        {h.size === "big" && <span className={css.stars}>{[1, 2, 3, 4, 5].map((n) => <Icon key={n} name="starfill" />)}</span>}
      </span>
    </span>
  );
}

export const Back = () => <span className={css.back}><svg aria-hidden="true"><use href="/icons.svg#logo" /></svg></span>;
