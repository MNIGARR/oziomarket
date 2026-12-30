"use client";

import { useEffect, useId, useRef, useState } from "react";
import css from "./CheeseGoo.module.css";
import { pullCheese } from "./cheesePull";

/** Sarı pendir seçimləri: ərimiş pendirlə örtülən düymələr */
export const isYellowCheese = (pic?: string) => /^(cedar|erimis-pendir|mozzarella-cedar)$/.test(pic ?? "");

/** Pendirin düymədən kənara çıxa bildiyi yer, px */
const PAD = 16;
/** Tellərin və topaların kənardakı yeri: perimetrin hissəsi, topanın radiusu */
const blobs = [[0.02, 9], [0.1, 4], [0.17, 6], [0.28, 5], [0.36, 9], [0.42, 4], [0.5, 8], [0.57, 5], [0.68, 10], [0.75, 4], [0.84, 8], [0.92, 5]];
/** Alt kənardan sallanan damcılar: endə yeri, uzunluğu, qalınlığı. Aşağıdakı düymənin sağ küncündəki işarəni örtmür. */
const drips = [[0.16, 9, 6], [0.31, 5, 5], [0.47, 12, 7], [0.64, 6, 5]];

function edge(t: number, w: number, h: number) {
  let d = t * 2 * (w + h);
  const r = 4; // künclər yumrudur
  if (d < w) return [Math.min(w - r, Math.max(r, d)), 1];
  if ((d -= w) < h) return [w - 1, Math.min(h - r, Math.max(r, d))];
  if ((d -= h) < w) return [Math.min(w - r, Math.max(r, w - d)), h - 1];
  return [1, Math.min(h - r, Math.max(r, h - (d - w)))];
}

/**
 * Venom kimi canlı maye, amma ərimiş pendirdən: toxunulan nöqtədən tellər atır, düyməni bürüyür və altından damır.
 * Basıb çəkəndə uzanır (cheesePull.ts).
 * Label-in içində olmalıdır. Vəziyyəti label-in :checked, :hover və data-pull halından götürür (CheeseGoo.module.css).
 */
export default function CheeseGoo() {
  const id = useId();
  const root = useRef<HTMLSpanElement>(null);
  const [size, setSize] = useState<[w: number, h: number]>();
  const [from, setFrom] = useState<[x: number, y: number]>();

  useEffect(() => {
    const label = root.current!.parentElement!;
    const watch = new ResizeObserver(() => setSize([label.offsetWidth, label.offsetHeight]));
    watch.observe(label);
    const touch = (e: PointerEvent) => {
      const r = label.getBoundingClientRect();
      setFrom([e.clientX - r.x, e.clientY - r.y]);
    };
    label.addEventListener("pointerdown", touch, { passive: true });
    const letGo = pullCheese(label, root.current!, id);
    return () => {
      letGo();
      watch.disconnect();
      label.removeEventListener("pointerdown", touch);
    };
  }, [id]);

  const [w, h] = size ?? [0, 0];
  const [x, y] = from ?? [w / 2, h / 2];
  const reach = Math.hypot(Math.max(x, w - x), Math.max(y, h - y));
  return (
    <span ref={root} className={css.goo} aria-hidden="true">
      {w > 0 && (
        <svg width={w + 2 * PAD} height={h + 2 * PAD} viewBox={`${-PAD} ${-PAD} ${w + 2 * PAD} ${h + 2 * PAD}`}>
          <defs>
            <linearGradient id={`${id}r`} gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="0" y2={h + PAD}>
              <stop offset="0" stopColor="#ffdc62" /><stop offset=".6" stopColor="#ffc838" /><stop offset="1" stopColor="#f5a81c" />
            </linearGradient>
            <clipPath id={`${id}k`}><rect width={w} height={h} rx="13" /></clipPath>
            {/* Yaxın formalar bir-birinə yapışır, üstünə yaş parıltı düşür */}
            <filter id={`${id}f`} filterUnits="userSpaceOnUse" x={-PAD} y={-PAD} width={w + 2 * PAD} height={h + 2 * PAD} colorInterpolationFilters="sRGB">
              <feGaussianBlur in="SourceGraphic" stdDeviation="2.6" />
              <feColorMatrix values="1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 0 0 18 -7" result="goo" />
              <feGaussianBlur in="goo" stdDeviation="2" />
              <feSpecularLighting surfaceScale="4" specularConstant=".85" specularExponent="26" lightingColor="#fffbe6"><feDistantLight azimuth="240" elevation="48" /></feSpecularLighting>
              <feComposite in2="goo" operator="in" result="shine" />
              <feMerge><feMergeNode in="goo" /><feMergeNode in="shine" /></feMerge>
            </filter>
          </defs>
          <g filter={`url(#${id}f)`} fill={`url(#${id}r)`} stroke={`url(#${id}r)`}>
            <g clipPath={`url(#${id}k)`} stroke="none"><circle className={css.flood} cx={x} cy={y} r={reach + 4} /></g>
            <rect className={css.rim} x="1" y="1" width={w - 2} height={h - 2} rx="12" pathLength={1} fill="none" />
            {blobs.map(([t, r], i) => {
              const [ex, ey] = edge(t, w, h);
              // Tel düz getmir, bir tərəfə əyilir
              const bend = i % 2 ? 0.22 : -0.22;
              const mx = (x + ex) / 2 + (ey - y) * bend, my = (y + ey) / 2 - (ex - x) * bend;
              return (
                <g key={t} style={{ "--i": i * 5 % blobs.length } as React.CSSProperties}>
                  <path className={css.strand} d={`M${x} ${y}Q${mx} ${my} ${ex} ${ey}`} pathLength={1} fill="none" strokeWidth={i % 3 ? 4 : 6} />
                  <circle className={css.blob} cx={ex} cy={ey} r={r} stroke="none" />
                </g>
              );
            })}
            {drips.map(([at, long, thick], i) => (
              <g key={at} className={css.drip} style={{ "--long": `${long}px`, "--i": i } as React.CSSProperties} stroke="none">
                <rect x={at * w - thick / 2} y={h - 14} width={thick} height={14} rx={thick / 2} />
                <circle cx={at * w} cy={h - thick / 2 - 1} r={thick / 2 + 1} />
              </g>
            ))}
          </g>
        </svg>
      )}
    </span>
  );
}
