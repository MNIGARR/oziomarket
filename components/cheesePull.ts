import { calm } from "@/lib/fx";
import css from "./CheeseGoo.module.css";

/*
 * Basıb çəkəndə pendir əlin ardınca uzanır: dilim qopub gedir, düymə ilə arasında tellər qalır.
 * Tellər uzandıqca nazilir, çox dartılanda bir-bir qırılır, buraxanda dilim yaylanıb yerinə yapışır.
 */

/** Bundan az tərpənən toxunuş adi klikdir, px */
const SLOP = 6;
/** Pendir bundan çox uzanmır: yaxınlaşdıqca müqavimət artır, px */
const MAX = 420;
/** Tellər: bucağı (dövrənin hissəsi), ən nazik yeri, qırıldığı uzunluq. Infinity olanlar heç vaxt qırılmır. */
const threads = [[0.02, 4.2, 210], [0.13, 3.4, 130], [0.24, 5.4, Infinity], [0.36, 3.6, 160], [0.49, 4.4, 235], [0.61, 3.4, 115], [0.74, 5, Infinity], [0.87, 3.6, 180]];

type Spot = { x: number; y: number };
const mix = (a: Spot, b: Spot, t: number): Spot => ({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t });
/** Əyrinin t nöqtəsi. m əyrinin ortasıdır, idarə nöqtəsi yox. */
const along = (a: Spot, m: Spot, b: Spot, t: number): Spot => {
  const c = { x: 2 * m.x - (a.x + b.x) / 2, y: 2 * m.y - (a.y + b.y) / 2 };
  return mix(mix(a, c, t), mix(c, b, t), t);
};
const dot = ({ x, y }: Spot, r: number) => `M${x - r} ${y}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0Z`;

/** Uclarda enli, ortada nazik tel. from–to: əyrinin çəkilən hissəsi. */
function thread(a: Spot, m: Spot, b: Spot, thick: number, thin: number, from = 0, to = 1) {
  const left: string[] = [], right: string[] = [], steps = 14;
  for (let i = 0; i <= steps; i++) {
    const t = from + ((to - from) * i) / steps;
    const p = along(a, m, b, t), q = along(a, m, b, t + 0.01), o = along(a, m, b, t - 0.01);
    const dx = q.x - o.x, dy = q.y - o.y, len = Math.hypot(dx, dy) || 1;
    const half = (thin + (thick - thin) * Math.abs(2 * t - 1) ** 2.4) / 2;
    left.push(`${(p.x - (dy / len) * half).toFixed(1)} ${(p.y + (dx / len) * half).toFixed(1)}`);
    right.unshift(`${(p.x + (dy / len) * half).toFixed(1)} ${(p.y - (dx / len) * half).toFixed(1)}`);
  }
  return `M${left.join("L")}L${right.join("L")}Z`;
}

const make = (name: string, attrs: Record<string, string | number>, ...inside: Element[]) => {
  const el = document.createElementNS("http://www.w3.org/2000/svg", name);
  for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, String(v));
  el.append(...inside);
  return el;
};

/** goo: düymənin öz pendiri, id: onun filtrinin və rənginin adı (CheeseGoo.tsx) */
export function pullCheese(label: HTMLElement, goo: HTMLElement, id: string) {
  let pointer: number | undefined, start: Spot = { x: 0, y: 0 }, hand: Spot = start;
  let stop: (() => void) | undefined;

  /** Dartılan pendir pəncərənin ən üstündədir: siyahının kənarında kəsilmir */
  const stretch = () => {
    const pic = label.querySelector("img")!;
    const path = make("path", { fill: `url(#${id}p)` });
    const color = document.getElementById(`${id}r`)!.cloneNode(true) as Element;
    const filter = document.getElementById(`${id}f`)!.cloneNode(true) as Element;
    color.id = `${id}p`;
    filter.id = `${id}g`;
    const size = pic.offsetWidth;
    const slice = make("image", { href: pic.currentSrc || pic.src, width: size, height: size, x: -size / 2, y: -size / 2 });
    const svg = make("svg", { class: css.pull, "aria-hidden": "true" }, make("defs", {}, color, filter), make("g", { filter: `url(#${id}g)` }, path), slice);
    (label.closest("dialog") ?? document.body).append(svg);
    label.setAttribute("data-pull", "");

    const still = calm();
    const tip = { x: 0, y: 0, vx: 0, vy: 0 };
    const mids = threads.map(() => ({ x: 0, y: 0, vx: 0, vy: 0 }));
    /** Telin qırıldığı an. Dilim geri qayıdanda yenidən yapışır. */
    const torn: (number | undefined)[] = threads.map(() => undefined);
    let frame = 0, last = performance.now();

    const spring = (p: typeof tip, to: Spot, k: number, c: number, dt: number) => {
      p.vx += ((to.x - p.x) * k - p.vx * c) * dt;
      p.vy += ((to.y - p.y) * k - p.vy * c) * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
    };

    const draw = (now: number) => {
      const held = pointer !== undefined;
      const dx = hand.x - start.x, dy = hand.y - start.y, far = Math.hypot(dx, dy) || 1;
      const soft = held ? (MAX * (1 - Math.exp(-far / MAX))) / far : 0;
      const goal = { x: dx * soft, y: dy * soft };
      if (still) Object.assign(tip, goal);
      const steps = still ? 0 : Math.max(1, Math.round(Math.min(48, now - last) / 4));
      last = now;
      for (let i = 0; i < steps; i++) {
        if (held) spring(tip, goal, 900, 50, 0.004);
        else spring(tip, goal, 190, 8.5, 0.004);
        // Tellərin ortası dilimdən geri qalır və yellənir
        for (const m of mids) spring(m, tip, 300, 13, 0.004);
      }
      if (still) mids.forEach((m) => Object.assign(m, goal));
      if (!held && Math.hypot(tip.x, tip.y) < 0.6 && Math.hypot(tip.vx, tip.vy) < 12) return stop?.();

      // Siyahı sürüşsə də pendir düymədən qopmur
      const at = svg.getBoundingClientRect(), box = label.getBoundingClientRect();
      const x0 = box.x - at.x, y0 = box.y - at.y, w = box.width, h = box.height;
      const home = { x: x0 + 1 + pic.offsetLeft + size / 2, y: y0 + 1 + pic.offsetTop + size / 2 };
      const mid = { x: x0 + w / 2, y: y0 + h / 2 };
      const end = { x: home.x + tip.x, y: home.y + tip.y };
      const long = Math.hypot(tip.x, tip.y), nx = tip.x / (long || 1), ny = tip.y / (long || 1);
      const lean = Math.min(1, long / 55), sideX = Math.abs(nx) * lean, sideY = Math.abs(ny) * lean;
      const inside = (v: number, from: number, len: number) => Math.min(from + len - 9, Math.max(from + 9, v));

      let d = "";
      threads.forEach(([turn, thin, limit], i) => {
        const cos = Math.cos(turn * 2 * Math.PI), sin = Math.sin(turn * 2 * Math.PI);
        // Kökləri dartılan tərəfə sürüşür ki, düymənin yazısı açıq qalsın
        const a = { x: inside(mid.x + cos * w * 0.42 * (1 - sideX * 0.8) + nx * lean * w * 0.46, x0, w), y: inside(mid.y + sin * h * 0.36 * (1 - sideY * 0.85) + ny * lean * h * 0.48, y0, h) };
        const b = { x: end.x + cos * size * 0.32, y: end.y + sin * size * 0.2 };
        const half = mix(a, b, 0.5), lag = mids[i];
        // Yana dartılan tel öz ağırlığından sallanır
        const m = { x: half.x + (lag.x - tip.x) * (0.5 + thin * 0.05), y: half.y + (lag.y - tip.y) * (0.5 + thin * 0.05) + Math.abs(nx) * long * 0.1 };
        const thick = 9 + 9 * Math.exp(-long / 70);
        if (long > limit) torn[i] ??= now;
        else if (long < limit * 0.55) torn[i] = undefined;
        if (torn[i] === undefined) d += thread(a, m, b, thick, thin + 15 * Math.exp(-long / 38)) + dot(a, thick * 0.55);
        else {
          // Qırılan telin hər iki ucu öz tərəfinə yığılır, ucunda damcı qalır
          const rest = 0.13 + 0.36 * Math.exp(-(now - torn[i]!) / 110);
          d += thread(a, m, b, thick, thin, 0, rest) + dot(along(a, m, b, rest), 3.6) + dot(a, thick * 0.55);
          d += thread(a, m, b, thick, thin, 1 - rest, 1) + dot(along(a, m, b, 1 - rest), 3.6);
        }
      });
      // Dilimin altındakı ərimiş pendir
      const rx = size * 0.42, ry = size * 0.3;
      d += `M${end.x - rx} ${end.y}a${rx} ${ry} 0 1 0 ${2 * rx} 0a${rx} ${ry} 0 1 0 ${-2 * rx} 0Z`;
      path.setAttribute("d", d);

      const turned = (Math.atan2(ny, nx) * 180) / Math.PI, pulled = 1 + long / 900;
      slice.setAttribute("transform", `translate(${end.x} ${end.y}) rotate(${turned}) scale(${pulled} ${1 / pulled}) rotate(${-turned})`);
      goo.style.transform = `translate(${tip.x * 0.04}px, ${tip.y * 0.04}px) scale(${1 + Math.abs(tip.x) * 0.0006}, ${1 + Math.abs(tip.y) * 0.0008})`;
      // Rəng düymənin öz pendiri ilə üst-üstə düşür, filtr yalnız lazım olan yerdə işləyir
      color.setAttribute("gradientTransform", `translate(0 ${y0})`);
      const l = Math.min(x0, end.x - size) - 24, t = Math.min(y0, end.y - size) - 24;
      filter.setAttribute("x", String(l));
      filter.setAttribute("y", String(t));
      filter.setAttribute("width", String(Math.max(x0 + w, end.x + size) + 24 - l));
      filter.setAttribute("height", String(Math.max(y0 + h, end.y + size) + 24 - t));
      frame = requestAnimationFrame(draw);
    };

    stop = () => {
      cancelAnimationFrame(frame);
      svg.remove();
      goo.style.transform = "";
      label.removeAttribute("data-pull");
      stop = undefined;
    };
    draw(last);
  };

  const onDown = (e: PointerEvent) => {
    if (e.button || pointer !== undefined) return;
    pointer = e.pointerId;
    start = hand = { x: e.clientX, y: e.clientY };
    // Yaylanan pendiri havada tutmaq olar
    if (stop) label.setPointerCapture(pointer);
  };
  const onMove = (e: PointerEvent) => {
    if (e.pointerId !== pointer) return;
    hand = { x: e.clientX, y: e.clientY };
    if (stop || Math.hypot(hand.x - start.x, hand.y - start.y) < SLOP) return;
    label.setPointerCapture(pointer);
    stretch();
  };
  const onUp = (e: PointerEvent) => {
    if (e.pointerId !== pointer) return;
    pointer = undefined;
    if (Math.hypot(e.clientX - start.x, e.clientY - start.y) < SLOP) return;
    // Çəkib buraxmaq seçim deyil: arxasınca gələn klik sayılmır
    const skip = (c: MouseEvent) => { c.preventDefault(); c.stopPropagation(); };
    addEventListener("click", skip, { capture: true, once: true });
    setTimeout(() => removeEventListener("click", skip, true), 60);
  };
  const onCancel = (e: PointerEvent) => { if (e.pointerId === pointer) pointer = undefined; };

  label.addEventListener("pointerdown", onDown);
  addEventListener("pointermove", onMove);
  addEventListener("pointerup", onUp);
  addEventListener("pointercancel", onCancel);
  return () => {
    stop?.();
    label.removeEventListener("pointerdown", onDown);
    removeEventListener("pointermove", onMove);
    removeEventListener("pointerup", onUp);
    removeEventListener("pointercancel", onCancel);
  };
}
