"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { markPaid, payAtDoor, useCart } from "@/lib/cartStore";
import { money } from "@/lib/format";
import { DEMO } from "@/lib/heroes";
import { unpaid } from "@/lib/order";
import { doneUrl, doorPays } from "@/lib/payment";
import CardForm from "./CardForm";
import { LoginGate } from "./Login";
import OrderLines from "./OrderLines";
import { Sums } from "./VenueBasket";
import css from "./Checkout.module.css";
import ui from "./ui.module.css";

/** Bankın ödəniş səhifəsinin yerini tutan nümunə: yalnız test kartı keçir (CardForm.tsx) */
export default function CardPayment({ no }: { no: string }) {
  const router = useRouter();
  const { ready, user, orders } = useCart();
  const [done, setDone] = useState(false);
  const due = orders.find((o) => o.no === no && unpaid(o));

  if (!ready || done) return <main className="v-page"><h1>Kartla ödəniş</h1></main>;
  if (!user) return <main className="v-page"><h1>Kartla ödəniş</h1><LoginGate text="Ödəniş üçün hesabınıza daxil olun." /></main>;
  if (!DEMO || !due)
    return (
      <main className="v-page">
        <h1>Kartla ödəniş</h1>
        <div className={ui.empty}><p>Ödəniləcək sifariş yoxdur.</p><Link href="/sifarisler" className={ui.btn}>Sifarişlərim</Link></div>
      </main>
    );

  const finish = (save: () => void) => {
    setDone(true);
    save();
    router.replace(doneUrl(no));
  };

  return (
    <main className="v-page">
      <h1>Kartla ödəniş</h1>
      <div className={css.cols}>
        <section className={`${ui.panel} ${css.form}`}>
          <h2>Kart məlumatları</h2>
          <CardForm sum={money(due.totals.total)} onPaid={() => finish(() => markPaid(no))} />
        </section>
        <aside className={`${ui.panel} ${css.summary}`} aria-label="Ödənişin hesabı">
          <h2>Sifariş {no}</h2>
          <OrderLines lines={due.lines} />
          <Sums totals={due.totals} coupon={due.coupon} pickup={!!due.pickup} />
          {doorPays(!!due.pickup).map((pay) => <button key={pay} type="button" className={`${ui.ghost} ${css.door}`} onClick={() => finish(() => payAtDoor(no, pay))}>{pay} ödə</button>)}
        </aside>
      </div>
    </main>
  );
}
