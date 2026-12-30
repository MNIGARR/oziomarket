"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { createPortal } from "react-dom";
import Icon from "./Icon";
import css from "./Dialog.module.css";

/** wide: "board" geniş ekranda iki sütunluq yer açır, "table" 3D görünüş, "place" ünvan, "compare" müqayisə cədvəli üçündür */
type Props = { title: string; onClose: () => void; wide?: boolean | "board" | "table" | "place" | "compare"; children: ReactNode };

/** Brauzerin öz <dialog>-u: Esc, fokus və arxa fon hazır gəlir. Body-də açılır ki, kartın stilləri ona keçməsin. */
export default function Dialog({ title, onClose, wide, children }: Props) {
  const box = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const el = box.current!, root = document.documentElement;
    // Səhifənin sürüşmə zolağı varsa, kilidlənəndə yeri boş qalır ki, səhifə yana tullanmasın (Dialog.module.css)
    root.toggleAttribute("data-bar", innerWidth > root.clientWidth);
    if (!el.open) el.showModal();
    return () => el.close();
  }, []);

  return createPortal(
    <dialog
      ref={box}
      className={css.dialog}
      data-wide={wide || undefined}
      aria-label={title}
      onCancel={(e) => {
        // React hadisəni portaldan da yuxarı ötürür: içəridən açılan pəncərənin Esc-i bunu bağlamasın
        if (e.target !== e.currentTarget) return;
        e.preventDefault();
        onClose();
      }}
      onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}
    >
      <div className={css.sheet}>
        <button type="button" className={css.close} onClick={onClose} aria-label="Bağla"><Icon name="close" /></button>
        {children}
      </div>
    </dialog>,
    document.body,
  );
}
