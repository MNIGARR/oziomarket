"use client";

import Link from "next/link";
import { openLogin, useAccount } from "@/lib/accountStore";
import { bonusFor, bonusMoney } from "@/lib/lomiozio";
import { countOf } from "@/lib/order";
import { SamuraiBox } from "./CardBox";
import { CouponStrip } from "./Coupons";
import { BasketTips } from "./Tips";
import VenueBasket, { BonusBox, CouponBox, Fresh, Sums, useBasket } from "./VenueBasket";
import css from "./Basket.module.css";
import checkout from "./Checkout.module.css";
import ui from "./ui.module.css";

export default function BasketView() {
  const { ready, parts, chosen, totals, picked, problem, offers, samurai, bonus, active } = useBasket();
  const { user } = useAccount();
  /** İşarələnib, amma minimumu dolmayıb: sifarişə daxil olmur */
  const short = parts.filter((p) => p.on && p.totals.toMin > 0).map((p) => p.venue.name);
  /** Samuray kəsməzdən əvvəlki cəm. Bonus işlənirsə, o halda nə qədər bonus gedəcəyi də nəzərə alınır. */
  const full = totals.total + bonusMoney(totals.bonus ?? 0) + (samurai?.saved ?? 0);
  const before = full - (bonus.on ? bonusMoney(Math.min(bonus.have, bonusFor(full))) : 0);
  const was = samurai?.on && before > totals.total ? before : undefined;
  const count = countOf(chosen.flatMap((p) => p.lines));
  return (
    <main className="v-page">
      <header className={css.head}>
        <h1>Səbət</h1>
        <Link href="/sifarisler" className={ui.link}>Sifarişlərim</Link>
      </header>
      <Fresh />
      {!ready ? null : parts.length ? (
        <div className={checkout.cols}>
          <div className={css.baskets}>
            <CouponStrip offers={offers} picked={picked} />
            {parts.map((p) => <VenueBasket key={p.venue.id} part={p} />)}
          </div>
          <aside className={`${ui.panel} ${checkout.summary}`} aria-label="Səbətin hesabı">
            <h2>Sifarişiniz{count > 0 && `: ${count} məhsul`}</h2>
            {/* İşləyən kupon yuxarıdakı sırada və hesabda görünür. Burada kod yazılır və seçilmiş kupon keçmirsə, səbəbi görünür. */}
            {(!picked || problem) && <CouponBox picked={picked} problem={problem} plain />}
            <BonusBox bonus={bonus} />
            {/* Hesabın düz üstündədir: qılınc birbaşa qiyməti kəsir */}
            <SamuraiBox offer={samurai} />
            {chosen.length > 0 && <Sums totals={totals} coupon={active?.coupon} was={was} />}
            {short.length > 0 && <p className={css.note}>Minimum məbləğ dolmayıb: {short.join(", ")}. Bu məhsullar sifarişə daxil deyil, səbətdə qalır.</p>}
            {!chosen.length && !short.length && <p className={css.note}>Sifariş üçün ən azı bir məkanı işarələyin.</p>}
            {chosen.length > 0 && !user ? (
              <button type="button" className={ui.btn} onClick={() => openLogin("/odenis")}>Sifarişi rəsmiləşdir</button>
            ) : chosen.length > 0 ? (
              <Link href="/odenis" className={`${ui.btn} ${css.go}`}>Sifarişi rəsmiləşdir</Link>
            ) : (
              <button type="button" className={ui.btn} disabled>Sifarişi rəsmiləşdir</button>
            )}
          </aside>
        </div>
      ) : (
        <div className={ui.empty}>
          <p>Səbət hələ boşdur.</p>
          <Link href="/restoranlar" className={ui.btn}>Restoranlara bax</Link>
          <Link href="/marketplace" className={ui.ghost}>Mağazalara bax</Link>
        </div>
      )}
      <BasketTips />
    </main>
  );
}
