"use client";

import Link from "next/link";
import { useRef, useState, type ReactNode } from "react";
import { CARD, MAX_MESSAGE, boxChoices, boxPrice, countIn, goods, kinds, papers, ribbons, sizeOf, sizes, type Box } from "@/lib/box";
import { changeBox, useBox } from "@/lib/boxStore";
import { addLine } from "@/lib/cartStore";
import type { Item } from "@/lib/catalog";
import { flyToBasket } from "@/lib/fly";
import { calm } from "@/lib/fx";
import { money } from "@/lib/format";
import { useRoll } from "@/lib/useRoll";
import BoxStage from "./BoxStage";
import { Stepper } from "./Form";
import Icon from "./Icon";
import css from "./GiftBox.module.css";

const steps = [["olcu", "Qutu seç"], ["mehsullar", "Məhsulları əlavə et"], ["dekor", "Dekor seç"], ["tesdiq", "Təsdiqlə"]];
const lower = (s: string) => s.toLocaleLowerCase("az");

/** Alsovve qutusunu yığmaq: solda seçimlər, sağda qutunun canlı görünüşü */
export default function GiftBox({ item, children }: { item: Item; children: ReactNode }) {
  const { box, ready } = useBox();
  const [kind, setKind] = useState("");
  /** Müştərinin çatdığı addım, 0-dan */
  const [step, setStep] = useState(0);
  const [error, setError] = useState<"" | "bos" | "kart">("");
  const [added, setAdded] = useState(false);
  const view = useRef<HTMLDivElement>(null);

  const size = sizeOf(box.size), count = countIn(box), price = boxPrice(box);
  const full = count >= size.max;
  const next = sizes[sizes.indexOf(size) + 1];
  const total = useRoll<HTMLElement>(price);
  const shown = goods.filter((g) => !kind || g.kinds.includes(kind));

  const change = (part: Partial<Box>, reached: number) => {
    changeBox(part);
    setStep((s) => Math.max(s, reached));
    setError("");
    setAdded(false);
  };
  const setCount = (id: string, n: number) => {
    const { [id]: old = 0, ...rest } = box.items;
    if (n > old && full) return;
    change({ items: n > 0 ? { ...box.items, [id]: n } : rest }, 1);
  };
  const go = (id: string) => document.getElementById(id)?.scrollIntoView({ behavior: calm() ? "auto" : "smooth", block: id === "tesdiq" ? "center" : "start" });

  const add = () => {
    if (!count) { setError("bos"); return go("mehsullar"); }
    if (box.message.trim() && !box.items[CARD]) { setError("kart"); return go("mesaj"); }
    flyToBasket(view.current, { src: `/hediyye/qutu/bagli-${box.size}.webp` });
    addLine(item, boxChoices(box), 1, box.message.trim() || undefined);
    setStep(3);
    setAdded(true);
  };

  const label = count
    ? `${size.name} qutu: ${goods.filter((g) => box.items[g.id]).map((g) => `${g.name}${box.items[g.id] > 1 ? ` × ${box.items[g.id]}` : ""}`).join(", ")}`
    : `${size.name} qutu, hələ boşdur`;
  const colors = (name: "paper" | "ribbon", legend: string, list: { id: string; name: string }[], pic: string) => (
    <fieldset className={css.colors}>
      <legend>{legend}</legend>
      {list.map((c) => (
        <label key={c.id} title={c.name}>
          <input type="radio" name={name} checked={box[name] === c.id} onChange={() => change({ [name]: c.id }, 2)} aria-label={c.name} />
          <span data-kind={pic}><img src={`/hediyye/qutu/${pic}-${c.id}.webp`} alt="" width={96} height={96} /><i className={css.tick}><Icon name="check" /></i></span>
        </label>
      ))}
    </fieldset>
  );

  return (
    <div className={css.grid} data-ready={ready || undefined}>
      <div className={css.top}>
        {children}
        <ol className={css.steps}>
          {steps.map(([id, name], i) => (
            <li key={id} data-state={i < step ? "oldu" : i === step ? "indi" : undefined}>
              <button type="button" onClick={() => go(id)} aria-current={i === step ? "step" : undefined}>
                <b>{i < step ? <Icon name="check" /> : i + 1}</b><span>{name}</span>
              </button>
            </li>
          ))}
        </ol>
      </div>

      <div className={css.left}>
        <section id="olcu" className={css.panel} aria-labelledby="olcu-basliq">
          <h2 id="olcu-basliq"><b>1</b>Qutunun ölçüsünü seç</h2>
          <div className={css.sizes} role="radiogroup" aria-labelledby="olcu-basliq">
            {sizes.map((s) => {
              const small = count > s.max;
              return (
                <label key={s.id} data-off={small || undefined}>
                  <input type="radio" name="olcu" checked={box.size === s.id} disabled={small} onChange={() => change({ size: s.id }, 1)} />
                  <span>
                    <img src={`/hediyye/qutu/bagli-${s.id}.webp`} alt="" width={560} height={383} />
                    <i className={css.dot} />
                    <strong>{s.name}</strong>
                    <small>{small ? `Seçdiyin ${count} məhsul bura sığmır` : `${s.fits} məhsul üçün uyğun`}</small>
                    <em><Icon name="package" />{s.cm}</em>
                    <u>{money(s.price)}</u>
                  </span>
                </label>
              );
            })}
          </div>
        </section>

        <section id="mehsullar" className={css.panel} aria-labelledby="mehsul-basliq">
          <header>
            <h2 id="mehsul-basliq"><b>2</b>Məhsullarını seç</h2>
            <p role="status"><Icon name="gift" />Seçilən məhsul: <strong>{count} / {size.max}</strong></p>
          </header>
          <div className={css.kinds} role="group" aria-label="Məhsulun növü">
            {kinds.map((k) => <button key={k.id} type="button" aria-pressed={kind === k.id} onClick={() => setKind(k.id)}>{k.icon && <Icon name={k.icon} />}{k.name}</button>)}
          </div>
          <div className={css.near} aria-hidden="true"><BoxStage box={box} label="" /></div>
          <ul className={css.goods}>
            {shown.map((g) => {
              const n = box.items[g.id] ?? 0;
              return (
                <li key={g.id} data-on={n || undefined}>
                  <img src={`/hediyye/qutu/mehsul-${g.id}.webp`} alt="" width={480} height={400} />
                  {n > 0 && <i className={css.tick}><Icon name="check" /></i>}
                  <h3>{g.name}</h3>
                  <p>{money(g.price)}</p>
                  {n ? <Stepper name={g.name} qty={n} onChange={(q) => setCount(g.id, q)} /> : <button type="button" className={css.plus} disabled={full} onClick={() => setCount(g.id, 1)} aria-label={`${g.name}: qutuya əlavə et`}><Icon name="plus" /></button>}
                </li>
              );
            })}
          </ul>
          <div className={css.under}>
            <p role="status">
              {error === "bos" ? <b>Qutu boşdur. Ən azı bir məhsul seç.</b> : full ? <>Qutu doldu. {next ? <button type="button" onClick={() => change({ size: next.id }, 1)}>{next.name} qutuya keç ({next.max} məhsul)</button> : "Bundan böyük qutu yoxdur."}</> : `Daha ${size.max - count} məhsul sığır.`}
            </p>
            {count > 0 && <button type="button" onClick={() => change({ items: {} }, 1)}>Qutunu boşalt</button>}
          </div>
        </section>
      </div>

      <div className={css.right}>
        <section id="dekor" className={`${css.panel} ${css.look}`} aria-label="Qutunun görünüşü və dekoru">
          <div ref={view}><BoxStage box={box} label={label} /></div>
          <div className={css.decor}>
            {colors("paper", "Doldurma kağızı (içlik)", papers, "kagiz")}
            {colors("ribbon", "Qutu lenti", ribbons, "bant")}
          </div>
          <div className={css.message} id="mesaj">
            <label htmlFor="mesaj-metn"><Icon name="pencil" />Hədiyyə kartı (mesaj)</label>
            <div>
              <textarea id="mesaj-metn" rows={2} maxLength={MAX_MESSAGE} value={box.message} onChange={(e) => change({ message: e.target.value }, 2)} placeholder="Karta yazılacaq mesajı daxil et…" aria-describedby="mesaj-say" />
              <small id="mesaj-say">{box.message.length} / {MAX_MESSAGE}</small>
            </div>
            {box.message.trim() && !box.items[CARD] && (
              <p role="alert" data-error={error === "kart" || undefined}>
                Mesaj təbrik kartının içinə yazılır, qutuda isə kart yoxdur.{" "}
                {full ? "Kart üçün qutuda yer aç." : <button type="button" onClick={() => setCount(CARD, 1)}>Kart əlavə et ({money(goods.find((g) => g.id === CARD)!.price)})</button>}
              </p>
            )}
          </div>
        </section>

        <section id="tesdiq" className={css.bar} aria-label="Qutunun hesabı">
          <Icon name="gift" />
          <div>
            <h2>Sənin hədiyyə qutun</h2>
            <p>{count} məhsul, {lower(size.name)} qutu <span>({size.cm})</span></p>
          </div>
          <p className={css.total}>Cəmi: <b ref={total}>{money(price)}</b></p>
          {added
            ? <Link href="/sebet"><Icon name="check" />Səbətə keç</Link>
            : <button type="button" onClick={add}><Icon name="cart" />Səbətə əlavə et</button>}
          <span className="sr" role="status">{added && "Qutu səbətə əlavə edildi."}</span>
        </section>
      </div>
    </div>
  );
}
