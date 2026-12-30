"use client";

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { opening, tracks } from "@/lib/radio";
import Icon from "./Icon";
import Toast from "./Toast";

/** Açılış reklamı birincidir; siyahı bitəndə radio ona yox, tracks siyahısının əvvəlinə qayıdır */
const queue = [opening, ...tracks];

/** Market radiosu: bir klik açır, bir klik söndürür. Header-də olduğu üçün səhifə dəyişəndə səs kəsilmir. */
export default function Radio() {
  const audio = useRef<HTMLAudioElement>(null);
  /** Ardıcıl açılmayan faylların sayı: heç biri açılmırsa, radio sönür */
  const failed = useRef(0);
  const [on, setOn] = useState(false);
  const [at, setAt] = useState(0);
  const [soon, setSoon] = useState(false);

  useEffect(() => {
    if (!soon) return;
    const timer = setTimeout(() => setSoon(false), 4000);
    return () => clearTimeout(timer);
  }, [soon]);

  // Xətanı onError tutur
  const play = () => void audio.current!.play().catch(() => {});
  const start = (i: number) => {
    setAt(i);
    audio.current!.src = queue[i].src;
    play();
  };
  const next = () => start(at + 1 < queue.length ? at + 1 : 1);

  const toggle = () => {
    const el = audio.current!;
    setOn(!on);
    if (!tracks.length) return setSoon(!on);
    if (on) return el.pause();
    failed.current = 0;
    // Söndürülən mahnı qaldığı yerdən davam edir
    if (!el.src || el.error) start(at);
    else play();
  };

  const onError = () => {
    // Fayl yüklənərkən radio söndürülübsə, növbətiyə keçmirik
    if (!on) return;
    if (++failed.current < queue.length) next();
    else setOn(false);
  };
  // Mahnı bitəndə və ya açılmayanda da brauzer "pause" göndərir, radio isə açıq qalır
  const onPause = () => {
    const el = audio.current!;
    if (el.paused && !el.ended && !el.error) setOn(false);
  };

  const track = tracks.length ? queue[at] : undefined;
  return (
    <>
      <button
        className="action radio"
        type="button"
        aria-label="Radio"
        aria-pressed={on}
        data-playing={(on && !!track) || undefined}
        title={!on ? "Radionu aç" : track ? `Səslənir: ${track.title}` : "Radionu söndür"}
        onClick={toggle}
      >
        <Icon name="radio" />
      </button>
      {/* Qulaqlıqdan və ya telefonun panelindən dayandıranda da düymə düzgün hal göstərir */}
      <audio
        ref={audio}
        onPlay={() => setOn(true)}
        onPlaying={() => { failed.current = 0; }}
        onPause={onPause}
        onEnded={next}
        onError={onError}
      />
      {soon && createPortal(<Toast title="Radio" icon="radio">Mahnılar tezliklə burada səslənəcək</Toast>, document.body)}
    </>
  );
}
