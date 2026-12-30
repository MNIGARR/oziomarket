"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState, type CSSProperties, type PointerEvent } from "react";
import { bits } from "@/lib/bits";
import { addLine, useCart } from "@/lib/cartStore";
import type { Item } from "@/lib/catalog";
import { flyToBasket } from "@/lib/fly";
import { money } from "@/lib/format";
import { bought, countOf } from "@/lib/order";
import type { Slide } from "@/lib/products";
import FoodVideo from "./FoodVideo";
import ProductDialog from "./ProductDialog";
import ShopModel from "./ShopModel";
import css from "./Showcase.module.css";
import TiramisuStack from "./TiramisuStack";

/** Məhsul və ya resept slaydları: hər 3 saniyədən bir (və ya slaydın ms müddətində) dəyişir, sürüşdürmək və ox düymələri ilə də keçir */
export default function Showcase({ slides: products }: { slides: Slide[] }) {
  const N = products.length;
  // turn keçidlərin sayını göstərir.
  const [{ now, prev, dir, turn }, setSlide] = useState({ now: 0, prev: -1, dir: 1, turn: 0 });
  const stage = useRef<HTMLElement>(null);
  // Cihazda hərəkət azaldılıbsa, slaydlar özü dəyişmir
  const [paused, setPaused] = useState(false);
  const [inView, setInView] = useState(true);
  // Əvvəlcə yalnız görünən və növbəti slaydın şəkli istənilir, yoxsa bütün iri şəkillər birdən səhifənin qalanını ləngidir
  const [warm, setWarm] = useState(false);
  const swipe = useRef<{ x: number; y: number } | null>(null);
  const { lines } = useCart();
  // Pəncərə açıq olanda slayd dayanır
  const [open, setOpen] = useState<Item | null>(null);
  const item = products[now];
  const { goods, recipe, shelf } = item;
  const qty = goods ? countOf(bought(lines).filter((l) => l.item.id === goods.id)) : 0;

  const go = useCallback((to: number, dir: number) => {
    setSlide((s) => (to === s.now ? s : { now: to, prev: s.now, dir, turn: s.turn + 1 }));
  }, []);
  const step = useCallback((by: number) => {
    setSlide((s) => ({ now: (s.now + by + N) % N, prev: s.now, dir: by, turn: s.turn + 1 }));
  }, [N]);

  useEffect(() => {
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) setPaused(true);
    // Şəkillər qabaqcadan, səhifə yüklənəndən sonra slayd-slayd açılır ki, ilk keçid də ilişməsin.
    let off = false;
    const warmUp = async () => {
      for (const { id } of products) {
        if (off) return;
        await Promise.all([`/products/${id}.webp`, ...bits[id].map((b) => b.src)].map((src) => {
          const img = new Image();
          img.fetchPriority = "low";
          img.src = src;
          return img.decode().catch(() => {});
        }));
      }
      if (!off) setWarm(true);
    };
    if (document.readyState === "complete") warmUp();
    else addEventListener("load", warmUp, { once: true });
    return () => { off = true; removeEventListener("load", warmUp); };
  }, [products]);

  useEffect(() => {
    const seen = new IntersectionObserver(([e]) => setInView(e.intersectionRatio > 0.4), { threshold: [0, 0.4, 0.8] });
    seen.observe(stage.current!);
    return () => seen.disconnect();
  }, []);

  useEffect(() => {
    if (!inView) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.altKey || e.ctrlKey || e.metaKey || (e.target as Element).closest?.("input, textarea, select, dialog")) return;
      if (e.key === "ArrowRight") step(1);
      if (e.key === "ArrowLeft") step(-1);
    };
    addEventListener("keydown", onKey);
    return () => removeEventListener("keydown", onKey);
  }, [inView, step]);

  const order = () => {
    if (!goods) return;
    // Ölçü və ya sous seçilməlidirsə, məhsulun pəncərəsi açılır
    if (goods.groups?.length) return setOpen(goods);
    addLine(goods);
    flyToBasket(stage.current?.querySelector("[data-main][data-state=on] img"));
  };
  const onUp = (e: PointerEvent) => {
    const from = swipe.current;
    swipe.current = null;
    if (!from) return;
    const dx = e.clientX - from.x;
    if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(e.clientY - from.y) * 1.3) step(dx < 0 ? 1 : -1);
  };

  const onMove = (e: PointerEvent) => {
    if (e.pointerType !== "mouse" || !stage.current) return;
    stage.current.style.setProperty("--mx", (e.clientX / innerWidth - 0.5).toFixed(3));
    stage.current.style.setProperty("--my", (e.clientY / innerHeight - 0.5).toFixed(3));
  };

  const under = products[prev] ?? item;
  const near = (i: number) => i === now || i === prev || i === (now + 1) % N;

  return (
    <>
    <section
      aria-label={products[0].recipe ? "Seçilmiş reseptlər" : "Günün seçimi"}
      ref={stage}
      className={css.stage}
      data-playing={(!paused && inView && !open) || undefined}
      data-quick={!!recipe || undefined}
      style={{ "--bg": item.bg, "--light": item.light, "--ink": item.ink, "--dir": dir, "--time": `${item.ms ?? 3000}ms`, "--n": N, "--from": now - (N - 1) / 2, "--under": under.bg } as CSSProperties}
      onPointerDown={(e) => { if (!(e.target as Element).closest("button, a")) swipe.current = { x: e.clientX, y: e.clientY }; }}
      onPointerMove={onMove}
      onPointerUp={onUp}
      onPointerCancel={() => { swipe.current = null; }}
    >
      <div key={`flood${turn}`} className={css.flood} data-first={!turn || undefined}></div>

      {products.map((p, i) => (
        <div key={p.id} className={css.product} data-main="" data-scene={p.scene} data-state={i === now ? "on" : i === prev ? "out" : undefined} aria-hidden={i !== now || undefined}>
          {p.scene === "kabab" || p.scene === "soba" ? <FoodVideo id={p.id} name={p.name} near={warm || near(i)} shown={i === now} play={inView && !paused} once={p.scene === "soba"} />
            : p.scene === "tiramisu" ? <TiramisuStack name={p.name} on={i === now && inView} />
            : p.scene ? <ShopModel kind={p.scene} name={p.name} near={i === now || i === (now + 1) % N} on={i === now && inView} paused={paused || !!open} />
            : <img src={warm || near(i) ? `/products/${p.id}.webp` : undefined} alt={p.name} draggable={false} fetchPriority={i ? "low" : "high"} />}
        </div>
      ))}

      {products.map((p, i) => (i === now || i === prev) && (
        <div key={p.id} className={css.bits} data-state={i === now ? "on" : "out"} aria-hidden="true">
          {bits[p.id].map((b, k) => (
            <span
              key={k}
              className={css.bit}
              data-front={b.front || undefined}
              style={{ "--x": b.x, "--y": b.y, "--sx": b.mx, "--sy": b.my, "--size": b.size, "--depth": b.depth, "--turn": `${b.turn}deg`, "--k": k, "--ax": Math.cos(k * 2.4).toFixed(2), "--ay": Math.sin(k * 2.4 + 1).toFixed(2), aspectRatio: b.ratio } as CSSProperties}
            >
              <span><img src={b.src} alt="" draggable={false} /></span>
            </span>
          ))}
        </div>
      ))}

      <div key={item.id} className={css.copy} aria-live={paused ? "polite" : "off"}>
        <h2 className={item.name.includes(" ") ? css.long : undefined} aria-label={item.name}>
          {item.name.split(" ").map((word, w) => (
            <span key={word} className={css.word} aria-hidden="true">
              {[...word].map((letter, l) => <b key={l} style={{ "--i": l + w * 3 } as CSSProperties}>{letter}</b>)}
            </span>
          ))}
        </h2>
        <p className={css.text}>{item.text}</p>
        <div className={css.buy}>
          {goods && <>
            <strong>{money(goods.price)}{goods.from && <small>-dan</small>}</strong>
            <button type="button" onClick={order}>{qty ? `Səbətdə ${qty}, birini də at` : "Səbətə at"}</button>
          </>}
          {shelf && <>
            <strong>{money(shelf.price)}<small>-dan</small></strong>
            <Link href={shelf.href}>Mağazaya bax</Link>
          </>}
          {recipe && <>
            <strong>{recipe.time} <small>dəq</small></strong>
            <Link href={recipe.href}>Reseptə bax</Link>
          </>}
        </div>
      </div>

      <nav className={css.picker} data-beat={turn ? (turn % 2 ? "a" : "b") : undefined} aria-label={products[0].recipe ? "Resept seçimi" : "Məhsul seçimi"}>
        <ul>
          {products.map((p, i) => (
            <li key={p.id}>
              <button type="button" onClick={() => go(i, i > now ? 1 : -1)} aria-current={i === now || undefined}>
                <img src={`/products/${p.id}-small.webp`} alt="" draggable={false} />
                <span>{p.short}</span>
                <i>{i === now && <em key={turn} onAnimationEnd={() => step(1)} />}</i>
              </button>
            </li>
          ))}
        </ul>
      </nav>
    </section>
    {open && <ProductDialog item={open} onClose={() => setOpen(null)} />}
    </>
  );
}
