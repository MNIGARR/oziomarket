"use client";

import { useEffect, useRef, useState } from "react";
import { LIMIT, type Postcard } from "@/lib/gifts";
import { readEvents } from "@/lib/helper";
import { MAX_NOTE, tones, type LetterAsk } from "@/lib/letter";
import Icon from "./Icon";
import css from "./Gift.module.css";
import ui from "./ui.module.css";

/** Məktubu süni intellekt yazır: mətn gəldikcə onText çağırılır və açıqcanın üstündə dərhal görünür */
export default function LetterWriter({ card, gift, onText, onBusy }: { card: Postcard; gift: string; onText: (text: string) => void; onBusy: (busy: boolean) => void }) {
  const [note, setNote] = useState("");
  const [picked, setTone] = useState("");
  const tone = picked || (card.design === "korporativ" ? "resmi" : tones[0].id);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  /** Sonuncu yazdığı məktub və ondan əvvəl qutuda olan mətn */
  const [mine, setMine] = useState<{ text: string; before: string } | null>(null);
  const run = useRef<AbortController | null>(null);
  useEffect(() => () => run.current?.abort(), []);

  const again = !!mine && card.text === mine.text;
  async function write() {
    const stop = new AbortController();
    run.current = stop;
    const before = card.text;
    let text = "", failed = "";
    setBusy(true);
    onBusy(true);
    setError("");
    const ask: LetterAsk = { design: card.design, to: card.to, tone, note, gift, last: again ? before : "" };
    try {
      const res = await fetch("/api/mektub", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(ask), signal: stop.signal });
      failed = await readEvents(res, (e) => {
        if (e.type === "error") failed = e.text;
        if (e.type === "text") onText((text += e.text).trimStart().slice(0, LIMIT.text));
      }) || failed;
    } catch {
      if (!stop.signal.aborted) failed = "Əlaqə alınmadı. İnterneti yoxlayıb yenidən cəhd edin.";
    }
    const final = text.trim().slice(0, LIMIT.text);
    if (!final && !stop.signal.aborted) failed ||= "Məktub alınmadı. Qeydi dəyişib yenidən cəhd edin.";
    // Yarımçıq məktub qalmasın: əvvəlki mətn qayıdır
    if (failed || !final || stop.signal.aborted) onText(before);
    else { onText(final); setMine({ text: final, before: again ? mine.before : before }); }
    setError(failed);
    setBusy(false);
    onBusy(false);
  }

  return (
    <div className={css.writer} role="group" aria-label="Məktubu süni intellektlə yazmaq">
      <p><Icon name="sparkle" /><b>Söz tapmırsınız? Süni intellekt yazsın.</b></p>
      <div className={ui.radios} role="radiogroup" aria-label="Məktubun üslubu">
        {tones.map((t) => <label key={t.id}><input type="radio" name="uslub" checked={tone === t.id} disabled={busy} onChange={() => setTone(t.id)} /><span>{t.name}</span></label>)}
      </div>
      <div className={ui.field}>
        <label htmlFor="qeyd">Nəyi qeyd edək? (istəyə görə)</label>
        <input
          id="qeyd" value={note} maxLength={MAX_NOTE} placeholder="Məsələn: 10 ildir dostuq, dənizi çox sevir" autoComplete="off" onChange={(e) => setNote(e.target.value)}
          onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); if (!busy) write(); } }}
        />
      </div>
      <div className={css.write}>
        {busy
          ? <button type="button" className={ui.ghost} onClick={() => run.current?.abort()}>Dayandır</button>
          : <button type="button" className={ui.btn} onClick={write}><Icon name="sparkle" />{again ? "Başqa cür yaz" : "Məktubu yaz"}</button>}
        {again && !busy && mine.before && <button type="button" className={ui.link} onClick={() => { onText(mine.before); setMine(null); }}>Əvvəlki mətni qaytar</button>}
        <p role="status">{busy ? "Məktub yazılır…" : again ? "Hazırdır. Aşağıda istədiyiniz kimi düzəldin." : ""}</p>
      </div>
      {error && <p className={ui.error} role="alert">{error}</p>}
    </div>
  );
}
