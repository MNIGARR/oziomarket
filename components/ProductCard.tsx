"use client";

import Image from "next/image";
import Link from "next/link";
import { useRef, useState, type ReactNode } from "react";
import { customSuffix } from "@/lib/customMeal";
import { addLine, setQty, useCart } from "@/lib/cartStore";
import type { Item } from "@/lib/catalog";
import { flyToBasket } from "@/lib/fly";
import { money } from "@/lib/format";
import { calm } from "@/lib/fx";
import { bought, countOf, venueIdOf } from "@/lib/order";
import { venueOf } from "@/lib/venues";
import FavButton from "./FavButton";
import { Stepper } from "./Form";
import Icon from "./Icon";
import ProductDialog from "./ProductDialog";

/** tool: şəklin üstündə, sol küncdəki düymə (müqayisə). Kartın hər yeri məhsulun pəncərəsini açır. "+" seçimsiz məhsulu birbaşa səbətə atır. */
export default function ProductCard({ item: p, tool, children }: { item: Item; tool?: ReactNode; children?: ReactNode }) {
  const [open, setOpen] = useState(false);
  const mine = bought(useCart().lines).filter((l) => l.item.id === p.id || l.item.id === p.id + customSuffix);
  const qty = countOf(mine);
  const plain = !p.customizable && !p.groups?.length;
  /** Mağazada çəki və həcm seçimi həll edir, yeməkdə isə pəncərədə yazılır */
  const sized = p.unit.endsWith("nəfərlik") || (p.unit !== "1 ədəd" && venueOf(venueIdOf(p))?.kind === "magaza");
  const box = useRef<HTMLDivElement>(null);

  const add = () => {
    flyToBasket(box.current?.closest("li")?.querySelector("img"));
    addLine(p);
    // "+" sola doğru açılıb say düyməsinə çevrilir
    if (!calm()) requestAnimationFrame(() => box.current?.animate({ clipPath: ["inset(0 0 0 calc(100% - 44px) round 99px)", "inset(0 round 99px)"] }, { duration: 260, easing: "cubic-bezier(.2, .8, .3, 1)" }));
  };

  return (
    <li className={p.out ? "p-card is-out" : "p-card"}>
      <div className="p-photo">
        <Image src={p.image} alt="" width={480} height={360} />
        {p.was && !p.out && <span className="p-sale">−{Math.round((1 - p.price / p.was) * 100)}%</span>}
        {(p.build || p.page) && <span className="p-own"><Icon name="sliders" />Özünüz yığın</span>}
        <FavButton kind="items" id={p.id} name={p.name} />
        {tool}
      </div>
      <h3>{p.page ? <Link className="p-open" href={p.page}>{p.name}</Link> : <button type="button" className="p-open" onClick={() => setOpen(true)}>{p.name}</button>}</h3>
      {children}
      <p className="p-text">{p.text}</p>
      <div className="p-foot">
        <p className="p-price">
          {p.out ? <b>Bitib</b> : <b>{money(p.price)}{p.from && "-dan"}</b>}
          {p.was && !p.out && <s><span className="sr">Əvvəlki qiymət: </span>{money(p.was)}</s>}
          {sized && <span>{p.unit}</span>}
        </p>
        {!p.out && (
          <div className="p-add" ref={box}>
            {p.page ? (
              <Link className={qty ? "p-plus is-on" : "p-plus"} href={p.page} aria-label={`${p.name}: yığmağa başla${qty ? `. Səbətdə ${qty}` : ""}`}>{qty || "+"}</Link>
            ) : plain && qty > 0 ? (
              <Stepper name={p.name} qty={qty} onChange={(n) => setQty(mine[0].key, n)} />
            ) : (
              <button type="button" className={qty ? "p-plus is-on" : "p-plus"} onClick={() => (plain ? add() : setOpen(true))} aria-label={`${p.name}: ${plain ? "səbətə at" : "seçin və səbətə atın"}${qty ? `. Səbətdə ${qty}` : ""}`}>
                {qty || "+"}
              </button>
            )}
          </div>
        )}
      </div>
      {open && <ProductDialog item={p} onClose={() => setOpen(false)} />}
    </li>
  );
}
