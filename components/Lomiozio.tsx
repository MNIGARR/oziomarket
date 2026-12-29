"use client";

import Link from "next/link";
import { useEffect, useImperativeHandle, useRef, useState, type CSSProperties, type PointerEvent, type Ref } from "react";
import { money } from "@/lib/format";
import { DEMO } from "@/lib/heroes";
import { BONUS_RATE, EXTRA, LEMONS, LEMON_BONUS, PER_MANAT, PRICE, REGROW, RIPE, artOf, bonusMoney, careProblem, isRipe, lemonsOf, progressOf, saplingProblem, stageOf, type Care, type Garden } from "@/lib/lomiozio";
import { buySapling, giveCare, harvest, orderDelivered, plant, resetGarden, useGarden, waterTree } from "@/lib/lomiozioStore";
import { pouring } from "@/lib/pouring";
import { wateringCan, type WateringCan } from "@/lib/watering";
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

type CanHandle = { pour: () => void; stop: () => void };
/**
 * Susəpən (lib/watering.ts): tutub dibçəyə tərəf çəkəndə qalxıb su tökür, buraxanda yerinə qayıdır. Toxunanda, klaviatura və ya düymə ilə (ref.pour) özü sulayır.
 * dry: torpağa tökülən gübrə və ya vitamin (lib/pouring.ts). Şəkillər açılmasa, sulama animasiyasız olur.
 */
function Can({ dry, onWater, onReady, ref }: { dry: Care | null; onWater: () => void; onReady: () => void; ref: Ref<CanHandle> }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [can, setCan] = useState<WateringCan | null>(null);
  const [used, setUsed] = useState(false);
  /** Susəpən yerində deyil: ipucu yazısı görünmür */
  const [away, setAway] = useState(false);
  const drag = useRef<{ id: number; x: number; y: number; far: boolean } | null>(null);
  const on = useRef({ onWater, onReady });
  useEffect(() => { on.current = { onWater, onReady }; });

  useEffect(() => {
    let gone = false, made: WateringCan | null = null;
    const sheet = load("susepen"), gap = load("yer");
    Promise.all([sheet.decode(), gap.decode()]).then(() => {
      if (!gone) setCan((made = wateringCan(canvas.current!, sheet, gap, () => on.current.onWater(), () => on.current.onReady(), () => setAway(false))));
    }, () => {});
    return () => { gone = true; made?.stop(); };
  }, []);

  /** Səhifə açılanda torpaqda olan gübrə yenidən tökülmür */
  const opened = useRef(false);
  useEffect(() => {
    if (!can) return;
    const settled = !opened.current || still();
    opened.current = true;
    if (!dry) return can.clear();
    let gone = false;
    const jar = load(`tok-${dry}`);
    jar.decode().then(() => { if (!gone) can.sprinkle(pouring(dry, jar), settled); }, () => {});
    return () => { gone = true; };
  }, [can, dry]);

  const pour = () => {
    if (!can || still()) return onWater();
    setAway(true);
    can.pour();
  };
  useImperativeHandle(ref, () => ({ pour, stop() { setAway(false); can?.stop(); } }));

  const down = (e: PointerEvent) => {
    if (e.button || drag.current) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    drag.current = { id: e.pointerId, x: e.clientX, y: e.clientY, far: false };
    can!.grab(e.clientX, e.clientY);
    setUsed(true);
    setAway(true);
  };
  const move = (e: PointerEvent) => {
    const d = drag.current;
    if (d?.id !== e.pointerId) return;
    d.far ||= Math.hypot(e.clientX - d.x, e.clientY - d.y) > 8;
    can!.move(e.clientX, e.clientY);
  };
  const up = (e: PointerEvent, tap: boolean) => {
    const d = drag.current;
    if (d?.id !== e.pointerId) return;
    drag.current = null;
    can!.drop();
    if (tap && !d.far) pour();
  };

  return (
    <>
      <canvas ref={canvas} className={css.water} aria-hidden="true" />
      {can && (
        <button type="button" className={css.can} aria-label="Susəpənlə sula" onPointerDown={down} onPointerMove={move} onPointerUp={(e) => up(e, true)} onPointerCancel={(e) => up(e, false)} onClick={(e) => { if (!e.detail) pour(); }}>
          {(dry || !used) && !away && <span aria-hidden="true" data-dry={!!dry || undefined}>{dry ? "Dibçəyə çəkin" : "Tutub sulayın"}</span>}
        </button>
      )}
    </>
  );
}

const cares: { id: Care; name: string; text: string }[] = [
  { id: "gubre", name: "Gübrə", text: "Ağacı bir pillə böyüdür." },
  { id: "vitamin", name: "Vitamin", text: "Məhsula bir limon əlavə edir." },
];
/** Sulayandan sonra çıxan yazı */
const effect = { gubre: "Ağac böyüdü!", vitamin: "+1 limon" };

const rules = [
  `Çatdırılan sifarişdə xərclədiyiniz hər manata ${PER_MANAT} bonus verilir.`,
  "Fidan əkiləndən sonra hər çatdırılan sifariş bir gübrə və bir vitamin almağa imkan verir.",
  "Gübrə və vitamin ağacı sulayandan sonra təsir edir. Sulamaq üçün susəpəni tutub dibçəyə tərəf çəkin. Su pulsuzdur, ağacı istədiyiniz vaxt sulaya bilərsiniz.",
  `${RIPE} gübrədən sonra ${LEMONS} limon yetişir. Vitaminlə ${LEMONS + EXTRA} limona qədər yığmaq olar.`,
  `Hər limon ${LEMON_BONUS} bonusdur. Limonlar yığılandan sonra ağac yenidən məhsul verir: bunun üçün ${RIPE - REGROW} gübrə kifayətdir.`,
  `${BONUS_RATE} bonus 1 manatdır. Bonusu səbətdə endirim kimi də işlədə bilərsiniz.`,
];

function headline(g: Garden): [string, string] {
  if (g.tree === "none") return ["Dibçəyiniz boşdur", "Bonusla limon fidanı alın və dibçəyə əkin."];
  if (g.tree === "bought") return ["Fidanınız hazırdır", "Fidanı tutub dibçəyə aparın və ya düyməni basın."];
  if (g.dry) return ["İndi ağacı sulayın", `${g.dry === "gubre" ? "Gübrə torpaqdadır, ağac sulayandan sonra böyüyəcək." : "Vitamin torpaqdadır, limon sulayandan sonra əlavə olunacaq."} Susəpəni dibçəyə tərəf çəkin və ya düyməni basın.`];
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
  const pot = useRef<HTMLDivElement>(null);
  const sapling = useRef<SaplingHandle>(null);
  const can = useRef<CanHandle>(null);
  const say = (text: string) => setNote(({ n }) => ({ n: n + 1, text }));

  const image = artOf(g);
  const next = artOf(isRipe(g) ? { ...g, grown: REGROW, harvests: 1 } : { ...g, tree: "planted", grown: g.tree === "planted" ? g.grown + 1 : 0 });
  // Növbəti pillənin şəkli əvvəlcədən yüklənir ki, ağac su töküləndə gecikmədən böyüsün
  useEffect(() => { load(next); }, [next]);

  // Gübrə və vitamin qablarının kadrları yalnız ağac əkiləndən sonra lazımdır
  const planted = g.tree === "planted";
  useEffect(() => { if (planted && !still()) ["tok-gubre", "tok-vitamin"].forEach(load); }, [planted]);

  if (!g.ready) return <div className={css.garden}><div className={css.scene} /></div>;

  const [title, text] = headline(g);
  const { all, done: passed } = progressOf(g);
  const water = () => {
    const care = waterTree();
    say(care ? effect[care] : g.tree === "planted" ? "Ağac sulandı!" : "Torpaq sulandı!");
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
            <Can ref={can} dry={g.dry} onWater={water} onReady={() => say("İndi ağacı sulayın")} />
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
            {g.dry && <button type="button" className={`${ui.btn} ${css.main}`} onClick={() => can.current?.pour()}>Ağacı sula</button>}
            {isRipe(g) && <button type="button" className={`${ui.btn} ${css.main}`} onClick={pick}>Limonları yığ</button>}
            {g.tree === "none" && (
              <ul className={css.shop}>
                <Buy image="sapling" name="Limon fidanı" text="Bir dəfə alınır." price={PRICE.sapling} problem={saplingProblem(g)} onBuy={buySapling} />
              </ul>
            )}
            {g.tree === "planted" && !g.dry && !isRipe(g) && (
              <ul className={css.shop}>
                {cares.map((c) => (
                  <Buy key={c.id} image={c.id} name={c.name} text={c.text} price={PRICE[c.id]} problem={careProblem(g, c.id)} onBuy={() => giveCare(c.id)} />
                ))}
              </ul>
            )}
          </section>
          <Link href="/marketplace" className={ui.ghost}>Alış-veriş et, bonus qazan</Link>
          {DEMO && (
            <div className={css.demo}>
              <p><b>Nümunə rejimi.</b> Sifariş vermədən ağacın necə böyüdüyünə baxa bilərsiniz.</p>
              <button type="button" className={ui.ghost} onClick={() => orderDelivered(DEMO_ORDER)}>{DEMO_ORDER} manatlıq sifariş əlavə et</button>
              <button type="button" className={ui.link} onClick={() => { resetGarden(); can.current?.stop(); setNote({ n: 0, text: "" }); }}>Yenidən başla</button>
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
