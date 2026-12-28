"use client";

import Link from "next/link";
import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import Icon from "./Icon";

type Props = { title: string; href?: string; size?: "wide" | "small"; featured?: boolean; children: ReactNode };

/** Yana sürüşən sıra. wide: 4 kart (geniş ekranda 5), small və yazılmayanda 5. featured: rəngli zolaq */
export default function Rail({ title, href, size, featured, children }: Props) {
  const id = useId();
  const list = useRef<HTMLUListElement>(null);
  const [at, setAt] = useState({ start: true, end: true });

  const measure = () => {
    const el = list.current;
    if (!el) return;
    const start = el.scrollLeft < 4;
    const end = el.scrollLeft + el.clientWidth > el.scrollWidth - 4;
    setAt((old) => (old.start === start && old.end === end ? old : { start, end }));
  };

  useEffect(() => {
    const watch = new ResizeObserver(measure);
    watch.observe(list.current!);
    return () => watch.disconnect();
  }, []);

  // Hər basışda görünən kartların hamısı dəyişir
  const move = (side: 1 | -1) => {
    const el = list.current!;
    const style = getComputedStyle(el);
    const page = el.clientWidth - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight) + parseFloat(style.columnGap);
    const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
    el.scrollBy({ left: side * page, behavior: calm ? "instant" : "smooth" });
  };

  return (
    <section className={featured ? "rail is-featured" : "rail"} aria-labelledby={id}>
      <div className="rail-head">
        <h2 id={id}>{title}</h2>
        {href && <Link href={href} aria-label={`${title}: hamısına bax`}>Hamısına bax</Link>}
        {!(at.start && at.end) && (
          <div className="rail-arrows">
            <button type="button" onClick={() => move(-1)} disabled={at.start} aria-label={`${title}: geri`}><Icon name="arrow" /></button>
            <button type="button" onClick={() => move(1)} disabled={at.end} aria-label={`${title}: irəli`}><Icon name="arrow" /></button>
          </div>
        )}
      </div>
      <ul className="rail-list" data-size={size} ref={list} onScroll={measure}>{children}</ul>
    </section>
  );
}
