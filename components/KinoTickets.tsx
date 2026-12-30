"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { money } from "@/lib/format";
import { useTickets, type Ticket } from "@/lib/kinoStore";
import { dateName, dayName, pic, showOf, spotsOf } from "@/lib/kinozio";
import { useNow } from "@/lib/useNow";
import { LoginGate } from "./Login";
import css from "./Kinozio.module.css";
import ui from "./ui.module.css";

function Card({ ticket: t, now, fresh }: { ticket: Ticket; now: number; fresh: boolean }) {
  const show = showOf(t.show)!, names = spotsOf(show.place).filter((s) => t.spots.includes(s.id)).map((s) => s.name);
  const [qr, setQr] = useState("");
  useEffect(() => {
    let dead = false;
    import("uqr").then(({ renderSVG }) => { if (!dead) setQr(`data:image/svg+xml,${encodeURIComponent(renderSVG(t.no, { border: 2 }))}`); });
    return () => { dead = true; };
  }, [t.no]);
  // Film bitəndən sonra bilet solur
  const past = now > show.at + show.film.minutes * 60e3;
  return (
    <li className={css.ticket} data-past={past || undefined} data-fresh={fresh || undefined}>
      <div className={css.scene}>
        <img src={pic(show.film.id, "fon")} alt="" />
        <div className={css.copy}>
          <h2>{show.film.title}</h2>
          <p><b>{dayName(show.day, now)}, {dateName(show.day)}, {show.time}</b></p>
          <p>{show.place.name}, {show.place.address}</p>
          <p>{names.join("; ")}</p>
          <p>{t.people} nəfər, {money(t.sum)}{past && ". Seans bitib"}</p>
        </div>
      </div>
      <div className={css.stub}>
        {qr && <img src={qr} alt={`Biletin QR kodu, nömrə ${t.no}`} width={132} height={132} />}
        <b>{t.no}</b>
      </div>
    </li>
  );
}

export default function KinoTickets({ fresh }: { fresh: string }) {
  const { ready, user, tickets } = useTickets();
  const now = useNow();
  if (!ready || !now) return <div className={css.wait} />;
  if (!user) return <LoginGate text="Biletlərinizi görmək üçün hesabınıza daxil olun." />;
  if (!tickets.length) return <div className={ui.empty}><p>Hələ biletiniz yoxdur.</p><Link className={ui.btn} href="/kinozio">Filmlərə bax</Link></div>;
  return (
    <>
      {tickets.some((t) => t.no === fresh) && <p className={css.done} role="status"><b>Biletiniz hazırdır.</b> Girişdə QR kodu və ya nömrəni göstərin.</p>}
      <ul className={css.tickets}>{tickets.map((t) => <Card key={t.no} ticket={t} now={now} fresh={t.no === fresh} />)}</ul>
    </>
  );
}
