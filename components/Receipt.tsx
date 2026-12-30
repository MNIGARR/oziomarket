"use client";

import { useEffect, useRef, useState } from "react";
import { money } from "@/lib/format";
import type { Order } from "@/lib/order";
import Dialog from "./Dialog";
import Icon from "./Icon";
import css from "./Receipt.module.css";
import ui from "./ui.module.css";

function Receipt({ order }: { order: Order }) {
  const paper = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const [state, setState] = useState<"wait" | "ready" | "saving">("wait");
  const [error, setError] = useState("");

  // Sifarişin statusu pəncərə açıq ikən dəyişsə, çek də yenilənir
  useEffect(() => {
    let dead = false;
    import("@/lib/receipt").then((m) => m.drawReceipt(order)).then(
      (made) => {
        if (dead) return;
        made.setAttribute("role", "img");
        made.setAttribute("aria-label", `${order.no} nömrəli sifarişin çeki, cəmi ${money(order.totals.total)}`);
        canvas.current = made;
        paper.current!.replaceChildren(made);
        setState("ready");
      },
      () => { if (!dead) setError("Çek açılmadı. Səhifəni yeniləyib yenidən yoxlayın."); },
    );
    return () => { dead = true; };
  }, [order]);

  const save = async () => {
    setState("saving");
    setError("");
    try {
      const { receiptPdf } = await import("@/lib/receipt");
      const url = URL.createObjectURL(await receiptPdf(canvas.current!, `Çek ${order.no}`));
      const link = document.createElement("a");
      link.href = url;
      link.download = `ozio-cek-${order.no}.pdf`;
      link.click();
      setTimeout(() => URL.revokeObjectURL(url), 60e3);
    } catch {
      setError("PDF hazırlanmadı. Yenidən yoxlayın.");
    }
    setState("ready");
  };

  return (
    <div className={css.box}>
      <h2>Çek</h2>
      <div className={css.printer} data-ready={state !== "wait" || undefined}>
        <div className={css.roll}><div ref={paper} className={css.paper} /></div>
      </div>
      <div className={css.save}>
        {error && <p className={ui.error} role="alert">{error}</p>}
        <button type="button" className={ui.btn} disabled={state !== "ready"} onClick={save}><Icon name="document" />{state === "saving" ? "Hazırlanır…" : "PDF yüklə"}</button>
      </div>
    </div>
  );
}

/** "Çek" düyməsi: çeki pəncərədə açır, oradan PDF kimi yüklənir */
export default function ReceiptButton({ order }: { order: Order }) {
  const [open, setOpen] = useState(false);
  // Onlayn ödəniş tamamlanmayıbsa, çek hələ yoxdur
  if (order.paid === "gozleyir") return null;
  return (
    <>
      <button type="button" className={ui.ghost} onClick={() => setOpen(true)} aria-label={`${order.no}: çekə bax`}><Icon name="document" />Çek</button>
      {open && <Dialog title={`Çek ${order.no}`} onClose={() => setOpen(false)}><Receipt order={order} /></Dialog>}
    </>
  );
}
