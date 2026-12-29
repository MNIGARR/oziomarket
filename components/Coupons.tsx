"use client";

import Link from "next/link";
import { useEffect } from "react";
import { pickCoupon } from "@/lib/cartStore";
import { money } from "@/lib/format";
import type { Coupon } from "@/lib/order";
import { useStrip } from "@/lib/useStrip";
import Icon from "./Icon";
import { useBasket } from "./VenueBasket";
import css from "./Coupons.module.css";
import ui from "./ui.module.css";

/** Kuponun sol tərəfindəki böyük yazı */
const valueOf = (c: Coupon) => (c.percent ? `${c.percent}%` : c.amount ? money(c.amount) : "Pulsuz");

const Value = ({ coupon: c }: { coupon: Coupon }) => <p className={css.value}><b>{valueOf(c)}</b>{c.freeDelivery ? "çatdırılma" : "endirim"}</p>;

/** Səbətdə məhsulların üstündəki yana sürüşən kuponlar. Artıq keçməyən kupon burada görünmür. */
export function CouponStrip({ offers, picked }: Pick<ReturnType<typeof useBasket>, "offers" | "picked">) {
  const { strip, at, measure, move } = useStrip<HTMLUListElement>();
  // Əvvəl seçilmiş kupon səbət açılanda görünən yerdə olsun
  useEffect(() => {
    const el = strip.current!;
    const on = el.querySelector<HTMLElement>("[data-on]");
    if (on) el.scrollLeft += on.getBoundingClientRect().left - el.getBoundingClientRect().left;
  }, []);
  return (
    <section aria-labelledby="kuponlar-basliq">
      <header>
        <h2 id="kuponlar-basliq">Kuponlar</h2>
        <div className={css.tools}>
          <Link href="/kuponlar" className={ui.link} aria-label="Kuponlar: hamısına bax">Hamısına bax</Link>
          {!(at.start && at.end) && (
            <div className="rail-arrows">
              <button type="button" onClick={() => move(-1)} disabled={at.start} aria-label="Kuponlar: geri"><Icon name="arrow" /></button>
              <button type="button" onClick={() => move(1)} disabled={at.end} aria-label="Kuponlar: irəli"><Icon name="arrow" /></button>
            </div>
          )}
        </div>
      </header>
      <ul className={css.strip} ref={strip} onScroll={measure}>
        {offers.filter((o) => !o.dead || o.coupon === picked).map(({ coupon: c, best, problem }) => {
          const on = picked === c;
          return (
            <li key={c.code} data-on={on || undefined}>
              <Value coupon={c} />
              <div>
                <h3>{c.name}</h3>
                <p data-good={best ? "" : undefined}>{best ? `${money(best.saved)} qənaət (${best.part.venue.name})` : problem ?? `Minimum məbləğ ${money(c.min)}`}</p>
                <button type="button" onClick={() => pickCoupon(on ? "" : c.code)} aria-label={on ? `${c.code} tətbiq olunub: kuponu çıxar` : `${c.code}: tətbiq et`}>{on ? "Kuponu çıxar" : "Tətbiq et"}</button>
              </div>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

/** Bütün kuponlar, bu səbətdə nə verdiyi və keçmirsə səbəbi */
export default function Coupons() {
  const { ready, parts, picked, offers } = useBasket();
  return (
    <main className="v-page">
      <h1>Kuponlarım</h1>
      <p className={css.lead}>Bir sifarişdə bir kupon işləyir.</p>
      {ready && (
        <>
          <ul className={css.list}>
            {[...offers].sort((a, b) => Number(a.dead) - Number(b.dead)).map(({ coupon: c, dead, best, problem }) => {
              const on = picked === c;
              return (
                <li key={c.code} data-on={on || undefined} data-dead={dead || undefined}>
                  <Value coupon={c} />
                  <div className={css.text}>
                    <h2>{c.name}</h2>
                    <p>Kod: <b>{c.code}</b>. Minimum məbləğ {money(c.min)}.</p>
                    <p className={css.state} data-good={best ? "" : undefined}>
                      {dead ? "İlk sifarişinizi artıq vermisiniz, bu kupon keçmir."
                        : best ? <><Icon name="check" />Bu səbətdə {money(best.saved)} qənaət ({best.part.venue.name})</>
                        : problem ?? "Səbətdə uyğun məhsul olanda işləyəcək."}
                    </p>
                  </div>
                  {on ? (
                    <button type="button" className={ui.ghost} onClick={() => pickCoupon("")} aria-label={`${c.code}: kuponu çıxar`}>Kuponu çıxar</button>
                  ) : !dead && (
                    <button type="button" className={ui.btn} onClick={() => pickCoupon(c.code)} aria-label={`${c.code}: tətbiq et`}>Tətbiq et</button>
                  )}
                </li>
              );
            })}
          </ul>
          <div className={css.next}>
            <p role="status">{picked && `${picked.code} kuponu seçilib.`}</p>
            {parts.length ? <Link href="/sebet" className={ui.btn}>Səbətə keç</Link> : (
              <>
                <Link href="/restoranlar" className={ui.ghost}>Restoranlara bax</Link>
                <Link href="/marketplace" className={ui.ghost}>Mağazalara bax</Link>
              </>
            )}
          </div>
        </>
      )}
    </main>
  );
}
