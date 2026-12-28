"use client";

import { useState, type MouseEvent } from "react";
import { picOf } from "@/lib/builder";
import { addLine } from "@/lib/cartStore";
import type { Item } from "@/lib/catalog";
import { flyToBasket } from "@/lib/fly";
import { money } from "@/lib/format";
import { MAX_QTY, imageOf, unitPrice, venueIdOf } from "@/lib/order";
import { venueOf, type Group } from "@/lib/venues";
import Dialog from "./Dialog";
import FavButton from "./FavButton";
import FoodStack from "./FoodStack";
import { Stepper } from "./Form";
import { sceneOf } from "./ItemPhoto";
import css from "./ProductDialog.module.css";
import ui from "./ui.module.css";

export default function ProductDialog({ item: p, onClose }: { item: Item; onClose: () => void }) {
  const groups = p.groups ?? [];
  // Məcburi qruplarda birinci variant hazır seçilir
  const [chosen, setChosen] = useState(() => groups.filter((g) => g.required).map((g) => g.choices[0].id));
  const [qty, setQty] = useState(1);
  const scene = sceneOf(p, chosen);

  const pick = (g: Group, id: string) =>
    setChosen((now) => {
      if (g.many) return now.includes(id) ? now.filter((c) => c !== id) : [...now, id];
      return [...now.filter((c) => !g.choices.some((x) => x.id === c)), id];
    });
  const add = (e: MouseEvent) => {
    flyToBasket(e.currentTarget.closest("dialog")?.querySelector("canvas, img"), { src: imageOf(p, chosen) });
    addLine(p, chosen, qty);
    onClose();
  };

  return (
    <Dialog title={p.name} onClose={onClose} wide>
      {scene
        ? <div className={css.stage}><FoodStack scene={scene} /></div>
        : <img className={css.photo} src={imageOf(p, chosen)} alt="" width={480} height={360} />}
      <div className={css.body}>
        <div className="fav-title"><h2>{p.name}</h2><FavButton kind="items" id={p.id} name={p.name} /></div>
        <p className={css.price}><b>{money(p.price)}</b>{p.was && <s>{money(p.was)}</s>}<span>{p.unit}</span></p>
        <p>{p.text}</p>
        <p className={css.from}>{venueOf(venueIdOf(p))?.name}</p>

        {groups.map((g) => (
          <fieldset key={g.id} className={g.choices.some((c) => c.pic) ? css.tiles : undefined}>
            <legend>{g.name}{g.many && <small>istəyə görə</small>}</legend>
            {g.choices.map((c) => (
              <label key={c.id}>
                <input type={g.many ? "checkbox" : "radio"} name={g.id} checked={chosen.includes(c.id)} onChange={() => pick(g, c.id)} />
                {c.pic && <img src={picOf(c.pic)} alt="" width={200} height={200} loading="lazy" />}
                <span>{c.name}</span>
                {c.price > 0 && <small>+{money(c.price)}</small>}
              </label>
            ))}
          </fieldset>
        ))}
      </div>
      <div className={css.bar}>
        {p.out ? (
          <p>Bu məhsul hazırda bitib.</p>
        ) : (
          <>
            <Stepper name={p.name} qty={qty} min={1} onChange={(n) => setQty(Math.min(MAX_QTY, n))} />
            <button type="button" className={ui.btn} onClick={add}>Səbətə at <span>{money(unitPrice(p, chosen) * qty)}</span></button>
          </>
        )}
      </div>
    </Dialog>
  );
}
