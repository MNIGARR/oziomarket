/** Zərbənin qalınlığı və yarıların aralanması, piksel */
const THICK = 13, ALONG = 9, APART = 6;

/**
 * Samurayın zərbəsi paneli kəsir: işıq soldan sağa keçir, panel həmin əyri üzrə iki yarıya aralanır və yenidən birləşir.
 * Yarılar panelin müvəqqəti surətləridir, əsl panel altda qalır ki, fokus və seçimlər itməsin. face panelin üstündə bütöv qalır.
 * Panel position və isolation ilə yerləşməlidir. done yarılar birləşəndən sonra çağırılır. Qaytardığı funksiya animasiyanı dərhal silir.
 */
export function slice(panel: HTMLElement, face: HTMLElement, done: () => void): () => void {
  const box = panel.getBoundingClientRect(), f = face.getBoundingClientRect();
  const w = box.width, h = box.height;
  // Kartdakı işıq kimi: qılıncın yanından başlayır, sağa getdikcə enir və cəm məbləğin ortasından keçir
  const top = f.top - box.top + f.height * .5;
  const price = panel.querySelector("[data-total]")?.getBoundingClientRect();
  const drop = Math.min(price ? price.top + price.height / 2 - box.top - top : w * .34, h - top - 20);
  const curve = (sag: number) => Array.from({ length: 25 }, (_, i) => {
    const t = i / 24, bend = 2 * t * (1 - t);
    return [bend * w * .42 + t * t * w, top + bend * (drop * .92 + sag) + t * t * drop];
  });
  const cut = curve(0);
  const px = (points: number[][]) => points.map(([x, y]) => `${x.toFixed(1)}px ${y.toFixed(1)}px`).join(",");

  const layer = (el: HTMLElement | SVGElement) => {
    Object.assign(el.style, { position: "absolute", inset: "-1px auto auto -1px", width: `${w}px`, height: `${h}px`, margin: "0", pointerEvents: "none" });
    el.setAttribute("aria-hidden", "true");
    return el;
  };
  const half = (points: number[][]) => {
    const copy = layer(panel.cloneNode(true) as HTMLElement) as HTMLElement;
    copy.inert = true;
    copy.querySelector<HTMLElement>("[data-samuray]")!.style.visibility = "hidden";
    copy.style.clipPath = `polygon(${px(points)})`;
    return copy;
  };
  const upper = half([[0, 0], [w, 0], ...[...cut].reverse()]), lower = half([...cut, [w, h], [0, h]]);

  /** Yarıların arasından görünən fon */
  const gap = layer(document.createElement("i")) as HTMLElement;
  Object.assign(gap.style, { background: "var(--bg)", borderRadius: getComputedStyle(panel).borderRadius });

  const light = layer(document.createElementNS("http://www.w3.org/2000/svg", "svg")) as SVGElement;
  Object.assign(light.style, { overflow: "visible", filter: "drop-shadow(0 0 4px #ff308c) drop-shadow(0 0 10px #ff0075)" });
  const path = document.createElementNS("http://www.w3.org/2000/svg", "path");
  path.setAttribute("d", `M${[...curve(-THICK), ...curve(THICK).reverse()].map((p) => p.map((n) => n.toFixed(1)).join(" ")).join("L")}Z`);
  path.setAttribute("fill", "#fff");
  light.append(path);

  /** Kəsiyin içində közərən işıq: yarıların altındadır, yalnız aralıqdan görünür */
  const ember = light.cloneNode(true) as SVGElement;
  ember.firstElementChild!.setAttribute("stroke", "#ff308c");
  ember.firstElementChild!.setAttribute("stroke-width", "10");

  const layers = [gap, ember, upper, lower, light];
  panel.append(...layers);
  const clear = () => layers.forEach((el) => el.remove());

  light.animate([
    { opacity: 1, clipPath: "inset(-40px 100% -40px -20px)" },
    { opacity: 1, clipPath: "inset(-40px -20px -40px -20px)", offset: .45 },
    { opacity: 0, clipPath: "inset(-40px -20px -40px 100%)" },
  ], { duration: 480, easing: "ease-out", fill: "both" });

  const long = Math.hypot(w, drop), ux = w / long, uy = drop / long;
  const move = (dir: number) => `translate(${(dir * (ux * ALONG - uy * APART)).toFixed(1)}px, ${(dir * (uy * ALONG + ux * APART)).toFixed(1)}px)`;
  const part = (el: HTMLElement, dir: number) => el.animate([
    { transform: "none", easing: "cubic-bezier(.1,.8,.3,1)" },
    { transform: move(dir), offset: .3 },
    { transform: move(dir), offset: .6, easing: "cubic-bezier(.6,0,.3,1)" },
    { transform: "none" },
  ], { duration: 950, delay: 190, fill: "both" });
  part(upper, -1);
  part(lower, 1).onfinish = () => { clear(); done(); };
  return clear;
}
