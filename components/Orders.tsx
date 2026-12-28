"use client";

import Link from "next/link";
import { useState } from "react";
import { repeatOrder, setStatus, useCart } from "@/lib/cartStore";
import { supportPhone } from "@/lib/data";
import { money } from "@/lib/format";
import { DEMO } from "@/lib/heroes";
import { dateText, detailOf, stateText, statusText, steps, sumOf, unpaid, type Order } from "@/lib/order";
import { payUrl } from "@/lib/payment";
import { cover, venueOf, type Kind } from "@/lib/venues";
import { ChestBar } from "./Heroes";
import Icon from "./Icon";
import { Sums } from "./VenueBasket";
import css from "./Orders.module.css";
import ui from "./ui.module.css";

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
function Progress({ order: { no, status }, kind }: { order: Order; kind: Kind }) {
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
          <p><b>Nümunə rejimi.</b> Sifariş məkana göndərilmir, yalnız bu brauzerdə saxlanır.</p>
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
        {wait ? <Link href={payUrl([order.no])} className={ui.btn}>Ödənişi tamamla <span>{money(order.totals.total)}</span></Link> : <Repeat order={order} />}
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
  o.paid === "odenilib" ? (o.status === "legv" ? "Məbləğ kartınıza qaytarılır" : "Ödənilib") : o.status === "legv" ? "Ödənilməyib" : "Ödəniş gözlənilir";

export function OrderView({ no }: { no: string }) {
  const { ready, orders } = useCart();
  const o = orders.find((x) => x.no === no);
  const venue = o && venueOf(o.venue);

  if (!ready) return <main className="v-page" />;
  if (!o || !venue)
    return (
      <main className="v-page">
        <h1>Sifariş tapılmadı</h1>
        <div className={ui.empty}><p>{no} nömrəli sifariş bu brauzerdə yoxdur.</p><Link href="/sifarisler" className={ui.btn}>Sifarişlərim</Link></div>
      </main>
    );

  return (
    <main className="v-page">
      <Link className="m-back" href="/sifarisler"><Icon name="arrow" />Bütün sifarişlər</Link>
      <h1>{stateText(o, venue.kind)}</h1>
      <p className={css.sub}>{o.no}, {venue.name}. {dateText(o.at)}</p>

      {unpaid(o) ? <p className={css.made}>Sifariş ödənişdən sonra qəbul ediləcək.</p> : <Progress order={o} kind={venue.kind} />}
      {o.status !== "legv" && !unpaid(o) && <ChestBar />}
      <div className={css.cols}>
        <section className={ui.panel}>
          <h2>Məhsullar</h2>
          <ul className={css.lines}>{o.lines.map((l) => <li key={l.key}><span>{l.qty} × {l.item.name}{l.choices.length > 0 && <small>{detailOf(l)}</small>}</span><b>{money(sumOf(l))}</b></li>)}</ul>
          <Sums totals={o.totals} coupon={o.coupon} />
        </section>
        <section className={ui.panel}>
          <h2>Çatdırılma</h2>
          <dl className={css.facts}>
            <div><dt>Ünvan</dt><dd>{o.address}{o.courierNote && <small>{o.courierNote}</small>}</dd></div>
            <div><dt>Vaxt</dt><dd>{o.when}</dd></div>
            <div><dt>Alıcı</dt><dd>{o.name}, {o.phone}</dd></div>
            <div><dt>Ödəniş</dt><dd>{o.pay}{o.paid && <small>{payNote(o)}</small>}</dd></div>
            <div><dt>Məhsul olmasa</dt><dd>{o.missing}</dd></div>
            {o.note && <div><dt>Qeyd</dt><dd>{o.note}</dd></div>}
          </dl>
        </section>
      </div>
      <Actions order={o} />
    </main>
  );
}

/** fresh: indicə verilən sifarişlərin nömrələri */
export function OrderList({ fresh = [] }: { fresh?: string[] }) {
  const { ready, orders } = useCart();
  const made = orders.filter((o) => fresh.includes(o.no) && !unpaid(o) && o.status !== "legv");
  return (
    <main className="v-page">
      <h1>Sifarişlərim</h1>
      {made.length > 0 && <p className={css.made} role="status"><b>{made.length} sifariş qəbul edildi.</b> Hər məkan öz kuryeri ilə çatdırır.</p>}
      {ready && <ChestBar />}
      {!ready ? null : orders.length ? (
        <ul className={css.orders}>
          {orders.map((o) => {
            const v = venueOf(o.venue)!;
            return (
              <li key={o.no}>
                <img src={cover(v)} alt="" width={640} height={360} />
                <div>
                  <h2><Link href={`/sifaris/${o.no}`}>{v.name}</Link></h2>
                  <p>{o.no}, {dateText(o.at)}</p>
                  <p>{o.lines.map((l) => `${l.qty} × ${l.item.name}`).join(", ")}</p>
                </div>
                <p className={css.state}><b>{money(o.totals.total)}</b><span data-status={o.status}>{stateText(o, v.kind)}</span></p>
                {unpaid(o) ? <Link href={payUrl([o.no])} className={ui.btn}>Ödənişi tamamla</Link> : <Repeat order={o} />}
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
