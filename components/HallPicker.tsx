"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { openLogin } from "@/lib/accountStore";
import { money } from "@/lib/format";
import { calm } from "@/lib/fx";
import type { HallScene } from "@/lib/hallScene";
import { DEMO } from "@/lib/heroes";
import { addTicket, useTickets } from "@/lib/kinoStore";
import { MAX_SPOTS, bySeat, dateName, dayName, films, pic, showOf, spotsOf, takenOf, viewOf, type Spot } from "@/lib/kinozio";
import { useNow } from "@/lib/useNow";
import CardForm from "./CardForm";
import Dialog from "./Dialog";
import Icon from "./Icon";
import css from "./Hall.module.css";
import ui from "./ui.module.css";

/** Məkanın 3D zalı: masa seçilir, kamera həmin masaya oturub ekranı göstərir, sonra bilet ödənilir. */
export default function HallPicker({ id }: { id: string }) {
  const show = showOf(id)!, { place, film } = show;
  const cinema = bySeat(place.kind), pouf = place.kind === "gemi";
  const router = useRouter();
  const now = useNow();
  const { ready, user, sold } = useTickets();
  const spots = useMemo(() => spotsOf(place), [place]);
  const mine = sold.filter((t) => t.show === id).flatMap((t) => t.spots).join();
  const taken = useMemo(() => new Set([...takenOf(show), ...mine.split(",").filter(Boolean)]), [id, mine]);

  const canvas = useRef<HTMLCanvasElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const hall = useRef<HallScene>(null);
  const [state, setState] = useState<"yuklenir" | "hazir" | "xeta">("yuklenir");
  const [picked, setPicked] = useState<string[]>([]);
  const [people, setPeople] = useState(2);
  /** Hansı masanın hansı oturacağından baxılır. null: bütün zal görünür */
  const [seat, setSeat] = useState<{ id: string; n: number } | null>(null);
  const [sound, setSound] = useState(false);
  const [tip, setTip] = useState<{ id: string; x: number; y: number } | null>(null);
  const [full, setFull] = useState(false);
  const [paying, setPaying] = useState(false);

  const spotOf = (key: string) => spots.find((s) => s.id === key)!;
  const chosen = picked.map(spotOf);
  const sit = (key: string, n = 0) => {
    setSeat({ id: key, n });
    hall.current?.sit(key, n);
    stage.current?.scrollIntoView({ block: "nearest", behavior: calm() ? "instant" : "smooth" });
  };
  const stand = () => { setSeat(null); hall.current?.stand(); };
  const drop = (key: string) => {
    setPicked(picked.filter((k) => k !== key));
    setFull(false);
    if (seat?.id === key) stand();
  };
  const pick = (key: string) => {
    if (cinema && picked.includes(key)) return drop(key);
    if (cinema && picked.length >= MAX_SPOTS) return setFull(true);
    if (!cinema) setPeople(Math.min(people, spotOf(key).seats.length));
    setPicked(cinema ? [...picked, key] : [key]);
    sit(key);
  };
  // Səhnə bir dəfə qurulur, toxunuş isə həmişə son vəziyyətlə işləyir
  const onPick = useRef(pick);
  useEffect(() => { onPick.current = pick; });

  useEffect(() => {
    if (!ready) return;
    let dead = false;
    setState("yuklenir");
    import("@/lib/hallScene")
      .then((m) => {
        if (dead) return;
        hall.current = m.createHall(canvas.current!, place, {
          taken,
          still: pic(film.id, "kadr"),
          video: film.trailer ? `/kino/${film.id}/treyler.mp4` : undefined,
          posters: films.filter((f) => place.shows[f.id]).map((f) => pic(f.id, "afisa")),
          calm: calm(),
          onPick: (key) => onPick.current(key),
          onHover: (key, x, y) => setTip(key ? { id: key, x, y } : null),
        });
        setState("hazir");
      })
      .catch((e) => {
        console.error(e);
        if (!dead) setState("xeta");
      });
    return () => {
      dead = true;
      hall.current?.dispose();
      hall.current = null;
    };
    // Ödənişdən sonra yer siyahısı dəyişir, amma onda səhifə də bağlanır
  }, [ready, id]);
  useEffect(() => { hall.current?.pick(picked); }, [picked, state]);

  const heads = cinema ? chosen.reduce((n, s) => n + s.seats.length, 0) : people;
  const sum = cinema ? chosen.reduce((n, s) => n + s.price * s.seats.length, 0) : (chosen[0]?.price ?? 0) * people;
  const over = now > 0 && show.at <= now;
  const sitting = seat && spotOf(seat.id), look = sitting && viewOf(place.kind, sitting.seats[seat.n]);
  const label = (s: Spot) => `${s.name}, ${s.seats.length} nəfərlik, nəfərə ${money(s.price)}`;

  // Plan: yerlərin metrlə koordinatları faizə çevrilir
  const xs = Math.max(...spots.map((s) => Math.abs(s.x))) + (pouf ? 0.6 : cinema ? 0.45 : 1.1);
  const z0 = spots[0].z - (cinema ? 0.8 : 1.3), z1 = spots.at(-1)!.z + (cinema ? 0.8 : 1.3);

  if (over)
    return (
      <div className={ui.empty}>
        <p>Bu seans artıq başlayıb. Başqa vaxt seçin.</p>
        <Link className={ui.btn} href={`/kinozio/film/${film.id}?mekan=${place.id}`}>Seanslara bax</Link>
      </div>
    );

  return (
    <div className={css.layout}>
      <div className={css.stage} ref={stage}>
        <canvas ref={canvas} role="img" aria-label={`${place.name}, zalın 3D görünüşü`} data-ready={state === "hazir" || undefined} data-seat={!!seat || undefined} />
        {state === "yuklenir" && <p role="status">3D zal hazırlanır…</p>}
        {state === "xeta" && <p role="alert">3D zal açılmadı. Yeri plandan seçə bilərsiniz.</p>}
        {state === "hazir" && !seat && <small>{pouf ? "Pufik seçin, ekrana oradan baxın" : cinema ? "Yer seçin, ekrana oradan baxın" : "Masa seçin, ekrana oradan baxın"}</small>}
        {tip && !seat && (
          <span className={css.tip} style={{ left: tip.x, top: tip.y }}>
            <b>{spotOf(tip.id).name}</b>{taken.has(tip.id) ? "Tutulub" : `${spotOf(tip.id).seats.length} nəfərlik, nəfərə ${money(spotOf(tip.id).price)}`}
          </span>
        )}
        {state === "hazir" && sitting && look && (
          <>
            <div className={css.bar}>
              <button type="button" onClick={stand}><Icon name="arrow" />Bütün zal</button>
              {film.trailer && <button type="button" aria-pressed={sound} onClick={() => { setSound(!sound); hall.current?.sound(!sound); }}>{sound ? "Səsi bağla" : "Səsi aç"}</button>}
            </div>
            <div className={css.look} aria-live="polite">
              <p><b>{sitting.name}</b>{look.text}. Məsafə: {look.far.toFixed(1).replace(".", ",")} m.</p>
              {sitting.seats.length > 1 && (
                <div role="group" aria-label="Hansı yerdən baxılsın">
                  {sitting.seats.map((_, n) => <button key={n} type="button" aria-pressed={n === seat.n} aria-label={`Yer ${n + 1}`} onClick={() => sit(sitting.id, n)}>{n + 1}</button>)}
                </div>
              )}
            </div>
          </>
        )}
      </div>

      <aside className={`${ui.panel} ${css.side}`}>
        <div className={css.what}>
          <img src={pic(film.id, "afisa")} alt="" width={600} height={900} />
          <div>
            <h1>{film.title}</h1>
            <p>{now ? `${dayName(show.day, now)}, ${dateName(show.day)}` : dateName(show.day)}, <b>{show.time}</b></p>
            <p>{place.name}</p>
          </div>
        </div>

        <div className={css.plan} data-cinema={cinema || undefined} data-pouf={pouf || undefined} role="group" aria-label={cinema ? "Zalın planı" : "Masaların planı"} style={{ aspectRatio: `${2 * xs} / ${z1 - z0 + 0.8}` }}>
          <span>Ekran</span>
          {spots.map((s) => (
            <button
              key={s.id}
              type="button"
              disabled={!ready || taken.has(s.id)}
              aria-pressed={picked.includes(s.id)}
              aria-label={`${label(s)}${taken.has(s.id) ? ", tutulub" : ""}`}
              data-seats={s.table ? s.seats.length : 1}
              style={{ left: `${((s.x + xs) / (2 * xs)) * 100}%`, top: `${((s.z - z0 + 0.8) / (z1 - z0 + 0.8)) * 100}%` }}
              onClick={() => (cinema || !picked.includes(s.id) ? pick(s.id) : sit(s.id))}
            >
              {cinema ? "" : s.id.slice(1)}
            </button>
          ))}
        </div>
        <ul className={css.key}><li>Boş</li><li>Seçdiyiniz</li><li>Tutulub</li></ul>

        {chosen.length ? (
          <ul className={css.chosen}>
            {chosen.map((s) => (
              <li key={s.id}>
                <span><b>{s.name}</b>nəfərə {money(s.price)}</span>
                <button type="button" className={ui.link} onClick={() => sit(s.id)}>Ekrana bax</button>
                <button type="button" className={css.drop} aria-label={`${s.name}: seçimi ləğv et`} onClick={() => drop(s.id)}><Icon name="close" /></button>
              </li>
            ))}
          </ul>
        ) : <p className={css.none}>{pouf ? "Zaldan və ya plandan pufik seçin." : cinema ? "Zaldan və ya plandan yer seçin." : "Zaldan və ya plandan masa seçin."}</p>}
        {full && <p className={ui.error} role="alert">Bir sifarişdə ən çox {MAX_SPOTS} yer seçmək olar.</p>}

        {!cinema && chosen[0] && (
          <div className={css.people}>
            <span>Neçə nəfərsiniz?</span>
            <div className={ui.stepper}>
              <button type="button" disabled={people <= 1} aria-label="Bir nəfər azalt" onClick={() => setPeople(people - 1)}>−</button>
              <output aria-label="Nəfər sayı">{people}</output>
              <button type="button" disabled={people >= chosen[0].seats.length} aria-label="Bir nəfər artır" onClick={() => setPeople(people + 1)}>+</button>
            </div>
          </div>
        )}
        <button type="button" className={ui.btn} disabled={!chosen.length} onClick={() => (user ? setPaying(true) : openLogin())}>
          {!chosen.length ? "Bilet al" : user ? `Bilet al, ${heads} nəfər: ${money(sum)}` : "Daxil ol və bilet al"}
        </button>
        {DEMO && <p className={css.demo}>Nümunə rejimi: tutulmuş yerlər uydurmadır, pul çıxılmır.</p>}
      </aside>

      {paying && (
        <Dialog title="Biletin ödənişi" onClose={() => setPaying(false)} wide>
          <div className={css.pay}>
            <h2>Biletin ödənişi</h2>
            <p>{film.title}, {dateName(show.day)}, {show.time}. {place.name}: {chosen.map((s) => s.name).join("; ")}. {heads} nəfər.</p>
            <CardForm sum={money(sum)} retry="Başqa kartla yenidən cəhd edin." onPaid={() => {
              const no = addTicket({ show: id, spots: picked, people: heads, sum });
              if (no) router.replace(`/kinozio/biletler?yeni=${no}`);
            }} />
          </div>
        </Dialog>
      )}
    </div>
  );
}
