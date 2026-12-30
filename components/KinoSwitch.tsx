"use client";

import Link from "next/link";
import { useEffect } from "react";
import { films, pic } from "@/lib/kinozio";
import { useStrip } from "@/lib/useStrip";
import css from "./Kinozio.module.css";
import RailArrows from "./RailArrows";

/** Filmin səhifəsində bütün filmlər: səhifədən çıxmadan başqasına keçilir. place: film məkanın səhifəsindən açılıb, bu yadda qalır */
export default function KinoSwitch({ film, place }: { film: string; place?: string }) {
  const { strip, at, measure, move } = useStrip<HTMLUListElement>();
  // Açıq film zolağın ortasında görünür
  useEffect(() => {
    const el = strip.current!, now = el.querySelector<HTMLElement>("[aria-current]")!.parentElement!;
    el.scrollLeft = now.offsetLeft - (el.clientWidth - now.offsetWidth) / 2;
  }, [film]);
  return (
    <nav className={css.switch} aria-label="Başqa filmlər">
      <ul ref={strip} onScroll={measure}>
        {films.map((f) => (
          <li key={f.id}>
            {/* replace: "geri" düyməsi baxılan filmləri bir-bir yox, birbaşa əvvəlki səhifəni açır */}
            <Link replace scroll={false} href={`/kinozio/film/${f.id}${place ? `?mekan=${place}` : ""}`} aria-current={f.id === film ? "page" : undefined}>
              <img src={pic(f.id, "afisa")} alt="" width={600} height={900} />
              <span><b>{f.title}</b>{f.genres[0]}</span>
            </Link>
          </li>
        ))}
      </ul>
      <RailArrows title="Filmlər" at={at} move={move} />
    </nav>
  );
}
