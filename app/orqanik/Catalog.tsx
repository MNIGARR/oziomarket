"use client";

import { useState } from "react";
import Icon from "@/components/Icon";
import ProductCard from "@/components/ProductCard";
import Select from "@/components/Select";
import type { Item } from "@/lib/catalog";
import css from "./organic.module.css";

const groups = ["Meyvə", "Tərəvəz", "Süd məhsulları", "Pendir", "Yumurta", "Ət və toyuq", "Taxıl və paxlalılar", "Yağlar"];
const sorts: [string, string][] = [["", "Tövsiyə edilən"], ["asc", "Əvvəlcə ucuz"], ["desc", "Əvvəlcə bahalı"], ["name", "Ada görə"]];

export default function Catalog({ items }: { items: Item[] }) {
  const [selected, select] = useState<string[]>([]);
  const [low, setLow] = useState(0);
  const [high, setHigh] = useState(50);
  const [sale, setSale] = useState(false);
  const [sort, setSort] = useState("");
  const [list, setList] = useState(false);
  const [filters, showFilters] = useState(false);
  const clear = () => { select([]); setLow(0); setHigh(50); setSale(false); };
  const results = items.filter(p => (!selected.length || selected.includes(p.text)) &&
    (!sale || p.was) && p.price >= low && (high === 50 || p.price <= high));
  if (sort === "asc") results.sort((a,b) => a.price - b.price);
  if (sort === "desc") results.sort((a,b) => b.price - a.price);
  if (sort === "name") results.sort((a,b) => a.name.localeCompare(b.name,"az"));

  return <div className={css.layout}>
    <aside className={css.filters}>
      <div className={css.row}>
        <button className={css.toggle} aria-expanded={filters} onClick={() => showFilters(!filters)}><Icon name="sliders" /> Filtrlər <Icon name="down" className="caret" /></button>
        <b><Icon name="sliders" /> Filtrlər</b>
        <button className={css.clear} onClick={clear}>Hamısını sil</button>
      </div>
      <div className={css.panel} data-open={filters}>
        <details open><summary>Kateqoriya<Icon name="down" className="caret" /></summary>
          {groups.map(g => <label key={g}><input type="checkbox" checked={selected.includes(g)}
            onChange={e => select(e.target.checked ? [...selected,g] : selected.filter(v => v !== g))} />{g}</label>)}
        </details>
        <details open><summary>Qiymət aralığı<Icon name="down" className="caret" /></summary>
          <div className={css.range} style={{background: `linear-gradient(to right,var(--card-line) ${low*2}%,var(--pink) ${low*2}% ${high*2}%,var(--card-line) ${high*2}%)`}}>
            <input aria-label="Minimum qiymət" type="range" min="0" max="50" step=".5" value={low} onChange={e=>setLow(Math.min(high, +e.target.value))} />
            <input aria-label="Maksimum qiymət" type="range" min="0" max="50" step=".5" value={high} onChange={e=>setHigh(Math.max(low, +e.target.value))} />
          </div>
          <div className={css.values}><output>₼ {low}</output>–<output>₼ {high}{high===50 && "+"}</output></div>
        </details>
        <label><input type="checkbox" checked={sale} onChange={e=>setSale(e.target.checked)} /> Yalnız endirimli</label>
      </div>
    </aside>
    <section>
      <div className={css.categories}>
        <button aria-pressed={!selected.length} onClick={()=>select([])}><Icon name="grid" />Hamısı</button>
        {groups.map(g => <button key={g} aria-pressed={selected.includes(g)} onClick={()=>select([g])}>
          <img src={items.find(p=>p.text===g)?.image} alt="" width="38" height="38" />{g}
        </button>)}
      </div>
      <div className={css.tools}>
        <h2 aria-live="polite">Orqanik məhsullar <small>({results.length})</small></h2>
        <Select label="Sıralama" value={sort} options={sorts} onChange={setSort} />
        <button aria-label="Kart görünüşü" aria-pressed={!list} onClick={()=>setList(false)}><Icon name="grid" /></button>
        <button aria-label="Siyahı görünüşü" aria-pressed={list} onClick={()=>setList(true)}><Icon name="list" /></button>
      </div>
      <ul className={css.products} data-list={list}>
        {results.map(p => <ProductCard key={p.id} item={p}>
          <span className={css.badge}><Icon name="leaf" />Orqanik</span>
          <span className={css.unit}>{p.unit}</span>
        </ProductCard>)}
      </ul>
      {!results.length && <p>Məhsul tapılmadı. <button className={css.clear} onClick={clear}>Filtrləri təmizlə</button></p>}
    </section>
  </div>;
}
