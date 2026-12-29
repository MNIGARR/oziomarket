import { money } from "@/lib/format";
import css from "./BonusCard.module.css";

/** Bonus kartın görünüşü */
export default function BonusCard({ amount, to }: { amount: number; to?: string }) {
  return (
    <div className={css.card} role="img" aria-label={`ozio bonus kart, ${money(amount)}`}>
      <svg className={css.naxis} aria-hidden="true"><use href="/icons.svg#naxis" /></svg>
      <svg className={css.logo} aria-hidden="true"><use href="/icons.svg#logo" /></svg>
      <small>Bonus kart</small>
      <b>{money(amount)}</b>
      <span>{to}</span>
    </div>
  );
}
