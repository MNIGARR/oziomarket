"use client";

import Image from "next/image";
import Link from "next/link";
import { useRef, useState } from "react";
import { addLine } from "@/lib/cartStore";
import { flyToBasket } from "@/lib/fly";
import { money } from "@/lib/format";
import { MAX_QTY, venueIdOf } from "@/lib/order";
import type { Ingredient } from "@/lib/recipes";
import { venueOf } from "@/lib/venues";
import { Stepper } from "./Form";
import Icon from "./Icon";
import css from "./Recipes.module.css";
import ui from "./ui.module.css";

const MAX_SERVES = 12;

/** Çəki və həcm 5-ə, qalanı yarıma yuvarlaqlaşır: "265 q", "1½ xörək qaşığı" */
function amountText(n: number, unit: string) {
  if (!n) return "dadına görə";
  if (unit === "q" || unit === "ml") return `${Math.max(5, Math.round(n / 5) * 5)} ${unit}`;
  const half = Math.max(1, Math.round(n * 2));
  return `${Math.floor(half / 2) || ""}${half % 2 ? "½" : ""} ${unit}`;
}

/** Ərzaq siyahısı: porsiyaya görə miqdarı və neçə qablaşdırma lazım olduğunu hesablayır, seçilənləri səbətə atır */
export default function RecipeBasket({ ingredients, serves }: { ingredients: Ingredient[]; serves: number }) {
  const [people, setPeople] = useState(serves);
  const [picked, setPicked] = useState(() => ingredients.filter((i) => i.item && !i.stock).map((i) => i.name));
  const [added, setAdded] = useState(false);
  const box = useRef<HTMLElement>(null);

  const list = ingredients.map((i) => {
    const amount = (i.amount * people) / serves;
    return { ...i, amount, qty: Math.min(MAX_QTY, Math.max(1, Math.ceil(amount / i.pack - 1e-9))) };
  });
  const sold = list.flatMap((i) => (i.item ? [{ ...i, item: i.item }] : []));
  const home = list.filter((i) => i.have);
  const rest = list.filter((i) => !i.item && !i.have);
  const chosen = sold.filter((i) => picked.includes(i.name));
  const sum = (from: typeof chosen) => from.reduce((n, i) => n + i.item.price * i.qty, 0);
  const shops = [...new Set(chosen.map((i) => venueIdOf(i.item)))].map((id) => ({ venue: venueOf(id)!, sum: sum(chosen.filter((i) => venueIdOf(i.item) === id)) }));

  const flip = (name: string) => {
    setAdded(false);
    setPicked((p) => (p.includes(name) ? p.filter((x) => x !== name) : [...p, name]));
  };
  const add = () => {
    for (const i of chosen) addLine(i.item, [], i.qty);
    box.current?.querySelectorAll("input:checked ~ img").forEach((img, k) => flyToBasket(img, { delay: k * 70 }));
    setAdded(true);
  };

  return (
    <section className={`${ui.panel} ${css.basket}`} aria-labelledby="erzaq" ref={box}>
      <div className={css.people}>
        <h2 id="erzaq">Ərzaqlar</h2>
        <span>Neçə nəfərlik?</span>
        <Stepper name="Porsiya" qty={people} min={1} onChange={(n) => { setAdded(false); setPeople(Math.min(MAX_SERVES, n)); }} />
      </div>

      {home.length > 0 && (
        <>
          <h3>Evdə var</h3>
          <ul className={css.rest}>{home.map((i) => <li key={i.name}><span><Icon name="check" />{i.name}</span><span>{amountText(i.amount, i.unit)}</span></li>)}</ul>
          {sold.length > 0 && <h3>Çatmayanlar</h3>}
        </>
      )}
      <ul className={css.goods}>
        {sold.map((i) => (
          <li key={i.name}>
            <label>
              <input type="checkbox" checked={picked.includes(i.name)} onChange={() => flip(i.name)} />
              <Image src={i.item.image} alt="" width={96} height={96} />
              <span>
                <b>{i.name}</b>
                <small>{i.item.name}, {i.item.unit}{i.stock && !picked.includes(i.name) && ". Evdə varsa, almayın"}</small>
              </span>
              <span className={css.much}>{amountText(i.amount, i.unit)}<small>{i.qty > 1 && `${i.qty} × `}{money(i.item.price)}</small></span>
            </label>
          </li>
        ))}
      </ul>

      {rest.length > 0 && (
        <>
          <h3>Bunları özünüz əlavə edin</h3>
          <ul className={css.rest}>{rest.map((i) => <li key={i.name}><span>{i.name}</span><span>{amountText(i.amount, i.unit)}</span></li>)}</ul>
        </>
      )}

      {sold.length > 0 && <div className={css.buy}>
        {added
          ? <Link className={ui.btn} href="/sebet">Səbətə keç</Link>
          : <button type="button" className={ui.btn} onClick={add} disabled={!chosen.length}>{chosen.length ? <>Seçilənləri səbətə at <span>{money(sum(chosen))}</span></> : "Ərzaq seçin"}</button>}
        <p role="status">{added && `${chosen.length} ərzaq səbətə əlavə olundu.`}</p>
        {shops.length > 0 && (
          <div className={css.shops}>
            <p>{shops.length > 1 ? `${shops.length} mağazadan ayrı-ayrı çatdırılacaq:` : "Bir mağazadan çatdırılacaq:"}</p>
            <ul>{shops.map(({ venue: v, sum }) => <li key={v.id}><Link href={`/mekan/${v.id}`}>{v.name}</Link><span>{money(sum)}{sum < v.min && `, minimum ${money(v.min)}`}</span></li>)}</ul>
          </div>
        )}
      </div>}
    </section>
  );
}
