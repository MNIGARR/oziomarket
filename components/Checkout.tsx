"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useRef, useState, type FormEvent, type ReactNode } from "react";
import { pickAddress, placeOrder, useCart } from "@/lib/cartStore";
import { BAKU, branchesOf, kmBetween, pointOf } from "@/lib/courier";
import { isOpen, money } from "@/lib/format";
import { addressText, labelOf, phoneOf, readyOf, slotsOf, timeOf, tips, withTip, type Address, type Point } from "@/lib/order";
import { ONLINE, doneUrl, payUrl, pays } from "@/lib/payment";
import { useNow } from "@/lib/useNow";
import AddressDialog from "./AddressDialog";
import CardBox from "./CardBox";
import { Field, Radios } from "./Form";
import Icon from "./Icon";
import { LoginGate } from "./Login";
import { PickupMap, away } from "./Maps";
import OrderLines from "./OrderLines";
import TimePicker from "./TimePicker";
import { BonusBox, CouponBox, Fresh, Sums, useBasket } from "./VenueBasket";
import css from "./Checkout.module.css";
import ui from "./ui.module.css";

const ways = ["Çatdırılma", "Gəl-al"];
const tipText = (n: number) => (n ? money(n) : "Yox");

const Frame = ({ children }: { children?: ReactNode }) => (
  <main className="v-page">
    <Link className="m-back" href="/sebet"><Icon name="arrow" />Səbətə qayıt</Link>
    <h1>Sifarişi rəsmiləşdir</h1>
    <Fresh />
    {children}
  </main>
);

/** Səbətdə seçilmiş bütün məhsullar bir sifarişdir: bir ünvan (və ya gəl-al), bir vaxt, bir ödəniş. */
export default function Checkout() {
  const router = useRouter();
  const now = useNow();
  const cart = useCart();
  /** İstifadəsinə razılıq verilmiş qəhrəman kartları */
  const [useCards, setUseCards] = useState<string[]>([]);
  /** Gəl-al: müştəri sifarişi məkandan özü götürür */
  const [pickup, setPickup] = useState(false);
  /** Xəritədə seçilmiş filiallar. Seçilməyibsə, ən yaxını. */
  const [spots, setSpots] = useState<Record<string, Point>>({});
  const { ready, chosen, totals: goods, picked, problem, cardOffers, bonus, active } = useBasket(useCards, pickup);
  const hasShop = chosen.some((p) => p.venue.kind === "magaza");

  // null: istifadəçi hələ toxunmayıb, hesabdakı məlumat görünür
  const [name, setName] = useState<string | null>(null);
  const [phone, setPhone] = useState<string | null>(null);
  /** "Bu gün, 18:00–18:30". Boşdursa "indi" */
  const [slot, setSlot] = useState("");
  /** Ödəniş üsulunun yeri: çatdırılma ilə gəl-al eyni sıradadır */
  const [payAt, setPayAt] = useState(0);
  const [note, setNote] = useState("");
  /** Kuryerə bəxşiş, manat */
  const [tip, setTip] = useState(tips[0]);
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
  const venues = chosen.map((p) => p.venue);
  const closed = venues.filter((v) => !isOpen(v, now)).map((v) => v.name);
  const open = !closed.length;
  const time = pickup ? readyOf(venues) : timeOf(venues);
  const minutes = time.join("–");
  const days = slotsOf(venues, now, time[1]).map((d) => ({ day: d.day, slots: d.slots.map((s) => `${d.day}, ${s}`) }));
  // Seçilmiş aralıq keçibsə, seçim sıfırlanır
  const picking = days.some((d) => d.slots.includes(slot)) ? slot : "";
  const when = picking || (open ? `İndi, ${minutes} dəqiqəyə` : "");

  const place = cart.addresses.find((a) => a.id === cart.address);
  const theName = (name ?? account.name).trim();
  const thePhone = phone ?? account.phone;
  const branches = Object.fromEntries(venues.map((v) => [v.id, spots[v.id] ?? pointOf(v, place?.at ?? BAKU)]));
  const totals = withTip(goods, pickup ? 0 : tip);
  /** Bonus bütün məbləği bağlayıb: ödəniş üsulu lazım deyil */
  const covered = totals.total === 0;
  const payments = pays(pickup), pay = payments[payAt];
  const online = pay === ONLINE && !covered;

  const send = (e: FormEvent) => {
    e.preventDefault();
    const tel = phoneOf(thePhone);
    const bad: Record<string, string> = {};
    if (!pickup && !place?.at) bad.unvan = place ? "Ünvanın xəritədə yerini göstərin." : "Çatdırılma ünvanını əlavə edin.";
    if (!when) bad.vaxt = pickup ? "Götürmə vaxtını seçin." : "Çatdırılma vaxtını seçin.";
    if (theName.length < 2) bad.ad = "Adınızı yazın.";
    if (!tel) bad.telefon = "Nömrəni belə yazın: 050 123 45 67.";
    setErrors(bad);
    if (!tel || Object.keys(bad).length) {
      const box = form.current?.querySelector<HTMLElement>(`[data-part="${Object.keys(bad)[0]}"]`);
      box?.scrollIntoView({ block: "center" });
      box?.querySelector<HTMLElement>("input:enabled, button")?.focus({ preventScroll: true });
      return;
    }
    const no = placeOrder({
      venues: venues.map((v) => v.id), lines: chosen.flatMap((p) => p.lines), totals, coupon: active?.coupon ?? "", asap: !picking,
      ...(pickup ? { address: "", courierNote: "", pickup: branches } : { address: addressText(place!), courierNote: place!.note, to: place!.at }),
      name: theName, phone: tel, when, pay: covered ? "Bonusla" : pay, paid: online ? "gozleyir" : undefined, note: note.trim(),
    });
    if (!no) return;
    setPlaced(true);
    // replace: "geri" basanda boş ödəniş səhifəsi açılmasın
    router.replace(online ? payUrl(no) : doneUrl(no));
  };

  return (
    <Frame>
      <div className={css.cols}>
        <form id="sifaris" ref={form} onSubmit={send} className={css.form} noValidate>
          <section className={ui.panel}>
            <Radios legend="Necə alacaqsınız?" name="usul" options={ways} value={ways[+pickup]} onChange={(v) => setPickup(v === ways[1])} />
          </section>

          {pickup ? <section className={ui.panel}>
            <h2>Haradan götürəcəksiniz?</h2>
            <PickupMap key={[...venues.map((v) => v.id), place?.at].join()} venues={venues} chosen={branches} home={place?.at} onPick={(id, at) => setSpots((old) => ({ ...old, [id]: at }))} />
            <ul className={css.branches} aria-live="polite">
              {venues.map((v) => <li key={v.id}><b>{v.name}</b>{place?.at && <span>Ünvanınızdan {away(kmBetween(place.at, branches[v.id]))}</span>}</li>)}
            </ul>
            <p className={css.after}>{venues.some((v) => branchesOf(v).length > 1) && "Başqa filial üçün xəritədə nişanına toxunun. "}Çatdırılma haqqı yoxdur.</p>
          </section> : <section className={ui.panel} data-part="unvan">
            <h2>Ünvan</h2>
            {cart.addresses.length > 0 && (
              <ul className={css.places}>
                {cart.addresses.map((a) => (
                  <li key={a.id}>
                    <label><input type="radio" name="unvan" checked={a.id === cart.address} onChange={() => pickAddress(a.id)} /><span>{labelOf(a)}: {addressText(a)}{a.note && <small>{a.note}</small>}</span></label>
                    <button type="button" className={ui.link} onClick={() => setEditing({ start: a })} aria-label={`${addressText(a)}: dəyiş`}>Dəyiş</button>
                  </li>
                ))}
              </ul>
            )}
            <button type="button" className={place ? ui.link : ui.ghost} onClick={() => setEditing({})}>{place ? "Başqa ünvan əlavə et" : "Ünvan əlavə et"}</button>
            {place && !place.at && <p className={css.pin}>Kuryer sizi tapsın deyə binanızın yerini göstərin. <button type="button" className={ui.link} onClick={() => setEditing({ start: place })}>Xəritədə göstər</button></p>}
            {errors.unvan && !place?.at && <p className={ui.error} role="alert">{errors.unvan}</p>}
          </section>}

          <section className={ui.panel} data-part="vaxt">
            <h2>{pickup ? "Nə vaxt götürəcəksiniz?" : "Nə vaxt çatdıraq?"}</h2>
            {!open && <p className={css.hint}>İndi bağlıdır: {closed.join(", ")}. Uyğun vaxtı seçin.</p>}
            <TimePicker open={open} minutes={minutes} days={days} value={picking} onChange={setSlot} />
            {errors.vaxt && !when && <p className={ui.error} role="alert">{errors.vaxt}</p>}
          </section>

          <section className={ui.panel}>
            <h2>Əlaqə</h2>
            <div className={ui.pair}>
              <div data-part="ad"><Field id="ad" label="Ad" value={name ?? account.name} onChange={(e) => setName(e.target.value)} error={theName.length < 2 ? errors.ad : undefined} autoComplete="name" /></div>
              <div data-part="telefon"><Field id="telefon" label="Telefon" type="tel" inputMode="tel" value={thePhone} onChange={(e) => setPhone(e.target.value)} error={phoneOf(thePhone) ? undefined : errors.telefon} placeholder="050 123 45 67" autoComplete="tel" /></div>
            </div>
          </section>

          <section className={ui.panel}>
            {covered ? <><h2>Ödəniş</h2><p>Sifarişin bütün məbləği bonusla ödənilir.</p></> : <Radios legend="Ödəniş" name="odenis" options={payments} value={pay} onChange={(v) => setPayAt(payments.indexOf(v))} />}
            {online && <p className={css.after}>Kart məlumatlarını növbəti addımda yazacaqsınız. Sifariş ödənişdən sonra qəbul edilir.</p>}
          </section>
          {!pickup && <section className={ui.panel}>
            <Radios legend="Kuryerə bəxşiş" name="bexsis" options={tips.map(tipText)} value={tipText(tip)} onChange={(v) => setTip(tips.find((n) => tipText(n) === v)!)} />
            <p className={css.after}>İstəyə bağlıdır. Seçdiyiniz məbləğ sifarişin cəminə əlavə olunur.</p>
          </section>}
          <section className={ui.panel}>
            <h2><label htmlFor="qeyd">Sifarişə qeyd</label></h2>
            <textarea id="qeyd" className={ui.area} rows={2} maxLength={300} value={note} onChange={(e) => setNote(e.target.value)} placeholder={hasShop ? "Məsələn: banan bir az yaşıl olsun" : "Məsələn: çəngəl-bıçaq qoymayın"} />
          </section>
        </form>

        <aside className={`${ui.panel} ${css.summary}`} aria-label="Sifarişin hesabı">
          <h2>Sifarişiniz</h2>
          <OrderLines lines={chosen.flatMap((p) => p.lines)} />
          <CouponBox picked={picked} problem={problem} active={active} />
          <CardBox offers={cardOffers} onToggle={(id) => setUseCards((old) => (old.includes(id) ? old.filter((x) => x !== id) : [...old, id]))} />
          <BonusBox bonus={bonus} />
          <Sums totals={totals} coupon={active?.coupon} pickup={pickup} />
          <button type="submit" form="sifaris" className={ui.btn}>{online ? "Ödənişə keç" : "Sifariş ver"} <span>{money(totals.total)}</span></button>
        </aside>
      </div>
      {editing && <AddressDialog start={editing.start} onClose={() => setEditing(null)} />}
    </Frame>
  );
}
