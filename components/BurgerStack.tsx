"use client";

import { useEffect, useEffectEvent, useRef } from "react";
import type { Layer, Scene } from "@/lib/builder";
import { load } from "./loadImage";
import css from "./FoodStack.module.css";

/*
 * Burgerin yığılması: üst çörək havada gözləyir, inqrediyent yuxarıdan onun arxasından düşür, burger zərbədən sıxılıb qalxır.
 * Çıxarılan inqrediyent yana uçur. Səbətə atılanda çörək bağlanır və üstünə bayraq sancılır.
 */

/** hold: növbəsini gözləyir, fall: düşür, rest: yerindədir, out: çıxarılıb */
type Body = {
  l: Layer; img: HTMLImageElement; state: "hold" | "fall" | "rest" | "out";
  x: number; y: number; w: number; h: number; vx: number; vy: number;
  turn: number; vt: number; alpha: number;
  /** Öz sıxılması və sürəti */ s: number; vs: number;
  /** Düşmənin başlanğıcı: vaxt, hündürlük, müddət */ at: number; from: number; time: number;
};
/** Bir burgerin birgə sıxılması */
type Squash = { c: number; v: number };

/** Yuxarıdan düşmə, çörəyin bağlanması və iki inqrediyentin arası, ms */
const FALL = 400, CLOSE = 240, NEXT = 290;
/** Ortaya düşən inqrediyentə yer açılması, piksellə */
const GAP = 74;
/** Zərbənin gücü: ağır qat burgeri daha çox sıxır */
const heavy = /^(\d-)?(mal|toyuq|baliq|tiftik|kartof|qapaq)/;
const FLAG = 300;

type Props = { scene: Scene; onClosed?: () => void };

export default function BurgerStack({ scene, onClosed }: Props) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const bodies = useRef<Body[]>([]);
  const drawn = useRef(false);
  const closed = useEffectEvent(() => onClosed?.());
  const key = JSON.stringify(scene);

  useEffect(() => {
    let off = false, frame = 0;
    const now: Scene = JSON.parse(key);
    const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const open = now.burger!.open;
    const ground = GROUND_OF(now);
    Promise.all([Promise.all(now.layers.map((l) => load(l.src))), now.ground?.[0] ? load(now.ground[0].src) : undefined]).then(([imgs, shade]) => {
      const ctx = canvas.current?.getContext("2d");
      if (off || !ctx) return;
      const start = performance.now(), first = !drawn.current;
      drawn.current = true;

      const old = new Map(bodies.current.filter((b) => b.state !== "out").map((b) => [b.l.key, b]));
      const swapped = now.layers.length > 0 && !old.has(now.layers[0].key) && [...old.values()].some((b) => b.l.key.startsWith("alt-"));
      let wait = 0;
      const list = now.layers.map((l, i): Body => {
        const was = old.get(l.key);
        old.delete(l.key);
        if (was) {
          was.l = l;
          if (!open && l.lid) Object.assign(was, { state: "fall", at: start, from: was.y, time: CLOSE });
          return was;
        }
        const body: Body = { l, img: imgs[i], state: "rest", x: l.x, y: l.y, w: l.w, h: l.h, vx: 0, vy: 0, turn: 0, vt: 0, alpha: 1, s: 0, vs: 0, at: 0, from: 0, time: FALL };
        // Pəncərə açılanda çörəklər yerindədir. Alt çörək dəyişəndə də düşmür, yerindəcə əvəz olunur.
        if (calm || (first && (!now.assemble || i === 0 || l.lid)) || (swapped && i === 0)) return body;
        body.at = start + (first ? 260 : 0) + wait;
        wait += NEXT;
        return { ...body, state: "hold", y: -l.h - 40, from: -l.h - 40, turn: (i % 2 ? 1 : -1) * 0.13 };
      });
      let side = 1;
      const gone = [...old.values()].flatMap((b): Body[] => {
        if (calm || b.state === "hold" || (swapped && b.l.key.startsWith("alt-"))) return [];
        side = -side;
        return [{ ...b, state: "out", vx: side * 1250, vy: -520, vt: side * 3.2 }];
      });
      bodies.current = [...list, ...bodies.current.filter((b) => b.state === "out" && b.alpha > 0), ...gone];

      const squash = new Map<number, Squash>();
      const colOf = (l: Layer) => {
        const k = l.col ?? 0;
        if (!squash.has(k)) squash.set(k, { c: 0, v: 0 });
        return squash.get(k)!;
      };
      /** Qatın indi dayanmalı olduğu yer: altındakılar hələ düşməyibsə, aşağıdadır */
      const restOf = (i: number) => {
        const { l } = list[i];
        let y = l.y, room = 0;
        for (let j = 0; j < i; j++) {
          const b = list[j];
          if ((b.l.col ?? 0) !== (l.col ?? 0) || b.state === "rest") continue;
          y += b.l.up ?? 0;
          if (b.state === "fall") room = l.lid ? 0.25 : 1;
        }
        return y - room * GAP;
      };
      let landed = 0; // çörək nə vaxt bağlanıb
      let flag = calm && !open ? 1 : 0;
      let done = false;
      let cache: HTMLCanvasElement | undefined;

      const move = (time: number, dt: number) => {
        let busy = false;
        list.forEach((b, i) => {
          const { l } = b, rest = restOf(i), ease = 1 - Math.exp(-dt * 12);
          b.x += (l.x - b.x) * ease; b.w += (l.w - b.w) * ease; b.h += (l.h - b.h) * ease;
          if (b.state === "hold" && time >= b.at) b.state = "fall";
          if (b.state === "fall") {
            const t = Math.min(1, (time - b.at) / b.time);
            b.y = b.from + (rest - b.from) * t * t;
            b.turn *= Math.exp(-dt * 5);
            b.s = -0.05 * t;
            if (t === 1) {
              const hit = heavy.test(l.key) ? 1.45 : 0.75;
              Object.assign(b, { state: "rest", y: rest, vy: 0, turn: 0, s: 0, vs: l.lid ? 1.2 : 3 });
              colOf(l).v += hit * (l.lid ? 1.15 : 1);
              if (l.lid) landed = time;
            }
          } else if (b.state === "rest") {
            // Yay: yer açılanda qalxır, altındakı oturanda yüngülcə tullanıb enir
            b.vy += ((rest - b.y) * 300 - b.vy * 25) * dt;
            b.y += b.vy * dt;
            b.vs += (-b.s * 620 - b.vs * 17) * dt;
            b.s += b.vs * dt;
          }
          busy ||= b.state !== "rest" || Math.abs(rest - b.y) + Math.abs(b.vy) * 0.05 + Math.abs(l.w - b.w) + Math.abs(l.x - b.x) > 0.25 || Math.abs(b.s) + Math.abs(b.vs) * 0.05 > 0.0015;
        });
        for (const q of squash.values()) {
          q.v += (-q.c * 560 - q.v * 14) * dt;
          q.c += q.v * dt;
          busy ||= Math.abs(q.c) + Math.abs(q.v) * 0.05 > 0.0008;
        }
        for (const b of bodies.current) {
          if (b.state !== "out") continue;
          b.vy += 2600 * dt;
          b.x += b.vx * dt; b.y += b.vy * dt; b.turn += b.vt * dt;
          b.alpha = Math.max(0, b.alpha - dt * 1.7);
          busy ||= b.alpha > 0;
        }
        return busy;
      };

      const draw = (c: CanvasRenderingContext2D, b: Body, bob: number, rest?: number) => {
        const { l } = b, q = colOf(l), out = b.state === "out", air = out || b.state === "fall" || b.state === "hold";
        // Yerdəki qatlar birgə sıxılır: altı masada qalır
        const c0 = air || (l.lid && open) ? 0 : q.c, base = ground;
        const w = b.w * (1 + c0 * 0.5 + b.s * 0.4), h = b.h * (1 - c0) * (1 - b.s);
        const x = b.x + b.w / 2, y = base - (base - (b.y + b.h)) * (1 - c0) + bob;
        const put = (dx: number) => {
          c.save();
          c.translate(x + dx, y - h / 2);
          c.rotate(b.turn + bob * 0.0016);
          if (l.flip) c.scale(-1, 1);
          c.drawImage(b.img, -w / 2, -h / 2, w, h);
          c.restore();
        };
        // Kölgə qatın düşəcəyi yerdədir: yaxınlaşdıqca tündləşir, yalnız altdakı yeməyin üstündə görünür
        if (rest !== undefined && !out) {
          const far = Math.max(0, rest - b.y - bob), dark = (l.lid && open ? 0.36 : 0.6) * Math.max(0, 1 - far / 330);
          if (dark > 0.02) {
            c.save();
            c.globalCompositeOperation = "source-atop";
            c.shadowColor = `rgb(30 10 0 / ${dark.toFixed(3)})`;
            c.shadowBlur = 16 + far * 0.14;
            c.shadowOffsetX = now.w * 2;
            c.shadowOffsetY = 9 + far;
            put(-now.w * 2);
            c.restore();
          }
        }
        c.globalAlpha = b.alpha;
        put(0);
        c.globalAlpha = 1;
      };
      /** Üst çörək açıqdırsa, qatın altındakı yer havada olduğu qədər aşağıdadır */
      const seat = (i: number) => list[i].l.y + (list[i].l.lid && open ? (now.burger!.hover ?? 0) * (list[i].l.scale ?? 1) : 0) + (restOf(i) - list[i].l.y);

      const paint = (time: number, busy: boolean) => {
        ctx.clearRect(0, 0, now.w, now.h);
        const bob = (l: Layer) => (l.lid && open && !calm ? Math.sin(time / 620 + (l.col ?? 0) * 1.7) * 5 * (l.scale ?? 1) : 0);
        if (busy) cache = undefined;
        // Hər şey dayananda yalnız çörək yellənir: qalan qatlar bir dəfə çəkilib saxlanılır
        if (!busy && !cache && !now.layers.some((l) => l.col)) {
          cache = Object.assign(document.createElement("canvas"), { width: now.w, height: now.h });
          const c = cache.getContext("2d")!;
          list.forEach((b, i) => { if (!b.l.lid) draw(c, b, 0, i ? seat(i) : undefined); });
        }
        if (cache) ctx.drawImage(cache, 0, 0);
        list.forEach((b, i) => { if (b.state !== "hold" && (!cache || b.l.lid)) draw(ctx, b, bob(b.l), i ? seat(i) : undefined); });
        const lid = list.findLast((b) => b.l.lid);
        if (flag && lid && !lid.l.col) pin(ctx, lid.x + lid.w / 2, lid.y + lid.h * 0.05 + colOf(lid.l).c * 60, flag, time, lid.l.scale ?? 1);
        if (shade && list.length) {
          ctx.globalCompositeOperation = "destination-over";
          const b = list[0], near = b.state === "rest" ? 1 : Math.max(0, 1 - (b.l.y - b.y) / 300);
          ctx.globalAlpha = near;
          now.ground?.forEach((g) => ctx.drawImage(shade, g.x, g.y, g.w, g.h));
          ctx.globalAlpha = 1;
          ctx.globalCompositeOperation = "source-over";
        }
        bodies.current.forEach((b) => { if (b.state === "out" && b.alpha) draw(ctx, b, 0); });
      };

      if (calm) {
        list.forEach((b) => Object.assign(b, { ...b.l, state: "rest", s: 0, turn: 0 }));
        paint(start, true);
        if (!open) closed();
        return;
      }
      let last = start;
      const step = (time: number) => {
        // Səhifə ləngiyəndə yay dağılmasın
        const span = Math.min(0.05, Math.max(0, time - last) / 1000);
        last = time;
        let busy = false;
        for (let k = 0; k < 4; k++) busy = move(time, span / 4) || busy;
        if (!open) {
          if (landed) flag = Math.min(1, Math.max(0, (time - landed - 90) / FLAG));
          if (!done && (landed ? flag === 1 : !busy)) { done = true; closed(); }
        }
        const seen = !!canvas.current?.clientWidth;
        if (seen) paint(time, busy);
        // Çörək havada deyilsə və heç nə tərpənmirsə, dayanır
        if (busy || !done && !open || (open && list.some((b) => b.l.lid))) frame = requestAnimationFrame(step);
      };
      step(start);
    }, () => {}); // şəbəkə yoxdur: əvvəlki görünüş qalır
    return () => { off = true; cancelAnimationFrame(frame); };
  }, [key]);

  return (
    <div className={css.stack} style={{ aspectRatio: scene.w / scene.h }}>
      <img src={scene.base} alt="" width={scene.w} height={scene.h} />
      <canvas ref={canvas} width={scene.w} height={scene.h} aria-hidden="true" />
    </div>
  );
}

/** Burgerin altı: qatların birgə sıxılmasında yerində qalan xətt */
const GROUND_OF = (s: Scene) => Math.max(0, ...s.layers.map((l) => l.y + l.h));

/** Taxta çöpdə bayraq. t: 0–1, yuxarıdan sancılır. */
function pin(c: CanvasRenderingContext2D, x: number, y: number, t: number, time: number, size: number) {
  const k = 1 - (1 - t) ** 3;
  c.save();
  c.translate(x, y - (1 - k) * 170);
  c.scale(size, size);
  x = 0;
  const top = -74;
  c.globalAlpha = Math.min(1, t * 3);
  c.lineCap = "round";
  c.strokeStyle = "#8a5a2b"; c.lineWidth = 6;
  c.beginPath(); c.moveTo(x, top); c.lineTo(x, top + 88); c.stroke();
  c.strokeStyle = "#e2b77c"; c.lineWidth = 3;
  c.beginPath(); c.moveTo(x - 1, top); c.lineTo(x - 1, top + 88); c.stroke();
  const wave = Math.sin(time / 130) * 3;
  c.fillStyle = "#cd1053";
  c.beginPath();
  c.moveTo(x + 2, top + 2);
  c.quadraticCurveTo(x + 32, top - 4 + wave, x + 62, top + 4 - wave);
  c.lineTo(x + 50, top + 20);
  c.lineTo(x + 62, top + 37 - wave);
  c.quadraticCurveTo(x + 32, top + 30 + wave, x + 2, top + 36);
  c.fill();
  c.restore();
}
