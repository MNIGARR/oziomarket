"use client";

import Link from "next/link";
import { useEffect, useImperativeHandle, useLayoutEffect, useRef, useState, type ChangeEvent, type CSSProperties, type PointerEvent, type Ref, type RefObject } from "react";
import { money } from "@/lib/format";
import { DEMO } from "@/lib/heroes";
import { BONUS_RATE, BOOST, EXTRA, LEMONS, LIM_BONUS, PER_MANAT, PRICE, REGROW, RIPE, WATERS, artOf, bonusMoney, careProblem, isRipe, isThirsty, lemonsOf, progressOf, saplingProblem, stageOf, type Care, type Garden } from "@/lib/lomiozio";
import { clearBackdrop, setBackdrop, useBackdrop } from "@/lib/lomiozioFon";
import { buySapling, giveCare, harvest, nextDay, orderDelivered, plant, resetGarden, spendLim, useGarden, waterTree } from "@/lib/lomiozioStore";
import { pouring } from "@/lib/pouring";
import { wateringCan, type WateringCan } from "@/lib/watering";
import Icon from "./Icon";
import css from "./Lomiozio.module.css";
import Sapling, { type SaplingHandle } from "./Sapling";
import ui from "./ui.module.css";

const art = (name: string) => `/lomiozio/${name}.webp`;
const DEMO_ORDER = 30;

/** Limonların ripe10.webp-dəki yeri, şəklin faizi ilə: soldan, yuxarıdan. Yetişmiş limonlar şəklin özündədir, bunlar yalnız düşəndə görünür. */
const spots = [[25.1, 23.7], [39.8, 16], [61.4, 17.6], [76.4, 25.1], [49.2, 26.6], [32, 35.4], [65.3, 34.6], [46.8, 40.5], [78, 35.8], [18.8, 31.8]];
/** Limonlar taxtaya düşür, oradan lim sayğacına (purse) uçur. onLand hər limon üçün bir dəfə çağırılır. */
function Falling({ count, purse, onLand }: { count: number; purse: RefObject<HTMLElement | null>; onLand: () => void }) {
  const box = useRef<HTMLSpanElement>(null);
  const land = useRef(onLand);
  useEffect(() => { land.current = onLand; });
  useEffect(() => {
    const tree = box.current!.getBoundingClientRect(), to = purse.current!.querySelector("img")!.getBoundingClientRect();
    const flights = [...box.current!.children].map((lemon, i) => {
      const r = lemon.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height / 2;
      const at = (dx: number, dy: number, size = 1) => `translate(-50%, -50%) translate(${dx}px, ${dy}px) scale(${size})`;
      const ground = tree.top + tree.height * 0.87 - y;
      const flight = lemon.animate([
        { transform: at(0, 0), easing: "cubic-bezier(.5, 0, .9, .6)" },
        { transform: at(0, ground), offset: 0.3, easing: "ease-out" },
        { transform: at(0, ground - tree.height * 0.05), offset: 0.38, easing: "ease-in" },
        { transform: at(0, ground), offset: 0.46 },
        { transform: at(0, ground), offset: 0.52, easing: "cubic-bezier(.5, 0, .3, 1)" },
        { transform: at(to.left + to.width / 2 - x, to.top + to.height / 2 - y, to.width / r.width) },
      ], { duration: 1900, delay: i * 90, fill: "both" });
      flight.onfinish = () => land.current();
      return flight;
    });
    return () => flights.forEach((f) => f.cancel());
  }, [purse]);
  return <span ref={box} className={css.lemons}>{spots.slice(0, count).map(([x, y], i) => <img key={i} src={art("lemon")} alt="" style={{ left: `${x}%`, top: `${y}%` }} />)}</span>;
}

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
 * own: arxada müştərinin şəklidir. thirsty: ağac bu gün sulanmayıb.
 */
function Can({ dry, own, thirsty, onWater, onReady, ref }: { dry: Care | null; own: boolean; thirsty: boolean; onWater: () => void; onReady: () => void; ref: Ref<CanHandle> }) {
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

  // Fon dəyişən kadrda susəpən itib qayıtmasın deyə, ekrana çıxmazdan əvvəl
  useLayoutEffect(() => { can?.backdrop(own); }, [can, own]);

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
          {(dry || thirsty || !used) && !away && <span aria-hidden="true" data-dry={!!dry || undefined}>{dry ? "Dibçəyə çəkin" : "Tutub sulayın"}</span>}
        </button>
      )}
    </>
  );
}

const cares: { id: Care; name: string; text: string }[] = [
  { id: "gubre", name: "Gübrə", text: `Böyüməni ${BOOST.gubre} sulama qədər sürətləndirir.` },
  { id: "vitamin", name: "Vitamin", text: `Böyüməni ${BOOST.vitamin} sulama qədər sürətləndirir və bir limon əlavə edir.` },
];
/** Sulayandan sonra çıxan yazı */
function watered(g: Garden) {
  if (g.tree !== "planted") return "Torpaq sulandı!";
  if (isRipe(g)) return "Ağac sulandı!";
  const { care, moved, grew } = waterTree();
  if (!moved) return "Ağac bu gün artıq sulanıb";
  if (care === "vitamin") return grew ? "+1 limon, ağac böyüdü!" : "+1 limon";
  return grew ? "Ağac böyüdü!" : "Ağac sulandı, böyüyür!";
}

const rules = [
  `Çatdırılan sifarişdə xərclədiyiniz hər manata ${PER_MANAT} bonus verilir.`,
  "Fidan əkiləndən sonra hər çatdırılan sifariş bir gübrə və bir vitamin almağa imkan verir.",
  "Ağac sulandıqca böyüyür. Sulamaq üçün susəpəni tutub dibçəyə tərəf çəkin. Su pulsuzdur, amma böyüməyə gündə bir sulama sayılır.",
  `Gübrə və vitamin böyüməni sürətləndirir: gübrə ${BOOST.gubre} sulamanı, vitamin ${BOOST.vitamin} sulamanı əvəz edir. Onlar ağacı sulayandan sonra təsir edir.`,
  `${RIPE * WATERS} sulamadan sonra ${LEMONS} limon yetişir. Vitaminlə ${LEMONS + EXTRA} limona qədər yığmaq olar.`,
  `Yığılan hər limon 1 lim kimi saxlanır. 1 lim ${LIM_BONUS} bonusdur, istədiyiniz vaxt bonusa çevirə bilərsiniz.`,
  `Limonlar yığılandan sonra ağac yenidən məhsul verir: bunun üçün ${(RIPE - REGROW) * WATERS} sulama kifayətdir.`,
  `${BONUS_RATE} bonus 1 manatdır. Bonusu səbətdə endirim kimi də işlədə bilərsiniz.`,
];

function headline(g: Garden): [string, string] {
  if (g.tree === "none") return ["Dibçəyiniz boşdur", "Bonusla limon fidanı alın və dibçəyə əkin."];
  if (g.tree === "bought") return ["Fidanınız hazırdır", "Fidanı tutub dibçəyə aparın və ya düyməni basın."];
  if (g.dry) return ["İndi ağacı sulayın", `${g.dry === "gubre" ? "Gübrə torpaqdadır, ağac sulayandan sonra böyüyəcək." : "Vitamin torpaqdadır, sulayandan sonra təsir edəcək."} Susəpəni dibçəyə tərəf çəkin və ya düyməni basın.`];
  if (isRipe(g)) return [stageOf(g), `${lemonsOf(g)} limon yığıb ${lemonsOf(g)} lim qazanın.`];
  return [stageOf(g), `Limonların yetişməsinə ${progressOf(g).left} sulama qalıb, ${lemonsOf(g)} limon gözlənilir. ${isThirsty(g) ? "Ağac bu gün hələ sulanmayıb." : "Ağac bu gün sulanıb, sabah yenidən sulayın."}`];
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

/** Müştəri dibçəyin arxasına öz şəklini qoyur. Kamera düyməsi yalnız telefon və planşetdə görünür: Android-də şəkil seçimi kameranı təklif etməyə bilər. */
function Backdrop({ photo, say }: { photo: string; say: (text: string) => void }) {
  const pick = async (file?: File) => {
    if (!file) return;
    say("Şəkil hazırlanır…");
    await load("taxta").decode().catch(() => {});
    const result = await setBackdrop(file);
    say({ saved: "Fon dəyişdi!", unsaved: "Fon dəyişdi, amma yadda saxlanmadı", failed: "Bu şəkil açılmadı. JPG və ya PNG seçin." }[result]);
  };
  const file = { type: "file", accept: "image/*", className: "sr", onChange: (e: ChangeEvent<HTMLInputElement>) => { pick(e.target.files?.[0]); e.target.value = ""; } };
  return (
    <>
      <label><input {...file} aria-label="Fonu dəyiş" /><Icon name="pencil" /><span>Fonu dəyiş</span></label>
      <label className={css.camera}><input {...file} capture="environment" aria-label="Kamera ilə şəkil çək" /><Icon name="camera" /><span>Şəkil çək</span></label>
      {photo && <button type="button" onClick={clearBackdrop} aria-label="Şəkli sil"><Icon name="close" /><span>Şəkli sil</span></button>}
    </>
  );
}

export default function Lomiozio() {
  const g = useGarden();
  const { photo } = useBackdrop();
  const [note, setNote] = useState({ n: 0, text: "" });
  /** Yığılan limonlar: neçəsi düşdü, neçəsi hələ sayğaca çatmayıb */
  const [fallen, setFallen] = useState({ count: 0, air: 0 });
  const purse = useRef<HTMLParagraphElement>(null);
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
  const thirsty = isThirsty(g);
  const pick = () => {
    const n = harvest();
    if (!n) return;
    say(`${n} limon yığıldı: +${n} lim`);
    if (!still()) setFallen({ count: n, air: n });
  };
  const land = () => {
    setFallen(({ count, air }) => ({ count, air: air - 1 }));
    purse.current?.animate([{ scale: 1.15 }, { scale: 1 }], 220);
  };

  return (
    <>
      <div className={css.garden}>
        <div className={css.scene} data-photo={!!photo || undefined}>
          {photo && <img className={css.photo} src={photo} alt="" />}
          <div ref={pot} className={css.plant}>
            <Plant image={image} beat={note.n} alt={g.tree !== "planted" ? "Boş dibçək" : isRipe(g) ? "Dibçəkdə limonları yetişmiş ağac" : `Dibçəkdə: ${stageOf(g).toLocaleLowerCase("az")}`} />
            {g.tree === "bought" && <span className={css.target} />}
            <Can ref={can} dry={g.dry} own={!!photo} thirsty={thirsty} onWater={() => say(watered(g))} onReady={() => say("İndi ağacı sulayın")} />
            {fallen.air > 0 && <Falling count={fallen.count} purse={purse} onLand={land} />}
          </div>
          {g.tree === "bought" && <Sapling ref={sapling} pot={pot} onPlant={() => { plant(); say("Fidan əkildi!"); }} onMiss={() => say("Fidanı dibçəyin üstündə buraxın")} />}
          <div className={css.bar}>
            <Backdrop photo={photo} say={say} />
            <p ref={purse} className={css.lim}><img src={art("lemon")} alt="" /><b>{g.lim - fallen.air}</b> lim</p>
          </div>
          <p className={css.note} role="status">{note.text && <span key={note.n}>{note.text}</span>}</p>
        </div>

        <div className={css.side}>
          <div className={css.bonus}>
            <p>Bonusunuz{g.bonus > 0 && <small>Səbətdə {money(bonusMoney(g.bonus))} endirim</small>}</p><b>{g.bonus}</b>
            {g.lim > 0 && !fallen.air && <button type="button" onClick={() => { say(`+${g.lim * LIM_BONUS} bonus`); spendLim(); }}>{g.lim} limi {g.lim * LIM_BONUS} bonusa çevir</button>}
          </div>
          <section className={ui.panel}>
            <h2>{title}</h2>
            <p className={css.text}>{text}</p>
            {g.tree === "planted" && (
              <span className={css.meter} role="img" aria-label={`Keçilən pillə: ${Math.floor(passed)}, cəmi: ${all}`}>
                {Array.from({ length: all }, (_, i) => <i key={i} style={{ "--k": Math.min(1, Math.max(0, passed - i)) } as CSSProperties} />)}
              </span>
            )}
            {g.tree === "bought" && <button type="button" className={`${ui.btn} ${css.main}`} onClick={() => sapling.current?.plant()}>Dibçəyə ək</button>}
            {(g.dry || thirsty) && <button type="button" className={`${ui.btn} ${css.main}`} onClick={() => can.current?.pour()}>Ağacı sula</button>}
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
              {planted && !isRipe(g) && !thirsty && <button type="button" className={ui.ghost} onClick={nextDay}>Növbəti günə keç</button>}
              <button type="button" className={ui.link} onClick={() => { resetGarden(); can.current?.stop(); setFallen({ count: 0, air: 0 }); setNote({ n: 0, text: "" }); }}>Yenidən başla</button>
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
