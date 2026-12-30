"use client";

import { useEffect, useImperativeHandle, useRef, useState, type PointerEvent, type Ref, type RefObject } from "react";
import { calm } from "@/lib/fx";
import { crops, lower, type Crop } from "@/lib/lomiozio";
import css from "./Lomiozio.module.css";

/** Ölçülər fidan.webp (kartofun şitili də eyni çərçivədədir) və boş dibçəyin şəklindən (700 × 1080) götürülüb, hamısı hündürlüyün və enin payıdır */
const ROOT = 319 / 516, BALL = 61 / 516, TREE = 317 / 516;
const HOLE = { x: 350 / 700, y: 744 / 1080 }, PLANTED = 183 / 1080;
/** Kökün torpağı: dibçəkdə gizlidir, fidan çıxanda görünür */
const hidden = `inset(0 0 ${(1 - ROOT) * 100}% 0)`, shown = `inset(0 0 ${(1 - ROOT - BALL) * 100}% 0)`;
const move = (x: number, y: number) => `${x}px ${y}px`;

export type SaplingHandle = { plant: () => void };

/** Alınmış fidan və ya şitil: dibçəyindən çıxarılıb ozio dibçəyinə aparılır. "Dibçəyə ək" düyməsi həmin hərəkəti özü edir (ref.plant). */
export default function Sapling({ crop, pot, onPlant, onMiss, ref }: { crop: Crop; pot: RefObject<HTMLElement | null>; onPlant: () => void; onMiss: () => void; ref: Ref<SaplingHandle> }) {
  const box = useRef<HTMLDivElement>(null);
  const tree = useRef<HTMLImageElement>(null);
  const from = useRef<{ id: number; x: number; y: number } | null>(null);
  const run = useRef<Animation | null>(null);
  const [hand, setHand] = useState<"rest" | "held" | "over" | "planting">("rest");
  useEffect(() => () => run.current?.cancel(), []);

  /** Fidanın kökü və dibçəyin torpağı ekranda haradadır */
  const measure = () => {
    const b = box.current!.getBoundingClientRect(), p = pot.current!.getBoundingClientRect();
    return { b, p, x: p.left + p.width * HOLE.x - (b.left + b.width / 2), y: p.top + p.height * HOLE.y - (b.top + b.height * ROOT) };
  };

  const plant = () => {
    if (run.current) return;
    from.current = null;
    if (calm()) return onPlant();
    const { b, p, x, y } = measure();
    const scale = (p.height * PLANTED) / (b.height * TREE);
    const start = getComputedStyle(tree.current!), out = start.translate !== "none";
    setHand("planting");
    // Əvvəl torpağın üstünə gəlir, sonra kökü torpağa girir: kəsilən hissə torpağın səviyyəsində qalır
    run.current = tree.current!.animate([
      { translate: out ? start.translate : "0 0", scale: 1, clipPath: out ? shown : hidden, easing: "ease-out" },
      ...(out ? [] : [{ translate: move(0, -b.height * BALL * 2), scale: 1, clipPath: shown, offset: 0.25, easing: "ease-in-out" }]),
      { translate: move(x, y - b.height * BALL * scale), scale, clipPath: shown, offset: out ? 0.45 : 0.7, easing: "ease-in" },
      { translate: move(x, y), scale, clipPath: hidden },
    ], { duration: out ? 650 : 1300, fill: "forwards" });
    run.current.finished.then(onPlant, () => {});
  };
  useImperativeHandle(ref, () => ({ plant }));

  const down = (e: PointerEvent) => {
    if (e.button || from.current || run.current) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    from.current = { id: e.pointerId, x: e.clientX, y: e.clientY };
    drag(e);
  };
  const drag = (e: PointerEvent) => {
    if (from.current?.id !== e.pointerId) return;
    const { b, p, x, y } = measure();
    // Tutulan kimi kökün hündürlüyü qədər qalxır
    const dx = e.clientX - from.current.x, dy = e.clientY - from.current.y - b.height * BALL;
    tree.current!.style.translate = move(dx, dy);
    const over = Math.abs(dx - x) < p.width * 0.36 && dy - y > p.height * -0.24 && dy - y < p.height * 0.28;
    setHand(over ? "over" : "held");
  };
  const home = () => {
    from.current = null;
    tree.current!.style.translate = "";
    setHand("rest");
  };
  const up = (e: PointerEvent) => {
    if (from.current?.id !== e.pointerId) return;
    if (hand === "over") return plant();
    home();
    onMiss();
  };

  return (
    <div ref={box} className={css.sapling} data-hand={hand} onPointerDown={down} onPointerMove={drag} onPointerUp={up} onPointerCancel={(e) => { if (from.current?.id === e.pointerId) home(); }}>
      <img className={css.clay} src="/lomiozio/saxsi.webp" alt="" draggable={false} />
      <img ref={tree} className={css.tree} src={`/lomiozio/${crops[crop].art.bare}.webp`} alt={`Əkilməyi gözləyən ${lower(crops[crop].buy)}`} draggable={false} style={{ clipPath: hand === "rest" ? hidden : shown }} />
    </div>
  );
}
