"use client";

import { useEffect, type MouseEvent } from "react";
import { calm, centerOf } from "@/lib/fx";
import Icon from "./Icon";

/** Brauzer panelinin rəngini (mobil) header-in rənginə uyğunlaşdırır */
function syncThemeColor() {
  const bar = getComputedStyle(document.documentElement).getPropertyValue("--bar").trim();
  document.querySelector('meta[name="theme-color"]')?.setAttribute("content", bar);
}

let latest: ViewTransition | undefined;

/** Tema <html data-theme> atributundadır; ilkin dəyəri layout.tsx-dəki skript qoyur. İkonu CSS seçir. */
export default function ThemeToggle() {
  useEffect(syncThemeColor, []);

  const swap = () => {
    const root = document.documentElement;
    const theme = root.dataset.theme === "light" ? "dark" : "light";
    root.dataset.theme = theme;
    syncThemeColor();
    try {
      localStorage.setItem("theme", theme);
    } catch {
      // yaddaş bağlıdırsa, seçim yalnız bu səhifə üçün qalır
    }
  };

  /** Yeni tema düymədən başlayan dairə kimi bütün ekrana yayılır */
  const toggle = (e: MouseEvent) => {
    if (calm() || !document.startViewTransition) return swap();
    const root = document.documentElement;
    const { x, y } = centerOf(e.currentTarget);
    const far = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y));
    root.dataset.themeSwap = "";
    const change = (latest = document.startViewTransition(swap));
    change.ready
      .then(() => root.animate({ clipPath: [`circle(0 at ${x}px ${y}px)`, `circle(${far}px at ${x}px ${y}px)`] }, { duration: 520, easing: "ease-in-out", pseudoElement: "::view-transition-new(root)" }))
      // Vərəq gizlidirsə, brauzer animasiyanı buraxır, tema yenə dəyişir
      .catch(() => {});
    // Tez-tez basanda əvvəlki keçid yarıda kəsilir, nişanı yalnız sonuncu silir
    change.finished.finally(() => { if (change === latest) delete root.dataset.themeSwap; });
  };

  return (
    <button className="action theme-toggle" type="button" aria-label="Temanı dəyiş" title="Temanı dəyiş" onClick={toggle}>
      <Icon name="sun" className="to-light" />
      <Icon name="moon" className="to-dark" />
    </button>
  );
}
