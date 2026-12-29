"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { money } from "@/lib/format";
import type { GiftState } from "@/lib/gifts";
import { useSent } from "@/lib/giftStore";
import { dateText } from "@/lib/order";
import Icon from "./Icon";
import css from "./Gift.module.css";
import ui from "./ui.module.css";

const urlOf = (id: string) => `${location.origin}/hediyye/${id}`;

function Copy({ id, className }: { id: string; className: string }) {
  const [note, setNote] = useState("");
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(urlOf(id));
      setNote("Kopyalandı");
    } catch {
      setNote("Alınmadı, linki əllə seçin");
    }
    setTimeout(() => setNote(""), 2500);
  };
  return <button type="button" className={className} onClick={copy}><span role="status">{note || "Linki kopyala"}</span></button>;
}

/** Hədiyyə hazırdır: linki göndərmək qalır */
export default function GiftSent({ id, to, onAgain }: { id: string; to: string; onAgain: () => void }) {
  const url = urlOf(id);
  const text = `${to}, sizə hədiyyə var! Zərfi açın: ${url}`;
  const [qr, setQr] = useState("");
  useEffect(() => {
    import("uqr").then(({ renderSVG }) => setQr(renderSVG(url, { border: 2 })));
  }, [url]);
  return (
    <section className={`${ui.panel} ${css.done}`}>
      <div>
        <i><Icon name="check" /></i>
        <h2>Hədiyyəniz hazırdır!</h2>
        <p>Linki hədiyyəni alacaq şəxsə göndərin. Açanda zərf və məktubunuz görünəcək.</p>
        <input readOnly value={url} aria-label="Hədiyyənin linki" onFocus={(e) => e.target.select()} />
        <p className={css.buttons}>
          <a className={ui.btn} href={`https://wa.me/?text=${encodeURIComponent(text)}`} target="_blank" rel="noopener noreferrer">WhatsApp ilə göndər</a>
          <Copy id={id} className={ui.ghost} />
          {typeof navigator !== "undefined" && "share" in navigator && <button type="button" className={ui.ghost} onClick={() => navigator.share({ text: `${to}, sizə hədiyyə var!`, url }).catch(() => {})}>Paylaş</button>}
        </p>
        <p className={css.buttons}><Link className={ui.link} href={`/hediyye/${id}`}>Alan şəxsə necə görünəcəyinə bax</Link><button type="button" className={ui.link} onClick={onAgain}>Yeni hədiyyə hazırla</button></p>
      </div>
      {qr && <figure><div role="img" aria-label="Hədiyyənin QR kodu" dangerouslySetInnerHTML={{ __html: qr }} /><figcaption>QR kodu çap edib hədiyyənin üstünə də yapışdıra bilərsiniz.</figcaption></figure>}
    </section>
  );
}

/** Bu brauzerdən göndərilənlər və açılıb-açılmadığı */
export function SentList() {
  const { sent } = useSent();
  const [states, setStates] = useState<Record<string, GiftState>>({});
  const ids = sent.map((s) => s.id).join(",");
  useEffect(() => {
    if (!ids) return;
    let gone = false;
    fetch(`/api/hediyye?id=${ids}`).then((r) => (r.ok ? r.json() : [])).then((all: GiftState[]) => { if (!gone) setStates(Object.fromEntries(all.map((s) => [s.id, s]))); }, () => {});
    return () => { gone = true; };
  }, [ids]);
  if (!sent.length) return null;
  return (
    <section className={css.sent}>
      <h2>Göndərdiyiniz hədiyyələr</h2>
      <ul>
        {sent.map((s) => {
          const state = states[s.id];
          return (
            <li key={s.id} className={ui.panel}>
              <p><b>{s.to}</b>{s.what}<small>{dateText(s.at)}, {money(s.total)}</small></p>
              {state && <span data-on={state.opened || undefined}>{state.taken ? "Qəbul edilib" : state.opened ? "Məktub açılıb" : "Hələ açılmayıb"}</span>}
              <Copy id={s.id} className={ui.link} />
            </li>
          );
        })}
      </ul>
    </section>
  );
}
