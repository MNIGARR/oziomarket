"use client";

import Link from "next/link";
import { useEffect, useState, type FormEvent } from "react";
import { clearVenue, includeVenue, pickCoupon, refreshCart, setPayBonus, setQty, useCart } from "@/lib/cartStore";
import { money } from "@/lib/format";
import { discountable, type Perk } from "@/lib/heroes";
import { useCollection } from "@/lib/heroStore";
import { cardOf } from "@/lib/miniHeroes";
import { bonusFor, bonusMoney } from "@/lib/lomiozio";
import { useGarden } from "@/lib/lomiozioStore";
import { couponOf, couponProblem, coupons, detailOf, giftText, linesOf, sumOf, sumTotals, totalsOf, withBonus, type Coupon, type Line, type Totals } from "@/lib/order";
import { venues, type Venue } from "@/lib/venues";
import type { CardOffer } from "./CardBox";
import { Field, Stepper } from "./Form";
import ItemPhoto from "./ItemPhoto";
import OpenStatus from "./OpenStatus";
import css from "./Basket.module.css";
import checkout from "./Checkout.module.css";
import ui from "./ui.module.css";

/** Bir məkanın səbətdəki hissəsi. on: istifadəçi sifarişə daxil edib. */
export type Part = { venue: Venue; lines: Line[]; totals: Totals; on: boolean; coupon: string };

/** Sifarişə gedən hissə: işarələnib və minimumu dolub */
const ordered = (p: Part) => p.on && p.totals.toMin === 0;

/** Gəl-al üçün: eyni məkanlar, çatdırılma haqqı olmadan */
const free = venues.map((v) => ({ ...v, fee: 0 }));

/** Kuponun bu səbətdə ən çox qazandırdığı məkan. best yoxdursa, problem səbəbidir, səbət boşdursa null. */
function tryCoupon(coupon: Coupon, parts: Part[], before: number) {
  // Ən böyük məkan əvvəl: heç birində keçmirsə, onun səbəbi yazılır
  const tries = parts.filter(ordered).sort((a, b) => b.totals.items - a.totals.items).map((part) => {
    const totals = totalsOf(part.venue, part.lines, coupon);
    return { part, totals, saved: part.totals.total - totals.total, problem: couponProblem(coupon, part.venue, part.totals.items, before) };
  });
  const fits = tries.filter((t) => !t.problem);
  const best = fits.filter((t) => t.saved > 0).sort((a, b) => b.saved - a.saved)[0];
  if (best) return { best, problem: null };
  if (fits.length) return { problem: "Bu kupon hazırkı səbətdə əlavə endirim vermir." };
  return { problem: (tries.find((t) => !coupon.kind || t.part.venue.kind === coupon.kind) ?? tries[0])?.problem ?? null };
}

/**
 * Bütün səbət. chosen: sifarişə gedən hissələr, yəni işarələnmiş və minimumu dolmuş məkanlar.
 * Kupon və hər qəhrəman kartı bir dəfə, ən çox qazandırdığı məkana tətbiq olunur.
 * useCards: müştərinin ödənişdə seçdiyi qəhrəman kartları. Seçilməyən kart işlənmir, cardOffers-də təklif olunur.
 * Samuray səbətdə seçilir və yadda qalır, ona görə ayrıca qaytarılır (samurai).
 * pickup: müştəri özü götürür, çatdırılma haqqı yoxdur.
 */
export function useBasket(useCards: string[] = [], pickup = false) {
  const { ready, lines, skip, coupon, payBonus, samuray, orders } = useCart();
  const { bonus: have } = useGarden();
  const { cards } = useCollection();

  let parts: Part[] = (pickup ? free : venues).flatMap((venue) => {
    const mine = linesOf(venue.id, lines);
    return mine.length ? [{ venue, lines: mine, totals: totalsOf(venue, mine), on: !skip.includes(venue.id), coupon: "" }] : [];
  });
  const before = orders.filter((o) => o.status !== "legv").length;
  /** Bütün kuponların bu səbətdə nə verdiyi: Kuponlarım səhifəsi üçün */
  const offers = coupons.map((c) => ({ coupon: c, dead: !!c.firstOrder && before > 0, ...tryCoupon(c, parts, before) }));
  const picked = couponOf(coupon);
  const offer = offers.find((o) => o.coupon === picked);
  const problem = offer?.problem ?? null;
  const best = offer?.best;
  if (picked && best) parts = parts.map((p) => (p === best.part ? { ...p, totals: best.totals, coupon: picked.code } : p));

  // Eyni qəhrəmanın iki kartı varsa, bir ödənişdə yalnız biri işlənir
  const owned = [...new Set(cards)];
  const selected = samuray ? ["samuray", ...useCards] : useCards;
  const used = new Map<string, Perk[]>();
  /** Kartın ən çox qazandırdığı məkan. Heç nə vermirsə, undefined. */
  const tryCard = (h: Perk) => parts.filter(ordered).flatMap((part) => {
    const on = [...(used.get(part.venue.id) ?? []), h];
    const totals = totalsOf(part.venue, part.lines, part.coupon ? picked : undefined, on);
    return totals.cards!.includes(h.id) ? [{ part, on, totals, saved: part.totals.total - totals.total, cashback: h.cashback ? totals.cashback! : 0 }] : [];
  }).sort((a, b) => b.saved - a.saved || b.cashback - a.cashback)[0];
  const cardOffers: CardOffer[] = [];
  for (const id of selected.filter((c) => owned.includes(c))) {
    const hero = cardOf(id)!;
    const best = tryCard(hero);
    if (!best) continue;
    used.set(best.part.venue.id, best.on);
    parts = parts.map((p) => (p === best.part ? { ...p, totals: best.totals } : p));
    cardOffers.push({ hero, saved: best.saved, cashback: best.cashback, on: true });
  }
  // Qalan kartların faydası seçilmişlərin üstünə hesablanır. Eyni məhsullara işləyən kiçik qəhrəmanlardan yalnız biri təklif olunur.
  const seen = new Set<string>();
  for (const id of owned.filter((c) => !selected.includes(c))) {
    const hero = cardOf(id)!;
    const best = tryCard(hero);
    if (best && "collection" in hero) {
      const key = best.part.lines.filter((l) => discountable(hero, l.item)).map((l) => l.key).join("|");
      if (seen.has(key)) continue;
      seen.add(key);
    }
    if (best) cardOffers.push({ hero, saved: best.saved, cashback: best.cashback, on: false });
  }
  // Seçiləndə kartın yeri dəyişməsin
  cardOffers.sort((a, b) => owned.indexOf(a.hero.id) - owned.indexOf(b.hero.id));

  let chosen = parts.filter(ordered);
  /** usable: bu sifarişdə ən çox işlənə bilən bonus */
  const bonus = { have, usable: Math.min(have, chosen.reduce((n, p) => n + bonusFor(p.totals.total), 0)), on: payBonus };
  if (payBonus) {
    let left = have;
    chosen = chosen.map((p) => {
      const totals = withBonus(p.totals, left);
      left -= totals.bonus ?? 0;
      return { ...p, totals };
    });
  }
  return { ready, parts, chosen, totals: sumTotals(chosen.map((p) => p.totals)), picked, problem, offers, cardOffers: cardOffers.filter((o) => o.hero.id !== "samuray"), samurai: cardOffers.find((o) => o.hero.id === "samuray"), bonus, active: chosen.find((p) => p.coupon) };
}

/** Səbət açılanda qiymətləri serverdən təzələyir. Satışdan çıxan məhsullar varsa, adlarını yazır. */
export function Fresh() {
  const [gone, setGone] = useState<string[]>([]);
  useEffect(() => {
    refreshCart().then((names) => names.length && setGone((old) => [...new Set([...old, ...names])]));
  }, []);
  return gone.length > 0 && <p className={css.gone} role="status">Artıq satılmır, səbətdən çıxarıldı: {gone.join(", ")}.</p>;
}

function Lines({ lines }: { lines: Line[] }) {
  return (
    <ul className={css.lines}>
      {lines.map((l) => (
        <li key={l.key}>
          <ItemPhoto item={l.item} chosen={l.choices} />
          <div>
            <h3>{l.item.name}</h3>
            {l.choices.length > 0 && <p>{detailOf(l)}</p>}
            {l.gift && <p>{giftText(l)}</p>}
            {l.note && <p>Kartdakı mesaj: “{l.note}”</p>}
            <b>{money(sumOf(l))}</b>
          </div>
          <div className={css.edit}>
            {!l.gift && <Stepper name={l.item.name} qty={l.qty} min={1} onChange={(n) => setQty(l.key, n)} />}
            <button type="button" className={ui.link} onClick={() => setQty(l.key, 0)} aria-label={`${l.item.name}${l.gift ? ", hədiyyə" : ""}: səbətdən sil`}>Sil</button>
          </div>
        </li>
      ))}
    </ul>
  );
}

/** was: Samuray qiyməti kəsməzdən əvvəlki cəm, üstündən xətt çəkilir */
export function Sums({ totals: t, coupon, was, pickup }: { totals: Totals; coupon?: string; was?: number; pickup?: boolean }) {
  return (
    <dl className={css.sums}>
      <div><dt>Məhsullar</dt><dd>{money(t.items)}</dd></div>
      {t.discount > 0 && <div><dt>Endirim{coupon && ` (${coupon})`}</dt><dd>−{money(t.discount)}</dd></div>}
      {t.gifts.map((g) => <div key={g.name}><dt>{g.name}</dt><dd>−{money(g.sum)}</dd></div>)}
      <div><dt>{pickup ? "Gəl-al" : "Çatdırılma"}{t.deliveryBy && ` (${t.deliveryBy})`}</dt><dd>{t.delivery ? money(t.delivery) : "Pulsuz"}</dd></div>
      {t.surprise && <div><dt>{t.surprise}</dt><dd>Sürpriz hədiyyə</dd></div>}
      {!!t.bonus && <div><dt>Bonus ({t.bonus})</dt><dd>−{money(bonusMoney(t.bonus))}</dd></div>}
      {!!t.cashback && <div><dt>{pickup ? "Götürəndən" : "Çatdırılandan"} sonra cashback</dt><dd>+{t.cashback} bonus</dd></div>}
      {!!t.tip && <div><dt>Kuryerə bəxşiş</dt><dd>{money(t.tip)}</dd></div>}
      <div><dt>Cəmi</dt><dd data-total="">{was ? <><s className={css.was}><span className="sr">Əvvəlki qiymət: </span>{money(was)}</s><b className={css.now}>{money(t.total)}</b></> : money(t.total)}</dd></div>
    </dl>
  );
}

/** Kupon xanası: həm səbətdə, həm ödənişdə. plain: kuponlar onsuz da səhifədədir, keçid lazım deyil. */
export function CouponBox({ picked, problem, active, plain }: { picked?: Coupon; problem: string | null; active?: Part; plain?: boolean }) {
  const [code, setCode] = useState("");
  const [error, setError] = useState("");
  const apply = (e: FormEvent) => {
    e.preventDefault();
    const found = couponOf(code);
    if (!found) return setError(code.trim() ? "Belə kupon yoxdur. Kodu yoxlayın." : "Kupon kodunu yazın.");
    setError("");
    setCode("");
    pickCoupon(found.code);
  };

  if (picked)
    return (
      <div className={checkout.coupon}>
        <p role="status"><b>{picked.code}</b>: {problem ?? picked.name}{active && ` (${active.venue.name})`}</p>
        <div>
          <button type="button" className={ui.link} onClick={() => pickCoupon("")}>Kuponu çıxar</button>
          {!plain && <Link href="/kuponlar" className={ui.link}>Başqa kupon seç</Link>}
        </div>
      </div>
    );
  return (
    <form className={checkout.code} onSubmit={apply} noValidate>
      <Field id="kupon" label={plain ? "Kupon kodu" : "Kupon"} value={code} onChange={(e) => { setCode(e.target.value); setError(""); }} error={error} autoComplete="off" autoCapitalize="characters" />
      <button type="submit" className={ui.ghost}>Tətbiq et</button>
      {!plain && <Link href="/kuponlar" className={ui.link}>Kuponlarıma bax</Link>}
    </form>
  );
}

/** Lomiozio bonusunu endirim kimi işlətmək: həm səbətdə, həm ödənişdə. Bonus yoxdursa görünmür. */
export function BonusBox({ bonus: { have, usable, on } }: { bonus: { have: number; usable: number; on: boolean } }) {
  if (!usable) return null;
  return (
    <label className={checkout.bonus}>
      <input type="checkbox" checked={on} onChange={(e) => setPayBonus(e.target.checked)} />
      <span><b>Bonusdan istifadə et: −{money(bonusMoney(usable))}</b><small>{have} bonusunuz var{usable < have && `, bu sifarişdə ${usable} bonus işlənir`}.</small></span>
    </label>
  );
}

/** Səbətdə bir məkanın bloku */
export default function VenueBasket({ part: { venue: v, lines, totals: t, on } }: { part: Part }) {
  return (
    <section className={ui.panel} data-off={!on || undefined}>
      <header>
        <div>
          <label className={css.pick}><input type="checkbox" checked={on} onChange={(e) => includeVenue(v.id, e.target.checked)} aria-label={`${v.name}: sifarişə daxil et`} /></label>
          <h2><Link href={`/mekan/${v.id}`}>{v.name}</Link></h2>
        </div>
        <button type="button" className={ui.link} onClick={() => clearVenue(v.id)} aria-label={`${v.name}: hamısını sil`}>Hamısını sil</button>
      </header>
      <OpenStatus venue={v} />
      <Lines lines={lines} />
      <p className={css.deliver}><span>Çatdırılma, {v.time.join("–")} dəq</span><b>{t.delivery ? money(t.delivery) : "Pulsuz"}</b></p>
      {t.toMin > 0 ? (
        <p className={css.note}>Minimum sifariş {money(v.min)}. <Link href={`/mekan/${v.id}`} className={ui.link}>Daha {money(t.toMin)} məhsul əlavə edin</Link></p>
      ) : (
        t.toFree > 0 && <p className={css.note}>Daha {money(t.toFree)} alsanız, çatdırılma pulsuz olar.</p>
      )}
    </section>
  );
}
