/** Məhsulun şəkli toxunulan yerdən səbət düyməsinə uçur. */
export function flyToBasket(from: Element | null | undefined) {
  const to = document.getElementById("sebet-duymesi");
  if (!(from instanceof HTMLImageElement) || !to || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const a = from.getBoundingClientRect(), b = to.getBoundingClientRect();
  const size = Math.min(130, a.width);
  const ghost = from.cloneNode() as HTMLImageElement;
  ghost.removeAttribute("class");
  ghost.alt = "";
  ghost.setAttribute("aria-hidden", "true");
  Object.assign(ghost.style, { position: "fixed", zIndex: "60", left: `${a.x + a.width / 2 - size / 2}px`, top: `${a.y + a.height / 2 - size / 2}px`, width: `${size}px`, height: `${size}px`, objectFit: "contain", pointerEvents: "none" });
  document.body.append(ghost);
  const dx = b.x + b.width / 2 - (a.x + a.width / 2), dy = b.y + b.height / 2 - (a.y + a.height / 2);
  ghost.animate(
    [{ transform: "none" }, { transform: `translate(${dx * 0.45}px, ${dy * 0.45 - 70}px) scale(.8) rotate(-12deg)`, offset: 0.5 }, { transform: `translate(${dx}px, ${dy}px) scale(.15) rotate(20deg)`, opacity: 0.6 }],
    { duration: 480, easing: "cubic-bezier(.4, 0, .5, 1)" },
  ).finished.finally(() => ghost.remove());
}
