"use client";

import { useState } from "react";
import { pic, type Film } from "@/lib/kinozio";
import css from "./Kinozio.module.css";

/** Treyler faylı varsa, saytın öz pleyeri. Yoxdursa, rəsmi YouTube videosu yalnız basılandan sonra yüklənir. */
export default function KinoTrailer({ film }: { film: Film }) {
  const [play, setPlay] = useState(false);
  const poster = pic(film.id, "kadr");
  if (film.trailer) return <video className={css.video} controls preload="none" playsInline poster={poster} src={`/kino/${film.id}/treyler.mp4`} aria-label={`${film.title}, treyler`} />;
  if (!film.youtube) return null;
  if (play) return <iframe className={css.video} src={`https://www.youtube-nocookie.com/embed/${film.youtube}?autoplay=1`} title={`${film.title}, rəsmi video`} allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowFullScreen />;
  return (
    <button type="button" className={css.cover} onClick={() => setPlay(true)}>
      <img className={css.video} src={poster} alt="" />
      <span><i />Rəsmi videoya bax (YouTube)</span>
    </button>
  );
}
