import { useEffect, useRef, useState } from "react";
import { calm } from "./fx";

/** Yana sürüşən zolaq: hansı kənardadır və oxlarla necə sürüşür */
export function useStrip<T extends HTMLElement>() {
  const strip = useRef<T>(null);
  const [at, setAt] = useState({ start: true, end: true });

  const measure = () => {
    const el = strip.current;
    if (!el) return;
    const start = el.scrollLeft < 4;
    const end = el.scrollLeft + el.clientWidth > el.scrollWidth - 4;
    setAt((old) => (old.start === start && old.end === end ? old : { start, end }));
  };

  useEffect(() => {
    const watch = new ResizeObserver(measure);
    watch.observe(strip.current!);
    return () => watch.disconnect();
  }, []);

  // Hər basışda görünənlərin hamısı dəyişir
  const move = (side: 1 | -1) => {
    const el = strip.current!;
    const style = getComputedStyle(el);
    const page = el.clientWidth - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight) + parseFloat(style.columnGap);
    el.scrollBy({ left: side * page, behavior: calm() ? "instant" : "smooth" });
  };

  return { strip, at, measure, move };
}
