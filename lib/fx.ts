/** Klik animasiyalarının ortaq hissələri. Stilləri app/fx.css-dədir. */

export const calm = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

type Point = { x: number; y: number };
export const centerOf = (el: Element): Point => {
  const r = el.getBoundingClientRect();
  return { x: r.x + r.width / 2, y: r.y + r.height / 2 };
};

/** public/icons.svg-dən uçan parça */
export const iconPiece = (name: string) => () => {
  const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  const use = document.createElementNS("http://www.w3.org/2000/svg", "use");
  use.setAttribute("href", `/icons.svg#${name}`);
  svg.append(use);
  return svg;
};
export const imagePiece = (src: string) => () => {
  const img = new Image();
  img.src = src;
  img.alt = "";
  return img;
};

/** Parçalar el-in ortasından hər tərəfə sıçrayır, sonra aşağı düşüb yox olur */
export function burst(el: Element, piece: () => Element, { count = 8, size = 18, reach = 56, fill = "var(--pink-text)" } = {}) {
  if (calm()) return;
  const { x, y } = centerOf(el);
  // Açıq <dialog> hər şeyin üstündədir, parçalar onun içində olmalıdır
  const host = el.closest("dialog") ?? document.body;
  for (let i = 0; i < count; i++) {
    const p = piece() as HTMLElement | SVGElement;
    p.setAttribute("class", "fx-piece");
    p.setAttribute("aria-hidden", "true");
    const s = size * (0.7 + Math.random() * 0.6);
    Object.assign(p.style, { left: `${x - s / 2}px`, top: `${y - s / 2}px`, width: `${s}px`, height: `${s}px`, fill });
    host.append(p);
    const angle = ((i + Math.random() * 0.6) / count) * 2 * Math.PI;
    const far = reach * (0.75 + Math.random() * 0.5);
    const dx = Math.cos(angle) * far, dy = Math.sin(angle) * far - reach * 0.25;
    const turn = (Math.random() - 0.5) * 300;
    p.animate(
      [
        { transform: "scale(.2)", easing: "cubic-bezier(.1, .7, .3, 1)" },
        { transform: `translate(${dx}px, ${dy}px) rotate(${turn * 0.7}deg)`, opacity: 1, offset: 0.5, easing: "ease-in" },
        { transform: `translate(${dx * 1.15}px, ${dy + reach * 0.6}px) rotate(${turn}deg) scale(.4)`, opacity: 0 },
      ],
      { duration: 620 + Math.random() * 200 },
    ).finished.finally(() => p.remove());
  }
}

/** Toxunulan nöqtədən milli naxış formasında dalğa. Elementin içindədir: onunla birgə sürüşür və silinir. */
export function wave(el: HTMLElement, at: Point) {
  el.querySelector(":scope > fx-wave")?.remove();
  if (getComputedStyle(el).position === "static") el.style.position = "relative";
  const r = el.getBoundingClientRect();
  const x = at.x - r.x, y = at.y - r.y;
  const w = document.createElement("fx-wave");
  w.setAttribute("aria-hidden", "true");
  w.style.setProperty("--x", `${x}px`);
  w.style.setProperty("--y", `${y}px`);
  // Ulduzun daxili radiusu xaricinin 0.76-sıdır: bütün künclər örtülsün
  w.style.setProperty("--size", `${(2 * Math.hypot(Math.max(x, r.width - x), Math.max(y, r.height - y))) / 0.76}px`);
  w.addEventListener("animationend", () => w.remove());
  el.prepend(w);
}
