"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { DEMO, heroOf, groupName, heroes, progressOf, type Group, type Hero, type Progress } from "@/lib/heroes";
import { countOrder, resetHeroes, useCollection } from "@/lib/heroStore";
import { useNow } from "@/lib/useNow";
import ChestDialog, { ChestArt } from "./Chest";
import { Face } from "./HeroCard";
import Icon from "./Icon";
import css from "./Heroes.module.css";
import ui from "./ui.module.css";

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
  const [near] = heroes.filter(h => !mine.from[h.id]).map(hero => progressOf(hero, mine, now)).sort((a, b) => a.left - b.left);
  // Bütün qəhrəmanlar açılıb: son sandığın pəncərəsi bağlanana qədər sətir qalır
  if (!near && !opening) return null;
  return (
    <div className={css.strip}>
      <ChestArt />
      <p>
        <b>{!near ? "Bütün qəhrəmanlar sizdədir!" : near.next ? "Sirli sandıq sizi gözləyir!" : leftText(near)}</b>
        <span>{!near ? "Kolleksiyanız tamamlandı." : near.next ? "Sandığı açın, qazancınızı götürün." : "Sifariş çatdırılanda sayılır."}</span>
      </p>
      {near?.next ? <button type="button" className={ui.btn} onClick={() => setOpening(true)}>Sandığı aç</button> : <Link href="/qehremanlar" className={ui.ghost}>Qəhrəmanlara bax</Link>}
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
      {obtained ? <Face hero={h} /> : <span className={css.locked} aria-hidden="true"><Face hero={h} /><i><Icon name="lock" /></i></span>}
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
          <p>{progress.next ? "Sandıq hazırdır" : leftText(progress)}</p>
        </div>}
      </div>
    </li>
  );
}

export default function Heroes() {
  const mine = useCollection();
  const { ready, log } = mine;
  const now = useNow();
  const available = ready && heroes.some(h => progressOf(h, mine, now).next);
  const [chest, setChest] = useState<"draw" | "preview" | null>(null);
  useEffect(() => {
    if (DEMO && location.hash === "#samuray") setChest("preview");
  }, []);
  return (
    <>
      {available && <div className={css.strip}>
        <ChestArt />
        <p><b>Sirli sandıq</b><span>İçində hansı qəhrəman gizlənir?</span></p>
        <button className={ui.btn} type="button" onClick={() => setChest("draw")}>Sandığı aç</button>
      </div>}
      <ul className={css.list}>{heroes.map((h) => <HeroItem key={h.id} hero={h} replay={() => setChest("preview")} />)}</ul>
      <p className={css.more}>Yalnız çatdırılan sifarişlər sayılır. Endirim kartları səbətdə avtomatik işləyir, kuponla birlikdə də keçir. Spirtli içkilərə endirim yoxdur.</p>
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
