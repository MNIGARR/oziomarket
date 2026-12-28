"use client";

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { HITS, MAX_TIME, laneName, newRide, steer, step, type Ride, type RideEvent } from "@/lib/ride";
import type { RideScene } from "@/lib/rideScene";
import { saveScore, useBest } from "@/lib/rideStore";
import Icon from "./Icon";
import css from "./RideGame.module.css";
import ui from "./ui.module.css";

type Screen = "load" | "start" | "run" | "pause" | "over" | "error";
type Props = {
  /** Əsl sifarişin halı, oyun boyu aşağıda görünür */
  status: string;
  /** Əsl sifariş çatdırılıb: oyun dayanır və xəbər verir */
  arrived: boolean;
  onClose: () => void;
};

const hudOf = (r: Ride) => ({ score: r.score, hits: r.hits, lane: r.stop.lane, far: Math.max(0, Math.ceil((r.stop.at - r.at) / 10) * 10), low: r.left < 7 });
type Hud = ReturnType<typeof hudOf>;
const same = (a: Hud, b: Hud) => (Object.keys(a) as (keyof Hud)[]).every((k) => a[k] === b[k]);

const noteOf = (e: RideEvent) =>
  e.type === "deliver" ? `Çatdırıldı, +${e.points}` : e.type === "near" ? `Dəqiq manevr, +${e.points}` : e.type === "miss" ? "Ünvanı ötdünüz" : e.type === "crash" ? "Toqquşma" : "";

/** Kuryer oyunu: bütün ekranı tutur. three.js və modellər yalnız bu pəncərə açılanda yüklənir. */
export default function RideGame({ status, arrived, onClose }: Props) {
  const box = useRef<HTMLDialogElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const bar = useRef<HTMLElement>(null);
  const ride = useRef<Ride>(null);
  const [screen, setScreen] = useState<Screen>("load");
  const live = useRef(screen);
  const [hud, setHud] = useState<Hud>({ score: 0, hits: 0, lane: 1, far: 0, low: false });
  const [note, setNote] = useState({ n: 0, text: "", bad: false });
  const [end, setEnd] = useState({ why: "vaxt", done: 0, score: 0, record: false });
  const [told, setTold] = useState(false);
  const best = useBest();

  const go = (next: Screen) => {
    live.current = next;
    setScreen(next);
  };
  const start = () => {
    const old = ride.current!;
    // Yol qırılmasın deyə kuryer olduğu yerdən davam edir
    const next = newRide();
    ride.current = { ...next, phase: "run", at: old.at, speed: old.speed, x: old.x, stop: { ...next.stop, at: old.at + next.stop.at }, row: old.at + next.row };
    setNote({ n: 0, text: "", bad: false });
    setHud(hudOf(ride.current));
    go("run");
  };
  const pause = () => { if (live.current === "run") go("pause"); };

  useEffect(() => {
    const el = box.current!;
    if (!el.open) el.showModal();
    // Arxadakı səhifə sürüşməsin
    const old = document.documentElement.style.overflow;
    document.documentElement.style.overflow = "hidden";
    return () => {
      document.documentElement.style.overflow = old;
      el.close();
    };
  }, []);

  useEffect(() => {
    let dead = false;
    let frame = 0;
    let scene: RideScene | undefined;
    let watch: ResizeObserver | undefined;
    let last = 0;
    let shown = hudOf(newRide());
    ride.current = newRide();

    const tell = (events: RideEvent[]) => {
      for (const e of events) {
        if (e.type === "crash") {
          scene?.bump();
          navigator.vibrate?.(90);
        }
        if (e.type === "over") {
          const r = ride.current!;
          setEnd({ why: e.why, done: r.done, score: r.score, record: saveScore(r.score) });
          go("over");
        } else setNote(({ n }) => ({ n: n + 1, text: noteOf(e), bad: e.type === "miss" || e.type === "crash" }));
      }
    };
    const loop = (now: number) => {
      frame = requestAnimationFrame(loop);
      const dt = Math.min(0.05, (now - last) / 1000 || 0);
      last = now;
      if (live.current === "pause") return;
      const r = ride.current!;
      tell(step(r, dt));
      if (bar.current) bar.current.style.transform = `scaleX(${r.left / MAX_TIME})`;
      const next = hudOf(r);
      if (r.phase === "run" && !same(next, shown)) setHud((shown = next));
      scene!.draw(r, dt);
    };

    const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
    import("@/lib/rideScene")
      .then((m) => m.createScene(canvas.current!, calm))
      .then((made) => {
        if (dead) return made.dispose();
        scene = made;
        watch = new ResizeObserver(() => {
          made.resize();
          // Pauzada ölçü dəyişəndə canvas boş qalmasın
          made.draw(ride.current!, 0);
        });
        watch.observe(canvas.current!);
        go("start");
        frame = requestAnimationFrame(loop);
      })
      .catch((e) => {
        console.error(e);
        if (!dead) go("error");
      });

    const turn = (side: -1 | 1) => { if (live.current === "run") tell(steer(ride.current!, side)); };
    const onKey = (e: KeyboardEvent) => {
      const side = e.code === "ArrowLeft" || e.code === "KeyA" ? -1 : e.code === "ArrowRight" || e.code === "KeyD" ? 1 : 0;
      if (!side || e.ctrlKey || e.metaKey || e.altKey) return;
      if (live.current === "run") e.preventDefault();
      if (!e.repeat) turn(side);
    };
    // Sürüşdürmək: o tərəfə. Toxunmaq: ekranın hansı yarısıdırsa, o tərəfə
    let from: { x: number; id: number } | null = null;
    const down = (e: PointerEvent) => { from = { x: e.clientX, id: e.pointerId }; };
    const move = (e: PointerEvent) => {
      if (!from || from.id !== e.pointerId || Math.abs(e.clientX - from.x) < 26) return;
      turn(e.clientX > from.x ? 1 : -1);
      from = null;
    };
    const up = (e: PointerEvent) => {
      if (from?.id === e.pointerId) turn(e.clientX > innerWidth / 2 ? 1 : -1);
      from = null;
    };
    const onHide = () => { if (document.hidden) pause(); };
    const el = canvas.current!;
    addEventListener("keydown", onKey);
    el.addEventListener("pointerdown", down);
    el.addEventListener("pointermove", move);
    el.addEventListener("pointerup", up);
    document.addEventListener("visibilitychange", onHide);
    addEventListener("blur", pause);
    return () => {
      dead = true;
      cancelAnimationFrame(frame);
      watch?.disconnect();
      scene?.dispose();
      removeEventListener("keydown", onKey);
      el.removeEventListener("pointerdown", down);
      el.removeEventListener("pointermove", move);
      el.removeEventListener("pointerup", up);
      document.removeEventListener("visibilitychange", onHide);
      removeEventListener("blur", pause);
    };
  }, []);

  useEffect(() => { if (arrived) pause(); }, [arrived]);

  const news = arrived && !told;
  const playing = screen === "run" || screen === "pause";
  const heading = news ? "Sifarişiniz çatdırıldı" : { load: "", start: "Axşam reysi", run: "", pause: "Pauza", over: end.why === "vaxt" ? "Vaxt bitdi" : "Çanta dözmədi", error: "Oyun açılmadı" }[screen];

  return createPortal(
    <dialog ref={box} className={css.game} aria-label="Axşam reysi oyunu" onCancel={(e) => { e.preventDefault(); if (live.current === "run") pause(); else onClose(); }} onClose={() => { if (!box.current?.open) onClose(); }}>
      <canvas ref={canvas} className={css.canvas} />

      <div className={css.top}>
        {playing && (
          <div className={css.stats}>
            <p className={css.score}><b>{hud.score}</b><span className="sr">xal</span></p>
            <p className={css.bag} role="img" aria-label={`Çantanın dağılmasına ${HITS - hud.hits} zərbə qalıb`}>
              {Array.from({ length: HITS }, (_, i) => <span key={i} data-off={i >= HITS - hud.hits || undefined}><Icon name="bag" /></span>)}
            </p>
          </div>
        )}
        <div className={css.buttons}>
          {screen === "run" && <button type="button" onClick={pause} aria-label="Pauza"><svg className="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M7 5h3.5v14H7zM13.5 5H17v14h-3.5z" /></svg></button>}
          <button type="button" onClick={onClose} aria-label="Oyunu bağla"><Icon name="close" /></button>
        </div>
      </div>

      {playing && (
        <div className={css.goal} data-low={hud.low || undefined}>
          <p><Icon name="pin" /><b>{laneName[hud.lane]}</b><span>{hud.far} m</span></p>
          <span className={css.time}><i ref={bar} /></span>
        </div>
      )}
      <p className={css.note} role="status">{screen === "run" && note.text && <span key={note.n} data-bad={note.bad || undefined}>{note.text}</span>}</p>

      {screen === "load" && <p className={css.loading} role="status">Yol hazırlanır…</p>}
      {heading && (
        <section className={css.card} key={heading}>
          <h2>{heading}</h2>
          {news ? (
            <>
              <p>Oyunu dayandırdıq ki, sifarişinizi götürəsiniz.</p>
              <button type="button" className={ui.btn} onClick={onClose}>Sifarişə qayıt</button>
              <button type="button" className={ui.ghost} onClick={() => setTold(true)}>Oyunda qal</button>
            </>
          ) : screen === "start" ? (
            <>
              <p>Sifarişləri vaxtında çatdırın: işıq sütunu olan zolaqdan keçin. Maşınlara dəyməyin, çanta {HITS} zərbədən sonra dağılır.</p>
              <p className={css.how}><span className={css.keys}><kbd>←</kbd> <kbd>→</kbd> ilə zolağı dəyişin.</span><span className={css.touch}>Ekranın soluna və ya sağına toxunun.</span></p>
              <button type="button" className={ui.btn} onClick={start} autoFocus>Yola çıx</button>
            </>
          ) : screen === "pause" ? (
            <button type="button" className={ui.btn} onClick={() => go("run")} autoFocus>Davam et</button>
          ) : screen === "over" ? (
            <>
              <dl><div><dt>Xal</dt><dd>{end.score}</dd></div><div><dt>Çatdırılan</dt><dd>{end.done}</dd></div><div><dt>Rekord</dt><dd>{best}</dd></div></dl>
              {end.record && <p><b>Yeni rekord!</b></p>}
              <button type="button" className={ui.btn} onClick={start}>Yenidən oyna</button>
              <button type="button" className={ui.ghost} onClick={onClose}>Sifarişə qayıt</button>
            </>
          ) : (
            <>
              <p>Brauzeriniz 3D qrafikanı göstərə bilmir və ya internet kəsilib.</p>
              <button type="button" className={ui.btn} onClick={onClose}>Sifarişə qayıt</button>
            </>
          )}
        </section>
      )}

      <p className={css.order} aria-live="polite"><Icon name={arrived ? "check" : "moped"} /><span><small>Sifarişiniz</small>{status}</span></p>
    </dialog>,
    document.body,
  );
}
