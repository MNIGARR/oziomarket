import { calm } from "@/lib/fx";
import css from "./CheeseGoo.module.css";

/*
 * Pendir düymənin kənarlarından toxunan ələ və ya mausa doğru uzanıb ona yapışır. Düymənin şəkli və yazısı yerindən tərpənmir.
 * Maus üstünə gələndə yaxın kənarlar ona tel atır, uzaqlaşanda dartılıb qopur. Basıb çəkəndə tellər əlin ardınca daha uzağa gedir.
 */

/** Basıb çəkəndə pendir bundan çox uzanmır: yaxınlaşdıqca müqavimət artır, px */
const MAX = 420;
/** Basılmayan mausdan düymənin kənarından bu qədər aralananda qopur, px */
const LET_GO = 75;
/** Bundan az tərpənən toxunuş çəkmək sayılmır, px */
const SLOP = 6;
/** Tellər: kökünün perimetrdəki yeri, ən nazik yeri, basıb çəkəndə qırıldığı uzunluq. Infinity olanlar heç vaxt qırılmır. */
const threads = [[0.04, 3.4, 130], [0.13, 4.6, Infinity], [0.22, 3.6, 190], [0.33, 3.4, 150], [0.43, 4.2, 240], [0.54, 3.4, 115], [0.63, 5, Infinity], [0.72, 3.6, 170], [0.83, 4, 215], [0.93, 3.4, 140]];

type Spot = { x: number; y: number };
const mix = (a: Spot, b: Spot, t: number): Spot => ({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t });
const gap = (a: Spot, b: Spot) => Math.hypot(a.x - b.x, a.y - b.y);
const clamp = (v: number, min: number, max: number) => Math.min(max, Math.max(min, v));

/** Düymənin kənarındakı nöqtə, t: perimetrin hissəsi, yuxarı sol küncdən saat əqrəbi istiqamətində */
export function edge(t: number, w: number, h: number) {
  let d = t * 2 * (w + h);
  const r = 4; // künclər yumrudur
  if (d < w) return [clamp(d, r, w - r), 1];
  if ((d -= w) < h) return [w - 1, clamp(d, r, h - r)];
  if ((d -= h) < w) return [clamp(w - d, r, w - r), h - 1];
  return [1, clamp(h - (d - w), r, h - r)];
}

/** Əyrinin t nöqtəsi. m əyrinin ortasıdır, idarə nöqtəsi yox. */
const along = (a: Spot, m: Spot, b: Spot, t: number): Spot => {
  const c = { x: 2 * m.x - (a.x + b.x) / 2, y: 2 * m.y - (a.y + b.y) / 2 };
  return mix(mix(a, c, t), mix(c, b, t), t);
};
const dot = ({ x, y }: Spot, r: number) => `M${(x - r).toFixed(1)} ${y.toFixed(1)}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0Z`;

/** Uclarda enli, ortada nazik tel. to: əyrinin çəkilən hissəsi. */
function thread(a: Spot, m: Spot, b: Spot, thick: number, thin: number, to: number) {
  const left: string[] = [], right: string[] = [], steps = 14;
  for (let i = 0; i <= steps; i++) {
    const t = (to * i) / steps;
    const p = along(a, m, b, t), q = along(a, m, b, t + 0.01), o = along(a, m, b, t - 0.01);
    const dx = q.x - o.x, dy = q.y - o.y, len = Math.hypot(dx, dy) || 1;
    const half = (thin + (thick - thin) * Math.abs(2 * t - 1) ** 2.4) / 2;
    left.push(`${(p.x - (dy / len) * half).toFixed(1)} ${(p.y + (dx / len) * half).toFixed(1)}`);
    right.unshift(`${(p.x + (dy / len) * half).toFixed(1)} ${(p.y - (dx / len) * half).toFixed(1)}`);
  }
  return `M${left.join("L")}L${right.join("L")}Z`;
}

const make = (name: string, attrs: Record<string, string>, ...inside: Element[]) => {
  const el = document.createElementNS("http://www.w3.org/2000/svg", name);
  for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, v);
  el.append(...inside);
  return el;
};

/** Yaylı hərəkət edən dəyər */
type Loose = Spot & { vx: number; vy: number };
const DT = 0.004;
const spring = (p: Loose, to: Spot, k: number, c: number) => {
  p.vx += ((to.x - p.x) * k - p.vx * c) * DT;
  p.vy += ((to.y - p.y) * k - p.vy * c) * DT;
  p.x += p.vx * DT;
  p.y += p.vy * DT;
};

/** goo: düymənin öz pendiri, id: onun filtrinin və rənginin adı (CheeseGoo.tsx) */
export function pullCheese(label: HTMLElement, goo: HTMLElement, id: string) {
  /** Basan barmaq və ya maus */
  let pressed: number | undefined;
  let hovering = false;
  let start: Spot = { x: 0, y: 0 }, hand: Spot = start;
  let wake: (() => void) | undefined, stop: (() => void) | undefined;

  const reach = () => {
    if (stop) return wake?.();
    const inner = goo.querySelector("[data-threads]");
    if (!inner) return;
    // Düymənin içindəki tellər şəklin altındadır (inner). Kənara çıxan hissə pəncərənin ən üstündə çəkilir ki, siyahının kənarında kəsilməsin.
    const filter = document.getElementById(`${id}f`)!.cloneNode(true) as Element;
    filter.id = `${id}g`;
    const outer = make("path", { fill: `url(#${id}r)` });
    const hole = make("path", { "clip-rule": "evenodd" });
    const move = make("g", { "clip-path": `url(#${id}h)` }, make("g", { filter: `url(#${id}g)` }, outer));
    const svg = make("svg", { class: css.pull, "aria-hidden": "true" }, make("defs", {}, filter, make("clipPath", { id: `${id}h` }, hole)), move);
    (label.closest("dialog") ?? document.body).append(svg);

    const still = calm();
    let tip: Loose | undefined;
    const mids: Loose[] = threads.map(() => ({ x: 0, y: 0, vx: 0, vy: 0 }));
    /** Hər telin ələ çatan hissəsi: 0 – kənara yığılıb, 1 – yapışıb */
    const grips = threads.map(() => 0);
    let frame = 0, last = performance.now(), far = 0;

    const draw = (now: number) => {
      const held = pressed !== undefined || hovering;
      label.setAttribute("data-reach", pressed !== undefined ? "tutub" : held ? "uzanir" : "");
      // Siyahı sürüşsə də pendir düymədən qopmur. Ölçülər düymənin öz küncündən sayılır.
      const at = svg.getBoundingClientRect(), box = label.getBoundingClientRect();
      const w = box.width, h = box.height, mid = { x: w / 2, y: h / 2 };
      const inBox = (p: Spot, by = 0): Spot => ({ x: clamp(p.x, by, w - by), y: clamp(p.y, by, h - by) });
      const me = { x: hand.x - box.x, y: hand.y - box.y };

      const exit = inBox(me), over = gap(me, exit);
      let goal = over > 0 ? mix(exit, me, (MAX * (1 - Math.exp(-over / MAX))) / over) : me;
      tip ??= { ...goal, vx: 0, vy: 0 };
      if (!held) {
        // Buraxanda ən yaxın kənara qayıdır
        const e = inBox(tip), sides = [e.x, w - e.x, e.y, h - e.y], near = sides.indexOf(Math.min(...sides));
        goal = gap(tip, e) > 0 ? e : { x: near === 0 ? 0 : near === 1 ? w : e.x, y: near === 2 ? 0 : near === 3 ? h : e.y };
      }

      const roots = threads.map(([t]) => { const [x, y] = edge(t, w, h); return { x, y }; });
      const wanted = roots.map((r, i) => {
        if (!held) return 0;
        if (pressed !== undefined) return over > threads[i][2] * (grips[i] > 0.5 ? 1 : 0.55) ? 0 : 1;
        // Basılmayan mausa yalnız yaxın kənarlar çatır, uzaqdakılar ona tərəf dartınır
        return over > 0 || gap(r, me) < 62 ? 1 : 0.3;
      });

      const steps = Math.max(1, Math.round(Math.min(48, now - last) / 1000 / DT));
      last = now;
      if (still) {
        Object.assign(tip, goal);
        mids.forEach((m) => Object.assign(m, goal));
        wanted.forEach((g, i) => (grips[i] = g));
      } else for (let s = 0; s < steps; s++) {
        if (!held) spring(tip, goal, 420, 22);
        else if (pressed !== undefined) spring(tip, goal, 900, 50);
        else spring(tip, goal, 420, 30);
        // Tellərin ortası əldən geri qalır və yellənir
        for (const m of mids) spring(m, tip, 300, 13);
        // Hər tel öz sürəti ilə atılır
        grips.forEach((g, i) => (grips[i] = g + (wanted[i] - g) * DT * (held ? 9 + ((i * 7) % 10) * 1.3 : 11)));
      }

      const out = gap(tip, inBox(tip));
      far = Math.max(far, out);
      const most = Math.max(...grips);
      if (!held && (still || (most < 0.03 && out < 1))) return stop?.();

      const foot = inBox(tip), nx = out ? (tip.x - foot.x) / out : 0, ny = out ? (tip.y - foot.y) / out : 0;
      const turn = clamp(out / 24, 0, 1) ** 2 * (3 - 2 * clamp(out / 24, 0, 1));
      let d = "";
      threads.forEach(([, thin], i) => {
        const grip = grips[i];
        if (grip < 0.03) return;
        const r = roots[i];
        // Əl kənara çıxanda köklər də həmin kənara keçir, enləmə düzülüşü qalır
        const side = ((r.x - mid.x) * -ny + (r.y - mid.y) * nx) * 0.92;
        const a = mix(r, inBox({ x: foot.x - ny * side, y: foot.y + nx * side }, 2), turn);
        const b = { x: tip!.x + (r.x - mid.x) * 0.09, y: tip!.y + (r.y - mid.y) * 0.09 };
        const long = gap(a, b), half = mix(a, b, 0.5), lag = mids[i], loose = 0.35 + (i % 3) * 0.12;
        const bend = (i % 2 ? 0.07 : -0.07) * (1 - turn);
        // Yana dartılan tel öz ağırlığından sallanır
        const m = { x: half.x + (lag.x - tip!.x) * loose + (b.y - a.y) * bend, y: half.y + (lag.y - tip!.y) * loose - (b.x - a.x) * bend + Math.abs(nx) * out * 0.1 };
        const thick = 8 + 6 * Math.exp(-long / 60);
        d += thread(a, m, b, thick, thin + 9 * Math.exp(-long / 30), grip) + dot(a, thick * 0.6);
        if (grip < 0.95) d += dot(along(a, m, b, grip), 3.8);
      });
      // Ələ yapışan damcı
      d += dot(tip, +(3 + (pressed !== undefined ? 9 : 5) * most).toFixed(1));
      // Hələ düymənin içində çəkiləndə qabaqdakı kənar qabarır
      const dx = hand.x - start.x, dy = hand.y - start.y, pull = Math.hypot(dx, dy);
      const bulge = pressed !== undefined && pull > SLOP;
      if (bulge) {
        const front = inBox({ x: me.x + (dx / pull) * 999, y: me.y + (dy / pull) * 999 });
        const e = Math.abs(dx) > Math.abs(dy) ? { x: front.x, y: clamp(me.y, 14, h - 14) } : { x: clamp(me.x, 14, w - 14), y: front.y };
        const push = Math.min(9, pull * 0.18) - 5;
        const c = Math.abs(dx) > Math.abs(dy) ? { x: e.x + Math.sign(dx) * push, y: e.y } : { x: e.x, y: e.y + Math.sign(dy) * push };
        d += dot(c, 11);
      }
      inner.setAttribute("d", d);

      // Əl içəri qayıdanda da tellərin ortası hələ kənarda ola bilər
      const shown = far > 0 || bulge;
      svg.toggleAttribute("hidden", !shown);
      if (shown) {
        outer.setAttribute("d", d);
        move.setAttribute("transform", `translate(${box.x - at.x} ${box.y - at.y})`);
        hole.setAttribute("d", `M-4000 -4000H8000V8000H-4000ZM1 1V${h - 1}H${w - 1}V1Z`);
        const xs = [0, w, tip.x, ...mids.map((m) => m.x)], ys = [0, h, tip.y, ...mids.map((m) => m.y)];
        const l = Math.min(...xs) - 36, t = Math.min(...ys) - 36;
        for (const [k, v] of Object.entries({ x: l, y: t, width: Math.max(...xs) + 36 - l, height: Math.max(...ys) + 36 - t })) filter.setAttribute(k, String(v));
      }

      // Hər şey dayananda kadr çəkilmir, növbəti hərəkət oyadır
      const calmed = held && gap(tip, goal) < 0.3 && Math.hypot(tip.vx, tip.vy) < 2 && mids.every((m) => gap(m, tip!) < 0.3 && Math.hypot(m.vx, m.vy) < 2) && grips.every((g, i) => Math.abs(g - wanted[i]) < 0.01);
      frame = calmed ? 0 : requestAnimationFrame(draw);
    };

    wake = () => {
      if (frame) return;
      last = performance.now();
      frame = requestAnimationFrame(draw);
    };
    stop = () => {
      cancelAnimationFrame(frame);
      svg.remove();
      inner.removeAttribute("d");
      label.removeAttribute("data-reach");
      // Qayıdan pendirin zərbəsindən düymənin kənarları titrəyir
      if (far > 25 && !still) goo.animate({ scale: ["1", "1.05 .96", ".98 1.03", "1"] }, { duration: 380, easing: "ease-out" });
      wake = stop = undefined;
    };
    wake();
  };

  const onEnter = (e: PointerEvent) => {
    if (e.pointerType === "touch" || calm()) return;
    hovering = true;
    hand = { x: e.clientX, y: e.clientY };
    reach();
  };
  const onDown = (e: PointerEvent) => {
    if (e.button || pressed !== undefined) return;
    pressed = e.pointerId;
    start = hand = { x: e.clientX, y: e.clientY };
    reach();
  };
  /** Əlin düymənin kənarından məsafəsi */
  const away = () => {
    const r = label.getBoundingClientRect();
    return Math.hypot(hand.x - clamp(hand.x, r.left, r.right), hand.y - clamp(hand.y, r.top, r.bottom));
  };
  const onMove = (e: PointerEvent) => {
    if (pressed !== undefined ? e.pointerId !== pressed : !hovering || e.pointerType === "touch") return;
    hand = { x: e.clientX, y: e.clientY };
    if (pressed === undefined) hovering = away() < LET_GO;
    else if (Math.hypot(hand.x - start.x, hand.y - start.y) > SLOP && !label.hasPointerCapture(pressed)) label.setPointerCapture(pressed);
    wake?.();
  };
  const onUp = (e: PointerEvent) => {
    if (e.pointerId !== pressed) return;
    pressed = undefined;
    hand = { x: e.clientX, y: e.clientY };
    const outside = away() > 0;
    hovering &&= !outside;
    wake?.();
    if (!outside) return;
    // Düymədən kənarda buraxmaq seçim deyil: arxasınca gələn klik sayılmır
    const skip = (c: MouseEvent) => { c.preventDefault(); c.stopPropagation(); };
    addEventListener("click", skip, { capture: true, once: true });
    setTimeout(() => removeEventListener("click", skip, true), 60);
  };
  const onCancel = (e: PointerEvent) => {
    if (e.pointerId !== pressed) return;
    pressed = undefined;
    wake?.();
  };
  const onLeavePage = () => { hovering = false; wake?.(); };
  const onScroll = () => {
    if (hovering && pressed === undefined) hovering = away() < LET_GO;
    wake?.();
  };

  label.addEventListener("pointerenter", onEnter);
  label.addEventListener("pointerdown", onDown);
  addEventListener("pointermove", onMove);
  addEventListener("pointerup", onUp);
  addEventListener("pointercancel", onCancel);
  addEventListener("scroll", onScroll, { capture: true, passive: true });
  document.documentElement.addEventListener("pointerleave", onLeavePage);
  return () => {
    stop?.();
    label.removeEventListener("pointerenter", onEnter);
    label.removeEventListener("pointerdown", onDown);
    removeEventListener("pointermove", onMove);
    removeEventListener("pointerup", onUp);
    removeEventListener("pointercancel", onCancel);
    removeEventListener("scroll", onScroll, true);
    document.documentElement.removeEventListener("pointerleave", onLeavePage);
  };
}
