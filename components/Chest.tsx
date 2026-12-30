"use client";

import { type CSSProperties, useId, useState, useRef } from "react";
import type { Mini } from "@/lib/miniHeroes";
import type { Hero } from "@/lib/heroes";
import { openChest } from "@/lib/heroStore";
import { Back, Face } from "./HeroCard";
import Dialog from "./Dialog";
import css from "./Heroes.module.css";
import ui from "./ui.module.css";

/** Sandıq üç qatdır: açılanda bağlı qapaq yatır, arxasından içi görünən qapaq qalxır. */
export function ChestArt() {
  const key = useId();
  const id = (name: string) => `${name}-${key}`;
  return (
    <span className={css.art} aria-hidden="true">
      <svg className={css.inside} viewBox="0 0 320 260">
        <path d="M44 128 V72 Q44 28 92 28 H228 Q276 28 276 72 V128 Z" fill="var(--c-deep)" stroke="var(--c-metal)" strokeWidth="7" />
        <path d="M62 128 V78 Q62 46 96 46 H224 Q258 46 258 78 V128 Z" fill="var(--c-glow)" opacity=".5" />
      </svg>
      <span className={css.glow} />
      <svg className={css.body} viewBox="0 0 320 260">
        <defs>
          <linearGradient id={id("body")} x2="0" y2="1"><stop stopColor="var(--c-main)" /><stop offset="1" stopColor="var(--c-deep)" /></linearGradient>
          <linearGradient id={id("metal")} x2="0" y2="1"><stop stopColor="#fff" /><stop offset=".45" stopColor="var(--c-metal)" /><stop offset="1" stopColor="var(--c-metal-deep)" /></linearGradient>
        </defs>
        <ellipse cx="160" cy="244" rx="136" ry="12" fill="#000" opacity=".35" />
        <path d="M36 124 H284 L276 226 Q275 238 263 238 H57 Q45 238 44 226 Z" fill={`url(#${id("body")})`} />
        <path d="M42 174 H278" stroke="#000" strokeOpacity=".28" strokeWidth="4" />
        <path d="M34 122 H286 V140 H34 Z M62 140 H88 L91 238 H67 Z M258 140 H232 L229 238 H253 Z" fill={`url(#${id("metal")})`} />
        <path d="M44 212 L46 226 Q47 238 58 238 H80 L44 206 Z M276 212 L274 226 Q273 238 262 238 H240 L276 206 Z" fill="var(--c-metal-deep)" />
        <g fill="#fff" opacity=".8"><circle cx="76" cy="156" r="3" /><circle cx="78" cy="222" r="3" /><circle cx="244" cy="156" r="3" /><circle cx="242" cy="222" r="3" /></g>
      </svg>
      <svg className={css.lid} viewBox="0 0 320 260">
        <path d="M34 126 V88 Q34 34 92 34 H228 Q286 34 286 88 V126 Z" fill={`url(#${id("body")})`} />
        <path d="M50 78 Q56 48 96 48 H224 Q264 48 270 78" fill="none" stroke="#fff" strokeOpacity=".3" strokeWidth="5" strokeLinecap="round" />
        <path d="M62 126 V72 Q64 44 88 35 V126 Z M232 126 V35 Q256 44 258 72 V126 Z" fill={`url(#${id("metal")})`} />
        <path d="M30 108 H290 V128 H30 Z" fill={`url(#${id("metal")})`} />
        <path d="M130 96 H190 V140 L160 164 L130 140 Z" fill={`url(#${id("metal")})`} />
        <circle cx="160" cy="124" r="17" fill="var(--c-main)" />
        <circle cx="160" cy="124" r="9" fill="none" stroke="#fff" strokeWidth="4" />
        <path d="M161 123 L173 111" stroke="#fff" strokeWidth="4" strokeLinecap="round" />
      </svg>
    </span>
  );
}

const still = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

/** Sandığa toxunulur, titrəyib açılır, kart içindən qalxıb fırlanır və üzü ilə dayanır. */
export default function ChestDialog({ preview, onClose }: { preview?: Hero; onClose: () => void }) {
  const [draw, setDraw] = useState<{ reward: Hero | Mini; extra: Mini[]; duplicate: boolean }>();
  const hero = draw?.reward;
  const opened = useRef(false);
  const [play, setPlay] = useState(0);
  const [landed, setLanded] = useState(false);
  const open = () => {
    if (opened.current) return;
    opened.current = true;
    const reward = preview ? { reward: preview, extra: [], duplicate: false } : openChest();
    if (!reward) return onClose();
    setDraw(reward);
    if (still()) setLanded(true);
  };
  return (
    <Dialog title="Sirli sandıq" onClose={onClose}>
      <div className={css.stage} data-hero={landed ? hero?.id : undefined} data-open={hero ? "" : undefined}>
        <i className={css.rays} />
        {hero && !still() && (
          <div className={css.burst} aria-hidden="true">
            <i className={css.wave} />
            <i className={css.beam} />
            {Array.from({ length: 36 }, (_, i) => (
              <i key={i} className={css.spark} style={{
                "--angle": `${i * 137.5}deg`,
                "--reach": `${115 + (i * 41) % 170}px`,
                "--delay": `${i < 18 ? .8 : 2.44 + (i % 5) * .045}s`,
                "--origin": i < 18 ? "58%" : "31%",
              } as CSSProperties} />
            ))}
          </div>
        )}
        <button type="button" className={css.chest} onClick={open} disabled={!!hero} aria-label="Sandığı aç"><ChestArt /></button>
        {hero && (
          <div className={css.rise} key={play}>
            <div className={css.spin} aria-hidden={!landed} onAnimationEnd={(e) => { if (e.target === e.currentTarget) setLanded(true); }}>
              <Back />
              <Face hero={hero} />
            </div>
            {hero.id === "samuray" && <svg className={css.slash} aria-hidden="true" viewBox="0 0 200 300">
              <path d="M-29 38 Q35 160 239 222 Q45 174 -29 38" fill="white" />
              <path d="M-23 72 Q50 174 210 221" fill="none" stroke="#ffd477" strokeWidth="1.4" />
            </svg>}
          </div>
        )}
        {!hero && <p className={css.tap}>Sandığa toxunun</p>}
        <div className={css.won} role="status">
          {landed && hero && draw && (
            <>
              <h2>{hero.name}{!preview && !draw.duplicate && " sizindir!"}</h2>
              {"collection" in hero ? (
                <p>{hero.gain}. {draw.duplicate ? "Kart sizdə var, endirimi yenidən işləyir." : `${hero.collection}-ci kolleksiyaya əlavə olundu.`}</p>
              ) : <>
              <p>{hero.gain}. {preview ? "" : hero.collectible ? "Kartı səbətdə istifadə edə bilərsiniz." : hero.bonus ? "Bonus artıq hesabınızdadır." : "Kartı ödəniş zamanı istifadə edə bilərsiniz."}</p>
              </>}
              {draw.extra.length > 0 && <p className={css.extras}>Həmçinin qazandınız: {draw.extra.map(m => m.name).join(", ")}</p>}
              {!("collection" in hero) && hero.collectible && !still() && <button className={css.again} type="button" onClick={() => {
                setLanded(false);
                setPlay(n => n + 1);
              }}>↻ Yenidən göstər</button>}
              <button type="button" className={ui.btn} autoFocus onClick={onClose}>Əla!</button>
            </>
          )}
        </div>
      </div>
    </Dialog>
  );
}
