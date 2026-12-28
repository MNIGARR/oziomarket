"use client";

import Link from "next/link";
import { useState, type CSSProperties } from "react";
import { DAYS, DEMO, EVERY, chestOf, daysLeft, heroOf, heroes, poolOf, stateOf, usageText, type Hero, type Size } from "@/lib/heroes";
import { activateCard, addOrders, resetHeroes, useCollection } from "@/lib/heroStore";
import { useNow } from "@/lib/useNow";
import ChestDialog, { ChestArt } from "./Chest";
import Dialog from "./Dialog";
import { Face } from "./HeroCard";
import css from "./Heroes.module.css";
import ui from "./ui.module.css";

const chestName = { small: "Sandıq", big: "Böyük sandıq" };
const groups: { size: Size; title: string; text: string }[] = [
  { size: "small", title: "Qəhrəmanlar", text: `Hər ${EVERY.small} çatdırılan sifarişə bir sandıq. Kart ${DAYS.small} gün işləyir.` },
  { size: "big", title: "Böyük qəhrəmanlar", text: `Hər ${EVERY.big} çatdırılan sifarişə bir böyük sandıq. Kart ${DAYS.big} gün işləyir.` },
];
const stateName = { locked: "bağlıdır", ready: "aktivləşdirmək olar", active: "aktivdir", used: "müddəti bitib" };

/** small: hər sifarişə bir xana, big: bütöv zolaq */
function Steps({ size, done }: { size: Size; done: number }) {
  return (
    <span className={css.meter} role="img" aria-label={`${EVERY[size]} sifarişdən ${done}`}>
      {size === "small"
        ? Array.from({ length: EVERY.small }, (_, i) => <i key={i} data-on={i < done || undefined} />)
        : <i data-bar="" style={{ "--part": `${(done / EVERY.big) * 100}%` } as CSSProperties} />}
    </span>
  );
}

/** empty: sandıqdan çıxa bilən kart qalmayıb */
function useChest(size: Size) {
  const mine = useCollection();
  const now = useNow();
  return { ...chestOf(size, mine), empty: !poolOf(size, mine, now).length };
}

/** Sifariş səhifələrində: növbəti sandığa nə qədər qalıb */
export function ChestBar() {
  const small = useChest("small");
  const big = useChest("big");
  const bigReady = big.ready > 0 && !big.empty;
  const ready = bigReady || (small.ready > 0 && !small.empty);
  return (
    <div className={css.strip}>
      <ChestArt size={bigReady ? "big" : "small"} />
      <p><b>{ready ? "Sandığınız hazırdır!" : `Sandığa ${small.left} sifariş qalıb`}</b><span>{ready ? "Açın, qəhrəman kartınızı götürün." : "Sifariş çatdırılanda sayılır."}</span></p>
      <Link href="/qehremanlar" className={ready ? ui.btn : ui.ghost}>{ready ? "Sandığı aç" : "Qəhrəmanlara bax"}</Link>
    </div>
  );
}

function ChestPanel({ size, onOpen }: { size: Size; onOpen: () => void }) {
  const { ready, done, left, empty } = useChest(size);
  return (
    <section className={css.box} data-ready={(ready > 0 && !empty) || undefined}>
      <ChestArt size={size} />
      <div>
        <h2>{chestName[size]}{ready > 1 && ` × ${ready}`}</h2>
        <p>{ready ? (empty ? "Bütün kartlar sizdədir. Birinin müddəti bitəndən sonra sandığı aça bilərsiniz." : "Hazırdır, içində bir qəhrəman var.") : `${left} sifariş qalıb.`}</p>
        <Steps size={size} done={done} />
        <button type="button" className={ui.btn} disabled={!ready || empty} onClick={onOpen}>Sandığı aç</button>
      </div>
    </section>
  );
}

function HeroDialog({ hero: h, onClose }: { hero: Hero; onClose: () => void }) {
  const { cards } = useCollection();
  const now = useNow();
  const card = cards.find((c) => c.id === h.id);
  const state = stateOf(card, now);
  return (
    <Dialog title={h.name} onClose={onClose}>
      <div className={css.detail}>
        <Face hero={h} state={state} />
        <h2>{h.name}</h2>
        <p>{usageText(h)}</p>
        {state === "locked" && <p className={css.note}>Kart hələ sizdə deyil. {h.size === "big" ? "Böyük sandıqdan" : "Sandıqdan"} çıxa bilər.</p>}
        {state === "ready" && (
          <>
            <button type="button" className={ui.btn} onClick={() => activateCard(h.id)}>Aktivləşdir</button>
            <small>{DAYS[h.size]} günlük müddət düyməyə basan kimi başlayır.</small>
          </>
        )}
        {state === "active" && <p className={css.note} role="status"><b>Aktivdir, {daysLeft(card!, now)} gün qalıb.</b> Endirim səbətdə özü hesablanır.</p>}
        {state === "used" && <p className={css.note}>Müddəti bitib. Bütün kartları yığandan sonra yenidən çıxa bilər.</p>}
      </div>
    </Dialog>
  );
}

export default function Heroes() {
  const { ready, cards, orders } = useCollection();
  const now = useNow();
  const [chest, setChest] = useState<Size | null>(null);
  const [shown, setShown] = useState<Hero | null>(null);
  const cardOf = (h: Hero) => cards.find((c) => c.id === h.id);
  const active = cards.filter((c) => stateOf(c, now) === "active");

  return (
    <>
      {ready && (
        <>
          <div className={css.boxes}>
            <ChestPanel size="small" onOpen={() => setChest("small")} />
            <ChestPanel size="big" onOpen={() => setChest("big")} />
          </div>
          {DEMO && (
            <div className={css.demo}>
              <p><b>Nümunə rejimi.</b> Sayılan sifariş: {orders}. Sifariş vermədən sandıqları göstərə bilərsiniz.</p>
              <button type="button" className={ui.ghost} onClick={() => addOrders(5)}>5 sifariş əlavə et</button>
              <button type="button" className={ui.link} onClick={resetHeroes}>Kolleksiyanı sıfırla</button>
            </div>
          )}
          {active.length > 0 && (
            <section className={css.group}>
              <div className={css.title}><h2>Aktiv güclər</h2></div>
              <ul className={css.active}>
                {active.map((c) => {
                  const h = heroOf(c.id)!;
                  return (
                    <li key={c.id}>
                      <img src={`/heroes/${h.id}.webp`} alt="" />
                      <p><b>{h.name}</b>{usageText(h)}<span>{daysLeft(c, now)} gün qalıb</span></p>
                    </li>
                  );
                })}
              </ul>
            </section>
          )}
        </>
      )}

      {groups.map((g) => {
        const all = heroes.filter((h) => h.size === g.size);
        return (
          <section key={g.size} className={css.group}>
            <div className={css.title}>
              <h2>{g.title}</h2>
              <p className={css.count}><b>{all.filter(cardOf).length}</b> / {all.length} yığılıb</p>
            </div>
            <p className={css.lead}>{g.text}</p>
            <ul className={css.grid} data-size={g.size}>
              {all.map((h) => {
                const card = cardOf(h);
                const state = stateOf(card, now);
                return (
                  <li key={h.id}>
                    <button type="button" onClick={() => setShown(h)} aria-label={`${h.name}, ${h.what}, ${stateName[state]}`}>
                      <Face hero={h} state={state} />
                      <span className={css.what}>{h.what}</span>
                      {state !== "locked" && (
                        <span className={css.state} data-state={state}>
                          {state === "active" ? `Aktiv, ${daysLeft(card!, now)} gün` : state === "ready" ? "Aktivləşdir" : "Müddəti bitib"}
                        </span>
                      )}
                    </button>
                  </li>
                );
              })}
            </ul>
          </section>
        );
      })}

      <p className={css.more}>Bir məhsula bir kartın endirimi düşür: ən böyüyü. Kupon da işləyir. Spirtli içkilərə endirim yoxdur.</p>

      {chest && <ChestDialog size={chest} onClose={() => setChest(null)} />}
      {shown && <HeroDialog hero={shown} onClose={() => setShown(null)} />}
    </>
  );
}
