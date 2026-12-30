"use client";

import Link from "next/link";
import { useEffect, useImperativeHandle, useLayoutEffect, useRef, useState, type ChangeEvent, type CSSProperties, type PointerEvent, type Ref, type RefObject } from "react";
import { money } from "@/lib/format";
import { DEMO } from "@/lib/heroes";
import { claimGift } from "@/lib/cartStore";
import { flyToBasket } from "@/lib/fly";
import { BONUS_RATE, BOOST, EXTRA, GIFT, LEMONS, LIM_BONUS, PER_MANAT, PRICE, REGROW, RIPE, WATERS, artOf, bonusMoney, careProblem, crops, isRipe, isThirsty, lemonsOf, lower, progressOf, saplingProblem, stageOf, type Care, type Crop, type Plant as Pot } from "@/lib/lomiozio";
import { clearBackdrop, setBackdrop, useBackdrop } from "@/lib/lomiozioFon";
import { buySapling, giveCare, harvest, nextDay, orderDelivered, plant, resetGarden, spendLim, useGarden, waterTree } from "@/lib/lomiozioStore";
import { pouring } from "@/lib/pouring";
import { wateringCan, type WateringCan } from "@/lib/watering";
import CropGifts from "./CropGifts";
import CropPicker from "./CropPicker";
import Icon from "./Icon";
import css from "./Lomiozio.module.css";
import Sapling, { type SaplingHandle } from "./Sapling";
import ui from "./ui.module.css";

const art = (name: string) => `/lomiozio/${name}.webp`;
const DEMO_ORDER = 30;

/** Limonların ripe10.webp-dəki yeri, şəklin faizi ilə: soldan, yuxarıdan. Yetişmiş limonlar şəklin özündədir, bunlar yalnız düşəndə görünür. */
const spots = [[25.1, 23.7], [39.8, 16], [61.4, 17.6], [76.4, 25.1], [49.2, 26.6], [32, 35.4], [65.3, 34.6], [46.8, 40.5], [78, 35.8], [18.8, 31.8]];
/** Kartofların kartof-yetisib.webp-dəki yeri, eyni qayda ilə: yığılanda buradan səbətə uçurlar */
const tubers = [[31, 69.4], [40.5, 70.2], [51, 71.3], [62, 70], [71, 69]];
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
function Can({ crop, dry, own, thirsty, onWater, onReady, ref }: { crop: Crop; dry: Care | null; own: boolean; thirsty: boolean; onWater: () => void; onReady: () => void; ref: Ref<CanHandle> }) {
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
        <button type="button" className={css.can} aria-label={`Susəpənlə sula: ${lower(crops[crop].plant)}`} onPointerDown={down} onPointerMove={move} onPointerUp={(e) => up(e, true)} onPointerCancel={(e) => up(e, false)} onClick={(e) => { if (!e.detail) pour(); }}>
          {(dry || thirsty || !used) && !away && <span aria-hidden="true" data-dry={!!dry || undefined}>{dry ? "Dibçəyə çəkin" : "Tutub sulayın"}</span>}
        </button>
      )}
    </>
  );
}

const cares: { id: Care; name: string; text: string; lim?: boolean }[] = [
  { id: "gubre", name: "Gübrə", text: `Böyüməni ${BOOST.gubre} sulama qədər sürətləndirir.` },
  { id: "vitamin", name: "Vitamin", text: `Böyüməni ${BOOST.vitamin} sulama qədər sürətləndirir və bir limon əlavə edir.`, lim: true },
];
/** Sulayandan sonra çıxan yazı */
function watered(crop: Crop, p: Pot) {
  const { plant } = crops[crop];
  if (p.tree !== "planted") return "Torpaq sulandı!";
  if (isRipe(p)) return `${plant} sulandı!`;
  const { care, moved, grew } = waterTree(crop);
  if (!moved) return `${plant} bu gün artıq sulanıb`;
  if (care === "vitamin") return grew ? "+1 limon, ağac böyüdü!" : "+1 limon";
  return grew ? `${plant} böyüdü!` : `${plant} sulandı, böyüyür!`;
}

const rules = [
  `Limon ağacını və kartof kolunu ayrı-ayrı dibçəkdə yetişdirirsiniz. Hər yığımdan ${GIFT} kq limon və ya kartof pulsuz səbətinizə əlavə olunur.`,
  "Hədiyyə Göyərti bazarından gətirilir və minimum sifariş məbləğinə sayılmır. Səbətdən silsəniz və ya sifarişi ləğv etsəniz, itmir: onu buradan yenidən səbətə ata bilərsiniz.",
  `Çatdırılan sifarişdə xərclədiyiniz hər manata ${PER_MANAT} bonus verilir.`,
  "Fidan və ya şitil əkiləndən sonra hər çatdırılan sifariş bir gübrə və bir vitamin almağa imkan verir.",
  "Bitki sulandıqca böyüyür. Sulamaq üçün susəpəni tutub dibçəyə tərəf çəkin. Su pulsuzdur, amma böyüməyə gündə bir sulama sayılır.",
  `Gübrə və vitamin böyüməni sürətləndirir: gübrə ${BOOST.gubre} sulamanı, vitamin ${BOOST.vitamin} sulamanı əvəz edir. Onlar bitkini sulayandan sonra təsir edir. Vitamin yalnız limon üçündür.`,
  `${RIPE * WATERS} sulamadan sonra kartof və ya ${LEMONS} limon yetişir. Vitaminlə ${LEMONS + EXTRA} limona qədər yığmaq olar.`,
  `Yığılan hər limon 1 lim kimi saxlanır. 1 lim ${LIM_BONUS} bonusdur, istədiyiniz vaxt bonusa çevirə bilərsiniz.`,
  `Yığımdan sonra bitki yenidən məhsul verir: bunun üçün ${(RIPE - REGROW) * WATERS} sulama kifayətdir.`,
  `${BONUS_RATE} bonus 1 manatdır. Bonusu səbətdə endirim kimi də işlədə bilərsiniz.`,
];

function headline(crop: Crop, p: Pot): [string, string] {
  const c = crops[crop], plant = lower(c.plant);
  if (p.tree === "none") return ["Dibçəyiniz boşdur", `Bonusla ${lower(c.buy)} alın və dibçəyə əkin.`];
  if (p.tree === "bought") return [`${c.seedYours} hazırdır`, `${c.seedAcc} tutub dibçəyə aparın və ya düyməni basın.`];
  if (p.dry) return [`İndi ${lower(c.plantAcc)} sulayın`, `${p.dry === "gubre" ? `Gübrə torpaqdadır, ${plant} sulayandan sonra böyüyəcək.` : "Vitamin torpaqdadır, sulayandan sonra təsir edəcək."} Susəpəni dibçəyə tərəf çəkin və ya düyməni basın.`];
  if (isRipe(p)) return [stageOf(crop, p), c.lim ? `${lemonsOf(p)} limon yığın: ${lemonsOf(p)} lim və ${GIFT} kq pulsuz limon qazanın.` : `${c.fruitsAcc} yığın, ${GIFT} kq pulsuz səbətinizə düşsün.`];
  return [stageOf(crop, p), `${c.fruitsGen} yetişməsinə ${progressOf(p).left} sulama qalıb${c.lim ? `, ${lemonsOf(p)} limon gözlənilir` : ""}. ${isThirsty(p) ? `${c.plant} bu gün hələ sulanmayıb.` : `${c.plant} bu gün sulanıb, sabah yenidən sulayın.`}`];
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
  const [crop, setCrop] = useState<Crop>("limon");
  const p = g.plants[crop], c = crops[crop];
  /** Hədiyyə səbətə atılır */
  const [sending, setSending] = useState(false);
  const { photo } = useBackdrop();
  const [note, setNote] = useState({ n: 0, text: "" });
  /** Yığılan limonlar: neçəsi düşdü, neçəsi hələ sayğaca çatmayıb */
  const [fallen, setFallen] = useState({ count: 0, air: 0 });
  const purse = useRef<HTMLParagraphElement>(null);
  const pot = useRef<HTMLDivElement>(null);
  const dug = useRef<HTMLSpanElement>(null);
  const sapling = useRef<SaplingHandle>(null);
  const can = useRef<CanHandle>(null);
  const say = (text: string) => setNote(({ n }) => ({ n: n + 1, text }));

  const image = artOf(crop, p);
  const next = artOf(crop, isRipe(p) ? { ...p, grown: REGROW, harvests: 1 } : { ...p, tree: "planted", grown: p.tree === "planted" ? p.grown + 1 : 0 });
  // Növbəti pillənin şəkli əvvəlcədən yüklənir ki, bitki su töküləndə gecikmədən böyüsün
  useEffect(() => { load(next); }, [next]);

  // Gübrə və vitamin qablarının kadrları yalnız bitki əkiləndən sonra lazımdır
  const planted = p.tree === "planted", vitamin = c.lim;
  useEffect(() => { if (planted && !still()) ["tok-gubre", ...(vitamin ? ["tok-vitamin"] : [])].forEach(load); }, [planted, vitamin]);

  if (!g.ready) return <div className={css.garden}><div className={css.scene} /></div>;

  const [title, text] = headline(crop, p);
  const { all, done: passed } = progressOf(p);
  const thirsty = isThirsty(p);
  const choose = (next: Crop) => {
    if (next === crop) return;
    setCrop(next);
    setFallen({ count: 0, air: 0 });
    setNote({ n: 0, text: "" });
  };
  /** got: səbətə düşəndə yazılan mətn. fly: uçuş animasiyası. */
  const claim = async (of: Crop, got: string, fly?: () => void) => {
    setSending(true);
    const sent = await claimGift(of);
    setSending(false);
    if (sent) fly?.();
    say(sent ? got : "Hədiyyə səbətə düşmədi. “Səbətə at” düyməsini basın");
  };
  const pick = () => {
    const got = harvest(crop);
    if (!got) return;
    const { lim } = got;
    if (lim && !still()) setFallen({ count: lim, air: lim });
    claim(crop, `${lim ? `+${lim} lim, ` : ""}${GIFT} kq pulsuz ${c.fruit} səbətinizdədir!`, () => {
      // Limonlar əvvəl sayğaca düşür, sonra biri səbətə uçur. Kartoflar torpaqdan birbaşa səbətə gedir.
      if (lim) flyToBasket(purse.current?.querySelector("img"), { delay: 1900 + lim * 90 });
      else [...(dug.current?.children ?? [])].forEach((img, i) => flyToBasket(img, { delay: i * 110 }));
    });
  };
  const land = () => {
    setFallen(({ count, air }) => ({ count, air: air - 1 }));
    purse.current?.animate([{ scale: 1.15 }, { scale: 1 }], 220);
  };

  return (
    <>
      <CropPicker crop={crop} plants={g.plants} onPick={choose} />
      <div className={css.garden}>
        <div className={css.scene} data-photo={!!photo || undefined}>
          {photo && <img className={css.photo} src={photo} alt="" />}
          <div ref={pot} className={css.plant}>
            <Plant key={`${crop}-kol`} image={image} beat={note.n} alt={p.tree !== "planted" ? "Boş dibçək" : `Dibçəkdə: ${lower(stageOf(crop, p))}`} />
            {!c.lim && <span ref={dug} className={css.dug}>{tubers.map(([x, y]) => <img key={x} src={art(c.art.fruit)} alt="" style={{ left: `${x}%`, top: `${y}%` }} />)}</span>}
            {p.tree === "bought" && <span className={css.target} />}
            <Can key={crop} ref={can} crop={crop} dry={p.dry} own={!!photo} thirsty={thirsty} onWater={() => say(watered(crop, p))} onReady={() => say(`İndi ${lower(c.plantAcc)} sulayın`)} />
            {fallen.air > 0 && <Falling count={fallen.count} purse={purse} onLand={land} />}
          </div>
          {p.tree === "bought" && <Sapling key={crop} ref={sapling} crop={crop} pot={pot} onPlant={() => { plant(crop); say(`${c.seed} əkildi!`); }} onMiss={() => say(`${c.seedAcc} dibçəyin üstündə buraxın`)} />}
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
            {planted && (
              <span className={css.meter} role="img" aria-label={`Keçilən pillə: ${Math.floor(passed)}, cəmi: ${all}`}>
                {Array.from({ length: all }, (_, i) => <i key={i} style={{ "--k": Math.min(1, Math.max(0, passed - i)) } as CSSProperties} />)}
              </span>
            )}
            {p.tree === "bought" && <button type="button" className={`${ui.btn} ${css.main}`} onClick={() => sapling.current?.plant()}>Dibçəyə ək</button>}
            {(p.dry || thirsty) && <button type="button" className={`${ui.btn} ${css.main}`} onClick={() => can.current?.pour()}>{c.plantAcc} sula</button>}
            {isRipe(p) && <button type="button" className={`${ui.btn} ${css.main}`} disabled={sending} onClick={pick}>{c.fruitsAcc} yığ</button>}
            {p.tree === "none" && (
              <ul className={css.shop}>
                <Buy image={c.art.seedling} name={c.buy} text="Bir dəfə alınır." price={PRICE.sapling} problem={saplingProblem(g)} onBuy={() => buySapling(crop)} />
              </ul>
            )}
            {planted && !p.dry && !isRipe(p) && (
              <ul className={css.shop}>
                {cares.filter((x) => c.lim || !x.lim).map((x) => (
                  <Buy key={x.id} image={x.id} name={x.name} text={x.text} price={PRICE[x.id]} problem={careProblem(g, crop, x.id)} onBuy={() => giveCare(crop, x.id)} />
                ))}
              </ul>
            )}
            <div className={css.prize}>
              <div><img src={`/foods/${c.item.split(".")[1]}.webp`} alt="" /><p>Hər yığımdan<b>{GIFT} kq pulsuz {c.fruit}</b></p></div>
            </div>
          </section>
          <Link href="/marketplace" className={ui.ghost}>Alış-veriş et, bonus qazan</Link>
        </div>
      </div>

      <div className={css.below}>
        <CropGifts gifts={g.gifts} busy={sending} onClaim={(of, from) => claim(of, `Pulsuz ${crops[of].fruit} səbətinizdədir!`, () => flyToBasket(from))} />
        {DEMO && (
          <div className={css.demo}>
            <p><b>Nümunə rejimi.</b> Sifariş vermədən bitkilərin necə böyüdüyünə baxa bilərsiniz.</p>
            <button type="button" className={ui.ghost} onClick={() => orderDelivered(DEMO_ORDER)}>{DEMO_ORDER} manatlıq sifariş əlavə et</button>
            {planted && !isRipe(p) && !thirsty && <button type="button" className={ui.ghost} onClick={nextDay}>Növbəti günə keç</button>}
            <button type="button" className={ui.link} onClick={() => { resetGarden(); can.current?.stop(); setFallen({ count: 0, air: 0 }); setNote({ n: 0, text: "" }); }}>Yenidən başla</button>
          </div>
        )}
      </div>

      <section className={`${ui.panel} ${css.rules}`}>
        <h2>Qaydalar</h2>
        <ul>{rules.map((r) => <li key={r}>{r}</li>)}</ul>
      </section>
    </>
  );
}
