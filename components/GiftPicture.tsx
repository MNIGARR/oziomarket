import type { Good, Present } from "@/lib/gifts";
import BonusCard from "./BonusCard";
import Bouquet from "./Bouquet";
import css from "./Gift.module.css";

/** Hədiyyənin özü: buket, kart və ya məhsullar */
export default function GiftPicture({ present: p, goods, to, qr }: { present: Present; goods: Good[]; to?: string; qr?: string }) {
  if (p.kind === "buket") return <Bouquet picked={p.flowers} paper={p.paper} />;
  if (p.kind === "bonus") return <BonusCard amount={p.amount} to={to} qr={qr} />;
  if (!goods.length) return <p className={css.none}>Seçdiyiniz hədiyyə burada görünəcək.</p>;
  return <ul className={css.goods} data-many={goods.length > 1 || undefined}>{goods.map((g) => <li key={g.id}><img src={g.image} alt="" width={480} height={360} /><b>{g.name}</b></li>)}</ul>;
}
