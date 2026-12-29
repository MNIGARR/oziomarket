"use client";

import { useEffect, useRef } from "react";
import { CENTER, type Layer, type Scene } from "@/lib/builder";
import { load } from "./loadImage";
import { cutOf, drizzled, duration, gap, heapsOf, isExtra, isLoose, only, pour, type Poured } from "./pizzaMotion";
import WrapStack from "./WrapStack";
import css from "./FoodStack.module.css";

/** Qatın şəkli. Pizzanın üstlüyü tikələrə bölünür: düşəndə (moves) və ya yalnız bir rübə səpiləndə lazımdır. below: altındakı qatlar. */
async function place(l: Layer, moves: boolean, below: Layer[]): Promise<Poured> {
  if (l.drizzle) return { ...l, img: drizzled(l) };
  const img = await load(l.src);
  if (isExtra(l, below)) return { ...l, img: heapsOf(l, img), extra: true };
  if (!isLoose(l) || (!moves && l.quarter === undefined)) return { ...l, img };
  await new Promise((done) => setTimeout(done)); // bir neçə qat ardıcıl bölünəndə səhifə donmasın
  const cut = cutOf(l, img);
  if (l.quarter === undefined) return { ...l, img, cut };
  return { ...l, ...only(l, cut, (x, y) => +(x >= CENTER.x) + 2 * +(y >= CENTER.y) === l.quarter) };
}

type Seen = { y: number; alpha: number };

/** Canvas-ın eni, piksellə */
const RES = 1120;

function paint(ctx: CanvasRenderingContext2D, scene: Scene, layers: Poured[], at: Map<string, Seen>, zoom: number, clip?: HTMLImageElement, shade?: HTMLImageElement) {
  const k = RES / scene.w;
  ctx.setTransform(k, 0, 0, k, 0, 0);
  ctx.clearRect(0, 0, scene.w, scene.h);
  ctx.save();
  ctx.translate(CENTER.x * (1 - zoom), CENTER.y * (1 - zoom));
  ctx.scale(zoom, zoom);
  const cover = at.get("bagli-1")?.alpha ?? 0;
  layers.forEach((l, i) => {
    const { y, alpha } = at.get(l.key)!;
    const filling = l.key !== "bagli-1" && l.key !== "qab-1";
    if (!alpha || (cover === 1 && filling)) return;
    const draw = (dx: number) => {
      ctx.save();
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
      pour(ctx, alpha, l);
    } else draw(0);
  });
  // Masadakı kölgə yeməyin altına ən sonda çəkilir ki, qatların öz kölgəsi ona düşməsin. Birinci qat masaya çatanda tündləşir.
  if (shade && layers.length) {
    ctx.globalCompositeOperation = "destination-over";
    ctx.globalAlpha = at.get(layers[0].key)!.alpha ** 4;
    scene.ground?.forEach((g) => ctx.drawImage(shade, g.x, g.y, g.w, g.h));
    ctx.globalCompositeOperation = "source-over";
  }
  ctx.restore();
  ctx.globalAlpha = 1;
  if (clip) {
    ctx.globalCompositeOperation = "destination-in";
    ctx.drawImage(clip, 0, 0, scene.w, scene.h);
    ctx.globalCompositeOperation = "source-over";
  }
}

/** Seçilmiş inqrediyentlərlə yemək. still: animasiyasız kiçik şəkil. */
export default function FoodStack(props: { scene: Scene; still?: boolean }) {
  return props.scene.wrap ? <WrapStack {...props} /> : <PileStack {...props} />;
}

/** Burger və ya pizza: qatlar üst-üstə düşür */
function PileStack({ scene, still }: { scene: Scene; still?: boolean }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const shown = useRef(new Map<string, Seen>());
  const drawn = useRef(false);
  const zoomed = useRef(1);
  const key = JSON.stringify(scene);

  useEffect(() => {
    let off = false;
    let frame = 0;
    const now: Scene = JSON.parse(key);
    const calm = still || (!drawn.current && !now.assemble) || matchMedia("(prefers-reduced-motion: reduce)").matches;
    Promise.all([Promise.all(now.layers.map((l, i) => place(l, !calm, now.layers.slice(0, i)))), now.clip ? load(now.clip) : undefined, now.ground?.[0] ? load(now.ground[0].src) : undefined]).then(([ready, clip, shade]) => {
      const ctx = canvas.current?.getContext("2d");
      if (off || !ctx) return;
      const old = shown.current;
      // Yeni qat yuxarıdan düşür, qalanları öz yeni hündürlüyünə sürüşür
      const from = new Map(ready.map((l) => [l.key, calm ? { y: l.y, alpha: 1 } : (old.get(l.key) ?? { y: l.y - now.h * 0.12, alpha: 0 })]));
      // Ölçü dəyişəndə pizza yerində böyüyüb kiçilir
      const size = now.zoom ?? 1;
      const oldSize = calm || !drawn.current ? size : zoomed.current;
      let offset = 0, last = 0;
      const delays = ready.map((layer) => {
        if (!now.assemble || drawn.current || calm) return 0;
        // Kalzone içliyin hamısı düşəndən sonra bağlanır
        const delay = layer.key === "bagli-1" ? last : offset;
        offset += gap(layer);
        last = Math.max(last, delay + duration(layer));
        return delay;
      });
      const start = performance.now();
      const step = (time: number) => {
        const grow = Math.min(1, Math.max(0, time - start) / 420);
        zoomed.current = oldSize + (size - oldSize) * (1 - (1 - grow) ** 3);
        let pending = grow < 1 && oldSize !== size;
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
        paint(ctx, now, ready, shown.current, zoomed.current, clip, shade);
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
