"use client";

import Link from "next/link";
import { useEffect, useRef, useState, type CSSProperties } from "react";
import { money } from "@/lib/format";
import { DEMO } from "@/lib/heroes";
import { BONUS_RATE, EXTRA, LEMONS, LEMON_BONUS, PER_MANAT, PRICE, REGROW, RIPE, artOf, bonusMoney, careProblem, isRipe, lemonsOf, progressOf, saplingProblem, stageOf, type Care, type Garden } from "@/lib/lomiozio";
import { buySapling, giveCare, harvest, orderDelivered, plant, resetGarden, useGarden } from "@/lib/lomiozioStore";
import { pouring } from "@/lib/pouring";
import { startWatering } from "@/lib/watering";
import css from "./Lomiozio.module.css";
import Sapling, { type SaplingHandle } from "./Sapling";
import ui from "./ui.module.css";

const art = (name: string) => `/lomiozio/${name}.webp`;
const DEMO_ORDER = 30;

/** Limonların ripe10.webp-dəki yeri, şəklin faizi ilə: soldan, yuxarıdan. Yetişmiş limonlar şəklin özündədir, bunlar yalnız düşəndə görünür. */
const spots = [[25.1, 23.7], [39.8, 16], [61.4, 17.6], [76.4, 25.1], [49.2, 26.6], [32, 35.4], [65.3, 34.6], [46.8, 40.5], [78, 35.8], [18.8, 31.8]];
const Falling = ({ count, onEnd }: { count: number; onEnd: () => void }) => (
  <span className={css.lemons}>
    {spots.slice(0, count).map(([x, y], i) => (
      <img key={i} src={art("lemon")} alt="" style={{ left: `${x}%`, top: `${y}%`, "--i": i } as CSSProperties} onAnimationEnd={i === count - 1 ? onEnd : undefined} />
    ))}
  </span>
);

/** Yüklənmiş şəkillər yaddaşda qalır ki, animasiya klikdən sonra gözləməsin */
const images = new Map<string, HTMLImageElement>();
function load(name: string) {
  let image = images.get(name);
  if (!image) images.set(name, (image = Object.assign(new Image(), { src: art(name), onerror: () => images.delete(name) })));
  return image;
}
const still = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

/** Dibçək ağacla bir şəkildədir: yeni şəkil tam açılana qədər köhnəsi yerində qalır ki, dibçək itməsin. beat dəyişəndə ağac tərpənir. */
function Plant({ image, beat, alt }: { image: string; beat: number; alt: string }) {
  const [shown, setShown] = useState({ image, beat });
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    let gone = false;
    load(image).decode().then(() => { if (!gone) setShown({ image, beat }); }, () => {});
    return () => { gone = true; };
  }, [image, beat]);
  useEffect(() => {
    if (!still()) box.current!.animate([{ transform: "scale(.95, .92)" }, { transform: "none" }], { duration: 600, easing: "cubic-bezier(.3, 1.5, .5, 1)" });
  }, [shown.image, shown.beat]);
  return <div ref={box} className={css.pop}><img src={art(shown.image)} width={700} height={1080} alt={alt} decoding="sync" /></div>;
}

/** Gübrə və ya vitamin tökülür (lib/pouring.ts), sonra susəpən sulayıb yerinə qayıdır (lib/watering.ts). Şəkil açılmasa, ağac animasiyasız böyüyür. */
function Watering({ care, onGrow, onEnd }: { care: Care; onGrow: () => void; onEnd: () => void }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const on = useRef({ onGrow, onEnd });
  useEffect(() => { on.current = { onGrow, onEnd }; });
  useEffect(() => {
    let stop = () => {}, gone = false;
    const sheet = load("susepen"), gap = load("yer");
    const jar = load(`tok-${care}`), pack = jar.decode().then(() => pouring(care, jar), () => null);
    Promise.all([pack, sheet.decode(), gap.decode()]).then(
      ([pack]) => { if (!gone) stop = startWatering(canvas.current!, sheet, gap, pack, () => on.current.onGrow(), () => on.current.onEnd()); },
      () => { if (!gone) { on.current.onGrow(); on.current.onEnd(); } },
    );
    return () => { gone = true; stop(); };
  }, [care]);
  return <canvas ref={canvas} className={css.water} aria-hidden="true" />;
}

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
  if (g.tree === "bought") return ["Fidanınız hazırdır", "Fidanı tutub dibçəyə aparın və ya düyməni basın."];
  if (isRipe(g)) return [stageOf(g), `${lemonsOf(g)} limon yığıb ${lemonsOf(g) * LEMON_BONUS} bonus qazanın.`];
  return [stageOf(g), `Limonların yetişməsinə ${progressOf(g).left} gübrə qalıb. Hazırda ${lemonsOf(g)} limon gözlənilir.`];
}

function Buy({ image, name, text, price, problem, busy, onBuy }: { image: string; name: string; text: string; price: number; problem: string | null; busy?: boolean; onBuy: () => void }) {
  return (
    <li>
      <span className={css.pic}><img src={art(image)} alt="" /></span>
      <p><b>{name}</b>{text}{problem && <small>{problem}</small>}</p>
      <button type="button" className={ui.btn} disabled={!!problem} aria-disabled={busy || undefined} onClick={onBuy} aria-label={`${name}: ${price} bonusa al`}>{price} bonusa al</button>
    </li>
  );
}

export default function Lomiozio() {
  const live = useGarden();
  /** Sulama gedir: before – ağacın sudan əvvəlki halı, done – su artıq tökülüb */
  const [water, setWater] = useState<{ care: Care; before: typeof live; note: string } | null>(null);
  const [done, setDone] = useState(false);
  /** İkiqat klik qulluğu iki dəfə yazmasın */
  const busy = useRef(false);
  // Qulluq dərhal yazılır, amma ağac və mətnlər yalnız su töküləndən sonra dəyişir
  const g = water && !done ? { ...water.before, bonus: live.bonus } : live;
  const [note, setNote] = useState({ n: 0, text: "" });
  const [fallen, setFallen] = useState(0);
  const pot = useRef<HTMLDivElement>(null);
  const sapling = useRef<SaplingHandle>(null);
  const say = (text: string) => setNote(({ n }) => ({ n: n + 1, text }));

  const image = artOf(g);
  const next = artOf(isRipe(g) ? { ...g, grown: REGROW, harvests: 1 } : { ...g, tree: "planted", grown: g.tree === "planted" ? g.grown + 1 : 0 });
  // Növbəti pillənin şəkli əvvəlcədən yüklənir ki, ağac su töküləndə gecikmədən böyüsün
  useEffect(() => { load(next); }, [next]);

  // Susəpənin və qabların kadrları (təxminən 0,9 MB) yalnız ağac əkiləndən sonra lazımdır
  const planted = live.tree === "planted";
  useEffect(() => { if (planted && !still()) ["susepen", "yer", "tok-gubre", "tok-vitamin"].forEach(load); }, [planted]);

  if (!g.ready) return <div className={css.garden}><div className={css.scene} /></div>;

  const [title, text] = headline(g);
  const { all, done: passed } = progressOf(g);
  const care = (id: Care, text: string) => {
    if (busy.current || !giveCare(id)) return;
    if (still()) return say(text);
    busy.current = true;
    setDone(false);
    setWater({ care: id, before: live, note: text });
  };
  const pick = () => {
    const n = harvest();
    if (!n) return;
    say(`${n} limon yığıldı: +${n * LEMON_BONUS} bonus`);
    if (!still()) setFallen(n);
  };

  return (
    <>
      <div className={css.garden}>
        <div className={css.scene}>
          <div ref={pot} className={css.plant}>
            <Plant image={image} beat={note.n} alt={g.tree !== "planted" ? "Boş dibçək" : isRipe(g) ? "Dibçəkdə limonları yetişmiş ağac" : `Dibçəkdə: ${stageOf(g).toLocaleLowerCase("az")}`} />
            {g.tree === "bought" && <span className={css.target} />}
            {water && <Watering care={water.care} onGrow={() => { setDone(true); say(water.note); }} onEnd={() => { setWater(null); busy.current = false; }} />}
            {fallen > 0 && <Falling count={fallen} onEnd={() => setFallen(0)} />}
          </div>
          {g.tree === "bought" && <Sapling ref={sapling} pot={pot} onPlant={() => { plant(); say("Fidan əkildi!"); }} onMiss={() => say("Fidanı dibçəyin üstündə buraxın")} />}
          <p className={css.note} role="status">{note.text && <span key={note.n}>{note.text}</span>}</p>
        </div>

        <div className={css.side}>
          <p className={css.bonus}><span>Bonusunuz{g.bonus > 0 && <small>Səbətdə {money(bonusMoney(g.bonus))} endirim</small>}</span><b>{g.bonus}</b></p>
          <section className={ui.panel}>
            <h2>{title}</h2>
            <p className={css.text}>{text}</p>
            {g.tree === "planted" && (
              <span className={css.meter} role="img" aria-label={`Keçilən pillə: ${passed}, cəmi: ${all}`}>
                {Array.from({ length: all }, (_, i) => <i key={i} data-on={i < passed || undefined} />)}
              </span>
            )}
            {g.tree === "bought" && <button type="button" className={`${ui.btn} ${css.main}`} onClick={() => sapling.current?.plant()}>Dibçəyə ək</button>}
            {isRipe(g) && <button type="button" className={`${ui.btn} ${css.main}`} onClick={pick}>Limonları yığ</button>}
            {g.tree === "none" && (
              <ul className={css.shop}>
                <Buy image="sapling" name="Limon fidanı" text="Bir dəfə alınır." price={PRICE.sapling} problem={saplingProblem(g)} onBuy={buySapling} />
              </ul>
            )}
            {g.tree === "planted" && !isRipe(g) && (
              <ul className={css.shop}>
                {cares.map((c) => (
                  <Buy key={c.id} image={c.id} name={c.name} text={c.text} price={PRICE[c.id]} problem={careProblem(g, c.id)} busy={!!water} onBuy={() => care(c.id, c.note)} />
                ))}
              </ul>
            )}
          </section>
          <Link href="/marketplace" className={ui.ghost}>Alış-veriş et, bonus qazan</Link>
          {DEMO && (
            <div className={css.demo}>
              <p><b>Nümunə rejimi.</b> Sifariş vermədən ağacın necə böyüdüyünə baxa bilərsiniz.</p>
              <button type="button" className={ui.ghost} onClick={() => orderDelivered(DEMO_ORDER)}>{DEMO_ORDER} manatlıq sifariş əlavə et</button>
              <button type="button" className={ui.link} onClick={() => { resetGarden(); setWater(null); busy.current = false; setNote({ n: 0, text: "" }); }}>Yenidən başla</button>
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
