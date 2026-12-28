import { burst, calm, centerOf, iconPiece } from "./fx";

/**
 * Məhsulun şəkli toxunulan yerdən səbət düyməsinə uçur, çatanda səbət tullanır.
 * src: from şəkil deyilsə (yığılan burgerin canvas-ı), uçan şəkil. delay: bir neçə məhsul ardıcıl uçanda.
 */
export function flyToBasket(from: Element | null | undefined, { src, delay = 0 }: { src?: string; delay?: number } = {}) {
  const to = document.getElementById("sebet-duymesi");
  const image = src ?? (from instanceof HTMLImageElement ? from.currentSrc || from.src : "");
  if (!from || !image || !to || calm()) return;
  const a = centerOf(from), b = centerOf(to);
  const size = Math.min(130, from.getBoundingClientRect().width);
  const ghost = new Image();
  ghost.src = image;
  ghost.alt = "";
  ghost.setAttribute("aria-hidden", "true");
  // Kəsilmiş məhsul (contain) olduğu kimi, fonlu şəkil yumru künclə uçur
  const cut = getComputedStyle(from).objectFit === "contain";
  Object.assign(ghost.style, { position: "fixed", zIndex: "60", left: `${a.x - size / 2}px`, top: `${a.y - size / 2}px`, width: `${size}px`, height: `${size}px`, objectFit: cut ? "contain" : "cover", borderRadius: cut ? "0" : "24%", pointerEvents: "none" });
  document.body.append(ghost);
  const dx = b.x - a.x, dy = b.y - a.y;
  ghost.animate(
    [{ transform: "none" }, { transform: `translate(${dx * 0.45}px, ${dy * 0.45 - 70}px) scale(.8) rotate(-12deg)`, offset: 0.5 }, { transform: `translate(${dx}px, ${dy}px) scale(.15) rotate(20deg)`, opacity: 0.6 }],
    { duration: 480, delay, easing: "cubic-bezier(.4, 0, .5, 1)" },
  ).finished.then(() => {
    to.animate({ scale: [1, 1.22, 0.92, 1.05, 1], rotate: ["0deg", "-9deg", "7deg", "-3deg", "0deg"] }, { duration: 420, easing: "ease-out" });
    burst(to, iconPiece("naxis"), { count: 7, size: 15, reach: 44 });
  }).finally(() => ghost.remove());
}
