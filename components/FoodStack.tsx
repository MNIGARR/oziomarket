"use client";

import { useEffect, useRef } from "react";
import type { Layer, Scene } from "@/lib/builder";
import { duration, pour } from "./pizzaMotion";
import css from "./FoodStack.module.css";

const images = new Map<string, Promise<HTMLImageElement>>();
/** Hər qat bir dəfə yüklənir. Yüklənməyən qat yadda qalmır ki, növbəti seçimdə yenidən yoxlansın. */
function load(src: string) {
  let img = images.get(src);
  if (!img) {
    img = new Promise<HTMLImageElement>((done, fail) => {
      const el = new Image();
      el.onload = () => done(el);
      el.onerror = () => { images.delete(src); fail(new Error(src)); };
      el.src = src;
    });
    images.set(src, img);
  }
  return img;
}

type Placed = Layer & { img: HTMLImageElement; particle?: HTMLImageElement };
type Seen = { y: number; alpha: number };

/** Canvas-ın eni, piksellə */
const RES = 1120;

function paint(ctx: CanvasRenderingContext2D, scene: Scene, layers: Placed[], at: Map<string, Seen>, clip?: HTMLImageElement) {
  const k = RES / scene.w;
  ctx.setTransform(k, 0, 0, k, 0, 0);
  ctx.clearRect(0, 0, scene.w, scene.h);
  const cover = at.get("bagli-1")?.alpha ?? 0;
  layers.forEach((l, i) => {
    const { y, alpha } = at.get(l.key)!;
    const filling = l.key !== "bagli-1" && l.key !== "qab-1";
    if (!alpha || (cover === 1 && filling)) return;
    const draw = (dx: number) => {
      ctx.save();
      if (l.quarter !== undefined) {
        ctx.beginPath();
        ctx.rect(l.quarter % 2 * 560, l.quarter < 2 ? 0 : 375, 560, 375);
        ctx.clip();
      }
      ctx.translate(l.x + dx + (l.flip ? l.w : 0), y);
      if (l.flip) ctx.scale(-1, 1);
      ctx.drawImage(l.img, 0, 0, l.w, l.h);
      ctx.restore();
    };
    ctx.globalAlpha = filling ? alpha * (1 - cover) : alpha;
    // Qatın altdakılara kölgəsi: yalnız artıq çəkilmiş yeməyin üstünə düşür
    if (scene.shadow && i > 0) {
      ctx.save();
      ctx.globalCompositeOperation = "source-atop";
      ctx.shadowColor = "rgb(30 10 0 / .6)";
      ctx.shadowBlur = 16;
      // Kölgənin yeri canvas pikseli ilədir, miqyasa tabe deyil
      ctx.shadowOffsetX = RES * 2;
      ctx.shadowOffsetY = 9;
      draw(-scene.w * 2);
      ctx.restore();
    }
    if (alpha < 1 && duration(l) > 320) {
      ctx.globalAlpha = 1;
      pour(ctx, alpha, l, () => draw(0));
    } else draw(0);
  });
  ctx.globalAlpha = 1;
  if (clip) {
    ctx.globalCompositeOperation = "destination-in";
    ctx.drawImage(clip, 0, 0, scene.w, scene.h);
    ctx.globalCompositeOperation = "source-over";
  }
}

/** Seçilmiş inqrediyentlərlə burger və ya pizza. still: animasiyasız kiçik şəkil. */
export default function FoodStack({ scene, still }: { scene: Scene; still?: boolean }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const shown = useRef(new Map<string, Seen>());
  const drawn = useRef(false);
  const key = JSON.stringify(scene);

  useEffect(() => {
    let off = false;
    let frame = 0;
    const now: Scene = JSON.parse(key);
    Promise.all([Promise.all(now.layers.map(async (l) => ({ ...l, img: await load(l.src), particle: !still && l.particleSrc ? await load(l.particleSrc).catch(() => undefined) : undefined }))), now.clip ? load(now.clip) : undefined]).then(([ready, clip]) => {
      const ctx = canvas.current?.getContext("2d");
      if (off || !ctx) return;
      const old = shown.current;
      const calm = still || (!drawn.current && !now.assemble) || matchMedia("(prefers-reduced-motion: reduce)").matches;
      // Yeni qat yuxarıdan düşür, qalanları öz yeni hündürlüyünə sürüşür
      const from = new Map(ready.map((l) => [l.key, calm ? { y: l.y, alpha: 1 } : (old.get(l.key) ?? { y: l.y - now.h * 0.12, alpha: 0 })]));
      let offset = 0;
      const delays = ready.map(layer => {
        const delay = offset;
        if (now.assemble && !drawn.current && !calm) {
          const d = duration(layer);
          offset += d === 320 ? 225 : d === 1050 ? 870 : 460;
        }
        return delay;
      });
      const start = performance.now();
      const step = (time: number) => {
        let pending = false;
        shown.current = new Map(ready.map((l, i) => {
          const f = from.get(l.key)!;
          const elapsed = Math.max(0, time - start - delays[i]);
          const d = duration(l);
          const t = Math.min(1, elapsed / d);
          const k = 1 - (1 - t) ** 3;
          if (d > 320) {
            const alpha = Math.min(1, f.alpha + elapsed / d);
            pending ||= alpha < 1;
            return [l.key, { y: l.y, alpha }];
          }
          pending ||= t < 1 && (f.alpha < 1 || f.y !== l.y);
          return [l.key, { y: f.y + (l.y - f.y) * k, alpha: f.alpha + (1 - f.alpha) * k }];
        }));
        paint(ctx, now, ready, shown.current, clip);
        if (pending) frame = requestAnimationFrame(step);
      };
      drawn.current = true;
      step(start);
    }, () => {}); // şəbəkə yoxdur: əvvəlki görünüş qalır
    return () => { off = true; cancelAnimationFrame(frame); };
  }, [key, still]);

  return (
    <div className={css.stack} style={still ? undefined : { aspectRatio: scene.w / scene.h }} data-still={still || undefined}>
      <img src={scene.base} alt="" width={scene.w} height={scene.h} />
      <canvas ref={canvas} width={RES} height={Math.round((RES * scene.h) / scene.w)} aria-hidden="true" />
    </div>
  );
}
