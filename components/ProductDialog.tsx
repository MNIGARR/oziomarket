"use client";

import { useState, type MouseEvent } from "react";
import { customMeal } from "@/lib/customMeal";
import { picOf } from "@/lib/builder";
import { addLine } from "@/lib/cartStore";
import type { Item } from "@/lib/catalog";
import { flyToBasket } from "@/lib/fly";
import { money } from "@/lib/format";
import { MAX_QTY, choicesOf, choicesValid, imageOf, unitPrice, venueIdOf } from "@/lib/order";
import { venueOf, type Group } from "@/lib/venues";
import Dialog from "./Dialog";
import FavButton from "./FavButton";
import FoodStack from "./FoodStack";
import { Stepper } from "./Form";
import { sceneOf } from "./ItemPhoto";
import css from "./ProductDialog.module.css";
import ui from "./ui.module.css";

export default function ProductDialog({ item: p, onClose }: { item: Item; onClose: () => void }) {
  const [custom, setCustom] = useState(false);
  return <ProductForm key={String(custom)} item={custom ? customMeal(p) : p} original={p} toggle={() => setCustom(!custom)} onClose={onClose} />;
}

function ProductForm({ item: p, original, toggle, onClose }: { item: Item; original: Item; toggle: () => void; onClose: () => void }) {
  const groups = p.groups ?? [];
  const [replay, setReplay] = useState(0);
  const [step, setStep] = useState(0);
  const [chosen, setChosen] = useState(() => p.build ? [] : groups.filter((g) => g.required).map((g) => g.choices[0].id));
  const [qty, setQty] = useState(1);
  const current = p.build ? groups[step] : undefined;
  const visible = current ? groups.slice(0, step + 1).flatMap((g) =>
    g.choices.filter((c) => chosen.includes(c.id)).map((c) => c.id)
  ) : chosen;
  const scene = sceneOf(p, visible, !current);
  const ready = !current?.required || current.choices.some((c) => chosen.includes(c.id));

  const pick = (g: Group, id: string) =>
    setChosen((now) => {
      if (g.many) return now.includes(id) ? now.filter((c) => c !== id) : [...now, id];
      return [...now.filter((c) => !g.choices.some((x) => x.id === c)), id];
    });
  const add = (e: MouseEvent) => {
    if (p.build && (current || !choicesValid(p, chosen))) return;
    flyToBasket(e.currentTarget.closest("dialog")?.querySelector("canvas, img"), { src: imageOf(p, chosen) });
    addLine(p, chosen, qty);
    onClose();
  };

  const about = (
    <>
      <div className="fav-title"><h2>{p.name}</h2><FavButton kind="items" id={original.id} name={p.name} /></div>
      <p className={css.price}><b>{money(p.price)}</b>{p.was && <s>{money(p.was)}</s>}<span>{p.unit}</span></p>
      {p.recipe && <button type="button" className={css.replay} onClick={() => setReplay(n => n + 1)}>↻ Yenidən göstər</button>}
      {original.customizable && <button type="button" className={css.mode} onClick={toggle}>
        {p.build ? "← Hazır reseptə qayıt" : "Sıfırdan yığ →"}
      </button>}
      <p>{p.text}</p>
      <p className={css.from}>{venueOf(venueIdOf(p))?.name}</p>
    </>
  );
  const options = (current ? [current] : groups).map((g) => (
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
  ));
  const bar = (
    <div className={css.bar}>
      {p.out ? (
        <p>Bu məhsul hazırda bitib.</p>
      ) : current ? (
        <>
          {step > 0 && <button type="button" className={css.back} onClick={() => setStep(step - 1)}>← Geri</button>}
          <button type="button" className={ui.btn} disabled={!ready} onClick={() => setStep(step + 1)}>
            {groups[step + 1] ? "Davam et" : p.build === "burger" ? "Üst çörəyi qoy" : "Tamamla"}
            <span>{money(unitPrice(p, visible) * qty)}</span>
          </button>
        </>
      ) : (
        <>
          <Stepper name={p.name} qty={qty} min={1} onChange={(n) => setQty(Math.min(MAX_QTY, n))} />
          <button type="button" className={ui.btn} onClick={add}>Səbətə at <span>{money(unitPrice(p, chosen) * qty)}</span></button>
        </>
      )}
    </div>
  );

  // Solda məhsulun özü, sağda seçimləri. Seçimi olmayan məhsulun məlumatı sağa keçir.
  const plain = !groups.length;
  return (
    <Dialog title={p.name} onClose={onClose} wide="board">
      <div className={css.board} data-plain={plain || undefined}>
        <div className={css.dish}>
          <div className={css.stage}>
            {scene ? <FoodStack key={replay} scene={scene} /> : <img className={css.photo} src={imageOf(p, chosen)} alt="" width={480} height={360} />}
          </div>
          {!plain && <div className={css.body}>{about}</div>}
        </div>
        <div className={css.parts}>
          {!plain && <h3>{scene ? "İnqrediyentlər" : "Seçimlər"}</h3>}
          <div className={css.body} key={step}>
            {p.build && (
              <div className={css.progress} aria-live="polite">
                {current ? `Addım ${step + 1} / ${groups.length} · ${current.id === "bulka" ? "Alt çörəyi seçin" : current.name}` : "Hazırdır!"}
                <progress value={step} max={groups.length} />
              </div>
            )}
            {p.build && !current ? (
              <>
                <p>{choicesOf(p, chosen).map((c) => c.name).join(", ")}</p>
                <button type="button" className={css.back} onClick={() => setStep(step - 1)}>← Seçimləri dəyiş</button>
              </>
            ) : plain ? about : options}
          </div>
          {bar}
        </div>
      </div>
    </Dialog>
  );
}
