"use client";

import Link from "next/link";
import { useEffect, useRef, useState, type CSSProperties, type FormEvent } from "react";
import { useAccount } from "@/lib/accountStore";
import { bouquetText } from "@/lib/bouquet";
import { money } from "@/lib/format";
import { burst, calm, iconPiece, imagePiece } from "@/lib/fx";
import { designOf, shopsOf, type Gift } from "@/lib/gifts";
import { isMine } from "@/lib/giftStore";
import { bonusFor } from "@/lib/lomiozio";
import { addBonus } from "@/lib/lomiozioStore";
import DeliveryFields, { useDelivery } from "./DeliveryFields";
import GiftPicture from "./GiftPicture";
import { CardFront, CardInside } from "./Postcard";
import css from "./GiftView.module.css";
import ui from "./ui.module.css";

const post = (id: string, body: object) => fetch(`/api/hediyye/${id}`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });

/** Göndərən ünvanı bilməyib: haraya və nə vaxt, alan şəxs özü yazır */
function Where({ gift, busy, onSend }: { gift: Gift; busy: boolean; onSend: (to: object) => void }) {
  const { user } = useAccount();
  const d = useDelivery(shopsOf(gift.present), { name: user?.name, phone: user?.phone });
  const send = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const bad = d.check();
    if (bad) return e.currentTarget.querySelector<HTMLElement>(`[data-part="${bad}"] input:enabled`)?.focus();
    onSend(d.value);
  };
  return (
    <form className={css.where} onSubmit={send} noValidate>
      <h3>Haraya çatdıraq?</h3>
      <DeliveryFields d={d} mine />
      <button type="submit" className={ui.btn} disabled={busy}>Hədiyyəni qəbul et</button>
    </form>
  );
}

/**
 * Linki açanın gördüyü: bağlı zərf → açıqca, məktub və yanında hədiyyə.
 * arrives: çatdırılma vaxtı. Varsa, ünvanı göndərən yazıb və alan şəxsdən heç nə soruşulmur.
 * scanned: bonus kartın QR kodu oxudulub (?al), zərfsiz açılır və bonus dərhal balansa yazılır.
 */
export default function GiftView({ gift, taken: before, arrives, scanned }: { gift: Gift; taken: boolean; arrives?: string; scanned: boolean }) {
  const { card, present } = gift;
  const design = designOf(card.design);
  const [stage, setStage] = useState<"bagli" | "acilir" | "aciq">(scanned ? "aciq" : "bagli");
  const [taken, setTaken] = useState<"" | "indi" | "evvel">(before ? "evvel" : "");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [mine, setMine] = useState(false);
  const [qr, setQr] = useState("");
  const auto = useRef(false);
  const envelope = useRef<HTMLButtonElement>(null);
  const cards = useRef<HTMLDivElement>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => { setMine(isMine(gift.id)); return () => clearTimeout(timer.current); }, [gift.id]);
  useEffect(() => {
    if (present.kind === "bonus") import("uqr").then(({ renderSVG }) => setQr(renderSVG(`${location.origin}/hediyye/${gift.id}?al`, { border: 2 })), () => {});
  }, [present.kind, gift.id]);

  useEffect(() => {
    if (stage !== "aciq" || !cards.current) return;
    cards.current.focus({ preventScroll: true });
    const pieces = design.art.length ? [...new Set(design.art.map(([src]) => src))].map((src) => imagePiece(`/hediyye/gul/${src}.webp`)) : [iconPiece("naxis")];
    pieces.slice(0, 3).forEach((piece, i) => burst(cards.current!, piece, { count: 12, size: 44, reach: 240 + i * 70, fill: design.accent }));
    burst(cards.current, iconPiece("heartfill"), { count: 14, size: 24, reach: 320 });
  }, [stage, design]);

  const open = () => {
    if (stage !== "bagli") return;
    // Göndərən özü baxanda "açılıb" yazılmır
    if (!mine) post(gift.id, { is: "ac" }).catch(() => {});
    setStage(calm() ? "aciq" : "acilir");
    if (!calm()) timer.current = setTimeout(() => setStage("aciq"), 2300);
  };
  const take = async (to?: object) => {
    setBusy(true);
    setError("");
    try {
      const res = await post(gift.id, { is: "al", to });
      if (res.status === 409) setTaken("evvel");
      else if (!res.ok) throw new Error(String(res.status));
      else {
        if (present.kind === "bonus") addBonus(bonusFor(present.amount));
        setTaken("indi");
      }
    } catch {
      setError("Alınmadı. İnterneti yoxlayıb yenidən cəhd edin.");
    }
    setBusy(false);
  };
  useEffect(() => {
    if (!scanned || before || auto.current) return;
    auto.current = true;
    take();
  });

  const what = present.kind === "buket" ? "Gül buketi" : present.kind === "bonus" ? `${money(present.amount)} bonus` : gift.goods.length > 1 ? "Hədiyyələriniz" : "Hədiyyəniz";
  return (
    <main className={css.page} data-no-header style={{ "--paper": design.paper, "--accent": design.accent } as CSSProperties}>
      {stage !== "aciq" ? (
        <div className={css.wait}>
          <h1 data-gone={stage === "acilir" || undefined}>{card.to}, sizə hədiyyə var!</h1>
          <button ref={envelope} type="button" className={css.envelope} data-open={stage === "acilir" || undefined} onClick={open} aria-label="Zərfi aç">
            <span className={css.back} />
            <span className={css.letter}><CardFront card={card} /></span>
            <span className={css.pocket}><span className={css.name}><small>Kimə</small>{card.to}</span></span>
            <span className={css.flap} />
            <span className={css.seal}><svg aria-hidden="true"><use href="/icons.svg#logo-o" /></svg></span>
          </button>
          <p className={css.tap}>{stage === "bagli" ? "Zərfə toxunun" : ""}</p>
        </div>
      ) : (
        <>
          <h1 className="sr">{card.from} sizə açıqca göndərib</h1>
          <div ref={cards} tabIndex={-1} className={css.cards} data-scanned={scanned || undefined}>
            <div className={css.sheet}><CardFront card={card} /></div>
            <div className={css.sheet}><CardInside card={card} /></div>
            <section className={`${ui.panel} ${css.gift}`}>
              <div className={css.picture} data-kind={present.kind}><GiftPicture present={present} goods={gift.goods} to={card.to} qr={qr} /></div>
              <h2>{what}</h2>
              <p>{present.kind === "buket" ? `${bouquetText(present.flowers)}.` : present.kind === "bonus" ? (taken ? "Bonusu istənilən mağaza və restoranda sifarişinizə xərcləyə bilərsiniz." : "Kartdakı QR kodu telefonunuzla oxudun, bonus ozio balansınıza əlavə olunsun.") : `${gift.goods.map((g) => g.name).join(", ")}.`}</p>
              {mine && !taken && !arrives && <p className={css.note}>Bu hədiyyəni siz göndərmisiniz. Burada qəbul etsəniz, alan şəxs onu götürə bilməyəcək.</p>}
              {arrives ? (
                <p className={css.note}><b>Çatdırılma: {arrives}</b>Ünvanı göndərən şəxs yazıb, sizin heç nə etməyiniz lazım deyil.</p>
              ) : taken === "indi" ? (
                <div className={css.note} role="status">{present.kind === "bonus" ? <><b>{money(present.amount)} bonus balansınıza əlavə olundu.</b> Səbətdə “Bonusdan istifadə et” seçimini işarələyin.</> : <><b>Hədiyyə qəbul edildi.</b> Seçdiyiniz vaxtda çatdırılacaq.</>}</div>
              ) : taken ? (
                <p className={css.note} role="status">Bu hədiyyə artıq qəbul edilib.</p>
              ) : present.kind === "bonus" && (
                <button type="button" className={ui.btn} disabled={busy} onClick={() => take()}>Bonusu balansıma əlavə et</button>
              )}
              {present.kind === "bonus" && error && <p className={ui.error} role="alert">{error}</p>}
            </section>
          </div>
          {present.kind !== "bonus" && !arrives && !taken && (
            <section className={`${ui.panel} ${css.send}`}>
              <Where gift={gift} busy={busy} onSend={take} />
              {error && <p className={ui.error} role="alert">{error}</p>}
            </section>
          )}
          <p className={css.links}>{taken && present.kind === "bonus" && <Link className={ui.link} href="/marketplace">Mağazalara bax</Link>}<Link className={ui.link} href="/hediyye">Mən də hədiyyə göndərim</Link></p>
        </>
      )}
    </main>
  );
}
