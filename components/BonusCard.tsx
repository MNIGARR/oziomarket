import { money } from "@/lib/format";
import css from "./BonusCard.module.css";

/** Bonus kartın görünüşü. qr: kodun SVG-si, yalnız göndərilmiş hədiyyənin kartında olur. */
export default function BonusCard({ amount, to, qr }: { amount: number; to?: string; qr?: string }) {
  return (
    <div className={css.card} role="img" aria-label={`ozio bonus kart, ${money(amount)}${qr ? ", üstündə QR kod" : ""}`} data-qr={qr ? "" : undefined}>
      <svg className={css.naxis} aria-hidden="true"><use href="/icons.svg#naxis" /></svg>
      <svg className={css.logo} aria-hidden="true"><use href="/icons.svg#logo" /></svg>
      <small>Bonus kart</small>
      <b>{money(amount)}</b>
      <span>{to}</span>
      {qr && <i className={css.qr} dangerouslySetInnerHTML={{ __html: qr }} />}
    </div>
  );
}
