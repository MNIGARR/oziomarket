"use client";

import { useEffect, useRef } from "react";
import css from "./Heroes.module.css";

const rad = Math.PI / 180;
const ease = (x: number) => {
  const u = Math.max(0, Math.min(1, x));
  return u * u * (3 - 2 * u);
};

// The shoulder leads. The wrist catches up during the cut and settles last.
function pose(ms: number) {
  const swing = (lag: number) => {
    const t = ms - lag;
    return -ease(t / 490) + 1.36 * ease((t - 530) / 260)
      - .42 * ease((t - 790) / 480) + .06 * ease((t - 1270) / 280);
  };
  const shoulder = swing(0) * 24 * rad;
  const elbow = swing(46) * 66 * rad;
  const wrist = swing(95);
  const angle = wrist * 93 * rad;
  const x = 177 - 14 * Math.cos(shoulder) - 47 * Math.sin(shoulder);
  const y = 189 - 14 * Math.sin(shoulder) + 47 * Math.cos(shoulder);
  const handX = x + 34 * Math.cos(elbow) - 53 * Math.sin(elbow);
  const handY = y + 34 * Math.sin(elbow) + 53 * Math.cos(elbow);
  const reach = 1 - .47 * Math.max(0, -wrist) ** 2;
  return { shoulder, elbow, angle, x, y, handX, handY, reach };
}

type Context = CanvasRenderingContext2D;

// The lower right panel supplies the armour, gauntlet and katana. Restore
// the hidden tunic from the raised-arm panel so the card border stays fixed.
function prepare(sheet: HTMLImageElement) {
  const base = document.createElement("canvas");
  base.width = base.height = 512;
  const c = base.getContext("2d")!;
  c.drawImage(sheet, -1024, -512);
  // Blend the sky immediately above and below the resting blade.
  c.drawImage(sheet, 1024 + 284, 512 + 281, 188, 2, 284, 283, 188, 25);
  for (let row = 0; row < 25; row++) {
    c.globalAlpha = ease(row / 24);
    c.drawImage(sheet, 1024 + 284, 512 + 308, 188, 1, 284, 283 + row, 188, 1);
  }
  c.globalAlpha = 1;
  c.save();
  c.clip(new Path2D("M113 223 L179 215 Q222 242 279 241 L293 271 282 308 158 317 110 301Z"));
  c.drawImage(sheet, -1035, -6);
  c.restore();
  return base;
}

function draw(ctx: Context, sheet: HTMLImageElement, base: HTMLCanvasElement, t: number) {
  const p = pose(t);
  ctx.drawImage(base, 0, 0);
  ctx.save();
  ctx.beginPath();
  ctx.rect(40, 49, 431, 381);
  ctx.clip();
  function joint(x: number, y: number, angle: number, ox: number, oy: number, path: string, scale = 1) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle);
    ctx.scale(scale, 1);
    ctx.translate(-ox, -oy);
    ctx.clip(new Path2D(path));
    ctx.drawImage(sheet, -1024, -512);
    ctx.restore();
  }
  joint(177, 189, p.shoulder, 177, 189, "M116 197 Q111 161 154 146 Q210 132 249 198 L207 215 Q208 260 168 270 Q120 264 125 213 L98 227Z");
  joint(p.x, p.y, p.elbow, 163, 236, "M137 240 Q161 197 193 220 L217 266 174 283 143 262Z");

  // Trace the actual blade over the last 85 ms, independent of frame rate.
  if (t > 630 && t < 970) {
    ctx.globalCompositeOperation = "lighter";
    for (let i = 48; i > 0; i--) {
      const prev = pose(t - i * 1.75);
      ctx.save();
      ctx.translate(prev.handX, prev.handY);
      ctx.rotate(prev.angle);
      ctx.scale(prev.reach, 1);
      ctx.globalAlpha = (1 - i / 49) * .15 * ease((t - 630) / 90) * ease((970 - t) / 130);
      const glow = ctx.createLinearGradient(45, 0, 275, 0);
      glow.addColorStop(0, "#ff147000");
      glow.addColorStop(.86, "#ff137e");
      glow.addColorStop(1, "#ffb7ec");
      ctx.fillStyle = glow;
      ctx.fill(new Path2D("M45 0 Q180 -3 275 -9 Q260 17 45 9Z"));
      ctx.restore();
    }
    ctx.globalCompositeOperation = "source-over";
  }
  // Keep the grip rigid as the blade points towards the viewer.
  joint(p.handX, p.handY, p.angle, 197, 289,
    "M126 282 L172 282 172 270 Q197 251 222 266 L227 281 Q235 256 249 284 L248 302 Q232 330 224 307 L211 310 180 306 167 299 127 299Z");
  joint(p.handX + 50 * Math.cos(p.angle), p.handY + 50 * Math.sin(p.angle), p.angle, 247, 289,
    "M246 284 L471 287 Q460 307 416 306 L246 302Z", p.reach);
  ctx.restore();
}

export default function SamuraiStrike() {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = ref.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const sheet = new Image();
    let frame = 0;
    const start = performance.now() + 2840;
    sheet.onload = () => {
      const base = prepare(sheet);
      // The flip ends before the cut, so the arm needs its own clock.
      const begin = Math.max(start, performance.now());
      const animate = (now: number) => {
        const elapsed = now - begin;
        if (elapsed >= 0) draw(ctx, sheet, base, elapsed);
        if (elapsed < 1550) frame = requestAnimationFrame(animate);
      };
      frame = requestAnimationFrame(animate);
    };
    sheet.src = "/heroes/samuray.webp";
    return () => { sheet.onload = null; cancelAnimationFrame(frame); };
  }, []);
  return <canvas ref={ref} width={512} height={512} className={css.strike} aria-hidden="true" />;
}
