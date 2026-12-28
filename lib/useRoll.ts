import { useEffect, useRef } from "react";
import { calm } from "./fx";

/** Klikdən sonra dəyişən rəqəm: artanda aşağıdan, azalanda yuxarıdan gəlir. Səhifə açılanda tərpənmir. */
export function useRoll<T extends HTMLElement>(value: number) {
  const ref = useRef<T>(null);
  const last = useRef(value);
  useEffect(() => {
    const side = Math.sign(value - last.current);
    last.current = value;
    // Yaddaşdan oxunan say da dəyişiklik kimi görünür, amma onda istifadəçi hələ heç nəyə toxunmayıb
    if (!side || calm() || !navigator.userActivation?.isActive) return;
    ref.current?.animate(
      [{ translate: `0 ${side * 70}%`, scale: 0.6, opacity: 0 }, { translate: `0 ${side * -14}%`, scale: 1.2, opacity: 1, offset: 0.6 }, { translate: "0 0", scale: 1 }],
      { duration: 300, easing: "ease-out" },
    );
  }, [value]);
  return ref;
}
