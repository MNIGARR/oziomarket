"use client";

import { useCallback, useRef, useState } from "react";
import { fits, favSorts, noFilters, sortsFor, tabs, type Fav, type FavTune } from "@/lib/favFilter";
import { money } from "@/lib/format";
import { useDismiss } from "@/lib/useDismiss";
import { venueOf } from "@/lib/venues";
import css from "./FavTools.module.css";
import Icon from "./Icon";

type Props = { favs: Fav[]; tune: FavTune; now: number; /** Filtrdən keçənlərin sayı */ count: number; onChange: (part: Partial<FavTune>) => void };

const flip = (list: string[], x: string) => (list.includes(x) ? list.filter((y) => y !== x) : [...list, x]);

/** Sevimlilər səhifəsinin yuxarısı: növ, axtarış, sıralama, filtr və seçilmiş filtrlər */
export default function FavTools({ favs, tune: t, now, count, onChange }: Props) {
  const [open, setOpen] = useState<"sort" | "filter" | null>(null);
  const box = useRef<HTMLDivElement>(null);
  const sortButton = useRef<HTMLButtonElement>(null);
  const filterButton = useRef<HTMLButtonElement>(null);
  useDismiss(box, open !== null, useCallback(() => setOpen(null), []));

  const kinds = tabs.filter(({ id }) => !id || favs.some((f) => f.kind === id));
  const inTab = favs.filter((f) => !t.tab || f.kind === t.tab);
  const prices = inTab.flatMap((f) => f.item?.price ?? []);

  const active: { key: string; name: string; off: Partial<FavTune> }[] = [
    ...t.venues.map((id) => ({ key: `m-${id}`, name: venueOf(id)!.name, off: { venues: flip(t.venues, id) } })),
    ...t.cats.map((c) => ({ key: `k-${c}`, name: c, off: { cats: flip(t.cats, c) } })),
    ...(t.from || t.to ? [{ key: "qiymet", name: priceText(t), off: { from: "", to: "" } }] : []),
    ...(t.open ? [{ key: "aciq", name: "İndi açıq", off: { open: false } }] : []),
    ...(t.sale ? [{ key: "endirim", name: "Endirimli", off: { sale: false } }] : []),
    ...(t.stock ? [{ key: "bitib", name: "Bitənlər gizlidir", off: { stock: false } }] : []),
  ];

  /** Seçim düymələri: yanındakı say o biri filtrlərə görədir */
  const facet = (title: string, field: "venues" | "cats", options: [id: string, name: string][]) =>
    options.length > 1 && (
      <fieldset className={css.facet}>
        <legend>{title}</legend>
        {options.map(([id, name]) => {
          const n = favs.filter((f) => (field === "venues" ? f.venue.id === id : f.cats.includes(id)) && fits(f, t, now, field)).length;
          const on = t[field].includes(id);
          return (
            <label key={id}>
              <input type="checkbox" checked={on} disabled={!n && !on} onChange={() => onChange({ [field]: flip(t[field], id) })} />
              <span>{name}<small>{n}</small></span>
            </label>
          );
        })}
      </fieldset>
    );
  const check = (field: "open" | "sale" | "stock", name: string) => (
    <label className={css.check}><input type="checkbox" checked={t[field]} onChange={(e) => onChange({ [field]: e.target.checked })} />{name}</label>
  );
  const byName = (list: [string, string][]) => [...new Map(list)].sort((a, b) => a[1].localeCompare(b[1], "az"));

  return (
    <div className={css.tools}>
      {kinds.length > 2 && (
        <div className={css.tabs} role="group" aria-label="Növ">
          {kinds.map(({ id, name, icon }) => (
            <button key={id} type="button" className="m-chip" aria-current={t.tab === id || undefined} onClick={() => onChange({ tab: id })}>
              <Icon name={icon} />{name}<small>{favs.filter((f) => (!id || f.kind === id) && fits(f, t, now, "tab")).length}</small>
            </button>
          ))}
        </div>
      )}

      <div className="m-tools">
        <label className="v-search">
          <Icon name="search" />
          <input type="search" value={t.query} onChange={(e) => onChange({ query: e.target.value })} placeholder="Sevimlilərdə axtarın..." aria-label="Sevimlilərdə axtar" />
        </label>
        <div className="m-opts" ref={box}>
          <div className="dropdown">
            <button type="button" className="m-sort" ref={sortButton} aria-label={`Sıralama: ${favSorts[t.sort].name}`} aria-expanded={open === "sort"} aria-controls="sevimli-sirasi" onClick={() => setOpen(open === "sort" ? null : "sort")}>
              <Icon name="sort" />
              <span>Sıralama: <b>{favSorts[t.sort].name}</b></span>
              <Icon name="down" className="caret" />
            </button>
            {open === "sort" && (
              <ul className="dropdown-panel m-sorts" id="sevimli-sirasi">
                {sortsFor(t.tab).map(([id, s]) => (
                  <li key={id}>
                    <button type="button" aria-current={id === t.sort || undefined} onClick={() => { onChange({ sort: id }); setOpen(null); sortButton.current?.focus(); }}>
                      {s.name}{id === t.sort && <Icon name="check" />}
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
          <div className="dropdown">
            <button type="button" className="m-filter" ref={filterButton} data-on={active.length > 0 || undefined} aria-label={active.length ? `Filtr: ${active.length} seçim` : "Filtr"} aria-expanded={open === "filter"} aria-controls="sevimli-filtri" onClick={() => setOpen(open === "filter" ? null : "filter")}>
              <Icon name="sliders" />
              {active.length > 0 && <small className={css.count}>{active.length}</small>}
            </button>
            {open === "filter" && (
              <div className={`dropdown-panel ${css.panel}`} id="sevimli-filtri">
                <div className={css.scroll}>
                  <div className={css.checks}>
                    {check("open", "İndi açıq olanlar")}
                    {(t.sale || inTab.some((f) => f.sale > 0)) && check("sale", "Yalnız endirimli")}
                    {(t.stock || inTab.some((f) => f.item?.out)) && check("stock", "Bitənləri göstərmə")}
                  </div>
                  {prices.length > 0 && (
                    <fieldset className={css.price}>
                      <legend>Məhsulun qiyməti, ₼</legend>
                      <input type="number" inputMode="decimal" min={0} value={t.from} onChange={(e) => onChange({ from: e.target.value })} placeholder={String(Math.floor(Math.min(...prices)))} aria-label="Ən az qiymət" />
                      –
                      <input type="number" inputMode="decimal" min={0} value={t.to} onChange={(e) => onChange({ to: e.target.value })} placeholder={String(Math.ceil(Math.max(...prices)))} aria-label="Ən çox qiymət" />
                    </fieldset>
                  )}
                  {facet("Məkan", "venues", byName(inTab.map((f) => [f.venue.id, f.venue.name])))}
                  {facet("Kateqoriya", "cats", byName(inTab.flatMap((f) => f.cats.map((c): [string, string] => [c, c]))))}
                </div>
                <div className={css.foot}>
                  <button type="button" disabled={!active.length} onClick={() => onChange(noFilters)}>Təmizlə</button>
                  <button type="button" onClick={() => { setOpen(null); filterButton.current?.focus(); }}>{count ? `Göstər (${count})` : "Nəticə yoxdur"}</button>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      <p className="sr" role="status">{count} nəticə</p>
      {active.length > 0 && (
        <ul className={css.active} aria-label="Seçilmiş filtrlər">
          {active.map((a) => <li key={a.key}><button type="button" onClick={() => onChange(a.off)} aria-label={`${a.name}: filtri sil`}>{a.name}<Icon name="close" /></button></li>)}
          <li><button type="button" className={css.clear} onClick={() => { onChange(noFilters); filterButton.current?.focus(); }}>Hamısını təmizlə</button></li>
        </ul>
      )}
    </div>
  );
}

function priceText({ from, to }: FavTune) {
  if (from && to) return `${money(Number(from))} – ${money(Number(to))}`;
  return from ? `${money(Number(from))}-dan` : `${money(Number(to))}-dək`;
}
