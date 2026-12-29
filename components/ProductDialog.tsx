"use client";

import dynamic from "next/dynamic";
import { useEffect, useRef, useState, type MouseEvent } from "react";
import { customMeal } from "@/lib/customMeal";
import { picOf } from "@/lib/builder";
import { addLine } from "@/lib/cartStore";
import type { Item } from "@/lib/catalog";
import { flyToBasket } from "@/lib/fly";
import { calm } from "@/lib/fx";
import { money } from "@/lib/format";
import { MAX_QTY, choicesOf, choicesValid, imageOf, unitPrice, venueIdOf } from "@/lib/order";
import { venueOf, type Choice, type Group } from "@/lib/venues";
import Dialog from "./Dialog";
import FavButton from "./FavButton";
import FoodStack from "./FoodStack";
import { Stepper } from "./Form";
import { sceneOf, tableOf } from "./ItemPhoto";
import css from "./ProductDialog.module.css";
import ui from "./ui.module.css";

/** 3D görünüşün kodu yalnız düymə basılanda yüklənir */
const TableView = dynamic(() => import("./TableView"), { ssr: false });

export default function ProductDialog({ item: p, onClose }: { item: Item; onClose: () => void }) {
  const [custom, setCustom] = useState(false);
  return <ProductForm key={String(custom)} item={custom ? customMeal(p) : p} original={p} toggle={() => setCustom(!custom)} onClose={onClose} />;
}

function ProductForm({ item: p, original, toggle, onClose }: { item: Item; original: Item; toggle: () => void; onClose: () => void }) {
  const groups = p.groups ?? [];
  const [replay, setReplay] = useState(0);
  const [step, setStep] = useState(0);
  /** Bükülmüş rollun, bağlı dönərin içinə baxmaq */
  const [open, setOpen] = useState(false);
  /** Yemək 3D-də və müştərinin öz masasında */
  const [table, setTable] = useState(false);
  const [chosen, setChosen] = useState(() => p.build ? [] : groups.filter((g) => g.required).map((g) => g.choices[0].id));
  const [qty, setQty] = useState(1);
  const picked = (g: Group) => g.choices.some((c) => chosen.includes(c.id));
  /** Seçilməmiş birinci məcburi qrupun sırası. Hamısı seçiləndə burgerin üst çörəyi qoyulur. */
  const missing = groups.findIndex((g) => g.required && !picked(g));
  const scene = sceneOf(p, chosen, missing < 0, open);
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

  const pick = (g: Group, choice: Choice) =>
    setChosen((now) => {
      if (!g.many) return [...now.filter((c) => !g.choices.some((x) => x.id === c)), choice.id];
      if (now.includes(choice.id)) return now.filter((c) => c !== choice.id);
      // Eyni inqrediyent həm çıxarılıb, həm də əlavə olunmasın
      const against = groups.flatMap((x) => x.choices).filter((x) => (choice.without ? !x.without && x.pic === choice.pic : x.without && x.pic === choice.pic));
      return [...now.filter((c) => !against.some((x) => x.id === c)), choice.id];
    });
  const price = unitPrice(p, chosen);
  /** Məhsulun ölçüsü seçimdirsə ("25 sm", "30 sm"), qiymətin yanında seçilmişi yazılır */
  const lower = (s: string) => s.toLocaleLowerCase("az");
  const size = groups.find((g) => g.required && lower(g.choices[0].name) === lower(p.unit))?.choices.find((c) => chosen.includes(c.id));
  const add = (e: MouseEvent) => {
    if (!choicesValid(p, chosen)) return;
    flyToBasket(e.currentTarget.closest("dialog")?.querySelector("canvas, img"), { src: imageOf(p, chosen) });
    addLine(p, chosen, qty);
    onClose();
  };

  const about = (
    <>
      <div className="fav-title"><h2>{p.name}</h2><FavButton kind="items" id={original.id} name={p.name} /></div>
      <p className={css.price}><b>{p.build && !chosen.length ? `${money(p.price)}-dan` : money(price)}</b>{p.was && <s>{money(p.was + price - p.price)}</s>}<span>{size?.name ?? p.unit}</span></p>
      {p.recipe && <button type="button" className={css.replay} onClick={() => { setOpen(false); setReplay(n => n + 1); }}>↻ Yenidən göstər</button>}
      {scene?.fold && missing < 0 && <button type="button" className={css.mode} data-fold onClick={() => setOpen(!open)}>
        {!open ? "İçinə bax" : scene.fold.whole ? "Bük" : "Bağla"}
      </button>}
      {food && <button type="button" className={css.mode} data-table onClick={() => setTable(true)}>Masamda göstər</button>}
      {original.customizable && <button type="button" className={css.mode} onClick={toggle}>
        {p.build ? "← Hazır reseptə qayıt" : "Sıfırdan yığ →"}
      </button>}
      <p>{p.text}</p>
      <p className={css.from}>{venueOf(venueIdOf(p))?.name}</p>
    </>
  );
  const options = groups.map((g) => {
    const removed = g.choices.filter((c) => c.without && chosen.includes(c.id)).length;
    return (
      <fieldset key={g.id} className={g.choices.some((c) => c.pic) ? css.tiles : undefined}>
        <legend>{g.name}{g.many && <small>{g.choices[0].without ? "çıxarmaq üçün toxunun" : "istəyə görə"}</small>}</legend>
        {g.choices.map((c) => {
          // Çıxarma qrupunda işarə inqrediyentin burgerdə olduğunu göstərir
          const on = chosen.includes(c.id) !== !!c.without;
          return (
            <label key={c.id} data-off={(c.without && !on) || undefined}>
              <input type={g.many ? "checkbox" : "radio"} name={g.id} checked={on} disabled={!!c.without && on && removed === g.max} onChange={() => pick(g, c)} />
              {c.pic && <img src={picOf(c.pic)} alt="" width={200} height={200} loading="lazy" />}
              <span>{c.label ?? c.name}</span>
              {c.price > 0 && <small>+{money(c.price)}</small>}
            </label>
          );
        })}
      </fieldset>
    );
  });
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
            <button type="button" className={ui.btn} onClick={add}>Səbətə at <span>{money(price * qty)}</span></button>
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
          <div className={css.stage}>
            {scene ? <FoodStack key={replay} scene={scene} /> : <img className={css.photo} src={imageOf(p, chosen)} alt="" width={480} height={360} />}
          </div>
          {!plain && <div className={css.body}>{about}</div>}
        </div>
        <div className={css.parts}>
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
          {bar}
        </div>
      </div>
    </Dialog>
  );
}
