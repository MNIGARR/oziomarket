"use client";

import { useEffect, useRef } from "react";
import { load } from "./loadImage";

const W = 1320, H = 855;
const layers = ["qat1", "qat2", "qat3", "qat4"];
const src = (n: string) => `/products/tiramisu/${n}.webp`;

/* Zaman, ms: qatlar düşür → kakao ələnir → nanə qoyulur → tam şəkil */
const FIRST = 250, GAP = 160, FALL = 240, SETTLE = 120;
const DUST = FIRST + GAP * layers.length + 80, POUR = 600, AIR = 300;
const MINT = DUST + POUR + 60, LAND = 240, END = MINT + LAND + 220;
const GRAINS = 1500;
/** Qatların düşmə hündürlüyü: üst qat kadrın yuxarısında kəsilməsin */
const DROP = [290, 230, 190, 112];

/** Tortun üst üzü: sol, ön, sağ və arxa küncləri */
const L = [340, 254], F = [530, 396], R = [900, 220], B = [728, 120];

const rnd = (i: number, k: number) => { const s = Math.sin(i * 127.1 + k * 311.7) * 43758.5453; return s - Math.floor(s); };
const clamp = (t: number) => Math.min(1, Math.max(0, t));

/** i-ci dənənin üst üzdə düşdüyü yer və buraxıldığı vaxt */
const grains = Array.from({ length: GRAINS }, (_, i) => {
  const u = rnd(i, 1), v = rnd(i, 2);
  const at = (k: number) => (L[k] * (1 - u) + F[k] * u) * (1 - v) + (B[k] * (1 - u) + R[k] * u) * v;
  // ələk soldan sağa gedib qayıdır
  const pass = (v + rnd(i, 3) * 0.35) / 1.35;
  return { x: at(0), y: at(1), start: DUST + POUR * (i % 2 ? pass : 2 - pass) / 2, size: 1 + 1.7 * rnd(i, 4), drift: 46 * (rnd(i, 5) - 0.5) };
});

/** Tiramisu yığılır: qatlar boşqaba düşür, üstünə kakao ələnir, sonda nanə qoyulur */
export default function TiramisuStack({ name, on }: { name: string; on: boolean }) {
  const canvas = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    if (!on) return;
    let off = false, frame = 0;
    Promise.all(["bosqab", ...layers, "kakao", "nane"].map((n) => load(src(n))).concat(load("/products/tiramisu.webp"))).then(([plate, ...rest]) => {
      const ctx = canvas.current?.getContext("2d");
      if (off || !ctx) return;
      const cake = rest.slice(0, layers.length), [cocoa, mint, whole] = rest.slice(layers.length);
      const put = (img: CanvasImageSource, dy = 0, alpha = 1) => { ctx.globalAlpha = alpha; ctx.drawImage(img, 0, dy, W, H); ctx.globalAlpha = 1; };
      if (matchMedia("(prefers-reduced-motion: reduce)").matches) { ctx.clearRect(0, 0, W, H); return put(whole); }

      // Kakao düşdüyü yerləri açır: mask yığılır, dusted onun içindən görünən kakaodur
      const sheet = () => Object.assign(document.createElement("canvas"), { width: W, height: H }).getContext("2d")!;
      const mask = sheet(), dusted = sheet();
      const landed = new Uint8Array(GRAINS);
      let t0 = 0;

      const step = (now: number) => {
        t0 ||= now;
        const t = now - t0;
        ctx.clearRect(0, 0, W, H);
        put(plate);
        cake.forEach((img, i) => {
          const e = t - FIRST - GAP * i;
          if (e <= 0) return;
          const u = clamp(e / FALL), v = clamp((e - FALL) / SETTLE);
          put(img, -DROP[i] * (1 - u * u) - 7 * Math.sin(Math.PI * v) * (1 - v), clamp(u * 2.4));
        });
        if (t > DUST) {
          for (let i = 0; i < GRAINS; i++) {
            const g = grains[i];
            if (landed[i] || t < g.start + AIR) continue;
            landed[i] = 1;
            const r = 9 + 17 * rnd(i, 6), soft = mask.createRadialGradient(g.x, g.y, 0, g.x, g.y, r);
            soft.addColorStop(0, "rgb(0 0 0 / .5)");
            soft.addColorStop(1, "rgb(0 0 0 / 0)");
            mask.fillStyle = soft;
            mask.fillRect(g.x - r, g.y - r, r * 2, r * 2);
          }
          const rest = clamp((t - DUST - POUR * 0.75) / (POUR * 0.5)); // boş ləkə qalmasın
          dusted.globalCompositeOperation = "source-over";
          dusted.clearRect(0, 0, W, H);
          dusted.drawImage(mask.canvas, 0, 0);
          dusted.fillStyle = `rgb(0 0 0 / ${rest})`;
          dusted.fillRect(0, 0, W, H);
          dusted.globalCompositeOperation = "source-in";
          dusted.drawImage(cocoa, 0, 0, W, H);
          put(dusted.canvas);
          for (const g of grains) {
            const u = (t - g.start) / AIR;
            if (u <= 0 || u >= 1) continue;
            const left = 1 - u * (0.45 + 0.55 * u);
            ctx.globalAlpha = Math.min(0.9, u * 4);
            ctx.fillStyle = g.size > 1.9 ? "#7a4423" : "#94582f";
            ctx.fillRect(g.x + g.drift * left, g.y - (g.y + 30) * left, g.size, g.size * (1.6 + 1.6 * u));
          }
          ctx.globalAlpha = 1;
        }
        if (t > MINT) {
          const u = clamp((t - MINT) / LAND);
          put(mint, -190 * (1 - u) ** 2, clamp(u * 3));
          put(whole, 0, clamp((t - MINT - LAND) / 180));
        }
        if (t < END) frame = requestAnimationFrame(step);
      };
      frame = requestAnimationFrame(step);
    }, () => {}); // şəbəkə yoxdur: slayd yazı ilə qalır
    return () => { off = true; cancelAnimationFrame(frame); };
  }, [on]);

  return <canvas ref={canvas} width={W} height={H} role="img" aria-label={name} />;
}
