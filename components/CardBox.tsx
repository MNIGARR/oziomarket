"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { setSamuray } from "@/lib/cartStore";
import { money } from "@/lib/format";
import { heroOf, type Hero } from "@/lib/heroes";
import { useCollection } from "@/lib/heroStore";
import type { Mini } from "@/lib/miniHeroes";
import { bonusMoney } from "@/lib/lomiozio";
import { slice } from "@/lib/slice";
import { Face } from "./HeroCard";
import css from "./Checkout.module.css";
import heroCss from "./Heroes.module.css";
import ui from "./ui.module.css";

/** Bu sifarişdə fayda verən qəhrəman kartı. saved: neçə manat qazandırır, cashback və sürpriz hədiyyədə 0. cashback: çatdırılandan sonra neçə bonus qayıdır. */
export type CardOffer = { hero: Hero | Mini; saved: number; cashback: number; on: boolean };

const samurai = heroOf("samuray")!;
/** Qılıncın işığı görünən an, ms: Heroes.module.css-dəki katana animasiyasına uyğundur */
const STRIKE = 430;

function Card({ hero: h, on, face, note, action, disabled, onClick }: { hero: Hero | Mini; on: boolean; face: ReactNode; note?: string; action: string; disabled?: boolean; onClick: () => void }) {
  return (
    <div className={css.card} data-on={on || undefined}>
      {face}
      <div>
        <b>{h.name}</b>
        <p>{h.gain}</p>
        {note && <p className={css.saved}>{note}</p>}
        <button type="button" className={on ? ui.ghost : ui.btn} disabled={disabled} onClick={onClick} aria-label={`${h.name}: ${action}`}>{action}</button>
      </div>
    </div>
  );
}

/** Səbətdə Samurayın kartı: qılıncı hesab panelini kəsir, yarılar birləşəndən sonra endirimli qiymət görünür. Kart yoxdursa görünmür. */
export function SamuraiBox({ offer }: { offer?: CardOffer }) {
  const { cards } = useCollection();
  const [playing, setPlaying] = useState(false);
  const face = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    if (!playing) return;
    let clear: (() => void) | undefined;
    let applied = false;
    const apply = () => {
      if (applied) return;
      applied = true;
      setSamuray(true);
      setPlaying(false);
    };
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return apply();
    const panel = face.current?.closest("aside");
    // Kiçik ekranda kəsilən qiymət aşağıda qalmasın
    panel?.querySelector("[data-total]")?.scrollIntoView({ block: "nearest", behavior: "smooth" });
    const timer = setTimeout(() => {
      if (panel) clear = slice(panel, face.current!, apply);
      else apply();
    }, STRIKE);
    // Animasiya bitməmiş səhifədən çıxanda da seçim itmir
    return () => { clearTimeout(timer); clear?.(); apply(); };
  }, [playing]);
  if (!cards.includes(samurai.id)) return null;
  const on = !!offer?.on;
  return (
    <section aria-labelledby="samuray-teklifi">
      <h3 id="samuray-teklifi">{on ? "Kartınız aktivdir" : "Kartınız var, istifadə edək?"}</h3>
      <Card
        hero={samurai} on={on} disabled={!offer} onClick={() => (on ? setSamuray(false) : setPlaying(true))}
        face={<span ref={face} data-samuray="" className={playing ? heroCss.swing : undefined}><Face hero={samurai} /></span>}
        note={!offer ? "Sifariş minimum məbləğə çatanda işləyəcək" : on ? `Bu sifarişdə: −${money(offer.saved)}` : undefined} action={on ? "Deaktiv et" : "Aktiv et"}
      />
    </section>
  );
}

/** Ödənişdə endirim verən qəhrəman kartlarını şəkli ilə təklif edir. Fayda verən kart yoxdursa görünmür. */
export default function CardBox({ offers, onToggle }: { offers: CardOffer[]; onToggle: (id: string) => void }) {
  if (!offers.length) return null;
  const yours = offers.length > 1 ? "Kartlarınız" : "Kartınız";
  return (
    <section aria-labelledby="kart-teklifi">
      <h3 id="kart-teklifi">{offers.every((o) => o.on) ? `${yours} istifadə olunur` : `${yours} var, istifadə edək?`}</h3>
      {offers.map(({ hero, saved, cashback, on }) => (
        <Card
          key={hero.id} hero={hero} on={on} onClick={() => onToggle(hero.id)} face={<Face hero={hero} />}
          note={saved > 0 ? `Bu sifarişdə: −${money(saved)}` : cashback > 0 ? `Bu sifarişdən: +${cashback} bonus (${money(bonusMoney(cashback))})` : "Bu sifarişdə: sürpriz hədiyyə"} action={on ? "İmtina et" : "İstifadə et"}
        />
      ))}
    </section>
  );
}
