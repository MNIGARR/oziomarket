import { money } from "@/lib/format";
import { detailOf, giftText, sumOf, venueIdOf, type Line } from "@/lib/order";
import { venueOf } from "@/lib/venues";

/** Bir sifarişin məhsulları. Bir neçə məkandan alınıbsa, məkanın adı altında qruplaşır. */
export default function OrderLines({ lines, className }: { lines: Line[]; className?: string }) {
  const ids = [...new Set(lines.map((l) => venueIdOf(l.item)))];
  return ids.map((id) => (
    <div key={id}>
      {ids.length > 1 && <h3>{venueOf(id)?.name}</h3>}
      <ul className={className}>{lines.filter((l) => venueIdOf(l.item) === id).map((l) => <li key={l.key}><span>{l.qty} × {l.item.name}{l.choices.length > 0 && <small>{detailOf(l)}</small>}{l.gift && <small>{giftText(l)}</small>}{l.note && <small>Kartdakı mesaj: “{l.note}”</small>}</span><b>{money(sumOf(l))}</b></li>)}</ul>
    </div>
  ));
}
