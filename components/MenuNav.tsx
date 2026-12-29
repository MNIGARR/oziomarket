"use client";

import { useCallback, useEffect, useLayoutEffect, useRef, useState, type RefObject } from "react";
import { calm } from "@/lib/fx";
import type { Category } from "@/lib/sections";
import { useDismiss } from "@/lib/useDismiss";
import { useStrip } from "@/lib/useStrip";
import Icon from "./Icon";

export type NavCategory = Omit<Category, "sections"> & { sections: { id: string; name: string; items: unknown[] }[] };

/** Səhifədə hazırda baxılan bölmə. hold: basılan bölmə səhifə ora çatanadək seçili qalır. */
function useCurrent(ids: string[], nav: RefObject<HTMLElement | null>) {
  const [current, setCurrent] = useState(ids[0]);
  const held = useRef("");
  const key = ids.join();

  useEffect(() => {
    const spy = () => {
      if (held.current || !nav.current) return;
      const line = nav.current.getBoundingClientRect().bottom + 60;
      const list = key.split(",");
      setCurrent(list.findLast((id) => (document.getElementById(id)?.getBoundingClientRect().top ?? Infinity) <= line) ?? list[0]);
    };
    const free = () => { held.current = ""; };
    // Yolda açılan kartların hündürlüyü təxmindən fərqlənir (content-visibility), ona görə sonda yer dəqiqləşir
    const land = () => {
      document.getElementById(held.current)?.scrollIntoView({ behavior: "instant" });
      free();
    };
    spy();
    addEventListener("scroll", spy, { passive: true });
    document.addEventListener("scrollend", land);
    for (const type of ["wheel", "touchmove"]) addEventListener(type, free, { passive: true });
    return () => {
      removeEventListener("scroll", spy);
      document.removeEventListener("scrollend", land);
      for (const type of ["wheel", "touchmove"]) removeEventListener(type, free);
    };
  }, [key, nav]);

  const hold = (id: string) => { held.current = id; setCurrent(id); };
  return [current, hold] as const;
}

/** Menyunun kateqoriyaları: yana sürüşən zolaq. Alt kateqoriyası olan (supermarket) basanda onların siyahısını açır. */
export default function MenuNav({ categories }: { categories: NavCategory[] }) {
  const nav = useRef<HTMLElement>(null);
  const { strip, at, measure, move } = useStrip<HTMLUListElement>();
  const [open, setOpen] = useState("");
  const [current, hold] = useCurrent(categories.flatMap((c) => c.sections.map((s) => s.id)), nav);
  useDismiss(nav, open !== "", useCallback(() => setOpen(""), []));

  const active = categories.findIndex((c) => c.sections.some((s) => s.id === current));
  const opened = categories.find((c) => c.name === open);

  // Axtarış kateqoriyaları azaldanda oxlar da yenilənir
  useEffect(measure, [categories.length]);
  // Seçilmiş kateqoriya zolağın görünən yerində qalır
  useEffect(() => {
    const box = strip.current, chip = box?.children[active] as HTMLElement | undefined;
    if (box && chip) box.scrollTo({ left: chip.offsetLeft - (box.clientWidth - chip.offsetWidth) / 2, behavior: calm() ? "instant" : "smooth" });
  }, [active, strip]);

  // Siyahı öz düyməsinin altında açılır. Zolağın içində olsa kəsilərdi, ona görə yeri ölçülür.
  const place = useCallback(() => {
    const chip = strip.current?.querySelector<HTMLElement>('[aria-expanded="true"]');
    if (chip) nav.current?.style.setProperty("--x", `${chip.offsetLeft - strip.current!.scrollLeft}px`);
  }, [strip]);
  useLayoutEffect(() => {
    if (!open) return;
    place();
    addEventListener("resize", place);
    return () => removeEventListener("resize", place);
  }, [open, place]);

  const go = (id: string) => { hold(id); setOpen(""); };

  return (
    <nav className="m-nav" ref={nav} aria-label="Menyu bölmələri">
      <ul className="m-strip" ref={strip} onScroll={() => { measure(); place(); }}>
        {categories.map((c, i) => (
          <li key={c.name}>
            {c.sections.length > 1 ? (
              <button type="button" className="m-chip" aria-current={i === active || undefined} aria-expanded={c === opened} aria-controls="alt-kateqoriyalar" onClick={() => setOpen(c === opened ? "" : c.name)}>
                <Icon name={c.icon} />{c.name}
              </button>
            ) : (
              <a className="m-chip" href={`#${c.sections[0].id}`} aria-current={i === active || undefined} onClick={() => go(c.sections[0].id)}>
                <Icon name={c.icon} />{c.name}
              </a>
            )}
          </li>
        ))}
      </ul>
      {!at.start && <button type="button" className="m-slide" onClick={() => move(-1)} aria-label="Əvvəlki kateqoriyalar"><Icon name="arrow" /></button>}
      {!at.end && <button type="button" className="m-slide is-next" onClick={() => move(1)} aria-label="Növbəti kateqoriyalar"><Icon name="arrow" /></button>}
      {opened && (
        <div className="dropdown-panel m-sub" id="alt-kateqoriyalar">
          <ul aria-label={opened.name}>
            {opened.sections.map((s) => <li key={s.id}><a href={`#${s.id}`} aria-current={s.id === current || undefined} onClick={() => go(s.id)}>{s.name}<small aria-label={`${s.items.length} məhsul`}>{s.items.length}</small></a></li>)}
          </ul>
        </div>
      )}
    </nav>
  );
}
