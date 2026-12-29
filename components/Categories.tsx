"use client";

import { categories } from "@/lib/data";
import { useStrip } from "@/lib/useStrip";
import CategoryIcon from "./CategoryIcon";
import RailArrows from "./RailArrows";
import SmartLink from "./SmartLink";

/** Kateqoriyaların hamısı buradadır: sıra sonuna qədər yana sürüşür */
export default function Categories() {
  const { strip, at, measure, move } = useStrip<HTMLUListElement>();

  return (
    <section className="categories" id="kateqoriyalar" aria-labelledby="cat-title">
      <div className="section-head">
        <h2 id="cat-title">Ən çox axtarılan kateqoriyalar</h2>
        <RailArrows title="Kateqoriyalar" at={at} move={move} />
      </div>
      <ul className="tiles" ref={strip} onScroll={measure}>
        {categories.map((c) => (
          <li key={c.id}>
            <SmartLink className="tile" id={c.id} href={c.href}>
              <CategoryIcon name={c.icon} />
              <span>{c.name}</span>
            </SmartLink>
          </li>
        ))}
      </ul>
    </section>
  );
}
