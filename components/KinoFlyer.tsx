"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { money } from "@/lib/format";
import { calm } from "@/lib/fx";
import { FLYER, dayName, films, nextShow, pic, type Film } from "@/lib/kinozio";
import { useNow } from "@/lib/useNow";
import css from "./Kinozio.module.css";

const list = films.slice(0, FLYER);
const TURN = 6500;

/** Bilet formalı flayer: solda filmin kadrı, cırılan hissədə ən yaxın seans */
function Slide({ film, on, home, now }: { film: Film; on: boolean; home?: boolean; now: number }) {
  const show = now ? nextShow(film, now) : undefined;
  return (
    <li className={css.slide} data-on={on || undefined} inert={!on} aria-label={film.title}>
      <div className={css.scene}>
        <img src={pic(film.id, "fon")} alt="" loading={on ? "eager" : "lazy"} />
        <div className={css.copy}>
          <p className={css.meta}>{film.genres.join(", ")} · {film.minutes} dəq</p>
          <h3>{film.title}</h3>
          {!home && <p className={css.about}>{film.text}</p>}
          <Link className={css.white} href={`/kinozio/film/${film.id}`}>Film haqqında</Link>
        </div>
      </div>
      <div className={css.stub}>
        <img src={pic(film.id, "afisa")} alt="" width={600} height={900} loading={on ? "eager" : "lazy"} />
        <div>
          <p>Ən yaxın seans</p>
          {show && <><b>{dayName(show.day, now)}, {show.time}</b><span>{show.place.name}, {money(show.place.price)}</span></>}
          {show && <Link className={css.buy} href={`/kinozio/bilet/${show.id}`}>Bilet al</Link>}
        </div>
      </div>
    </li>
  );
}

/** Populyar filmlərin dəyişən flayeri: Kinozio səhifəsində və ana səhifədə (home) */
export default function KinoFlyer({ home }: { home?: boolean }) {
  const now = useNow();
  const box = useRef<HTMLDivElement>(null);
  const [at, setAt] = useState(0);
  const [stopped, setStopped] = useState(false);
  /** Siçan və ya fokus flayerin üstündədir */
  const [held, setHeld] = useState(false);

  useEffect(() => { if (calm()) setStopped(true); }, []);
  useEffect(() => {
    if (stopped || held) return;
    const timer = setInterval(() => { if (!document.hidden) setAt((i) => (i + 1) % list.length); }, TURN);
    return () => clearInterval(timer);
  }, [stopped, held, at]);

  return (
    <div
      ref={box}
      className={css.flyer}
      data-home={home || undefined}
      role="group"
      aria-roledescription="karusel"
      aria-label="Populyar filmlər"
      onPointerEnter={(e) => { if (e.pointerType === "mouse") setHeld(true); }}
      onPointerLeave={() => setHeld(false)}
      onFocus={(e) => { if (e.target.matches(":focus-visible")) setHeld(true); }}
      onBlur={(e) => { if (!box.current?.contains(e.relatedTarget)) setHeld(false); }}
    >
      <ul>{list.map((f, i) => <Slide key={f.id} film={f} on={i === at} home={home} now={now} />)}</ul>
      <div className={css.dots}>
        {list.map((f, i) => <button key={f.id} type="button" aria-label={f.title} aria-current={i === at || undefined} onClick={() => setAt(i)}><i /></button>)}
        <button type="button" className={css.pause} data-stopped={stopped || undefined} aria-label={stopped ? "Filmlərin dəyişməsini davam etdir" : "Filmlərin dəyişməsini dayandır"} onClick={() => setStopped(!stopped)}><i /></button>
      </div>
    </div>
  );
}
