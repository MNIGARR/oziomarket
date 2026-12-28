"use client";

import Link from "next/link";
import { useEffect, useState, type CSSProperties } from "react";
import { money } from "@/lib/format";
import { DEMO } from "@/lib/heroes";
import { BONUS_RATE, EXTRA, LEMONS, LEMON_BONUS, PER_MANAT, PRICE, REGROW, RIPE, artOf, bonusMoney, careProblem, isRipe, lemonsOf, progressOf, saplingProblem, stageOf, type Care, type Garden } from "@/lib/lomiozio";
import { buySapling, giveCare, harvest, orderDelivered, plant, resetGarden, useGarden } from "@/lib/lomiozioStore";
import css from "./Lomiozio.module.css";
import ui from "./ui.module.css";

const art = (name: string) => `/lomiozio/${name}.webp`;
const DEMO_ORDER = 30;

/** Limonların tacdakı yeri, şəklin faizi ilə: soldan, yuxarıdan */
const spots = [[27.5, 22], [41, 14.5], [60, 16], [74, 23.5], [49, 24.5], [34, 32.5], [63.5, 31.5], [47, 37], [76, 34], [21.5, 30]];
const Lemons = ({ count, falling, onEnd }: { count: number; falling?: boolean; onEnd?: () => void }) => (
  <span className={css.lemons} data-falling={falling || undefined}>
    {spots.slice(0, count).map(([x, y], i) => (
      <img key={i} src={art("lemon")} alt="" style={{ left: `${x}%`, top: `${y}%`, "--i": i } as CSSProperties} onAnimationEnd={i === count - 1 ? onEnd : undefined} />
    ))}
  </span>
);

const cares: { id: Care; name: string; text: string; note: string }[] = [
  { id: "gubre", name: "Gübrə", text: "Ağacı bir pillə böyüdür.", note: "Ağac böyüdü!" },
  { id: "vitamin", name: "Vitamin", text: "Məhsula bir limon əlavə edir.", note: "+1 limon" },
];

const rules = [
  `Çatdırılan sifarişdə xərclədiyiniz hər manata ${PER_MANAT} bonus verilir.`,
  "Fidan əkiləndən sonra hər çatdırılan sifariş bir gübrə və bir vitamin almağa imkan verir.",
  `${RIPE} gübrədən sonra ${LEMONS} limon yetişir. Vitaminlə ${LEMONS + EXTRA} limona qədər yığmaq olar.`,
  `Hər limon ${LEMON_BONUS} bonusdur. Limonlar yığılandan sonra ağac yenidən məhsul verir: bunun üçün ${RIPE - REGROW} gübrə kifayətdir.`,
  `${BONUS_RATE} bonus 1 manatdır. Bonusu səbətdə endirim kimi də işlədə bilərsiniz.`,
];

function headline(g: Garden): [string, string] {
  if (g.tree === "none") return ["Dibçəyiniz boşdur", "Bonusla limon fidanı alın və dibçəyə əkin."];
  if (g.tree === "bought") return ["Fidanınız hazırdır", "İndi onu dibçəyə əkin."];
  if (isRipe(g)) return [stageOf(g), `${lemonsOf(g)} limon yığıb ${lemonsOf(g) * LEMON_BONUS} bonus qazanın.`];
  return [stageOf(g), `Limonların yetişməsinə ${progressOf(g).left} gübrə qalıb. Hazırda ${lemonsOf(g)} limon gözlənilir.`];
}

function Buy({ image, name, text, price, problem, onBuy }: { image: string; name: string; text: string; price: number; problem: string | null; onBuy: () => void }) {
  return (
    <li>
      <span className={css.pic}><img src={art(image)} alt="" /></span>
      <p><b>{name}</b>{text}{problem && <small>{problem}</small>}</p>
      <button type="button" className={ui.btn} disabled={!!problem} onClick={onBuy} aria-label={`${name}: ${price} bonusa al`}>{price} bonusa al</button>
    </li>
  );
}

export default function Lomiozio() {
  const g = useGarden();
  const [note, setNote] = useState({ n: 0, text: "" });
  const [fallen, setFallen] = useState(0);
  const say = (text: string) => setNote(({ n }) => ({ n: n + 1, text }));

  const image = artOf(g);
  const next = artOf({ ...g, tree: "planted", grown: g.tree === "planted" ? Math.min(RIPE, g.grown + 1) : 0 });
  // Növbəti pillənin şəkli əvvəlcədən yüklənir ki, ağac böyüyəndə səhnə boş qalmasın
  useEffect(() => { new Image().src = art(next); }, [next]);

  if (!g.ready) return <div className={css.garden}><div className={css.scene} /></div>;

  const [title, text] = headline(g);
  const { all, done } = progressOf(g);
  const pick = () => {
    const n = harvest();
    if (!n) return;
    say(`${n} limon yığıldı: +${n * LEMON_BONUS} bonus`);
    if (!matchMedia("(prefers-reduced-motion: reduce)").matches) setFallen(n);
  };

  return (
    <>
      <div className={css.garden}>
        <div className={css.scene}>
          <div className={css.plant}>
            <div key={image} className={css.pop}>
              <img src={art(image)} width={700} height={1080} alt={g.tree !== "planted" ? "Boş dibçək" : isRipe(g) ? "Dibçəkdə limonları yetişmiş ağac" : `Dibçəkdə: ${stageOf(g).toLocaleLowerCase("az")}`} />
              {isRipe(g) && <Lemons count={lemonsOf(g)} />}
            </div>
            {fallen > 0 && <Lemons count={fallen} falling onEnd={() => setFallen(0)} />}
          </div>
          {g.tree === "bought" && <img className={css.sapling} src={art("sapling")} alt="Əkilməyi gözləyən limon fidanı" />}
          <p className={css.note} role="status">{note.text && <span key={note.n}>{note.text}</span>}</p>
        </div>

        <div className={css.side}>
          <p className={css.bonus}><span>Bonusunuz{g.bonus > 0 && <small>Səbətdə {money(bonusMoney(g.bonus))} endirim</small>}</span><b>{g.bonus}</b></p>
          <section className={ui.panel}>
            <h2>{title}</h2>
            <p className={css.text}>{text}</p>
            {g.tree === "planted" && (
              <span className={css.meter} role="img" aria-label={`Keçilən pillə: ${done}, cəmi: ${all}`}>
                {Array.from({ length: all }, (_, i) => <i key={i} data-on={i < done || undefined} />)}
              </span>
            )}
            {g.tree === "bought" && <button type="button" className={`${ui.btn} ${css.main}`} onClick={() => { plant(); say("Fidan əkildi!"); }}>Dibçəyə ək</button>}
            {isRipe(g) && <button type="button" className={`${ui.btn} ${css.main}`} onClick={pick}>Limonları yığ</button>}
            {g.tree === "none" && (
              <ul className={css.shop}>
                <Buy image="sapling" name="Limon fidanı" text="Bir dəfə alınır." price={PRICE.sapling} problem={saplingProblem(g)} onBuy={buySapling} />
              </ul>
            )}
            {g.tree === "planted" && !isRipe(g) && (
              <ul className={css.shop}>
                {cares.map((c) => (
                  <Buy key={c.id} image={c.id} name={c.name} text={c.text} price={PRICE[c.id]} problem={careProblem(g, c.id)} onBuy={() => { if (giveCare(c.id)) say(c.note); }} />
                ))}
              </ul>
            )}
          </section>
          <Link href="/marketplace" className={ui.ghost}>Alış-veriş et, bonus qazan</Link>
          {DEMO && (
            <div className={css.demo}>
              <p><b>Nümunə rejimi.</b> Sifariş vermədən ağacın necə böyüdüyünə baxa bilərsiniz.</p>
              <button type="button" className={ui.ghost} onClick={() => orderDelivered(DEMO_ORDER)}>{DEMO_ORDER} manatlıq sifariş əlavə et</button>
              <button type="button" className={ui.link} onClick={() => { resetGarden(); setNote({ n: 0, text: "" }); }}>Yenidən başla</button>
            </div>
          )}
        </div>
      </div>

      <section className={css.rules}>
        <h2>Qaydalar</h2>
        <ul>{rules.map((r) => <li key={r}>{r}</li>)}</ul>
      </section>
    </>
  );
}
