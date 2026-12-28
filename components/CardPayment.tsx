"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { markPaid, payAtDoor, useCart } from "@/lib/cartStore";
import { money } from "@/lib/format";
import { DEMO } from "@/lib/heroes";
import { sumTotals, unpaid } from "@/lib/order";
import { doneUrl, doorPays } from "@/lib/payment";
import { venueOf } from "@/lib/venues";
import { LoginGate } from "./Login";
import css from "./Checkout.module.css";
import ui from "./ui.module.css";

/** Bankın ödəniş səhifəsinin yerini tutan nümunə. Kart məlumatı soruşmur. */
export default function CardPayment({ nos }: { nos: string[] }) {
  const router = useRouter();
  const { ready, user, orders } = useCart();
  const [failed, setFailed] = useState(false);
  const [done, setDone] = useState(false);
  const due = orders.filter((o) => nos.includes(o.no) && unpaid(o));

  if (!ready || done) return <main className="v-page"><h1>Kartla ödəniş</h1></main>;
  if (!user) return <main className="v-page"><h1>Kartla ödəniş</h1><LoginGate text="Ödəniş üçün hesabınıza daxil olun." /></main>;
  if (!DEMO || !due.length)
    return (
      <main className="v-page">
        <h1>Kartla ödəniş</h1>
        <div className={ui.empty}><p>Ödəniləcək sifariş yoxdur.</p><Link href="/sifarisler" className={ui.btn}>Sifarişlərim</Link></div>
      </main>
    );

  const mine = due.map((o) => o.no);
  const total = sumTotals(due.map((o) => o.totals)).total;
  const finish = (save: () => void) => {
    setDone(true);
    save();
    router.replace(doneUrl(mine));
  };

  return (
    <main className="v-page">
      <h1>Kartla ödəniş</h1>
      <section className={`${ui.panel} ${css.pay}`}>
        <h2>Ödəniləcək məbləğ</h2>
        <ul>
          {due.map((o) => <li key={o.no}><span>{venueOf(o.venue)?.name}, {o.no}</span><b>{money(o.totals.total)}</b></li>)}
          <li><span>Cəmi</span><b>{money(total)}</b></li>
        </ul>
        {failed && <p className={ui.error} role="alert">Ödəniş alınmadı, kartdan pul çıxılmadı. Yenidən cəhd edin və ya qapıda ödəyin.</p>}
        <button type="button" className={ui.btn} onClick={() => finish(() => markPaid(mine))}>{failed ? "Yenidən ödə" : "Ödə"} <span>{money(total)}</span></button>
        {doorPays.map((pay) => <button key={pay} type="button" className={ui.ghost} onClick={() => finish(() => payAtDoor(mine, pay))}>{pay} ödə</button>)}
        <div className={css.test}>
          <p><b>Nümunə rejimi.</b> Bank hələ qoşulmayıb, kartdan pul çıxılmır. “Ödə” uğurlu ödənişi göstərir.</p>
          <button type="button" className={ui.link} onClick={() => setFailed(true)}>Uğursuz ödənişi göstər</button>
        </div>
      </section>
    </main>
  );
}
