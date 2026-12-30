"use client";

import Link from "next/link";
import { useState } from "react";
import { repeatOrder, setStatus, useCart } from "@/lib/cartStore";
import { LASTS, isLive, minutesLeft } from "@/lib/courier";
import { supportPhone } from "@/lib/data";
import { money } from "@/lib/format";
import { DEMO } from "@/lib/heroes";
import { dateText, kindOf, namesOf, stateText, statusText, steps, unpaid, venuesOf, whenText, type Order } from "@/lib/order";
import { payUrl } from "@/lib/payment";
import { useDemoRun } from "@/lib/useDemoRun";
import { cover } from "@/lib/venues";
import { HeroBar } from "./Heroes";
import Icon from "./Icon";
import { LoginGate } from "./Login";
import { CourierMap } from "./Maps";
import OrderLines from "./OrderLines";
import RideInvite from "./RideInvite";
import { Sums } from "./VenueBasket";
import css from "./Orders.module.css";
import ui from "./ui.module.css";

/** Canlı sifarişin bir cümlə ilə halı */
const trackText = (o: Order, now: number) =>
  ({
    qebul: o.asap ? o.venues.length > 1 ? "Sifarişiniz qəbul edildi" : `${namesOf(o)} sifarişinizi qəbul etdi` : `Çatdırılma vaxtı: ${whenText(o)}`,
    hazirlanir: "Kuryer tezliklə yola çıxacaq",
    yolda: `Kuryer təxminən ${minutesLeft(o, now)} dəqiqəyə çatacaq`,
  })[o.status as keyof typeof LASTS];

/** Xəritə və kuryerin nə vaxt çatacağı */
function Track({ order: o, now }: { order: Order; now: number }) {
  return (
    <section className={css.track}>
      <CourierMap order={o} now={now}><h2 aria-live="polite">{trackText(o, now)}</h2></CourierMap>
      {!o.to && <p>Ünvanın xəritədə yeri seçilməyib, nöqtə təxminidir. Növbəti sifariş üçün ünvanı dəyişəndə yerini göstərin.</p>}
    </section>
  );
}

function Repeat({ order }: { order: Order }) {
  /** null: hələ basılmayıb, siyahı: artıq satılmayan məhsullar */
  const [gone, setGone] = useState<string[] | null>(null);
  const [busy, setBusy] = useState(false);
  const run = async () => {
    setBusy(true);
    setGone(await repeatOrder(order));
  };
  if (!gone) return <button type="button" className={ui.ghost} disabled={busy} onClick={run}>Sifarişi təkrarla</button>;
  return (
    <p className={css.repeat} role="status">
      {gone.length < order.lines.length && <Link href="/sebet" className={ui.btn}>Səbətə keç</Link>}
      {gone.length > 0 && <span>Hazırda satılmır: {gone.join(", ")}.</span>}
    </p>
  );
}

/** Mərhələlər və nümunə rejiminin izahı */
function Progress({ order }: { order: Order }) {
  const { no, status, asap } = order;
  const kind = kindOf(order);
  const at = status === "legv" ? -1 : steps.indexOf(status);
  const next = at < 0 ? undefined : steps[at + 1];
  return (
    <>
      {at >= 0 && (
        <ol className={`${ui.panel} ${css.steps}`}>
          {steps.map((s, i) => (
            <li key={s} data-done={i <= at || undefined} aria-current={i === at ? "step" : undefined}><i>{i <= at && <Icon name="check" />}</i>{statusText(s, kind)}</li>
          ))}
        </ol>
      )}
      {DEMO && (
        <div className={css.demo}>
          <p><b>Nümunə rejimi.</b> Sifariş məkana göndərilmir, yalnız bu brauzerdə saxlanır.{next && (asap || status === "yolda") && ` Mərhələlər özü dəyişir, kuryerin yolu ${LASTS.yolda} saniyəyə sürətləndirilib.`}</p>
          {next && <button type="button" className={ui.ghost} onClick={() => setStatus(no, next)}>Statusu dəyiş: {statusText(next, kind)}</button>}
        </div>
      )}
    </>
  );
}

function Actions({ order }: { order: Order }) {
  const [asking, setAsking] = useState(false);
  const wait = unpaid(order);
  const fresh = order.status === "qebul";
  return (
    <>
      <div className={css.actions}>
        {wait ? <Link href={payUrl(order.no)} className={ui.btn}>Ödənişi tamamla <span>{money(order.totals.total)}</span></Link> : <Repeat order={order} />}
        <a className={ui.ghost} href={`tel:${supportPhone.replace(/ /g, "")}`}>Dəstəyə zəng et</a>
        {fresh && !asking && <button type="button" className={ui.link} onClick={() => setAsking(true)}>Sifarişi ləğv et</button>}
      </div>
      {fresh && asking && (
        <div className={css.actions} role="alert">
          <b>{order.no} ləğv edilsin?{order.paid === "odenilib" && ` ${money(order.totals.total)} kartınıza qaytarılacaq.`}</b>
          <button type="button" className={ui.btn} onClick={() => setStatus(order.no, "legv")}>Bəli, ləğv et</button>
          <button type="button" className={ui.ghost} onClick={() => setAsking(false)}>Xeyr, qalsın</button>
        </div>
      )}
    </>
  );
}

const payNote = (o: Order) =>
  o.paid === "odenilib" ? (o.status === "legv" ? "Məbləğ kartınıza qaytarılacaq" : "Ödənilib") : o.status === "legv" ? "Ödənilməyib" : "Ödəniş gözlənilir";

export function OrderView({ no }: { no: string }) {
  const { ready, user, orders } = useCart();
  const o = orders.find((x) => x.no === no);
  const now = useDemoRun(o ? [o] : []);
  const [playing, setPlaying] = useState(false);

  if (!ready) return <main className="v-page" />;
  if (!user) return <main className="v-page"><h1>Sifariş {no}</h1><LoginGate text="Sifarişə baxmaq üçün hesabınıza daxil olun." /></main>;
  if (!o)
    return (
      <main className="v-page">
        <h1>Sifariş tapılmadı</h1>
        <div className={ui.empty}><p>{no} nömrəli sifariş hesabınızda yoxdur.</p><Link href="/sifarisler" className={ui.btn}>Sifarişlərim</Link></div>
      </main>
    );

  return (
    <main className="v-page">
      <Link className="m-back" href="/sifarisler"><Icon name="arrow" />Bütün sifarişlər</Link>
      <h1>{stateText(o)}</h1>
      <p className={css.sub}>{o.no}, {namesOf(o)}. {dateText(o.at)}</p>

      {unpaid(o) ? <p className={css.made}>Sifariş ödənişdən sonra qəbul ediləcək.</p> : <Progress order={o} />}
      <div className={css.cols}>
        <section className={ui.panel}>
          <h2>Məhsullar</h2>
          <OrderLines lines={o.lines} className={css.lines} />
          <Sums totals={o.totals} coupon={o.coupon} />
        </section>
        <section className={ui.panel}>
          <h2>Çatdırılma</h2>
          <dl className={css.facts}>
            <div><dt>Ünvan</dt><dd>{o.address}{o.courierNote && <small>{o.courierNote}</small>}</dd></div>
            <div><dt>Vaxt</dt><dd>{whenText(o)}</dd></div>
            <div><dt>Alıcı</dt><dd>{o.name}, {o.phone}</dd></div>
            <div><dt>Ödəniş</dt><dd>{o.pay}{o.paid && <small>{payNote(o)}</small>}</dd></div>
            {o.missing && <div><dt>Məhsul olmasa</dt><dd>{o.missing}</dd></div>}
            {o.note && <div><dt>Qeyd</dt><dd>{o.note}</dd></div>}
          </dl>
        </section>
      </div>
      <Actions order={o} />
      {o.status !== "legv" && !unpaid(o) && <HeroBar />}
      {(isLive(o) || playing) && <RideInvite open={playing} onOpen={setPlaying} status={isLive(o) ? trackText(o, now) : stateText(o)} arrived={o.status === "catdirildi"} />}
      {DEMO && isLive(o) && <Track order={o} now={now} />}
    </main>
  );
}

/** Məkanların şəkilləri: birincisi öndədir, qalanları arxasından görünür */
function Pics({ order }: { order: Order }) {
  const all = venuesOf(order);
  const shown = all.slice(0, 3);
  const more = all.length - shown.length;
  return (
    <div className={css.pics} data-count={shown.length}>
      {shown.map((v) => <img key={v.id} src={cover(v)} alt="" width={640} height={360} />)}
      {more > 0 && <span aria-hidden="true">+{more}</span>}
    </div>
  );
}

/** fresh: indicə verilən sifarişin nömrəsi */
export function OrderList({ fresh }: { fresh: string }) {
  const { ready, user, orders } = useCart();
  useDemoRun(orders);
  const made = orders.find((o) => o.no === fresh && !unpaid(o) && o.status !== "legv");
  return (
    <main className="v-page">
      <h1>Sifarişlərim</h1>
      {made && <p className={css.made} role="status"><b>{made.no} nömrəli sifarişiniz qəbul edildi.</b> Çatdırılma: {whenText(made)}.</p>}
      {!ready ? null : !user ? <LoginGate text="Sifarişlərinizi görmək üçün hesabınıza daxil olun." /> : orders.length ? (
        <ul className={css.orders}>
          {orders.map((o) => {
            const name = namesOf(o);
            return (
              <li key={o.no}>
                <Pics order={o} />
                <div>
                  <h2><Link href={`/sifaris/${o.no}`}>{name}</Link></h2>
                  <p>{o.no}, {dateText(o.at)}</p>
                  <p>{o.lines.map((l) => `${l.qty} × ${l.item.name}`).join(", ")}</p>
                </div>
                <p className={css.state}><b>{money(o.totals.total)}</b><span data-status={o.status}>{stateText(o)}</span></p>
                {unpaid(o) ? <Link href={payUrl(o.no)} className={ui.btn}>Ödənişi tamamla</Link> : DEMO && isLive(o) ? <Link href={`/sifaris/${o.no}`} className={ui.btn} aria-label={`${name}: sifarişi izlə`}>Sifarişi izlə</Link> : <Repeat order={o} />}
              </li>
            );
          })}
        </ul>
      ) : (
        <div className={ui.empty}>
          <p>Hələ sifariş verməmisiniz.</p>
          <Link href="/restoranlar" className={ui.btn}>Restoranlara bax</Link>
          <Link href="/marketplace" className={ui.ghost}>Mağazalara bax</Link>
        </div>
      )}
    </main>
  );
}
