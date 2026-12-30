"use client";

import { useCallback, useEffect, useId, useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import { useDismiss } from "@/lib/useDismiss";
import Icon from "./Icon";

type Props = {
  label: string;
  value: string;
  options: [id: string, name: string][];
  onChange: (id: string) => void;
  /** Düymənin görünüşü; yazılmayanda saytın adi sıralama düyməsidir (globals.css, .select-btn) */
  className?: string;
  /** Düymənin içi; yazılmayanda "Sıralama: Populyar" kimi label və seçilmiş ad */
  children?: ReactNode;
};

/** Saytın bütün seçim siyahıları. Oxlar, Home və End siyahıda gəzir, Esc bağlayıb fokusu düyməyə qaytarır. */
export default function Select({ label, value, options, onChange, className = "select-btn", children }: Props) {
  const [open, setOpen] = useState(false);
  const id = useId();
  const box = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const list = useRef<HTMLUListElement>(null);
  const close = useCallback(() => setOpen(false), []);
  useDismiss(box, open, close);

  useEffect(() => {
    if (open) (list.current?.querySelector<HTMLElement>("[aria-current]") ?? list.current?.querySelector("button"))?.focus();
  }, [open]);

  const name = options.find(([o]) => o === value)?.[1];
  const back = () => { close(); button.current?.focus(); };

  const onKeyDown = (e: KeyboardEvent) => {
    if (!open) {
      if (e.key !== "ArrowDown" && e.key !== "ArrowUp") return;
      e.preventDefault();
      return setOpen(true);
    }
    if (e.key === "Escape") {
      // Siyahı pəncərənin içindədirsə, Esc yalnız siyahını bağlayır
      e.preventDefault();
      return back();
    }
    const all = [...list.current!.querySelectorAll("button")];
    const at = all.indexOf(document.activeElement as HTMLButtonElement);
    const to = { ArrowDown: Math.min(at + 1, all.length - 1), ArrowUp: Math.max(at - 1, 0), Home: 0, End: all.length - 1 }[e.key];
    if (to === undefined) return;
    e.preventDefault();
    all[to].focus();
  };

  return (
    <div
      className="dropdown"
      ref={box}
      onKeyDown={onKeyDown}
      onBlur={(e) => { if (e.relatedTarget && !e.currentTarget.contains(e.relatedTarget)) close(); }}
    >
      <button type="button" className={className} ref={button} aria-label={`${label}: ${name}`} aria-expanded={open} aria-controls={open ? id : undefined} onClick={() => setOpen(!open)}>
        {children ?? <><Icon name="sort" /><span><i>{label}: </i><b>{name}</b></span></>}
        <Icon name="down" className="caret" />
      </button>
      {open && (
        <ul className="dropdown-panel select-list" id={id} ref={list}>
          {options.map(([o, text]) => (
            <li key={o}>
              <button type="button" aria-current={o === value || undefined} onClick={() => { onChange(o); back(); }}>
                {text}{o === value && <Icon name="check" />}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
