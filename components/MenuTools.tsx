"use client";

import { useCallback, useRef, useState } from "react";
import type { Item } from "@/lib/catalog";
import { useDismiss } from "@/lib/useDismiss";
import Icon from "./Icon";

const off = (p: Item) => (p.was && !p.out ? 1 - p.price / p.was : 0);

const sorts: Record<string, { name: string; by: (a: Item, b: Item) => number }> = {
  populyar: { name: "Populyar", by: () => 0 },
  ucuz: { name: "Əvvəlcə ucuz", by: (a, b) => a.price - b.price },
  baha: { name: "Əvvəlcə bahalı", by: (a, b) => b.price - a.price },
  endirim: { name: "Ən çox endirim", by: (a, b) => off(b) - off(a) },
};

/** from, to: qiymət həddi, xanada yazıldığı kimi */
export type Tune = { sort: string; sale: boolean; stock: boolean; from: string; to: string };
export const noTune: Tune = { sort: "populyar", sale: false, stock: false, from: "", to: "" };

const filtersOn = (t: Tune) => [t.sale, t.stock, t.from || t.to].filter(Boolean).length;

/** Filtrdən keçən məhsullar, seçilmiş sıra ilə */
export const sift = (items: Item[], t: Tune) =>
  items
    .filter((p) => (!t.sale || off(p) > 0) && (!t.stock || !p.out) && (!t.from || p.price >= Number(t.from)) && (!t.to || p.price <= Number(t.to)))
    .sort(sorts[t.sort].by);

/** Məkan səhifəsində axtarışın sağındakı sıralama və filtr */
export default function MenuTools({ items, tune, onChange }: { items: Item[]; tune: Tune; onChange: (t: Tune) => void }) {
  const [open, setOpen] = useState<"sort" | "filter" | null>(null);
  const box = useRef<HTMLDivElement>(null);
  const sortButton = useRef<HTMLButtonElement>(null);
  useDismiss(box, open !== null, useCallback(() => setOpen(null), []));

  const put = (part: Partial<Tune>) => onChange({ ...tune, ...part });
  const on = filtersOn(tune);
  const sales = items.some((p) => off(p) > 0);
  const prices = items.map((p) => p.price);

  return (
    <div className="m-opts" ref={box}>
      <div className="dropdown">
        <button type="button" className="m-sort" ref={sortButton} aria-label={`Sıralama: ${sorts[tune.sort].name}`} aria-expanded={open === "sort"} aria-controls="menyu-sirasi" onClick={() => setOpen(open === "sort" ? null : "sort")}>
          <Icon name="sort" />
          <span>Sıralama: <b>{sorts[tune.sort].name}</b></span>
          <Icon name="down" className="caret" />
        </button>
        {open === "sort" && (
          <ul className="dropdown-panel m-sorts" id="menyu-sirasi">
            {Object.entries(sorts).filter(([id]) => id !== "endirim" || sales).map(([id, s]) => (
              <li key={id}>
                <button type="button" aria-current={id === tune.sort || undefined} onClick={() => { put({ sort: id }); setOpen(null); sortButton.current?.focus(); }}>
                  {s.name}{id === tune.sort && <Icon name="check" />}
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
      <div className="dropdown">
        <button type="button" className="m-filter" data-on={on > 0 || undefined} aria-label={on ? `Filtr: ${on} seçim` : "Filtr"} aria-expanded={open === "filter"} aria-controls="menyu-filtri" onClick={() => setOpen(open === "filter" ? null : "filter")}>
          <Icon name="sliders" />
        </button>
        {open === "filter" && (
          <div className="dropdown-panel m-filters" id="menyu-filtri">
            <fieldset>
              <legend>Qiymət, ₼</legend>
              <input type="number" inputMode="decimal" min={0} value={tune.from} onChange={(e) => put({ from: e.target.value })} placeholder={String(Math.floor(Math.min(...prices)))} aria-label="Ən az qiymət" />
              –
              <input type="number" inputMode="decimal" min={0} value={tune.to} onChange={(e) => put({ to: e.target.value })} placeholder={String(Math.ceil(Math.max(...prices)))} aria-label="Ən çox qiymət" />
            </fieldset>
            {sales && <label><input type="checkbox" checked={tune.sale} onChange={(e) => put({ sale: e.target.checked })} />Yalnız endirimli</label>}
            {items.some((p) => p.out) && <label><input type="checkbox" checked={tune.stock} onChange={(e) => put({ stock: e.target.checked })} />Bitənləri göstərmə</label>}
            <button type="button" disabled={!on} onClick={() => onChange({ ...noTune, sort: tune.sort })}>Filtri təmizlə</button>
          </div>
        )}
      </div>
    </div>
  );
}
