"use client";

import dynamic from "next/dynamic";
import { useCallback, useEffect, useState } from "react";
import { calm } from "@/lib/fx";

/** Reklamın kodu və şəkilləri yalnız vaxtı çatanda yüklənir */
const CourierSwing = dynamic(() => import("./CourierSwing"), { ssr: false });

/** Səhifəyə bu qədər toxunulmasa, reklam açılır */
const IDLE = 20_000;
const KEY = "kuryer-reklami";
const signs = ["pointermove", "pointerdown", "keydown", "wheel", "scroll", "touchmove"] as const;
/** Bunlardan biri varsa, istifadəçi məşğuldur: pəncərə və ya menyu açıqdır, yazı yazılır, giriş animasiyası gedir */
const BUSY = 'dialog[open], [role="dialog"], .header [aria-expanded="true"], input:focus, textarea:focus, [data-intro]';

const seen = () => {
  try {
    return !!sessionStorage.getItem(KEY);
  } catch {
    return true; // yaddaş bağlıdır: hər 20 saniyədən bir çıxmaqdansa, heç çıxmasın
  }
};

/** Ana səhifə boş dayananda kuryerin reklamını açır. Hər vərəqdə (tab) bir dəfə, hərəkəti azaltmağı seçənlərdə heç vaxt.
 * Baxış üçün: /?reklam ünvanı onu gözləmədən və hər dəfə açır. */
export default function IdleAd() {
  const [open, setOpen] = useState(false);

  useEffect(() => {
    const preview = new URLSearchParams(location.search).has("reklam");
    if (!preview && (seen() || calm())) return;
    let last = Date.now();
    const touch = () => { last = Date.now(); };
    const timer = setInterval(() => {
      if (document.hidden || document.querySelector(BUSY)) return touch();
      if (!preview && Date.now() - last < IDLE) return;
      stop();
      sessionStorage.setItem(KEY, "1");
      setOpen(true);
    }, 500);
    const stop = () => {
      clearInterval(timer);
      signs.forEach((s) => removeEventListener(s, touch));
    };
    signs.forEach((s) => addEventListener(s, touch, { passive: true }));
    return stop;
  }, []);

  const close = useCallback(() => setOpen(false), []);
  return open && <CourierSwing onClose={close} />;
}
