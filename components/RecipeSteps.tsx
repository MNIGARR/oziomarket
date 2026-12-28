"use client";

import { useEffect, useRef, useState } from "react";
import type { Step } from "@/lib/recipes";
import Icon from "./Icon";
import css from "./Recipes.module.css";

const clock = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;

/** Siqnal səs saatına əvvəlcədən yazılır: vərəq arxa fonda olanda da vaxtında çalınır */
function ringIn(seconds: number) {
  try {
    const audio = new AudioContext();
    for (const [k, note] of [880, 1175, 880, 1175].entries()) {
      const at = audio.currentTime + seconds + k * 0.35;
      const tone = audio.createOscillator(), volume = audio.createGain();
      tone.frequency.value = note;
      volume.gain.setValueAtTime(0.25, at);
      volume.gain.exponentialRampToValueAtTime(0.001, at + 0.3);
      tone.connect(volume).connect(audio.destination);
      tone.start(at);
      tone.stop(at + 0.3);
    }
    return () => void audio.close();
  } catch {
    // Səs yoxdursa, taymer ekranda işləyir
    return () => {};
  }
}

function Timer({ minutes, step }: { minutes: number; step: number }) {
  const [end, setEnd] = useState(0);
  const [left, setLeft] = useState(0);
  const hush = useRef(() => {});
  useEffect(() => () => hush.current(), []);
  useEffect(() => {
    if (!end) return;
    const tick = () => {
      const next = Math.max(0, Math.ceil((end - Date.now()) / 1000));
      setLeft(next);
      if (!next) clearInterval(timer);
    };
    const timer = setInterval(tick, 250);
    return () => clearInterval(timer);
  }, [end]);

  const start = () => {
    hush.current();
    hush.current = ringIn(minutes * 60);
    setLeft(minutes * 60);
    setEnd(Date.now() + minutes * 60e3);
  };
  const stop = () => {
    hush.current();
    setEnd(0);
  };

  if (!end) return <button type="button" className={css.timer} onClick={start} aria-label={`Addım ${step}: ${minutes} dəqiqəlik taymeri başlat`}><Icon name="clock" />{minutes} dəq taymer</button>;
  return (
    <button type="button" className={css.timer} data-on={left ? "gedir" : "bitdi"} onClick={stop} aria-label={left ? `Addım ${step}: taymeri dayandır` : `Addım ${step}: vaxt bitdi, bağla`}>
      <Icon name="clock" />{left ? <>{clock(left)}<small>dayandır</small></> : "Vaxt bitdi"}
      <span className="sr" role="status">{left ? "" : `Addım ${step}: vaxt bitdi`}</span>
    </button>
  );
}

export default function RecipeSteps({ steps }: { steps: Step[] }) {
  const [done, setDone] = useState<number[]>([]);
  const flip = (i: number) => setDone((d) => (d.includes(i) ? d.filter((x) => x !== i) : [...d, i]));
  return (
    <>
      <ol className={css.steps}>
        {steps.map((s, i) => (
          <li key={i} data-done={done.includes(i) || undefined}>
            <label>
              <input type="checkbox" className="sr" checked={done.includes(i)} onChange={() => flip(i)} />
              <span className={css.no} aria-hidden="true">{done.includes(i) ? <Icon name="check" /> : i + 1}</span>
              <span>{s.text}</span>
            </label>
            {s.timer && <Timer minutes={s.timer} step={i + 1} />}
          </li>
        ))}
      </ol>
      <p className={css.finish} role="status">{done.length === steps.length && "Hazırdır. Nuş olsun!"}</p>
    </>
  );
}
