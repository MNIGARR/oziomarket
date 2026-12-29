"use client";

import { useRouter } from "next/navigation";
import { markAsked } from "@/lib/courierStore";
import Dialog from "./Dialog";
import css from "./Courier.module.css";
import ui from "./ui.module.css";

/** Girişdən sonra kuryerlik təklifi. Hər hesaba bir dəfə göstərilir, sonra "Kuryer ol" hesab menyusunda qalır. */
export default function CourierOffer({ name, onClose }: { name: string; onClose: () => void }) {
  const router = useRouter();
  const leave = () => { markAsked(); onClose(); };
  return (
    <Dialog title="Kuryer olmaq istəyirsiniz?" onClose={leave}>
      <img className={css.offerPic} src="/oyun/kadr.webp" alt="" width={1280} height={560} />
      <div className={css.offer}>
        <p>Xoş gəldiniz, {name}!</p>
        <h2>Kuryer olmaq istəyirsiniz?</h2>
        <p>Boş vaxtınızda sifariş çatdırın və qazanın. Nə vaxt işləyəcəyinizi özünüz seçirsiniz.</p>
        <div>
          <button type="button" className={ui.btn} onClick={() => { leave(); router.push("/kuryer"); }}>Ətraflı bax</button>
          <button type="button" className={ui.ghost} onClick={leave}>İndi yox</button>
        </div>
      </div>
    </Dialog>
  );
}
