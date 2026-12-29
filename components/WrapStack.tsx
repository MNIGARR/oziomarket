"use client";

import { useEffect, useEffectEvent, useRef } from "react";
import { CENTER, type Layer, type Scene } from "@/lib/builder";
import { load } from "./loadImage";
import css from "./FoodStack.module.css";

type Placed = Layer & { img: HTMLImageElement };
type Seen = { y: number; alpha: number };

const RES = 1120;
const sauces: Record<string, string> = { mayonez: "#fbf0d2", ranc: "#f6e8c6", ketcup: "#b01a0c", barbekyu: "#4e1a0c", aci: "#e05a14" };
/** Açıq lavaşın və ya çörəyin üstünə çəkilən sousun rəngi */
const sauceOf = (l: Layer) => sauces[l.src.match(/\/(?:uzun|corek|girde)-(\w+)\.webp$/)?.[1] ?? ""];
/** Alt çörəyin ön kənarı: çörəklə birgə gəlir, amma içliyin üstündən çəkilir */
const isLip = (l: Layer) => l.key.endsWith("-on");
const duration = (l: Layer) => (sauceOf(l) ? 760 : 320);
const smooth = (t: number) => t * t * (3 - 2 * t);
const clamp = (t: number) => Math.min(1, Math.max(0, t));

/** Sous soldan sağa ilan kimi çəkilir, axını yuxarıdan düşür */
function drizzle(ctx: CanvasRenderingContext2D, l: Layer, t: number, draw: () => void) {
  const u = clamp(t / 0.92);
  const x = l.x + l.w * u;
  const lean = l.src.includes("/corek-") ? 0.45 : 0; // uzun çörək çəp durur, sousun yolu da
  const y = l.y + l.h * (0.5 + (0.4 - lean / 2) * Math.cos(u * Math.PI * (l.src.includes("girde") ? 10 : l.src.includes("/corek-") ? 14 : 18)) - lean * (u - 0.5));
  ctx.save();
  ctx.beginPath();
  ctx.rect(l.x, l.y, l.w * u, l.h);
  ctx.clip();
  draw();
  ctx.restore();
  ctx.save();
  ctx.globalAlpha = Math.min(1, t * 12, (1 - t) * 12);
  ctx.strokeStyle = sauceOf(l);
  ctx.lineCap = "round";
  ctx.lineWidth = 13;
  ctx.beginPath();
  ctx.moveTo(x + 46, -20);
  ctx.quadraticCurveTo(x - 6, y * 0.55, x, y);
  ctx.stroke();
  ctx.restore();
}

/** Kadrın ortasına görə böyüdür */
function grow(ctx: CanvasRenderingContext2D, k: number) {
  ctx.translate(CENTER.x * (1 - k), CENTER.y * (1 - k));
  ctx.scale(k, k);
}

/** Bağlı qapağın orta xəttindən yuxarıda içlik görünmür: qapaq onu örtür */
function below(ctx: CanvasRenderingContext2D, edge: number[] | undefined, { w, h }: Scene) {
  if (!edge) return;
  const [x1, y1, x2, y2] = edge;
  const at = (x: number) => y1 + ((y2 - y1) * (x - x1)) / (x2 - x1);
  ctx.beginPath();
  ctx.moveTo(-w, at(-w));
  ctx.lineTo(2 * w, at(2 * w));
  ctx.lineTo(2 * w, 2 * h);
  ctx.lineTo(-w, 2 * h);
  ctx.clip();
}

/** fold: 0 açıq, 1 bükülmüş və ya bağlanmış */
function paint(ctx: CanvasRenderingContext2D, scene: Scene, layers: Placed[], done: Placed[], sheet: HTMLImageElement | undefined, at: Map<string, Seen>, fold: number, zoom: number) {
  const k = RES / scene.w;
  ctx.setTransform(k, 0, 0, k, 0, 0);
  ctx.clearRect(0, 0, scene.w, scene.h);
  grow(ctx, zoom);

  /** Şəkil altındakı yeməyə kölgə salır, masaya yox: masadakı kölgə çörəyin öz şəklindədir */
  const cast = (draw: (dx: number) => void) => {
    ctx.save();
    ctx.globalCompositeOperation = "source-atop";
    ctx.shadowColor = "rgb(30 10 0 / .35)";
    ctx.shadowBlur = 12;
    ctx.shadowOffsetX = RES * 2; // canvas pikseli ilədir, miqyasa tabe deyil
    ctx.shadowOffsetY = 7;
    draw((-RES * 2) / ctx.getTransform().a);
    ctx.restore();
    draw(0);
  };
  const put = (l: Placed, first: boolean) => {
    const { y, alpha } = at.get(l.key) ?? { y: l.y, alpha: 0 };
    if (!alpha) return;
    const draw = (dx: number) => {
      ctx.save();
      ctx.translate(l.x + dx + (l.flip ? l.w : 0), y);
      if (l.flip) ctx.scale(-1, 1);
      ctx.drawImage(l.img, 0, 0, l.w, l.h);
      ctx.restore();
    };
    if (alpha < 1 && sauceOf(l)) return drizzle(ctx, l, alpha, () => draw(0));
    ctx.globalAlpha = alpha;
    if (first || isLip(l)) draw(0);
    else cast(draw);
    ctx.globalAlpha = 1;
  };

  const f = scene.fold;
  if (f?.near) {
    ctx.translate(0, f.near.dy * smooth(fold));
    grow(ctx, 1 + (f.near.k - 1) * smooth(fold));
  }
  if (!f || !fold) return layers.forEach((l, i) => put(l, i === 0));
  if (fold === 1) {
    if (!f.whole) {
      ctx.save();
      below(ctx, f.edges?.at(-1), scene);
      layers.slice(1).forEach((l, i) => put(l, i === 0));
      ctx.restore();
    }
    return done.forEach((l, i) => put(l, f.whole && i === 0));
  }
  const now = smooth(fold);
  const nth = Math.min(f.frames.length - 1, Math.floor(now * f.frames.length));
  const [under, over] = f.frames[nth];
  const cell = (n: number) => (dx: number) => {
    if (!sheet) return;
    const w = sheet.naturalWidth / f.cols, h = (w * f.at.h) / f.at.w;
    ctx.drawImage(sheet, (n % f.cols) * w, Math.floor(n / f.cols) * h, w, h, f.at.x + dx, f.at.y, f.at.w, f.at.h);
  };
  if (under !== null) cell(under)(0);
  // Lavaş içliyi tam örtəndən sonra içlik çəkilmir
  if (under !== null || !f.whole) {
    ctx.save();
    if (over !== null) below(ctx, f.edges?.[nth], scene);
    if (f.whole) {
      // Qatlanan kənar içliyin önündəki uclarını da yığır: lavaşın ön xəttindən aşağıda heç nə görünmür
      ctx.beginPath();
      ctx.rect(0, 0, scene.w, f.at.y + f.at.h - (f.at.w * scene.h * (over === null ? 0.335 : 0.397)) / scene.w);
      ctx.clip();
    }
    layers.slice(1).forEach((l, i) => put(l, i === 0 && !f.whole));
    ctx.restore();
  }
  if (over !== null) (f.whole ? cell(over)(0) : cast(cell(over)));
}

/** Roll və dönər: içlik yığılır, sonra lavaş bükülür, çörəyin qapağı bağlanır. still: animasiyasız kiçik şəkil. onClosed: bükülüb və ya bağlanıb qurtaranda. */
export default function WrapStack({ scene, still, onClosed }: { scene: Scene; still?: boolean; onClosed?: () => void }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const shown = useRef(new Map<string, Seen>());
  const last = useRef({ drawn: false, fold: 0, zoom: 1, bread: "" });
  const closed = useEffectEvent(() => onClosed?.());
  const key = JSON.stringify(scene);

  useEffect(() => {
    let off = false;
    let frame = 0;
    const now: Scene = JSON.parse(key);
    const f = now.fold;
    const all = (list: Layer[]) => Promise.all(list.map(async (l): Promise<Placed> => ({ ...l, img: await load(l.src) })));
    Promise.all([all(now.layers), all(f?.done ?? []), f && !still ? load(f.sheet) : undefined]).then(([layers, done, sheet]) => {
      const ctx = canvas.current?.getContext("2d");
      if (off || !ctx) return;
      const old = shown.current;
      const { drawn, ...was } = last.current;
      const calm = still || matchMedia("(prefers-reduced-motion: reduce)").matches;
      const bread = f ? now.layers[0].src : "";
      const zoom = now.zoom ?? 1;
      const zoom0 = calm || !drawn ? zoom : was.zoom;
      const target = f?.closed ? 1 : 0;
      // Başqa çörək seçiləndə o da açıq gəlir və yenidən bağlanır
      const fold0 = calm ? target : drawn && was.bread === bread ? was.fold : 0;
      // Bükülmüş rollun içinə əlavə edilən inqrediyent yalnız ağzında görünür
      const hidden = calm || (f?.whole && fold0 === 1);
      const from = layers.map((l) => (hidden ? { y: l.y, alpha: 1 } : old.get(l.key) ?? { y: l.y - now.h * 0.12, alpha: 0 }));
      let wait = 0;
      const delays = layers.map((l, i) => {
        if (isLip(l) || (i === 1 && f && !f.whole)) return 0; // çörəyin iki yarısı birgə gəlir
        const delay = wait;
        if (now.assemble && !drawn) wait += sauceOf(l) ? 640 : l.key.includes("-topa") ? 90 : 260;
        return delay;
      });
      const lead = fold0 < target ? Math.max(0, ...layers.map((l, i) => (from[i].alpha < 1 ? delays[i] + duration(l) : 0))) : 0;
      const length = f?.whole ? 1250 : 850;
      const closedAt = lead + (1 - fold0) * length;

      const start = performance.now();
      const step = (time: number) => {
        const e = Math.max(0, time - start);
        const fold = fold0 < target ? clamp(fold0 + Math.max(0, e - lead) / length) : target < fold0 ? clamp(fold0 - e / length) : fold0;
        const size = zoom0 + (zoom - zoom0) * smooth(clamp(e / 420));
        let pending = fold !== target || size !== zoom;
        const seen = new Map<string, Seen>();
        layers.forEach((l, i) => {
          const t = clamp((e - delays[i]) / duration(l));
          pending ||= t < 1 && (from[i].alpha < 1 || from[i].y !== l.y);
          const s = 1 - (1 - t) ** 3;
          seen.set(l.key, sauceOf(l) && from[i].alpha < 1 ? { y: l.y, alpha: Math.max(from[i].alpha, t) } : { y: from[i].y + (l.y - from[i].y) * s, alpha: from[i].alpha + (1 - from[i].alpha) * s });
        });
        if (fold === 1) {
          done.forEach((l, i) => {
            const o = calm ? { y: l.y, alpha: 1 } : old.get(l.key) ?? { y: l.y, alpha: i ? 0 : 1 };
            const t = smooth(clamp((e - closedAt - (o.alpha ? 0 : i * 45)) / 260));
            pending ||= t < 1 && (o.alpha < 1 || o.y !== l.y);
            seen.set(l.key, { y: o.y + (l.y - o.y) * t, alpha: o.alpha + (1 - o.alpha) * t });
          });
        }
        shown.current = seen;
        last.current = { drawn: true, fold, zoom: size, bread };
        paint(ctx, now, layers, done, sheet, seen, fold, size);
        if (pending) frame = requestAnimationFrame(step);
        else if (target) closed();
      };
      step(start);
    }, () => {}); // şəbəkə yoxdur: əvvəlki görünüş qalır
    return () => { off = true; cancelAnimationFrame(frame); };
  }, [key, still]);

  return (
    <div className={css.stack} style={still ? undefined : { aspectRatio: scene.w / scene.h }} data-still={still || undefined} data-wrap data-wide={scene.fold?.whole || undefined}>
      <img src={scene.base} alt="" width={scene.w} height={scene.h} />
      <canvas ref={canvas} width={RES} height={Math.round((RES * scene.h) / scene.w)} aria-hidden="true" />
    </div>
  );
}
