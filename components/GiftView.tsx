"use client";

import Link from "next/link";
import { useEffect, useRef, useState, type CSSProperties, type FormEvent } from "react";
import { useAccount } from "@/lib/accountStore";
import { bouquetText } from "@/lib/bouquet";
import { isOpen, money } from "@/lib/format";
import { burst, calm, iconPiece, imagePiece } from "@/lib/fx";
import { designOf, type Gift } from "@/lib/gifts";
import { isMine } from "@/lib/giftStore";
import { bonusFor } from "@/lib/lomiozio";
import { addBonus } from "@/lib/lomiozioStore";
import { phoneOf, slotsOf, timeOf } from "@/lib/order";
import { useNow } from "@/lib/useNow";
import { venueOf } from "@/lib/venues";
import { Field } from "./Form";
import GiftPicture from "./GiftPicture";
import { CardFront, CardInside } from "./Postcard";
import TimePicker from "./TimePicker";
import css from "./GiftView.module.css";
import ui from "./ui.module.css";

const post = (id: string, body: object) => fetch(`/api/hediyye/${id}`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });

/** Buket və məhsul üçün: haraya və nə vaxt */
function Where({ gift, busy, onSend }: { gift: Gift; busy: boolean; onSend: (to: object) => void }) {
  const now = useNow();
  const { user } = useAccount();
  const [name, setName] = useState<string | null>(null);
  const [phone, setPhone] = useState<string | null>(null);
  const [address, setAddress] = useState("");
  const [slot, setSlot] = useState("");
  const [errors, setErrors] = useState<Record<string, string>>({});
  if (!now) return null;

  const venues = [...new Set(gift.present.kind === "buket" ? ["gul"] : gift.goods.map((g) => g.id.split(".")[0]))].flatMap((id) => venueOf(id) ?? []);
  const open = venues.every((v) => isOpen(v, now)), minutes = timeOf(venues).join("–");
  const days = slotsOf(venues, now).map((d) => ({ day: d.day, slots: d.slots.map((s) => `${d.day}, ${s}`) }));
  const picking = days.some((d) => d.slots.includes(slot)) ? slot : "";
  const when = picking || (open ? `İndi, ${minutes} dəqiqəyə` : "");
  const theName = (name ?? user?.name ?? "").trim(), thePhone = phone ?? user?.phone ?? "";

  const send = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const bad: Record<string, string> = {};
    if (theName.length < 2) bad.ad = "Adınızı yazın.";
    if (!phoneOf(thePhone)) bad.telefon = "Nömrəni belə yazın: 050 123 45 67.";
    if (address.trim().length < 4) bad.unvan = "Küçəni, binanı və mənzili yazın.";
    if (!when) bad.vaxt = "Çatdırılma vaxtını seçin.";
    setErrors(bad);
    const first = Object.keys(bad)[0];
    if (first) return e.currentTarget.querySelector<HTMLElement>(`#hediyye-${first}, [data-part="${first}"] input:enabled`)?.focus();
    onSend({ name: theName, phone: thePhone, address: address.trim(), when });
  };
  return (
    <form className={css.where} onSubmit={send} noValidate>
      <h3>Haraya çatdıraq?</h3>
      <div className={ui.pair}>
        <Field id="hediyye-ad" label="Adınız" value={name ?? user?.name ?? ""} onChange={(e) => setName(e.target.value)} error={errors.ad} autoComplete="name" maxLength={60} />
        <Field id="hediyye-telefon" label="Telefon" type="tel" inputMode="tel" value={thePhone} onChange={(e) => setPhone(e.target.value)} error={errors.telefon} placeholder="050 123 45 67" autoComplete="tel" />
      </div>
      <Field id="hediyye-unvan" label="Ünvan" value={address} onChange={(e) => setAddress(e.target.value)} error={errors.unvan} hint="Ünvanınız göndərən şəxsə göstərilmir." placeholder="Nizami küçəsi 12, mənzil 5" autoComplete="street-address" maxLength={200} />
      <div data-part="vaxt"><TimePicker open={open} minutes={minutes} days={days} value={picking} onChange={setSlot} />{errors.vaxt && !when && <p className={ui.error} role="alert">{errors.vaxt}</p>}</div>
      <button type="submit" className={ui.btn} disabled={busy}>Hədiyyəni qəbul et</button>
    </form>
  );
}

/** Linki açanın gördüyü: bağlı zərf → açıqca və məktub → hədiyyə */
export default function GiftView({ gift, taken: before }: { gift: Gift; taken: boolean }) {
  const { card, present } = gift;
  const design = designOf(card.design);
  const [stage, setStage] = useState<"bagli" | "acilir" | "aciq">("bagli");
  const [taken, setTaken] = useState<"" | "indi" | "evvel">(before ? "evvel" : "");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [mine, setMine] = useState(false);
  const envelope = useRef<HTMLButtonElement>(null);
  const cards = useRef<HTMLDivElement>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => { setMine(isMine(gift.id)); return () => clearTimeout(timer.current); }, [gift.id]);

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
          <div ref={cards} tabIndex={-1} className={css.cards}><div><CardFront card={card} /></div><div><CardInside card={card} /></div></div>
          <section className={`${ui.panel} ${css.gift}`}>
            <div className={css.picture} data-kind={present.kind}><GiftPicture present={present} goods={gift.goods} to={card.to} /></div>
            <div>
              <h2>{what}</h2>
              <p>{present.kind === "buket" ? `${bouquetText(present.flowers)}.` : present.kind === "bonus" ? "Bonusu istənilən mağaza və restoranda sifarişinizə xərcləyə bilərsiniz." : `${gift.goods.map((g) => g.name).join(", ")}.`}</p>
              {mine && !taken && <p className={css.note}>Bu hədiyyəni siz göndərmisiniz. Burada qəbul etsəniz, alan şəxs onu götürə bilməyəcək.</p>}
              {taken === "indi" ? (
                <div className={css.note} role="status">{present.kind === "bonus" ? <><b>{money(present.amount)} bonus balansınıza əlavə olundu.</b> Səbətdə “Bonusdan istifadə et” seçimini işarələyin.</> : <><b>Hədiyyə qəbul edildi.</b> Seçdiyiniz vaxtda çatdırılacaq.</>}</div>
              ) : taken ? (
                <p className={css.note} role="status">Bu hədiyyə artıq qəbul edilib.</p>
              ) : present.kind === "bonus" ? (
                <button type="button" className={ui.btn} disabled={busy} onClick={() => take()}>Bonusu balansıma əlavə et</button>
              ) : (
                <Where gift={gift} busy={busy} onSend={take} />
              )}
              {error && <p className={ui.error} role="alert">{error}</p>}
              <p className={css.links}>{taken && present.kind === "bonus" && <Link className={ui.link} href="/marketplace">Mağazalara bax</Link>}<Link className={ui.link} href="/hediyye">Mən də hədiyyə göndərim</Link></p>
            </div>
          </section>
        </>
      )}
    </main>
  );
}
