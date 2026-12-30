"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { playSwing } from "@/lib/swing";
import { venueOf, venues } from "@/lib/venues";
import Icon from "./Icon";
import css from "./CourierSwing.module.css";
import ui from "./ui.module.css";

/** Sual, sonra həmin mövzunun şəkli və markaları ilə "ozio-da!". brands: lib/venues.ts-dəki id-lər. Yeni mövzu üçün bura sətir əlavə etmək kifayətdir. */
const topics = [
  { ask: "Acmısınız?", pic: "yemek", width: 930, height: 398, brands: ["mcdonalds", "kfc", "burger-king", "papa-johns", "dominos", "starbucks"] },
  { ask: "Gül lazımdır?", pic: "gul", width: 453, height: 640, brands: ["gul"] },
  { ask: "Evdə ərzaq bitib?", pic: "erzaq", width: 860, height: 378, brands: ["grandmart", "bolmart", "vumart", "megastore"] },
];
/** Son kadrda loqosu olan bütün markalar görünür. OZİO marketinin loqosu elə yuxarıda sallanan loqodur */
const wall = venues.filter((v) => v.logo && v.id !== "market").map((v) => v.id);
/** Son kadr bu qədər qalır, sonra reklam özü bağlanır */
const HOLD = 6000;

/** Marka lövhələri. Loqosu olmayan məkanın adı yazılır */
function Brands({ ids, className = "" }: { ids: string[]; className?: string }) {
  return (
    <span className={`${css.brands} ${className}`}>
      {ids.map((id) => {
        const v = venueOf(id);
        return v && (
          <span key={id} className={css.brand}>
            {v.logo ? <img src={`/brands/${id}.webp`} alt="" /> : <b style={{ color: v.color }}>{v.name}</b>}
          </span>
        );
      })}
    </span>
  );
}

/**
 * Kuryer ipdə yellənib mətnləri dəyişir, sonda loqo sallanır. İstənilən toxunuş və ya düymə bağlayır.
 * Bəzəkdir: fokusu götürmür və ekran oxuyucusundan gizlidir, düyməsinin keçidi səhifənin özündə də var.
 */
export default function CourierSwing({ onClose }: { onClose: () => void }) {
  const root = useRef<HTMLDivElement>(null);
  const [end, setEnd] = useState(false);

  useEffect(() => {
    const el = root.current!;
    const part = (name: string) => [...el.querySelectorAll<HTMLElement>(`[data-part="${name}"]`)];
    let stop = () => {};
    let gone = false;
    let hold: ReturnType<typeof setTimeout> | undefined;

    const close = () => {
      if (gone) return;
      gone = true;
      el.animate({ opacity: 0 }, { duration: 260, fill: "forwards" }).onfinish = onClose;
    };
    const onDown = (e: PointerEvent) => {
      if (!(e.target as Element).closest("a")) close();
    };
    const onKey = (e: KeyboardEvent) => {
      // Düymə yalnız reklamı bağlayır, altdakı səhifədə heç nə basılmır
      if (!e.ctrlKey && !e.metaKey && !e.altKey) e.preventDefault();
      close();
    };
    addEventListener("pointerdown", onDown);
    addEventListener("keydown", onKey, true);
    addEventListener("wheel", close, { passive: true });

    // Son kadrın loqoları əvvəlcədən yüklənir ki, kadr açılanda yerləri boş görünməsin
    wall.forEach((id) => { new Image().src = `/brands/${id}.webp`; });

    // Şəkillər hazır olmamış pərdə açılmır. Yüklənməsə, reklam göstərilmir
    Promise.all([...el.querySelectorAll("img")].map((img) => img.decode())).then(() => {
      if (gone) return;
      el.dataset.on = "";
      stop = playSwing({ root: el, rope: part("rope")[0], rider: part("rider")[0], scenes: part("scene") }, () => {
        setEnd(true);
        hold = setTimeout(close, HOLD);
      });
    }, () => { if (!gone) onClose(); });

    return () => {
      gone = true;
      stop();
      clearTimeout(hold);
      removeEventListener("pointerdown", onDown);
      removeEventListener("keydown", onKey, true);
      removeEventListener("wheel", close);
    };
  }, [onClose]);

  return createPortal(
    <div ref={root} className={css.ad} aria-hidden="true">
      {!end && topics.flatMap((t) => [
        <p key={t.ask} data-part="scene" className={css.scene}>{t.ask}</p>,
        <p key={t.pic} data-part="scene" className={`${css.scene} ${css.answer}`}>
          <img src={`/reklam/${t.pic}.webp`} alt="" width={t.width} height={t.height} />
          ozio-da!
          <Brands ids={t.brands} />
        </p>,
      ])}
      {!end && <div data-part="rope" className={css.rope} />}
      {!end && <img data-part="rider" className={css.rider} src="/reklam/kuryer.webp" alt="" width={800} height={745} />}
      {end && (
        <div className={css.end}>
          <div className={css.sign}><svg viewBox="0 0 1432 638"><use href="/icons.svg#logo" /></svg></div>
          <p>Nə axtarsan, ozio-da!</p>
          <Link href="/restoranlar" className={ui.btn} tabIndex={-1}>Sifariş et</Link>
          <Brands ids={wall} className={css.wall} />
        </div>
      )}
      <span className={css.close}><Icon name="close" /></span>
    </div>,
    document.body,
  );
}
