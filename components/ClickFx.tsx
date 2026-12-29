"use client";

import { useEffect } from "react";
import { burst, calm, centerOf, iconPiece, imagePiece, wave } from "@/lib/fx";

/** Basılan element. Məhsulun adı (.p-open) bütün kartı örtür, ona görə kartın özü tərpənir. */
function pressedOf(target: EventTarget | null) {
  const el = target instanceof Element ? target.closest<HTMLElement>("a[href], button, label") : null;
  return el?.matches(".p-open") ? el.closest<HTMLElement>(".p-card") : el;
}

/** Fonu olan element düymə və ya kartdır. Fonsuz mətn keçidləri sakit qalır. */
function isSolid(el: Element) {
  const s = getComputedStyle(el);
  return s.backgroundImage !== "none" || !/^(transparent|rgba\(.*, 0\))$/.test(s.backgroundColor);
}

/** Kiçik düymə çox, böyük kart az sıxılır */
const squeezed = (el: HTMLElement) => 1 - Math.min(0.1, 9 / el.offsetWidth);

const hop = (el: Element) => el.animate({ scale: [1, 0.75, 1.18, 0.96, 1] }, { duration: 420, easing: "ease-out" });

function moveIcon(icon: SVGElement) {
  const name = icon.querySelector("use")?.getAttribute("href")?.split("#")[1];
  if (name === "bell") icon.animate({ rotate: ["0deg", "22deg", "-18deg", "12deg", "-7deg", "0deg"], transformOrigin: ["50% 10%", "50% 10%"] }, { duration: 650 });
  else if (name === "arrow") {
    // Ox öz istiqamətində çıxıb arxadan qayıdır. "Geri" oxu güzgü əksidir.
    const side = getComputedStyle(icon).transform.startsWith("matrix(-1") ? -1 : 1;
    icon.animate(
      [{ translate: "0 0" }, { translate: `${side * 90}% 0`, opacity: 0, offset: 0.45 }, { translate: `${side * -90}% 0`, opacity: 0, offset: 0.46 }, { translate: "0 0", opacity: 1 }],
      { duration: 380, easing: "ease-in-out" },
    );
  } else if (name === "sun" || name === "moon") icon.animate({ rotate: ["-120deg", "0deg"], scale: [0.4, 1] }, { duration: 500, easing: "cubic-bezier(.2, 1.4, .4, 1)" });
  else hop(icon);
}

/** Saytın bütün kliklərini bir yerdən canlandırır. Hərəkəti azaltmağı seçənlərdə işləmir. */
export default function ClickFx() {
  useEffect(() => {
    let press: Animation | undefined;

    const release = () => {
      press?.cancel();
      press = undefined;
    };
    const onDown = (e: PointerEvent) => {
      release();
      const el = pressedOf(e.target);
      if (!el || e.button || el.matches(":disabled, label") || calm() || !isSolid(el)) return;
      press = el.animate({ scale: [1, squeezed(el)] }, { duration: 90, fill: "forwards", easing: "ease-out" });
    };

    // capture: React vəziyyəti dəyişməmişdən əvvəl işləyir, ürəyin köhnə halı görünür
    const onClick = (e: MouseEvent) => {
      const el = pressedOf(e.target);
      if (!el || calm()) return;

      if (el.matches("label")) {
        // Label-ə klik xanaya ikinci klik göndərir, yalnız o sayılır
        const box = e.target;
        if (!(box instanceof HTMLInputElement) || !box.checked) return;
        const shown = el.querySelector("img") ?? box.nextElementSibling;
        if (shown) hop(shown);
        return;
      }

      if (isSolid(el)) {
        el.animate({ scale: [squeezed(el), 1 + (1 - squeezed(el)) / 2, 1] }, { duration: 300, easing: "ease-out" });
        // Klaviatura ilə basanda nöqtə yoxdur
        wave(el, e.detail ? { x: e.clientX, y: e.clientY } : centerOf(el));
      }

      if (el.matches(".fav")) {
        if (!el.hasAttribute("data-on")) burst(el, iconPiece("heartfill"), { count: 9, size: 16, reach: 48 });
      } else if (el.matches(".logo")) {
        hop(el);
        burst(el, iconPiece("logo-o"), { count: 12, size: 24, reach: 80, fill: "var(--pink)" });
      } else if (el.matches(".tile, .v-tags a, .cat-list a")) {
        const pic = el.querySelector("img");
        if (pic) {
          hop(pic);
          burst(pic, imagePiece(pic.currentSrc), { count: 7, size: 32, reach: 66 });
        }
      }
      if (el.matches("button, .action, .cart, .card")) el.querySelectorAll<SVGElement>(".icon:not(.caret)").forEach(moveIcon);
    };

    addEventListener("pointerdown", onDown, { passive: true });
    addEventListener("pointerup", release);
    addEventListener("pointercancel", release);
    addEventListener("click", onClick, true);
    return () => {
      release();
      removeEventListener("pointerdown", onDown);
      removeEventListener("pointerup", release);
      removeEventListener("pointercancel", release);
      removeEventListener("click", onClick, true);
    };
  }, []);
  return null;
}
