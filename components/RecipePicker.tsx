"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import type { Recipe } from "@/lib/recipes";
import Ornament from "./Ornament";
import css from "./Recipes.module.css";

type Brief = Pick<Recipe, "id" | "name" | "origin" | "time" | "wait">;

/** Səhifənin başlığı: "Nə bişirim?" düyməsi kart dəstəsini qarışdırıb təsadüfi resept çıxarır */
export default function RecipePicker({ recipes }: { recipes: Brief[] }) {
  const N = recipes.length;
  const [now, setNow] = useState(0);
  const [state, setState] = useState<"start" | "mixing" | "done">("start");
  const timer = useRef(0);
  useEffect(() => () => clearTimeout(timer.current), []);

  const mix = () => {
    // Həmişə başqa resept düşür
    let left = 1 + Math.floor(Math.random() * (N - 1));
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setNow((n) => (n + left) % N);
      return setState("done");
    }
    if (left < 8) left += N;
    setState("mixing");
    const next = () => {
      setNow((n) => (n + 1) % N);
      left--;
      if (!left) return setState("done");
      // Sona yaxın yavaşıyır
      timer.current = window.setTimeout(next, left > 5 ? 90 : 90 + (6 - left) * 55);
    };
    next();
  };

  const r = recipes[now];
  const mixing = state === "mixing";
  return (
    <header className={css.picker}>
      <Ornament className={css.ornament} />
      <div className={css.pitch}>
        <h1>Viral reseptlər</h1>
        <p>Lentdə gördüyünüz yeməkləri evdə bişirin. Ərzaqları buradan birbaşa səbətə atın.</p>
        <button type="button" onClick={mix} disabled={mixing}>{state === "done" ? "Başqasını seç" : "Nə bişirim?"}</button>
        <p className={css.result} role="status">{state === "done" && <>Bu gün: <b>{r.name}</b>, {r.time} dəqiqə{r.wait && ` + ${r.wait}`}</>}</p>
      </div>
      <div className={css.deck} data-mixing={mixing || undefined}>
        {recipes.map((x, i) => {
          const pos = (i - now + N) % N;
          return (
            <Link
              key={x.id}
              href={`/reseptler/${x.id}`}
              data-pos={pos < 3 ? pos : pos === N - 1 ? "gone" : "rest"}
              tabIndex={pos || mixing ? -1 : undefined}
              aria-hidden={pos > 0 || mixing || undefined}
            >
              <img src={`/recipes/${x.id}-s.webp`} alt="" width={640} height={800} draggable={false} />
              <span className={css.name}><b>{x.name}</b><small>{x.origin}</small></span>
            </Link>
          );
        })}
      </div>
    </header>
  );
}
