"use client";

import { useState } from "react";
import { addLine, useCart } from "@/lib/cartStore";
import type { Item } from "@/lib/catalog";
import { flyToBasket } from "@/lib/fly";
import { money } from "@/lib/format";
import { bought, countOf, venueIdOf } from "@/lib/order";
import { useTips } from "@/lib/useTips";
import { venueOf } from "@/lib/venues";
import Icon from "./Icon";
import ProductCard from "./ProductCard";
import Rail from "./Rail";
import css from "./Tips.module.css";

/** Məhsul pəncərəsində: şəklə basanda həmin məhsul açılır, "+" seçimsiz məhsulu dərhal səbətə atır */
export function DishTips({ item, onOpen }: { item: Item; onOpen: (item: Item) => void }) {
  const tips = useTips([item.id]);
  const { lines } = useCart();
  const [said, setSaid] = useState("");
  if (tips && !tips.length) return null;
  return (
    <section className={css.tips} aria-label="Bununla yaxşı gedir" aria-busy={!tips}>
      <h4><Icon name="sparkle" />Bununla yaxşı gedir</h4>
      <ul>
        {tips?.map(({ item: p, why }) => {
          const qty = countOf(bought(lines).filter((l) => l.item.id === p.id));
          const plain = !p.customizable && !p.groups?.length;
          const away = venueIdOf(p) !== venueIdOf(item) && venueOf(venueIdOf(p))?.name;
          return (
            <li key={p.id}>
              <button type="button" className={css.open} onClick={() => onOpen(p)}>
                <img src={p.image} alt="" width={480} height={360} />
                <span><small>{why}</small><b>{p.name}</b><span>{money(p.price)}{p.from && "-dan"}{away && `, ${away}`}</span></span>
              </button>
              <button
                type="button" className={css.plus} data-on={qty > 0 || undefined}
                aria-label={`${p.name}: ${plain ? "səbətə at" : "seçin və səbətə atın"}${qty ? `. Səbətdə ${qty}` : ""}`}
                onClick={(e) => {
                  if (!plain) return onOpen(p);
                  flyToBasket(e.currentTarget.closest("li")?.querySelector("img"));
                  addLine(p);
                  setSaid(`${p.name} səbətə əlavə olundu`);
                }}
              >
                {qty || "+"}
              </button>
            </li>
          );
        })}
      </ul>
      <p className="sr" role="status">{said}</p>
    </section>
  );
}

/** Səbətin altında: səbətdəki bütün məhsullara birlikdə uyğun gələnlər */
export function BasketTips() {
  const { ready, lines } = useCart();
  const ids = ready ? lines.map((l) => l.item.id) : [];
  const tips = useTips(ids);
  // Yenisi yüklənənə qədər köhnə sıra qalır ki, "+" basanda səhifə tullanmasın
  const [last, setLast] = useState(tips);
  if (tips && tips !== last && ids.length) setLast(tips);
  const shown = ids.length ? tips ?? last : [];
  if (!shown?.length) return null;
  return (
    <div className={css.basket}>
      <Rail title="Səbətinizə yaraşır">
        {shown.map(({ item, why }) => (
          <ProductCard key={item.id} item={item}><p className={css.why}><Icon name="sparkle" />{why}, {venueOf(venueIdOf(item))?.name}</p></ProductCard>
        ))}
      </Rail>
    </div>
  );
}
