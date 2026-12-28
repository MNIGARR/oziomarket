"use client";

import { useEffect, useRef } from "react";
import type { Layer, Scene } from "@/lib/builder";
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

type Placed = Layer & { img: HTMLImageElement };
type Seen = { y: number; alpha: number };

/** Canvas-ın eni, piksellə */
const RES = 1120;

function paint(ctx: CanvasRenderingContext2D, scene: Scene, layers: Placed[], at: Map<string, Seen>, clip?: HTMLImageElement) {
  const k = RES / scene.w;
  ctx.setTransform(k, 0, 0, k, 0, 0);
  ctx.clearRect(0, 0, scene.w, scene.h);
  layers.forEach((l, i) => {
    const { y, alpha } = at.get(l.key)!;
    const draw = (dx: number) => {
      ctx.save();
      ctx.translate(l.x + dx + (l.flip ? l.w : 0), y);
      if (l.flip) ctx.scale(-1, 1);
      ctx.drawImage(l.img, 0, 0, l.w, l.h);
      ctx.restore();
    };
    ctx.globalAlpha = alpha;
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
    draw(0);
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
    Promise.all([Promise.all(now.layers.map(async (l) => ({ ...l, img: await load(l.src) }))), now.clip ? load(now.clip) : undefined]).then(([ready, clip]) => {
      const ctx = canvas.current?.getContext("2d");
      if (off || !ctx) return;
      const old = shown.current;
      const calm = still || !drawn.current || matchMedia("(prefers-reduced-motion: reduce)").matches;
      // Yeni qat yuxarıdan düşür, qalanları öz yeni hündürlüyünə sürüşür
      const from = new Map(ready.map((l) => [l.key, calm ? { y: l.y, alpha: 1 } : (old.get(l.key) ?? { y: l.y - now.h * 0.12, alpha: 0 })]));
      const start = performance.now();
      const step = (time: number) => {
        const t = calm ? 1 : Math.min(1, Math.max(0, time - start) / 320);
        const k = 1 - (1 - t) ** 3;
        shown.current = new Map(ready.map((l) => {
          const f = from.get(l.key)!;
          return [l.key, { y: f.y + (l.y - f.y) * k, alpha: f.alpha + (1 - f.alpha) * k }];
        }));
        paint(ctx, now, ready, shown.current, clip);
        if (t < 1) frame = requestAnimationFrame(step);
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
