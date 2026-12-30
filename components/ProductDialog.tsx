"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { useEffect, useEffectEvent, useRef, useState } from "react";
import { picOf } from "@/lib/builder";
import { addLine } from "@/lib/cartStore";
import type { Item } from "@/lib/catalog";
import { flyToBasket } from "@/lib/fly";
import { calm } from "@/lib/fx";
import { money } from "@/lib/format";
import { MAX_QTY, choicesOf, choicesValid, hasFilling, imageOf, unitPrice, venueIdOf } from "@/lib/order";
import { venueOf, type Choice, type Group } from "@/lib/venues";
import CheeseGoo, { isYellowCheese } from "./CheeseGoo";
import Dialog from "./Dialog";
import FavButton from "./FavButton";
import FoodStack from "./FoodStack";
import { Stepper } from "./Form";
import { sceneOf, tableOf } from "./ItemPhoto";
import { DishTips } from "./Tips";
import css from "./ProductDialog.module.css";
import ui from "./ui.module.css";

/** 3D görünüşün kodu yalnız düymə basılanda yüklənir */
const TableView = dynamic(() => import("./TableView"), { ssr: false });

/** Ölçü, həcm, say və acılıq seçimləri yan-yana düzülür, qalanları alt-alta */
const isSize = (g: Group) => !g.many && /^(Ölçü|Həcm|Uzunluq|Ekran|Acılıq|Neçə )/.test(g.name);

/** Tövsiyəyə basanda pəncərə bağlanmır, həmin məhsula keçir */
export default function ProductDialog({ item, onClose }: { item: Item; onClose: () => void }) {
  const [shown, setShown] = useState(item);
  if (shown.page) return <OwnPage item={shown} page={shown.page} onClose={onClose} />;
  return <Product key={shown.id} item={shown} onOpen={setShown} onClose={onClose} />;
}

/** Öz səhifəsində yığılan məhsul (hədiyyə qutusu): pəncərədən ora keçid */
function OwnPage({ item: p, page, onClose }: { item: Item; page: string; onClose: () => void }) {
  return (
    <Dialog title={p.name} onClose={onClose}>
      <div className={css.own}>
        <img src={p.image} alt="" width={480} height={360} />
        <h2>{p.name}</h2>
        <p>{p.text}</p>
        <Link href={page} className={ui.btn} onClick={onClose}>Qutunu yığ</Link>
      </div>
    </Dialog>
  );
}

function Product({ item: p, onOpen, onClose }: { item: Item; onOpen: (item: Item) => void; onClose: () => void }) {
  const groups = p.groups ?? [];
  const [step, setStep] = useState(0);
  /** Roll, dönər, kalzone və burger açıq görünür, yalnız səbətə atılanda bükülür və ya bağlanır */
  const [closing, setClosing] = useState<"gedir" | "bitdi">();
  const stage = useRef<HTMLDivElement>(null);
  /** Yemək 3D-də və müştərinin öz masasında */
  const [table, setTable] = useState(false);
  const [chosen, setChosen] = useState(() => p.build ? [] : groups.filter((g) => g.required).map((g) => g.choices[0].id));
  const [qty, setQty] = useState(1);
  const picked = (g: Group) => g.choices.some((c) => chosen.includes(c.id));
  /** Seçilməmiş birinci məcburi qrupun sırası. Hamısı seçiləndə burgerin üst çörəyi qoyulur. */
  const missing = groups.findIndex((g) => g.required && !picked(g));
  const scene = sceneOf(p, chosen, missing < 0, !closing);
  const food = missing < 0 ? tableOf(p, chosen) : undefined;

  // Telefonda qruplar yan-yanadır və sürüşdürülür, geniş ekranda alt-alta görünür (ProductDialog.module.css)
  const track = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const box = track.current, panel = box?.children[step];
    if (!box || !panel) return;
    // Qısa addımın altında boş yer qalmasın
    const watch = new ResizeObserver(() => box.style.setProperty("--tall", `${(panel as HTMLElement).offsetHeight}px`));
    watch.observe(panel);
    return () => watch.disconnect();
  }, [step]);
  const slide = () => {
    const box = track.current!;
    const [a, b] = box.children as unknown as HTMLElement[];
    if (b && b.offsetLeft > a.offsetLeft) setStep(Math.min(groups.length - 1, Math.round(box.scrollLeft / (b.offsetLeft - a.offsetLeft))));
  };
  const go = (i: number) => {
    const box = track.current!, panel = box.children[i] as HTMLElement, first = box.children[0] as HTMLElement;
    const behavior = calm() ? "auto" : "smooth";
    if (box.scrollWidth > box.clientWidth) box.scrollTo({ left: panel.offsetLeft - first.offsetLeft, behavior });
    else panel.scrollIntoView({ block: "start", behavior });
  };

  const after = (now: string[], g: Group, choice: Choice) => {
    if (!g.many) return [...now.filter((c) => !g.choices.some((x) => x.id === c)), choice.id];
    if (now.includes(choice.id)) return now.filter((c) => c !== choice.id);
    // Eyni inqrediyent həm çıxarılıb, həm də əlavə olunmasın
    const against = groups.flatMap((x) => x.choices).filter((x) => (choice.without ? !x.without && x.pic === choice.pic : x.without && x.pic === choice.pic));
    return [...now.filter((c) => !against.some((x) => x.id === c)), choice.id];
  };
  const pick = (g: Group, choice: Choice) =>
    setChosen((now) => {
      const next = after(now, g, choice);
      return hasFilling(p, next) ? next : now;
    });
  const price = unitPrice(p, chosen);
  /** Məhsulun ölçüsü seçimdirsə ("25 sm", "30 sm"), qiymətin yanında seçilmişi yazılır */
  const lower = (s: string) => s.toLocaleLowerCase("az");
  const size = groups.find((g) => g.required && lower(g.choices[0].name) === lower(p.unit))?.choices.find((c) => chosen.includes(c.id));
  /** Mətndəki tərkibin yanında yazılan əlavələr. Özü yığanda seçilmiş bütün inqrediyentlərdir. */
  const names = groups.filter((g) => p.build || g.id.startsWith("elave")).flatMap((g) => g.choices.map((c) => (/^(bulka|xemir)$/.test(g.id) ? { ...c, name: `${c.name} ${g.name}` } : c))) // "sadə bulka"
    .filter((c) => c.pic && !c.without && !/^(soussuz|pendirsiz)$/.test(c.pic) && chosen.includes(c.id)).map((c) => lower(c.name).replace(/^əlavə /, ""));
  const added = [...new Set(names)].map((name) => { const n = names.filter((x) => x === name).length; return n > 1 ? `${name} ×${n}` : name; });
  const leave = () => {
    flyToBasket(stage.current?.querySelector("canvas, img"), { src: imageOf(p, chosen) });
    onClose();
  };
  const add = () => {
    if (closing || !choicesValid(p, chosen)) return;
    // Məhsul dərhal səbətdədir: pəncərə animasiya bitməmiş bağlansa da itmir
    addLine(p, chosen, qty);
    if (!scene?.fold && !scene?.burger) return leave();
    stage.current?.scrollIntoView({ block: "nearest", behavior: calm() ? "auto" : "smooth" });
    setClosing("gedir");
  };
  const finish = useEffectEvent(leave);
  useEffect(() => {
    if (!closing) return;
    // Bağlanan yemək bir an görünür. Şəkillər yüklənməyibsə, pəncərə yenə də bağlanır.
    const timer = setTimeout(finish, closing === "bitdi" ? 350 : 4500);
    return () => clearTimeout(timer);
  }, [closing]);

  const about = (
    <>
      <div className="fav-title"><h2>{p.name}</h2><FavButton kind="items" id={p.id} name={p.name} /></div>
      <p className={css.price}><b>{p.build && !chosen.length ? `${money(p.price)}-dan` : money(price)}</b>{p.was && <s>{money(p.was + price - p.price)}</s>}<span>{size?.name ?? p.unit}</span></p>
      {food && <button type="button" className={css.mode} data-table onClick={() => setTable(true)}>Masamda göstər</button>}
      <p>{p.text}{added.length > 0 && <b className={css.added}> +{"\u00a0"}{added.join(", ")}</b>}</p>
      <p className={css.from}>{venueOf(venueIdOf(p))?.name}</p>
    </>
  );
  const options = groups.map((g) => (
    <fieldset key={g.id} className={g.choices.some((c) => c.pic) ? css.tiles : isSize(g) ? css.sizes : undefined}>
      <legend>{g.name}{g.many && <small>{g.choices[0].without ? "çıxarmaq üçün toxunun" : "istəyə görə"}</small>}</legend>
      {g.choices.map((c) => {
        // Çıxarma qrupunda işarə inqrediyentin burgerdə olduğunu göstərir
        const on = chosen.includes(c.id) !== !!c.without;
        const goo = !c.without && isYellowCheese(c.pic);
        return (
          <label key={c.id} data-off={(c.without && !on) || undefined} data-goo={goo || undefined}>
            {goo && <CheeseGoo />}
            <input type={g.many ? "checkbox" : "radio"} name={g.id} checked={on} disabled={!!g.many && on && !hasFilling(p, after(chosen, g, c))} onChange={() => pick(g, c)} />
            {c.pic && <img src={picOf(c.pic)} alt="" width={200} height={200} loading="lazy" />}
            <span>{c.label ?? c.name}</span>
            {c.price > 0 && <small>+{money(c.price)}</small>}
          </label>
        );
      })}
    </fieldset>
  ));
  const need = missing < 0 ? "" : groups[missing].name;
  const bar = (
    <div className={css.bar}>
      {p.out ? (
        <p>Bu məhsul hazırda bitib.</p>
      ) : (
        <>
          <Stepper name={p.name} qty={qty} min={1} onChange={(n) => setQty(Math.min(MAX_QTY, n))} />
          {need ? (
            <button type="button" className={ui.ghost} onClick={() => go(missing)}>{need.endsWith("?") ? need : `${need} seçin`}{chosen.length > 0 && <> · {money(price * qty)}</>}</button>
          ) : (
            <button type="button" className={ui.btn} onClick={add}>{closing ? "Səbətə atılır…" : <>Səbətə at <span>{money(price * qty)}</span></>}</button>
          )}
        </>
      )}
    </div>
  );

  // Solda məhsulun özü, sağda seçimləri. Seçimi olmayan məhsulun məlumatı sağa keçir.
  const plain = !groups.length;
  return (
    <Dialog title={p.name} onClose={table ? () => setTable(false) : onClose} wide={table ? "table" : "board"}>
      {table && food && <TableView item={p} chosen={chosen} food={food} />}
      <div className={css.board} data-plain={plain || undefined} style={table ? { display: "none" } : undefined}>
        <div className={css.dish}>
          <div className={css.stage} ref={stage}>
            {scene ? <FoodStack scene={scene} onClosed={() => setClosing("bitdi")} /> : <img className={css.photo} src={imageOf(p, chosen)} alt="" width={480} height={360} />}
          </div>
          {!plain && <div className={css.body}>{about}</div>}
        </div>
        <div className={css.parts} inert={!!closing}>
          {!plain && <h3>{scene ? "İnqrediyentlər" : "Seçimlər"}</h3>}
          <div className={css.body}>
            {p.build ? (
              <>
                <nav className={css.tabs} aria-label="Addımlar">
                  {groups.map((g, i) => (
                    <button key={g.id} type="button" aria-current={i === step ? "step" : undefined} data-done={picked(g) || undefined} onClick={() => go(i)}>{g.name}</button>
                  ))}
                </nav>
                <div className={css.steps} ref={track} onScroll={slide}>{options}</div>
              </>
            ) : plain ? about : options}
          </div>
          {!p.out && <DishTips item={p} onOpen={onOpen} />}
          {bar}
        </div>
      </div>
    </Dialog>
  );
}
