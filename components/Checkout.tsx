"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useRef, useState, type FormEvent, type ReactNode } from "react";
import { pickAddress, placeOrders, useCart } from "@/lib/cartStore";
import { isOpen, money } from "@/lib/format";
import { addressText, detailOf, phoneOf, slotsOf, sumOf, type Address } from "@/lib/order";
import { ONLINE, doneUrl, payUrl, pays } from "@/lib/payment";
import { useNow } from "@/lib/useNow";
import AddressDialog from "./AddressDialog";
import { Field, Radios } from "./Form";
import Icon from "./Icon";
import { LoginGate } from "./Login";
import { BonusBox, CouponBox, Fresh, Sums, useBasket } from "./VenueBasket";
import css from "./Checkout.module.css";
import ui from "./ui.module.css";


const Frame = ({ children }: { children?: ReactNode }) => (
  <main className="v-page">
    <Link className="m-back" href="/sebet"><Icon name="arrow" />Səbətə qayıt</Link>
    <h1>Sifarişi rəsmiləşdir</h1>
    <Fresh />
    {children}
  </main>
);

/** Seçilmiş bütün məkanlar üçün bir ödəniş. Ünvan, əlaqə və ödəniş ortaqdır, çatdırılma vaxtı hər məkanın özünündür. */
export default function Checkout() {
  const router = useRouter();
  const now = useNow();
  const cart = useCart();
  const { ready, chosen, totals, picked, problem, bonus, active } = useBasket();
  const hasShop = chosen.some((p) => p.venue.kind === "magaza");
  const missings = hasShop ? ["Mənə zəng edin", "Oxşarını qoyun", "Siyahıdan çıxarın"] : ["Mənə zəng edin", "Siyahıdan çıxarın"];

  // null: istifadəçi hələ toxunmayıb, hesabdakı məlumat görünür
  const [name, setName] = useState<string | null>(null);
  const [phone, setPhone] = useState<string | null>(null);
  /** Məkan → "Bu gün, 18:00–18:30". Yoxdursa "indi" */
  const [slots, setSlots] = useState<Record<string, string>>({});
  const [pay, setPay] = useState(pays[0]);
  const [missing, setMissing] = useState(missings[0]);
  const [note, setNote] = useState("");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [editing, setEditing] = useState<{ start?: Address } | null>(null);
  const [placed, setPlaced] = useState(false);
  const form = useRef<HTMLFormElement>(null);

  if (!ready || !now || placed) return <Frame />;
  if (!chosen.length)
    return (
      <Frame>
        <div className={ui.empty}>
          <p>Rəsmiləşdirmək üçün hazır sifariş yoxdur. Səbətinizi yoxlayın.</p>
          <Link href="/sebet" className={ui.btn}>Səbətə keç</Link>
        </div>
      </Frame>
    );

  if (!cart.user) return <Frame><LoginGate text="Sifariş vermək üçün hesabınıza daxil olun." /></Frame>;

  const account = cart.user;
  const times = chosen.map(({ venue }) => {
    const open = isOpen(venue, now);
    const nowText = `İndi, ${venue.time.join("–")} dəqiqəyə`;
    const days = slotsOf(venue, now).map((d) => ({ day: d.day, slots: d.slots.map((s) => `${d.day}, ${s}`) }));
    // Seçilmiş aralıq keçibsə, seçim sıfırlanır
    const picking = days.some((d) => d.slots.includes(slots[venue.id])) ? slots[venue.id] : "";
    return { venue, open, nowText, days, picking, when: picking || (open ? nowText : "") };
  });

  const place = cart.addresses.find((a) => a.id === cart.address);
  const theName = (name ?? account.name).trim();
  const thePhone = phone ?? account.phone;
  /** Bonus bütün məbləği bağlayıb: ödəniş üsulu lazım deyil */
  const covered = totals.total === 0;
  const online = pay === ONLINE && !covered;

  const send = (e: FormEvent) => {
    e.preventDefault();
    const tel = phoneOf(thePhone);
    const bad: Record<string, string> = {};
    if (!place) bad.unvan = "Çatdırılma ünvanını əlavə edin.";
    for (const t of times) if (!t.when) bad[`vaxt-${t.venue.id}`] = "Çatdırılma vaxtını seçin.";
    if (theName.length < 2) bad.ad = "Adınızı yazın.";
    if (!tel) bad.telefon = "Nömrəni belə yazın: 050 123 45 67.";
    setErrors(bad);
    if (!place || !tel || Object.keys(bad).length) {
      const box = form.current?.querySelector<HTMLElement>(`[data-part="${Object.keys(bad)[0]}"]`);
      box?.scrollIntoView({ block: "center" });
      box?.querySelector<HTMLElement>("input, select, button")?.focus({ preventScroll: true });
      return;
    }
    const nos = placeOrders(chosen.map((p, i) => ({
      venue: p.venue.id, lines: p.lines, totals: p.totals, coupon: p.coupon, address: addressText(place), to: place.at, asap: !times[i].picking, courierNote: place.note,
      name: theName, phone: tel, when: times[i].when, pay: covered ? "Bonusla" : pay, paid: online ? "gozleyir" : undefined, missing: missings.includes(missing) ? missing : missings[0], note: note.trim(),
    })));
    if (!nos.length) return;
    setPlaced(true);
    // replace: "geri" basanda boş ödəniş səhifəsi açılmasın
    router.replace(online ? payUrl(nos) : doneUrl(nos));
  };

  return (
    <Frame>
      <div className={css.cols}>
        <form id="sifaris" ref={form} onSubmit={send} className={css.form} noValidate>
          <section className={ui.panel} data-part="unvan">
            <h2>Ünvan</h2>
            {cart.addresses.length > 0 && (
              <ul className={css.places}>
                {cart.addresses.map((a) => (
                  <li key={a.id}>
                    <label><input type="radio" name="unvan" checked={a.id === cart.address} onChange={() => pickAddress(a.id)} /><span>{addressText(a)}{a.note && <small>{a.note}</small>}</span></label>
                    <button type="button" className={ui.link} onClick={() => setEditing({ start: a })} aria-label={`${addressText(a)}: dəyiş`}>Dəyiş</button>
                  </li>
                ))}
              </ul>
            )}
            <button type="button" className={place ? ui.link : ui.ghost} onClick={() => setEditing({})}>{place ? "Başqa ünvan əlavə et" : "Ünvan əlavə et"}</button>
            {errors.unvan && !place && <p className={ui.error} role="alert">{errors.unvan}</p>}
          </section>

          <section className={ui.panel}>
            <h2>Nə vaxt çatdıraq?</h2>
            {times.map(({ venue: v, open, nowText, days, picking, when }) => (
              <div key={v.id} className={css.time} data-part={`vaxt-${v.id}`}>
                <label htmlFor={`vaxt-${v.id}`}>{v.name}</label>
                {!open && <p className={css.hint}>{v.name} indi bağlıdır, uyğun vaxtı seçin.</p>}
                <select id={`vaxt-${v.id}`} className={ui.select} value={picking} onChange={(e) => setSlots({ ...slots, [v.id]: e.target.value })}>
                  <option value="" disabled={!open}>{open ? nowText : "Vaxt seçin"}</option>
                  {days.map((d) => <optgroup key={d.day} label={d.day}>{d.slots.map((s) => <option key={s}>{s}</option>)}</optgroup>)}
                </select>
                {errors[`vaxt-${v.id}`] && !when && <p className={ui.error} role="alert">{errors[`vaxt-${v.id}`]}</p>}
              </div>
            ))}
          </section>

          <section className={ui.panel}>
            <h2>Əlaqə</h2>
            <div className={ui.pair}>
              <div data-part="ad"><Field id="ad" label="Ad" value={name ?? account.name} onChange={(e) => setName(e.target.value)} error={theName.length < 2 ? errors.ad : undefined} autoComplete="name" /></div>
              <div data-part="telefon"><Field id="telefon" label="Telefon" type="tel" inputMode="tel" value={thePhone} onChange={(e) => setPhone(e.target.value)} error={phoneOf(thePhone) ? undefined : errors.telefon} placeholder="050 123 45 67" autoComplete="tel" /></div>
            </div>
          </section>

          <section className={ui.panel}>
            {covered ? <><h2>Ödəniş</h2><p>Sifarişin bütün məbləği bonusla ödənilir.</p></> : <Radios legend="Ödəniş" name="odenis" options={pays} value={pay} onChange={setPay} />}
            {online && <p className={css.after}>Növbəti addımda təhlükəsiz ödəniş səhifəsinə keçəcəksiniz. Sifariş ödənişdən sonra qəbul edilir.</p>}
          </section>
          <section className={ui.panel}><Radios legend="Məhsul olmasa" name="olmasa" options={missings} value={missing} onChange={setMissing} /></section>
          <section className={ui.panel}>
            <h2><label htmlFor="qeyd">Sifarişə qeyd</label></h2>
            <textarea id="qeyd" className={ui.area} rows={2} maxLength={300} value={note} onChange={(e) => setNote(e.target.value)} placeholder={hasShop ? "Məsələn: banan bir az yaşıl olsun" : "Məsələn: çəngəl-bıçaq qoymayın"} />
          </section>
        </form>

        <aside className={`${ui.panel} ${css.summary}`} aria-label="Sifarişin hesabı">
          <h2>Sifarişiniz</h2>
          {chosen.map((p) => (
            <div key={p.venue.id}>
              <h3>{p.venue.name}</h3>
              <ul>{p.lines.map((l) => <li key={l.key}><span>{l.qty} × {l.item.name}{l.choices.length > 0 && <small>{detailOf(l)}</small>}</span><b>{money(sumOf(l))}</b></li>)}</ul>
            </div>
          ))}
          <CouponBox picked={picked} problem={problem} active={active} />
          <BonusBox bonus={bonus} />
          <Sums totals={totals} coupon={active?.coupon} />
          <button type="submit" form="sifaris" className={ui.btn}>{online ? "Ödənişə keç" : "Sifariş ver"} <span>{money(totals.total)}</span></button>
        </aside>
      </div>
      {editing && <AddressDialog start={editing.start} onClose={() => setEditing(null)} />}
    </Frame>
  );
}
