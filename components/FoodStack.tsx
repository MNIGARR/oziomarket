"use client";

import { useEffect, useEffectEvent, useRef } from "react";
import { CENTER, type Layer, type Scene } from "@/lib/builder";
import { load } from "./loadImage";
import { cutOf, drizzled, duration, gap, halved, heapsOf, HINGE, isExtra, isLoose, only, pour, ROOM, type Poured } from "./pizzaMotion";
import WrapStack from "./WrapStack";
import BurgerStack from "./BurgerStack";
import css from "./FoodStack.module.css";

/** Qatın şəkli. Pizzanın üstlüyü tikələrə bölünür: düşəndə (moves) və ya yalnız bir rübə, kalzonenin ön yarısına səpiləndə lazımdır. below: altındakı qatlar. */
async function place(l: Layer, moves: boolean, below: Layer[]): Promise<Poured> {
  if (l.drizzle) return { ...l, img: drizzled(l) };
  const img = await load(l.src);
  if (isExtra(l, below)) return { ...l, img: heapsOf(l, img), extra: true };
  if (!isLoose(l)) return { ...l, img: l.half ? halved(l, img) : img };
  if (!moves && l.quarter === undefined && !l.half) return { ...l, img };
  await new Promise((done) => setTimeout(done)); // bir neçə qat ardıcıl bölünəndə səhifə donmasın
  const cut = cutOf(l, img);
  if (l.half) return { ...l, ...only(l, cut, (_, y) => y >= HINGE + ROOM) };
  if (l.quarter === undefined) return { ...l, img, cut };
  return { ...l, ...only(l, cut, (x, y) => +(x >= CENTER.x) + 2 * +(y >= CENTER.y) === l.quarter) };
}

type Seen = { y: number; alpha: number };

/** Kalzonenin qatlanması və sonda bağlı şəklə keçid, ms */
const FOLD = 1000, SEAL = 180;
/** t: 0 açıq, 1 qatlanıb. seal: bağlı şəklin görünməsi, 0–1. */
type Folding = { t: number; seal: number; sheet?: HTMLImageElement; done: Poured[] };

/** Canvas-ın eni, piksellə */
const RES = 1120;

function paint(ctx: CanvasRenderingContext2D, scene: Scene, layers: Poured[], at: Map<string, Seen>, zoom: number, { t, seal, sheet, done }: Folding, clip?: HTMLImageElement, shade?: HTMLImageElement) {
  const k = RES / scene.w;
  ctx.setTransform(k, 0, 0, k, 0, 0);
  ctx.clearRect(0, 0, scene.w, scene.h);
  ctx.save();
  ctx.translate(CENTER.x * (1 - zoom), CENTER.y * (1 - zoom));
  ctx.scale(zoom, zoom);
  const f = scene.fold, now = t * t * (3 - 2 * t);
  if (f?.near) {
    const k = 1 + (f.near.k - 1) * now;
    ctx.translate(CENTER.x * (1 - k), CENTER.y * (1 - k) + f.near.dy * now);
    ctx.scale(k, k);
  }
  if (seal < 1) layers.forEach((l, i) => {
    // Açıq xəmir bütövdür, qatlananda yerində ön yarısı qalır, arxa yarısını kadrlar göstərir
    if (f && i === (t ? 0 : 1)) return;
    const { y, alpha } = at.get(l.key)!;
    if (!alpha) return;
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
    if (alpha < 1 && duration(l) > 320) {
      ctx.globalAlpha = 1;
      pour(ctx, alpha, l);
    } else draw(0);
  });
  ctx.globalAlpha = 1;
  if (f && t && seal < 1 && sheet) {
    const n = Math.min(f.frames.length - 1, Math.floor(now * f.frames.length)), w = sheet.naturalWidth / f.cols, h = (w * f.at.h) / f.at.w;
    ctx.drawImage(sheet, (n % f.cols) * w, Math.floor(n / f.cols) * h, w, h, f.at.x, f.at.y, f.at.w, f.at.h);
  }
  if (seal) {
    ctx.globalAlpha = seal;
    done.forEach((l) => ctx.drawImage(l.img, l.x, l.y, l.w, l.h));
  }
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

type Props = { scene: Scene; still?: boolean; onClosed?: () => void };

/** Seçilmiş inqrediyentlərlə yemək. still: animasiyasız kiçik şəkil. onClosed: roll bükülüb, dönər və ya kalzone bağlanıb qurtaranda. */
export default function FoodStack(props: Props) {
  if (props.scene.wrap) return <WrapStack {...props} />;
  return props.scene.burger && !props.still ? <BurgerStack scene={props.scene} onClosed={props.onClosed} /> : <PileStack {...props} />;
}

/** Burger və ya pizza: qatlar üst-üstə düşür */
function PileStack({ scene, still, onClosed }: Props) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const shown = useRef(new Map<string, Seen>());
  const drawn = useRef(false);
  const zoomed = useRef(1);
  const folded = useRef(0);
  const closed = useEffectEvent(() => onClosed?.());
  const key = JSON.stringify(scene);

  useEffect(() => {
    let off = false;
    let frame = 0;
    const now: Scene = JSON.parse(key);
    const calm = still || (!drawn.current && !now.assemble) || matchMedia("(prefers-reduced-motion: reduce)").matches;
    const target = now.fold?.closed ? 1 : 0;
    // Bağlı kalzonenin kiçik şəklində içlik görünmür
    const layers = still && target ? [] : now.layers;
    Promise.all([
      Promise.all(layers.map((l, i) => place(l, !calm, layers.slice(0, i)))), now.clip ? load(now.clip) : undefined, now.ground?.[0] ? load(now.ground[0].src) : undefined,
      now.fold && !still ? load(now.fold.sheet) : undefined, Promise.all(now.fold?.done.map((l) => place(l, false, [])) ?? []),
    ]).then(([ready, clip, shade, sheet, done]) => {
      const ctx = canvas.current?.getContext("2d");
      if (off || !ctx) return;
      const old = shown.current;
      // Yeni qat yuxarıdan düşür, qalanları öz yeni hündürlüyünə sürüşür
      const from = new Map(ready.map((l) => [l.key, calm ? { y: l.y, alpha: 1 } : (old.get(l.key) ?? { y: l.y - now.h * 0.12, alpha: 0 })]));
      // Ölçü dəyişəndə pizza yerində böyüyüb kiçilir
      const size = now.zoom ?? 1;
      const oldSize = calm || !drawn.current ? size : zoomed.current;
      let offset = 0;
      const delays = ready.map((layer) => {
        if (!now.assemble || drawn.current || calm) return 0;
        const delay = offset;
        offset += gap(layer);
        return delay;
      });
      const fold0 = calm || !drawn.current ? target : folded.current;
      // Hələ düşən içlik varsa, xəmir bir az gözləyir
      const lead = fold0 < target && ready.some((l) => from.get(l.key)!.alpha < 1) ? 450 : 0;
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
        const e = Math.max(0, time - start - lead);
        const t = target ? Math.min(1, fold0 + e / FOLD) : Math.max(0, fold0 - e / FOLD);
        const seal = !target || t < 1 ? 0 : fold0 === 1 ? 1 : Math.min(1, (e - (1 - fold0) * FOLD) / SEAL);
        folded.current = t;
        pending ||= t !== target || (!!target && seal < 1);
        paint(ctx, now, ready, shown.current, zoomed.current, { t, seal, sheet, done }, clip, shade);
        if (pending) frame = requestAnimationFrame(step);
        else if (target) closed();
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
