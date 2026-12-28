"use client";

import { useEffect } from "react";
import Icon from "./Icon";

/** Brauzer panelinin rəngini (mobil) header-in rənginə uyğunlaşdırır */
function syncThemeColor() {
  const bar = getComputedStyle(document.documentElement).getPropertyValue("--bar").trim();
  document.querySelector('meta[name="theme-color"]')?.setAttribute("content", bar);
}

/** Tema <html data-theme> atributundadır; ilkin dəyəri layout.tsx-dəki skript qoyur. İkonu CSS seçir. */
export default function ThemeToggle() {
  useEffect(syncThemeColor, []);

  const toggle = () => {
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

  return (
    <button className="action theme-toggle" type="button" aria-label="Temanı dəyiş" title="Temanı dəyiş" onClick={toggle}>
      <Icon name="sun" className="to-light" />
      <Icon name="moon" className="to-dark" />
    </button>
  );
}
