"use client";

import Link from "next/link";
import { useState } from "react";
import { money } from "@/lib/format";
import { dateName, dayName, daysFrom, filmOf, kindName, photoOf, pic, placeOf, placesOf, showsOf, films, type Film, type Place } from "@/lib/kinozio";
import { useNow } from "@/lib/useNow";
import css from "./Kinozio.module.css";
import ui from "./ui.module.css";

/** Bir məkanda bir filmin seansları: saat seçilir, "Bilet al" 3D zalı açır */
function Row({ film, place, day, now, by }: { film: Film; place: Place; day: string; now: number; by: "film" | "place" }) {
  const shows = showsOf(place, film, day);
  const open = shows.filter((s) => s.at > now);
  const [asked, setAsked] = useState("");
  const picked = open.find((s) => s.time === asked) ?? open[0];
  const name = by === "film" ? place.name : film.title;
  return (
    <li className={css.show}>
      <Link className={css.who} href={by === "film" ? `/kinozio/mekan/${place.id}` : `/kinozio/film/${film.id}?mekan=${place.id}`}>
        <img src={by === "film" ? photoOf(place) : pic(film.id, "afisa")} data-by={by} alt="" loading="lazy" />
        <span>
          <b>{name}</b>
          <small>{by === "film" ? `${kindName[place.kind]}, ${place.address}` : `${film.genres.join(", ")}, ${film.minutes} dəq`}</small>
        </span>
      </Link>
      <fieldset className={`${ui.radios} ${css.times}`}>
        <legend className="sr">{name}: seans vaxtı</legend>
        {shows.map((s) => (
          <label key={s.id}>
            <input type="radio" name={`${place.id}-${film.id}`} disabled={s.at <= now} checked={picked?.id === s.id} onChange={() => setAsked(s.time)} />
            <span>{s.time}</span>
          </label>
        ))}
      </fieldset>
      {picked
        ? <Link className={`${ui.btn} ${css.go}`} href={`/kinozio/bilet/${picked.id}`} aria-label={`${name}, ${picked.time}: bilet al`}>Bilet al<small>{money(place.price)}-dan</small></Link>
        : <p className={css.over}>Bu günün seansları bitib</p>}
    </li>
  );
}

/** Gün seçimi və seanslar. film verilsə, onun göstərildiyi məkanlar, place verilsə, oradakı filmlər */
export default function KinoShows({ film: filmId, place: placeId, first }: { film?: string; place?: string; /** Bu məkan siyahıda birinci durur */ first?: string }) {
  const now = useNow();
  const [asked, setAsked] = useState("");
  if (!now) return <div className={css.wait} role="status">Seanslar yüklənir…</div>;

  const film = filmId ? filmOf(filmId) : undefined, place = placeId ? placeOf(placeId) : undefined;
  const pairs = film
    ? placesOf(film.id).sort((a, b) => Number(b.id === first) - Number(a.id === first)).map((p) => ({ film, place: p }))
    : place ? films.filter((f) => place.shows[f.id]).map((f) => ({ film: f, place })) : [];
  const days = daysFrom(now);
  const live = (d: string) => pairs.some((x) => showsOf(x.place, x.film, d).some((s) => s.at > now));
  // Bu günün bütün seansları başlayıbsa, sabah açılır
  const day = days.includes(asked) ? asked : (days.find(live) ?? days[0]);
  return (
    <>
      <div className={css.days} role="group" aria-label="Gün seçimi">
        {days.map((d) => (
          <button key={d} type="button" aria-pressed={d === day} disabled={!live(d)} onClick={() => setAsked(d)}><b>{dayName(d, now)}</b>{dateName(d)}</button>
        ))}
      </div>
      <ul className={css.shows}>
        {pairs.map((x) => <Row key={`${x.place.id}${x.film.id}${day}`} {...x} day={day} now={now} by={film ? "film" : "place"} />)}
      </ul>
    </>
  );
}
