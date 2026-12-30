"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { cardProblems, cvvText, declined, expiryText, numberText, testCards, type Card } from "@/lib/payment";
import { Field } from "./Form";
import Icon from "./Icon";
import css from "./CardForm.module.css";
import ui from "./ui.module.css";

const blank: Card = { number: "", expiry: "", cvv: "", name: "" };

/**
 * Kart forması. Bank qoşulana qədər yalnız test kartlarını qəbul edir.
 * Yazılanlar yalnız bu komponentin vəziyyətindədir: heç yerə göndərilmir və saxlanmır.
 */
export default function CardForm({ sum, onPaid, retry = "Başqa kartla cəhd edin və ya qapıda ödəyin." }: { sum: string; onPaid: () => void; /** Kart rədd ediləndə məsləhət */ retry?: string }) {
  const [card, setCard] = useState(blank);
  const [errors, setErrors] = useState<Partial<Card>>({});
  const [state, setState] = useState<"" | "yoxlanir" | "alinmadi">("");
  const form = useRef<HTMLFormElement>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);

  const busy = state === "yoxlanir";
  const change = (next: Partial<Card>) => {
    setCard({ ...card, ...next });
    // Düzəldilən xananın xətası dərhal itir
    setErrors(Object.fromEntries(Object.entries(errors).filter(([key]) => !(key in next))));
    setState("");
  };
  const send = (e: FormEvent) => {
    e.preventDefault();
    if (busy) return;
    const bad = cardProblems(card, Date.now());
    setErrors(bad);
    const first = Object.keys(bad)[0];
    if (first) return form.current?.querySelector<HTMLElement>(`#kart-${first}`)?.focus();
    setState("yoxlanir");
    timer.current = setTimeout(() => (declined(card) ? setState("alinmadi") : onPaid()), 900);
  };

  return (
    <form ref={form} className={css.form} onSubmit={send} noValidate autoComplete="off">
      <div className={css.test}>
        <p><b>Nümunə rejimi.</b> Bank hələ qoşulmayıb, pul çıxılmır. Real kartınızı yazmayın, test kartından istifadə edin.</p>
        <button type="button" className={ui.link} disabled={busy} onClick={() => change(testCards.ok)}>Test kartını doldur</button>
        <button type="button" className={ui.link} disabled={busy} onClick={() => change(testCards.declined)}>Rədd edilən kartı doldur</button>
      </div>
      <fieldset className={css.fields} disabled={busy}>
        <legend className="sr">Kart məlumatları</legend>
        <Field id="kart-number" label="Kartın nömrəsi" inputMode="numeric" autoComplete="off" placeholder="0000 0000 0000 0000" value={card.number} onChange={(e) => change({ number: numberText(e.target.value) })} error={errors.number} />
        <div className={css.pair}>
          <Field id="kart-expiry" label="Bitmə tarixi" inputMode="numeric" autoComplete="off" placeholder="AA/İİ" value={card.expiry} onChange={(e) => change({ expiry: expiryText(e.target.value) })} error={errors.expiry} />
          <Field id="kart-cvv" label="CVV" inputMode="numeric" autoComplete="off" placeholder="000" value={card.cvv} onChange={(e) => change({ cvv: cvvText(e.target.value) })} error={errors.cvv} hint="Kartın arxasındakı 3 rəqəm" />
        </div>
        <Field id="kart-name" label="Kartın üzərindəki ad" autoComplete="off" autoCapitalize="characters" placeholder="AD SOYAD" maxLength={40} value={card.name} onChange={(e) => change({ name: e.target.value })} error={errors.name} />
      </fieldset>
      {state === "alinmadi" && <p className={ui.error} role="alert">Ödəniş alınmadı, kartdan pul çıxılmadı. {retry}</p>}
      <button type="submit" className={`${ui.btn} ${css.pay}`} disabled={busy}>{busy ? <span role="status">Ödəniş yoxlanılır…</span> : <><Icon name="lock" />{sum} ödə</>}</button>
    </form>
  );
}
