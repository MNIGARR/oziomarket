"use client";

import { useState } from "react";
import { isOpen } from "@/lib/format";
import type { Delivery } from "@/lib/gifts";
import { phoneOf, slotsOf, timeOf } from "@/lib/order";
import { useNow } from "@/lib/useNow";
import { venueOf } from "@/lib/venues";
import { Field } from "./Form";
import TimePicker from "./TimePicker";
import ui from "./ui.module.css";

type Errors = Partial<Record<"ad" | "telefon" | "unvan" | "vaxt", string>>;

/**
 * Hədiyyənin çatdırılması: ünvanı ya göndərən (GiftMaker), ya da linkdə alan şəxs (GiftView) yazır.
 * shops: hədiyyənin mağazaları. own: toxunulmamış ad və telefon xanasında görünən.
 */
export function useDelivery(shops: string[], own: { name?: string; phone?: string }) {
  const now = useNow();
  const [name, setName] = useState<string | null>(null);
  const [phone, setPhone] = useState<string | null>(null);
  const [address, setAddress] = useState("");
  const [slot, setSlot] = useState("");
  const [errors, setErrors] = useState<Errors>({});

  const venues = [...new Set(shops)].flatMap((id) => venueOf(id) ?? []);
  const known = now > 0 && venues.length > 0;
  const open = known && venues.every((v) => isOpen(v, now)), minutes = known ? timeOf(venues).join("–") : "";
  const days = known ? slotsOf(venues, now).map((d) => ({ day: d.day, slots: d.slots.map((s) => `${d.day}, ${s}`) })) : [];
  const picking = days.some((d) => d.slots.includes(slot)) ? slot : "";
  const value: Delivery = { name: (name ?? own.name ?? "").trim(), phone: phone ?? own.phone ?? "", address: address.trim(), when: picking || (open ? `İndi, ${minutes} dəqiqəyə` : "") };

  const drop = (key: keyof Errors) => setErrors(({ [key]: _, ...rest }) => rest);
  return {
    value, errors, known, open, minutes, days, picking,
    name: name ?? own.name ?? "",
    setName: (v: string) => { setName(v); drop("ad"); },
    setPhone: (v: string) => { setPhone(v); drop("telefon"); },
    setAddress: (v: string) => { setAddress(v); drop("unvan"); },
    setSlot: (v: string) => { setSlot(v); drop("vaxt"); },
    address,
    /** Xətaları göstərir, birincisinin xanasını qaytarır */
    check() {
      const bad: Errors = {};
      if (value.name.length < 2) bad.ad = "Adı yazın.";
      if (!phoneOf(value.phone)) bad.telefon = "Nömrəni belə yazın: 050 123 45 67.";
      if (value.address.length < 4) bad.unvan = "Küçəni, binanı və mənzili yazın.";
      if (!value.when) bad.vaxt = "Çatdırılma vaxtını seçin.";
      setErrors(bad);
      return Object.keys(bad)[0] as keyof Errors | undefined;
    },
  };
}

/** mine: xanaları alan şəxs özü üçün doldurur */
export default function DeliveryFields({ d, mine }: { d: ReturnType<typeof useDelivery>; mine?: boolean }) {
  // Göndərən başqasının məlumatını yazır: brauzer onun öz ünvanını təklif etməsin
  const auto = (own: string) => (mine ? own : "off");
  return (
    <>
      <div className={ui.pair}>
        <div data-part="ad"><Field id="hediyye-ad" label={mine ? "Adınız" : "Alan şəxsin adı"} value={d.name} onChange={(e) => d.setName(e.target.value)} error={d.value.name.length < 2 ? d.errors.ad : undefined} autoComplete={auto("name")} maxLength={60} /></div>
        <div data-part="telefon"><Field id="hediyye-telefon" label={mine ? "Telefon" : "Alan şəxsin telefonu"} type="tel" inputMode="tel" value={d.value.phone} onChange={(e) => d.setPhone(e.target.value)} error={d.errors.telefon} hint={mine ? undefined : "Kuryer çatanda bu nömrəyə zəng edəcək."} placeholder="050 123 45 67" autoComplete={auto("tel")} /></div>
      </div>
      <div data-part="unvan"><Field id="hediyye-unvan" label="Ünvan" value={d.address} onChange={(e) => d.setAddress(e.target.value)} error={d.errors.unvan} hint={mine ? "Ünvanınız göndərən şəxsə göstərilmir." : undefined} placeholder="Nizami küçəsi 12, mənzil 5" autoComplete={auto("street-address")} maxLength={200} /></div>
      <div data-part="vaxt">
        {d.known ? <TimePicker open={d.open} minutes={d.minutes} days={d.days} value={d.picking} onChange={d.setSlot} /> : <p>Çatdırılma vaxtını hədiyyəni seçəndən sonra təyin edə bilərsiniz.</p>}
        {d.errors.vaxt && !d.value.when && <p className={ui.error} role="alert">{d.errors.vaxt}</p>}
      </div>
    </>
  );
}
