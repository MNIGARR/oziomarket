"use client";

import dynamic from "next/dynamic";
import { useBest } from "@/lib/rideStore";
import css from "./RideGame.module.css";
import ui from "./ui.module.css";

/** Oyunun kodu yalnız düymə basılanda yüklənir */
const RideGame = dynamic(() => import("./RideGame"), { ssr: false });

type Props = { open: boolean; onOpen: (open: boolean) => void; status: string; arrived: boolean };

/** Sifariş yolda ikən oyuna dəvət. Sifariş çatdırılanda dəvət gedir, açıq oyun isə qalır. */
export default function RideInvite({ open, onOpen, status, arrived }: Props) {
  const best = useBest();
  return (
    <>
      {!arrived && (
        <section className={css.invite}>
          <img src="/oyun/kadr.webp" alt="" width={1280} height={560} />
          <h2>Gözləyərkən özünüz kuryer olun</h2>
          <p>Axşam Bakısında sifarişləri vaxtında çatdırın. {best > 0 && `Rekordunuz: ${best} xal.`}</p>
          <button type="button" className={ui.btn} onClick={() => onOpen(true)}>Oyna</button>
        </section>
      )}
      {open && <RideGame status={status} arrived={arrived} onClose={() => onOpen(false)} />}
    </>
  );
}
