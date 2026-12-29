"use client";

import { useState, type FormEvent } from "react";
import { saveAddress } from "@/lib/cartStore";
import { labelNames, type Address } from "@/lib/order";
import Dialog from "./Dialog";
import { Field, Radios } from "./Form";
import { PinMap } from "./Maps";
import css from "./Checkout.module.css";
import ui from "./ui.module.css";

const blank = { street: "", flat: "", entrance: "", note: "" };

/** start verilməyibsə, yeni ünvan */
export default function AddressDialog({ start, onClose }: { start?: Address; onClose: () => void }) {
  const [a, setA] = useState<Omit<Address, "id" | "user"> & { id?: string }>(start ?? blank);
  const [error, setError] = useState("");
  /** Yer seçilmədən yadda saxlamağa cəhd edilib */
  const [lost, setLost] = useState(false);
  const title = start ? "Ünvanı dəyiş" : "Yeni ünvan";
  const put = (key: keyof typeof blank) => (e: { target: { value: string } }) => setA({ ...a, [key]: e.target.value });

  const save = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const street = a.street.trim();
    if (street.length < 4) {
      setError("Küçəni və binanı yazın, məsələn: Nizami küçəsi 12.");
      e.currentTarget.querySelector("input")?.focus();
      return;
    }
    setError("");
    if (!a.at) {
      setLost(true);
      e.currentTarget.querySelector("[data-part=yer]")?.scrollIntoView({ block: "center" });
      return;
    }
    saveAddress({ ...a, street, flat: a.flat.trim(), entrance: a.entrance.trim(), note: a.note.trim() });
    onClose();
  };

  return (
    <Dialog title={title} onClose={onClose} wide>
      <form className={css.address} onSubmit={save} noValidate>
        <h2>{title}</h2>
        <Field id="unvan-kuce" label="Küçə və bina" value={a.street} onChange={put("street")} error={error} placeholder="Nizami küçəsi 12" autoComplete="address-line1" autoFocus />
        <div className={ui.pair}>
          <Field id="unvan-menzil" label="Mənzil" value={a.flat} onChange={put("flat")} />
          <Field id="unvan-giris" label="Giriş və mərtəbə" value={a.entrance} onChange={put("entrance")} />
        </div>
        <Field id="unvan-qeyd" label="Kuryer üçün qeyd" value={a.note} onChange={put("note")} hint="Domofon kodu, dayanacaq, nişangah" />
        <Radios legend="Ünvanın adı" name="unvan-adi" options={labelNames} value={a.label ?? labelNames[0]} onChange={(label) => setA((now) => ({ ...now, label }))} />
        <div className={css.where} data-part="yer">
          <b>Xəritədə yeri</b>
          <PinMap value={a.at} onChange={(at) => setA((now) => ({ ...now, at }))} />
          {lost && !a.at ? <p className={ui.error} role="alert">Xəritədə binanıza toxunun.</p> : <small role="status">{a.at ? "Yer seçilib. Dəyişmək üçün başqa yerə toxunun və ya nişanı sürüşdürün." : "Binanıza toxunun ki, kuryer sizi asan tapsın."}</small>}
        </div>
        <button type="submit" className={ui.btn}>Ünvanı yadda saxla</button>
      </form>
    </Dialog>
  );
}
