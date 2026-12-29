"use client";

import Link from "next/link";
import { useState } from "react";
import { DEMO, groupName, heroes, progressOf, type Group, type Hero, type Progress } from "@/lib/heroes";
import { countOrder, resetHeroes, useCollection } from "@/lib/heroStore";
import { useNow } from "@/lib/useNow";
import ChestDialog, { ChestArt } from "./Chest";
import { Face } from "./HeroCard";
import css from "./Heroes.module.css";
import ui from "./ui.module.css";

/** Nümunə düymələri: hər qrupdan bir məkanın çatdırılmış sifarişi */
const samples: Record<Group, string> = { market: "market", restoran: "kfc", diger: "oyuncaq" };
const groups = Object.keys(samples) as Group[];

const leftText = ({ left, missing }: Progress) => (missing.length ? `Qalıb: ${missing.map((g) => groupName[g]).join(", ")}` : `${left} sifariş qalıb`);

/** Sifariş səhifələrində: hazır sandıq və ya ən yaxın qəhrəman */
export function HeroBar() {
  const mine = useCollection();
  const now = useNow();
  if (!mine.ready || !now) return null;
  const [near] = heroes.map((hero) => ({ hero, ...progressOf(hero, mine, now) })).sort((a, b) => a.left - b.left);
  return (
    <div className={css.strip}>
      {near.next ? <ChestArt /> : <img src={`/heroes/${near.hero.id}.webp`} alt="" width={406} height={496} />}
      <p>
        <b>{near.next ? `${near.hero.name} sizi gözləyir!` : `${near.hero.name}. ${leftText(near)}`}</b>
        <span>{near.next ? "Sandığı açın, qazancınızı götürün." : `${near.hero.gain}. Sifariş çatdırılanda sayılır.`}</span>
      </p>
      <Link href="/qehremanlar" className={near.next ? ui.btn : ui.ghost}>{near.next ? "Sandığı aç" : "Qəhrəmanlara bax"}</Link>
    </div>
  );
}

function HeroItem({ hero: h, onOpen }: { hero: Hero; onOpen: () => void }) {
  const mine = useCollection();
  const now = useNow();
  const progress = progressOf(h, mine, now);
  const have = mine.cards.filter((id) => id === h.id).length;
  return (
    <li className={css.item} data-ready={!!progress.next || undefined}>
      <Face hero={h} />
      <div>
        <h2>{h.name}</h2>
        <p className={css.gain}>{h.gain}</p>
        <dl>
          <div><dt>Harada istifadə olunur?</dt><dd>{h.where}</dd></div>
          <div><dt>Necə qazanılır?</dt><dd>{h.how}</dd></div>
        </dl>
        {have > 0 && <p className={css.have}><b>{have > 1 ? `${have} kartınız var.` : "Kart sizdədir."}</b> Səbətdə özü işləyəcək.</p>}
        <div className={css.foot}>
          <span className={css.meter} role="img" aria-label={`Sayılan sifariş: ${progress.done}, lazım olan: ${h.need}`}>
            {Array.from({ length: h.need }, (_, i) => <i key={i} data-on={i < progress.done || undefined} />)}
          </span>
          {progress.next ? <button type="button" className={ui.btn} onClick={onOpen} aria-label={`${h.name}: sandığı aç`}>Sandığı aç</button> : <p>{have > 0 && "Növbəti karta "}{leftText(progress)}</p>}
        </div>
      </div>
    </li>
  );
}

export default function Heroes() {
  const { ready, log } = useCollection();
  const [chest, setChest] = useState<Hero | null>(null);
  return (
    <>
      <ul className={css.list}>{heroes.map((h) => <HeroItem key={h.id} hero={h} onOpen={() => setChest(h)} />)}</ul>
      <p className={css.more}>Yalnız çatdırılan sifarişlər sayılır. Hər kart bir sifarişdə, səbətdə özü işləyir, kuponla birlikdə də keçir. Spirtli içkilərə endirim yoxdur.</p>
      {DEMO && ready && (
        <div className={css.demo}>
          <p><b>Nümunə rejimi.</b> Sayılan sifariş: {log.length}. Sifariş vermədən qəhrəmanları göstərə bilərsiniz.</p>
          {groups.map((g) => <button key={g} type="button" className={ui.ghost} onClick={() => countOrder([samples[g]])}>+1 {groupName[g]}</button>)}
          <button type="button" className={ui.link} onClick={resetHeroes}>Kolleksiyanı sıfırla</button>
        </div>
      )}
      {chest && <ChestDialog hero={chest} onClose={() => setChest(null)} />}
    </>
  );
}
