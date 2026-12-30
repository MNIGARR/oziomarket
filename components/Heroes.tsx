"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { DEMO, heroOf, groupName, heroes, progressOf, type Group, type Hero, type Progress } from "@/lib/heroes";
import { minis, type Mini } from "@/lib/miniHeroes";
import { RARE_RATE, countOrder, resetHeroes, useCollection } from "@/lib/heroStore";
import { useNow } from "@/lib/useNow";
import ChestDialog, { ChestArt } from "./Chest";
import { Face } from "./HeroCard";
import Dialog from "./Dialog";
import Icon from "./Icon";
import css from "./Heroes.module.css";
import ui from "./ui.module.css";

function CardControls({ hero, owned }: { hero: Hero | Mini; owned: boolean }) {
  const [open, setOpen] = useState(false);
  const mini = "collection" in hero;
  return <>
    {owned ? <i className={css.check} role="img" aria-label="Qazanılıb">✓</i> :
      <i className={css.lock} role="img" aria-label="Bağlıdır"><Icon name="lock" /></i>}
    <button type="button" className={css.info} aria-label={hero.name + " haqqında məlumat"} aria-haspopup="dialog" onClick={() => setOpen(true)}>
      <svg viewBox="0 0 24 24" aria-hidden="true" fill="currentColor">
        <circle cx="12" cy="7" r="1.65" />
        <path d="M10 11h2v6m-2 0h4" fill="none" stroke="currentColor" strokeWidth="2.3" strokeLinecap="round" />
      </svg>
    </button>
    {open && <Dialog title={hero.name} onClose={() => setOpen(false)}>
      <div className={css.details}>
        <span>{mini ? hero.collection + "-ci kolleksiya" : "Nadir kart"} · {owned ? "Qazanılıb" : "Bağlıdır"}</span>
        <h2>{hero.name}</h2>
        <h3>Necə qazanılır?</h3>
        <p>{hero.how}</p>
        <p>{mini ? "Sifariş çatdırıldıqdan sonra sirli sandığı açın." :
          `Şərt tamamlandıqda sandıqdan nadir kart çıxma ehtimalı ${RARE_RATE * 100}%-dir.`}</p>
      </div>
    </Dialog>}
  </>;
}

/** Nümunə düymələri: hər qrupdan bir məkanın çatdırılmış sifarişi */
const samples: Record<Group, string> = { market: "market", restoran: "kfc", diger: "oyuncaq" };
const groups = Object.keys(samples) as Group[];

const leftText = ({ left, missing }: Progress) => (missing.length ? `Qalıb: ${missing.map((g) => groupName[g]).join(", ")}` : `${left} sifariş qalıb`);

/** Sifariş səhifələrində: hazır sandıq (elə yerindəcə açılır) və ya ən yaxın qəhrəman */
export function HeroBar() {
  const mine = useCollection();
  const now = useNow();
  const [opening, setOpening] = useState(false);
  if (!mine.ready || !now) return null;
  const available = mine.pending.length > 0;
  return (
    <div className={css.strip}>
      <ChestArt />
      <p>
        <b>{available ? "Sirli sandıq sizi gözləyir!" : "Ozio Plus qəhrəmanları"}</b>
        <span>{available ? `${mine.pending.length} sandıq hazırdır.` : "Hər çatdırılmış sifariş yeni sandıq gətirir."}</span>
      </p>
      {available ? <button type="button" className={ui.btn} onClick={() => setOpening(true)}>Sandığı aç</button> : <Link href="/qehremanlar" className={ui.ghost}>Qəhrəmanlara bax</Link>}
      {opening && <ChestDialog onClose={() => setOpening(false)} />}
    </div>
  );
}

function HeroItem({ hero: h, replay }: { hero: Hero; replay: () => void }) {
  const mine = useCollection();
  const now = useNow();
  const progress = progressOf(h, mine, now);
  const obtained = !!mine.from[h.id];
  const have = mine.cards.filter((id) => id === h.id).length;
  return (
    <li className={css.item}>
      <span className={css.rareCard} data-owned={obtained || undefined}>
        <Face hero={h} />
        <CardControls hero={h} owned={obtained} />
      </span>
      <div>
        {obtained ? (
          <>
            <h2>{h.name}</h2>
            <p className={css.gain}>{h.gain}</p>
            <dl>
              <div><dt>Harada istifadə olunur?</dt><dd>{h.where}</dd></div>
              <div><dt>Necə qazanılır?</dt><dd>{h.how}</dd></div>
            </dl>
            {have > 0 && <p className={css.have}><b>{have > 1 ? `${have} kartınız var.` : "Kart sizdədir."}</b> Səbətdə özü işləyəcək.</p>}
          </>
        ) : <h2>{h.name}</h2>}
        {obtained ? h.collectible && (
          <button type="button" className={ui.ghost} onClick={replay}>Zərbəni yenidən göstər</button>
        ) : <div className={css.foot}>
          <span className={css.meter} role="img" aria-label={`Sayılan sifariş: ${progress.done}, lazım olan: ${h.need}`}>
            {Array.from({ length: h.need }, (_, i) => <i key={i} data-on={i < progress.done || undefined} />)}
          </span>
          <p>{progress.next ? "Nadir kart şansı aktivdir" : leftText(progress)}</p>
        </div>}
      </div>
    </li>
  );
}

export default function Heroes() {
  const mine = useCollection();
  const { ready, log } = mine;
  const available = ready && mine.pending.length > 0;
  const [tab, setTab] = useState(1);
  const [onlyOwned, setOnlyOwned] = useState(false);
  const collection = minis.filter(m => m.collection === tab);
  const visible = collection.filter(m => !onlyOwned || mine.owned.includes(m.id));
  const number = tab ? collection.filter(m => mine.owned.includes(m.id)).length : heroes.filter(h => mine.from[h.id]).length;
  const [chest, setChest] = useState<"draw" | "preview" | null>(null);
  useEffect(() => {
    if (DEMO && location.hash === "#samuray") setChest("preview");
  }, []);
  return (
    <>
      {available && <div className={css.strip}>
        <ChestArt />
        <p><b>Sirli sandıq · {mine.pending.length}</b><span>İçində hansı qəhrəman gizlənir?</span></p>
        <button className={ui.btn} type="button" onClick={() => setChest("draw")}>Sandığı aç</button>
      </div>}
      <div className={css.tabs}>
        {([1, 2, 0] as const).map(n => (
          <button type="button" key={n} aria-pressed={tab === n} onClick={() => setTab(n)}>
            {n === 0 ? "Nadir kartlar" : n === 1 ? "1-ci kolleksiya" : "2-ci kolleksiya"}
          </button>
        ))}
      </div>
      <div className={css.summary}>
        <h2>{tab ? "Kiçik qəhrəmanlar" : "Böyük qəhrəmanlar"} <span>{number} / {tab ? collection.length : heroes.length}</span></h2>
        {tab !== 0 && <label><input type="checkbox" checked={onlyOwned} onChange={e => setOnlyOwned(e.target.checked)} /> Yalnız qazandıqlarım</label>}
      </div>
      {tab ? <>
        <p>Uyğun məhsulları sifariş edin. Çatdırıldıqdan sonra sandığı açıb qəhrəmanlarınızı toplayın.</p>
        <ul className={css.minis}>
          {visible.map(m => {
            const owned = mine.owned.includes(m.id);
            return <li key={m.id} data-owned={owned || undefined}>
              <div className={css.portrait} data-full={m.collection === 1 && m.id !== "superboy" || undefined}>
                <img src={`/heroes/${m.id}.webp`} alt="" width={180} height={180} loading="lazy" />
              </div>
              <div className={css.tag}><b>{m.name}</b></div>
              <CardControls hero={m} owned={owned} />
            </li>;
          })}
        </ul>
        {!visible.length && <p>Hələ bu kolleksiyadan kart qazanmamısınız.</p>}
      </> : <>
        <p>Şərti tamamladıqdan sonra hər yeni sandıqdan əlavə olaraq bir nadir kart çıxma ehtimalı {RARE_RATE * 100}%-dir. Hər böyük qəhrəman yalnız bir dəfə qazanılır.</p>
        <ul className={css.list}>{heroes.map(h => <HeroItem key={h.id} hero={h} replay={() => setChest("preview")} />)}</ul>
        <p className={css.more}>Endirim kartları səbətdə avtomatik işləyir, kuponla birlikdə də keçir. Spirtli içkilərə endirim yoxdur.</p>
      </>}
      {DEMO && ready && (
        <div className={css.demo}>
          <p><b>Nümunə rejimi.</b> Sayılan sifariş: {log.length}. Sifariş vermədən qəhrəmanları göstərə bilərsiniz.</p>
          {groups.map((g) => <button key={g} type="button" className={ui.ghost} onClick={() => countOrder([samples[g]])}>+1 {groupName[g]}</button>)}
          <button type="button" className={ui.link} onClick={resetHeroes}>Kolleksiyanı sıfırla</button>
        </div>
      )}
      {chest && <ChestDialog preview={chest === "preview" ? heroOf("samuray") : undefined} onClose={() => setChest(null)} />}
    </>
  );
}
