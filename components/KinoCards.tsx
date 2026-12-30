import Link from "next/link";
import { money } from "@/lib/format";
import { kindName, photoOf, pic, type Film, type Place } from "@/lib/kinozio";
import Icon from "./Icon";
import css from "./Kinozio.module.css";

export function FilmCard({ film, place }: { film: Film; /** Məkandan açılanda filmin səhifəsində həmin məkan birinci görünür */ place?: string }) {
  return (
    <li>
      <Link className={css.film} href={`/kinozio/film/${film.id}${place ? `?mekan=${place}` : ""}`}>
        <img src={pic(film.id, "afisa")} alt="" width={600} height={900} loading="lazy" />
        <b>{film.title}</b>
        <span>{film.genres[0]}, {film.minutes} dəq</span>
      </Link>
    </li>
  );
}

export function PlaceCard({ place: p }: { place: Place }) {
  const n = Object.keys(p.shows).length;
  return (
    <li>
      <Link className={css.place} href={`/kinozio/mekan/${p.id}`}>
        <img src={photoOf(p)} alt={`${p.name}, zalın görünüşü`} width={1200} height={750} loading="lazy" />
        <div>
          <h3>{p.name}</h3>
          <p>{kindName[p.kind]}</p>
          <p><Icon name="pin" />{p.address}</p>
          <p><Icon name="popcorn" />{n} film, bilet {money(p.price)}-dan</p>
        </div>
      </Link>
    </li>
  );
}
