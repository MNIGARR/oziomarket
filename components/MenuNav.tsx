"use client";

import { useEffect, useLayoutEffect, useRef, useState, type RefObject } from "react";
import { calm } from "@/lib/fx";
import type { Category } from "@/lib/sections";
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
    // Sürüşməyə yer olmayanda scrollend gəlmir, ona görə növbəti toxunuş və düymə də buraxır. Bölməyə basanda click onlardan sonra gəlir və yenidən tutur
    const moves = ["wheel", "touchmove", "pointerdown", "keydown"];
    // Yolda açılan kartların hündürlüyü təxmindən fərqlənir (content-visibility), ona görə sonda yer dəqiqləşir
    const land = () => {
      document.getElementById(held.current)?.scrollIntoView({ behavior: "instant" });
      free();
    };
    spy();
    addEventListener("scroll", spy, { passive: true });
    document.addEventListener("scrollend", land);
    for (const type of moves) addEventListener(type, free, { passive: true });
    return () => {
      removeEventListener("scroll", spy);
      document.removeEventListener("scrollend", land);
      for (const type of moves) removeEventListener(type, free);
    };
  }, [key, nav]);

  const hold = (id: string) => { held.current = id; setCurrent(id); };
  return [current, hold] as const;
}

/** Menyunun kateqoriyaları: yana sürüşən zolaq. Alt kateqoriyası olana (supermarket) basanda onlar düymənin sağında, zolağın içində açılır. */
export default function MenuNav({ categories }: { categories: NavCategory[] }) {
  const nav = useRef<HTMLElement>(null);
  const { strip, at, measure, move } = useStrip<HTMLUListElement>();
  const [open, setOpen] = useState("");
  const [current, hold] = useCurrent(categories.flatMap((c) => c.sections.map((s) => s.id)), nav);
  /** Açılıb-bağlanmadan əvvəl düymələrin yeri: qonşular yeni yerinə oradan sürüşür */
  const was = useRef<number[]>([]);

  const active = categories.findIndex((c) => c.sections.some((s) => s.id === current));
  const chips = () => [...(strip.current?.children ?? [])] as HTMLElement[];

  const toggle = (name: string) => {
    was.current = chips().map((li) => li.offsetLeft);
    setOpen(name);
  };

  // Axtarış kateqoriyaları azaldanda və alt kateqoriyalar açılanda oxlar da yenilənir
  useEffect(measure, [categories.length, open]);

  useLayoutEffect(() => {
    if (calm()) return;
    const ease = { duration: 280, easing: "cubic-bezier(.2, .8, .3, 1)" };
    const from = was.current;
    was.current = [];
    chips().forEach((li, i) => {
      const gap = (from[i] ?? li.offsetLeft) - li.offsetLeft;
      if (gap) li.animate({ transform: [`translateX(${gap}px)`, "none"] }, ease);
    });
    if (open) strip.current?.querySelector(".m-subs")?.animate({ clipPath: ["inset(0 100% 0 0)", "inset(0)"], opacity: [0, 1] }, ease);
  }, [open, strip]);

  // Açılan kateqoriya sola çəkilir ki, sağında alt kateqoriyalara yer olsun. 64px: soldakı oxun yeri, dar ekranda ox yoxdur
  useEffect(() => {
    const box = strip.current, li = box?.querySelector<HTMLElement>("[data-open]");
    if (box && li) box.scrollTo({ left: li.offsetLeft - parseFloat(getComputedStyle(box).paddingLeft) - (innerWidth > 960 ? 64 : 0), behavior: calm() ? "instant" : "smooth" });
  }, [open, strip]);

  // Səhifə başqa kateqoriyaya keçəndə açıq qalan bağlanır
  const here = categories[active]?.name;
  useEffect(() => {
    if (open && open !== here) toggle("");
  }, [here]);

  // Seçilmiş kateqoriya, açıqdırsa alt kateqoriya, zolağın görünən yerində qalır
  useEffect(() => {
    const box = strip.current;
    const chip = box?.querySelector('.m-subs [aria-current="true"]') ?? box?.children[active]?.firstElementChild;
    if (!box || !chip) return;
    const a = box.getBoundingClientRect(), b = chip.getBoundingClientRect();
    box.scrollBy({ left: b.left + b.width / 2 - a.left - a.width / 2, behavior: calm() ? "instant" : "smooth" });
  }, [active, current, strip]);

  return (
    <nav className="m-nav" ref={nav} aria-label="Menyu bölmələri">
      <ul className="m-strip" ref={strip} onScroll={measure}>
        {categories.map((c, i) => (
          <li key={c.name} data-open={(c.sections.length > 1 && c.name === open) || undefined} onKeyDown={(e) => {
            if (e.key !== "Escape" || c.name !== open) return;
            e.currentTarget.querySelector("button")?.focus();
            toggle("");
          }}>
            {c.sections.length > 1 ? (
              <>
                <button type="button" className="m-chip" aria-current={i === active || undefined} aria-expanded={c.name === open} onClick={() => toggle(c.name === open ? "" : c.name)}>
                  <Icon name={c.icon} />{c.name}<Icon name="down" className="m-more" />
                </button>
                {c.name === open && (
                  <ul className="m-subs" aria-label={c.name}>
                    {c.sections.map((s) => <li key={s.id}><a href={`#${s.id}`} aria-current={s.id === current || undefined} onClick={() => hold(s.id)}>{s.name}<small aria-label={`${s.items.length} məhsul`}>{s.items.length}</small></a></li>)}
                  </ul>
                )}
              </>
            ) : (
              <a className="m-chip" href={`#${c.sections[0].id}`} aria-current={i === active || undefined} onClick={() => hold(c.sections[0].id)}>
                <Icon name={c.icon} />{c.name}
              </a>
            )}
          </li>
        ))}
      </ul>
      {!at.start && <button type="button" className="m-slide" onClick={() => move(-1)} aria-label="Əvvəlki kateqoriyalar"><Icon name="arrow" /></button>}
      {!at.end && <button type="button" className="m-slide is-next" onClick={() => move(1)} aria-label="Növbəti kateqoriyalar"><Icon name="arrow" /></button>}
    </nav>
  );
}
