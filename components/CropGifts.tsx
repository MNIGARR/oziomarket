import Link from "next/link";
import { useCart } from "@/lib/cartStore";
import { money } from "@/lib/format";
import { cropIds, crops, type Crop } from "@/lib/lomiozio";
import { bought, linesOf, sumOf } from "@/lib/order";
import { venueOf } from "@/lib/venues";
import css from "./Lomiozio.module.css";
import ui from "./ui.module.css";

/** Yığılan məhsulun hədiyyəsi: ya artıq səbətdədir, ya da (silinib, sifariş ləğv olunub, şəbəkə olmayıb) burada gözləyir */
export default function CropGifts({ gifts, busy, onClaim }: { gifts: Record<Crop, number>; busy: boolean; onClaim: (crop: Crop, from: Element | null) => void }) {
  const { lines } = useCart();
  const rows = cropIds.flatMap((crop) => {
    const { item, fruit, art } = crops[crop];
    const waiting = busy ? 0 : gifts[crop], sent = lines.find((l) => l.gift && l.item.id === item)?.qty ?? 0;
    return waiting || sent ? [{ crop, item, fruit, image: `/lomiozio/${art.fruit}.webp`, waiting, sent }] : [];
  });
  if (!rows.length) return null;
  const venue = venueOf(rows[0].item.split(".")[0])!;
  const left = venue.min - bought(linesOf(venue.id, lines)).reduce((n, l) => n + sumOf(l), 0);
  return (
    <section className={`${ui.panel} ${css.gifts}`}>
      <h2>Pulsuz məhsullarınız</h2>
      <ul>
        {rows.map((r) => (
          <li key={r.crop}>
            <img src={r.image} alt="" />
            <p><b>{r.waiting || r.sent} kq {r.fruit}</b>{r.waiting ? "Səbətə atılmağı gözləyir" : "Səbətinizdədir"}</p>
            {r.waiting ? <button type="button" className={ui.btn} onClick={(e) => onClaim(r.crop, e.currentTarget.closest("li")!.querySelector("img"))} aria-label={`${r.waiting} kq pulsuz ${r.fruit}: səbətə at`}>Səbətə at</button> : <Link href="/sebet" className={ui.ghost}>Səbətə bax</Link>}
          </li>
        ))}
      </ul>
      {left > 0 && <p className={css.text}>Hədiyyənin gətirilməsi üçün <Link href={`/mekan/${venue.id}`} className={ui.link}>{venue.name}</Link> mağazasından daha {money(left)} məhsul seçin.</p>}
    </section>
  );
}
