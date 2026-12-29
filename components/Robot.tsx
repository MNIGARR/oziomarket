"use client";

import { useEffect, useState, type Ref } from "react";
import css from "./Robot.module.css";

type Face = "sevinc" | "baxis" | "goz" | "heyret" | "urek";
type Move = "dur" | "salam" | "bax" | "tullan" | "eyil" | "reqs" | "gizlen";
type Act = { face: Face; move: Move; ms: number; say?: string };

const rest: Act = { face: "sevinc", move: "dur", ms: 2600 };
/** Səhifənin yuxarısında: sağ aşağıda bütöv dayanır */
const standing: Act[] = [
  { face: "baxis", move: "bax", ms: 3600 },
  { face: "sevinc", move: "tullan", ms: 2000 },
  rest,
  { face: "goz", move: "eyil", ms: 2400 },
  { face: "baxis", move: "dur", ms: 3000 },
  { face: "sevinc", move: "salam", ms: 3200 },
  { face: "heyret", move: "tullan", ms: 2000 },
  { face: "urek", move: "reqs", ms: 3200 },
  rest,
];
/** Aşağı sürüşdürəndə: ekranın sağ kənarından, pəncərədən baxan kimi boylanır */
const peeking: Act[] = [
  { face: "baxis", move: "bax", ms: 3600 },
  { face: "sevinc", move: "salam", ms: 3400, say: "Salam!" },
  { face: "baxis", move: "dur", ms: 4200 },
  { face: "goz", move: "eyil", ms: 2600 },
  { face: "heyret", move: "gizlen", ms: 3000 },
  { face: "sevinc", move: "dur", ms: 4000 },
];
const hello: Act = { face: "sevinc", move: "salam", ms: 5200, say: "Salam! Nə axtarırsınız?" };
/** Söhbət bağlananda və ya səhifə dəyişəndə təzədən salamlaşmasın */
let greeted = false;

/** Köməkçini açan robot: görünən yazısı yoxdur, düymə onun üstündəki şəffaf sahədir */
export default function Robot({ ref, onOpen }: { ref: Ref<HTMLButtonElement>; onOpen: () => void }) {
  const [place, setPlace] = useState<"yuxari" | "kenar" | null>(null);
  const [act, setAct] = useState(rest);

  // Giriş animasiyası bitəndən sonra görünür, sonra yerini sürüşdürməyə görə seçir
  useEffect(() => {
    const follow = () => {
      if (document.documentElement.dataset.intro) return;
      setPlace((was) => (scrollY > (was === "kenar" ? 60 : 160) ? "kenar" : "yuxari"));
    };
    const intro = new MutationObserver(follow);
    intro.observe(document.documentElement, { attributeFilter: ["data-intro"] });
    addEventListener("scroll", follow, { passive: true });
    const first = requestAnimationFrame(follow);
    return () => { intro.disconnect(); removeEventListener("scroll", follow); cancelAnimationFrame(first); };
  }, []);

  useEffect(() => {
    if (!place || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const list = place === "kenar" ? peeking : standing;
    let i = 0;
    let timer = 0;
    const play = (next: Act) => { setAct(next); timer = window.setTimeout(() => play(list[i++ % list.length]), next.ms); };
    // Əvvəl yerinə çatır. İlk salam açıq pəncərənin (məsələn, ünvan) arxasında itməsin: bağlanmasını gözləyir
    const start = () => {
      const greet = place === "yuxari" && !greeted;
      if (greet && document.querySelector("dialog[open]")) { timer = window.setTimeout(start, 500); return; }
      greeted = true;
      play(greet ? hello : { ...rest, ms: 1200 });
    };
    timer = window.setTimeout(start, 600);
    return () => { clearTimeout(timer); setAct(rest); };
  }, [place]);

  return (
    <div className={css.stage} data-place={place ?? undefined} data-move={act.move}>
      <button ref={ref} type="button" className={css.hit} aria-label="Köməkçi" aria-haspopup="dialog" onClick={onOpen} />
      {act.say && <p key={act.say} className={css.say} aria-hidden="true">{act.say}</p>}
      <svg className={css.whole} viewBox="0 0 236 256" aria-hidden="true">
        <defs>
          <linearGradient id="rb-metal" x1=".2" y1="0" x2=".7" y2="1"><stop stopColor="#fff" /><stop offset=".5" stopColor="#e9edf3" /><stop offset="1" stopColor="#a9b3c3" /></linearGradient>
          <linearGradient id="rb-glass" x1=".2" y1="0" x2=".7" y2="1"><stop stopColor="#1d3767" /><stop offset=".55" stopColor="#081330" /><stop offset="1" stopColor="#040a1c" /></linearGradient>
          <radialGradient id="rb-glow"><stop stopColor="#3fd8ff" stopOpacity=".75" /><stop offset="1" stopColor="#3fd8ff" stopOpacity="0" /></radialGradient>
        </defs>
        <ellipse className={css.shadow} cx="124" cy="246" rx="44" ry="9" fill="url(#rb-glow)" />
        <g className={css.jump}><g className={css.float}>
          <g transform="translate(168 152)"><g className={css.right}><Arm /></g></g>
          <rect x="112" y="126" width="24" height="16" rx="5" fill="#46536a" />
          <path d="M86 143q38-11 76 0c18 26 16 45 3 64-9 14-24 21-41 21s-32-7-41-21c-13-19-15-38 3-64Z" fill="url(#rb-metal)" stroke="#97a3b5" />
          <path d="M92 218q32 14 64 0-12 10-32 10t-32-10Z" fill="#34d3ff" />
          <Neon d="M74 180h20c13 0 9 18 22 18h16c13 0 9-18 22-18h20" />
          <circle cx="124" cy="163" r="10" fill="#fff" stroke="#34d3ff" strokeWidth="3" />
          <circle cx="124" cy="163" r="5" fill="#c5eefb" />
          <g transform="translate(124 82)"><g className={css.head}><Head face={act.face} /></g></g>
          <g transform="translate(80 152)"><g className={css.left}><Arm /></g></g>
        </g></g>
        <g className={css.orb}>
          <circle cx="216" cy="112" r="20" fill="url(#rb-glow)" />
          <circle cx="216" cy="112" r="14" fill="#a5bccd" stroke="#34d3ff" strokeWidth="2" />
          <path d="M207 110q3.5-5 7 0M218 110q3.5-5 7 0M209 116q7 7 14 0" fill="none" stroke="#eaffff" strokeWidth="2.4" strokeLinecap="round" />
        </g>
      </svg>
      <svg className={css.peek} viewBox="0 0 150 215" aria-hidden="true">
        <g className={css.lean}><g transform="translate(97 92) rotate(-13)"><g className={css.head}><Head face={act.face} /></g></g></g>
        <rect className={css.frame} x="141" y="4" width="16" height="207" rx="5" fill="url(#rb-metal)" stroke="#97a3b5" />
        <g transform="translate(168 176)"><g className={css.wave}><Arm /></g></g>
        <g className={css.grip}><Grip y={18} /></g>
        <g className={`${css.grip} ${css.low}`}><Grip y={160} /></g>
      </svg>
    </div>
  );
}

/** Parıltı: süzgəc əvəzinə enli yarımşəffaf xətt, telefonda da yüngüldür */
function Neon({ d }: { d: string }) {
  return <g fill="none" stroke="#34d3ff" strokeLinecap="round"><path d={d} strokeWidth="8" strokeOpacity=".25" /><path d={d} strokeWidth="3" /></g>;
}

/** Mərkəzi (0, 0) nöqtəsidir */
function Head({ face }: { face: Face }) {
  return (
    <>
      <path d="M8-48Q11-62 20-69" fill="none" stroke="#8793a6" strokeWidth="4" strokeLinecap="round" />
      <circle className={css.lamp} cx="21" cy="-71" r="13" fill="url(#rb-glow)" />
      <circle cx="21" cy="-71" r="6" fill="#8debff" />
      {[-66, 66].map((x) => <g key={x}><rect x={x - 9} y="-20" width="18" height="40" rx="9" fill="url(#rb-metal)" stroke="#97a3b5" /><path d={`M${x * 1.07}-9V9`} stroke="#34d3ff" strokeWidth="3" strokeLinecap="round" /></g>)}
      <rect x="-65" y="-51" width="130" height="104" rx="50" fill="url(#rb-metal)" stroke="#97a3b5" />
      <path d="M-44-32Q-32-45-12-46" fill="none" stroke="#fff" strokeWidth="5" strokeLinecap="round" />
      <rect x="-52" y="-34" width="104" height="72" rx="33" fill="url(#rb-glass)" stroke="#34d3ff" strokeOpacity=".3" strokeWidth="9" />
      <rect x="-52" y="-34" width="104" height="72" rx="33" fill="none" stroke="#5fe0ff" strokeWidth="3" />
      <path d="M-40-10Q-36-27-16-28H8Q-26-22-40-10Z" fill="#fff" opacity=".13" />
      <g className={css.gaze}><g key={face} className={css.face} fill="#7feaff"><Look face={face} /></g></g>
    </>
  );
}

const arc = (x: number) => `M${x - 11} 3a11 12 0 0 1 22 0q-11-7-22 0Z`;
const line = { fill: "none", stroke: "#7feaff", strokeWidth: 4, strokeLinecap: "round" } as const;

function Look({ face }: { face: Face }) {
  if (face === "baxis") return <><g className={css.blink}><ellipse cx="-22" cy="-4" rx="8" ry="11" /><ellipse cx="22" cy="-4" rx="8" ry="11" /></g><path d="M-7 17q7 6 14 0" {...line} /></>;
  if (face === "goz") return <><ellipse cx="-22" cy="-4" rx="8" ry="11" /><path d="M12-2q10-7 20 0" {...line} strokeWidth={5} /><path d="M-9 15q11 11 20-1" {...line} /></>;
  if (face === "heyret") return <><circle cx="-22" cy="-6" r="11" /><circle cx="22" cy="-6" r="11" /><circle cx="-19" cy="-9" r="4" fill="#fff" /><circle cx="25" cy="-9" r="4" fill="#fff" /><ellipse cy="19" rx="5" ry="7" /></>;
  if (face === "urek") return <>{[-22, 22].map((x) => <path key={x} transform={`translate(${x} -4)`} d="M0 11C-20-2-11-14-4-11Q-1-10 0-6 1-10 4-11C11-14 20-2 0 11Z" fill="#ff7fb0" />)}<path d="M-11 13h22a11 12 0 0 1-22 0Z" /></>;
  return <><path d={arc(-22)} /><path d={arc(22)} /><path d="M-10 14q10 10 20 0" {...line} /></>;
}

/** Çiyindən aşağı sallanır; fırlanma nöqtəsi (0, 0) çiyindir */
function Arm() {
  return (
    <g stroke="#97a3b5">
      <g fill="#66748a" stroke="#46536a">
        <rect x="-11" y="52" width="6.5" height="19" rx="3.2" /><rect x="-3.2" y="54" width="6.5" height="20" rx="3.2" /><rect x="4.6" y="52" width="6.5" height="19" rx="3.2" />
        <rect x="8" y="46" width="6.5" height="15" rx="3.2" transform="rotate(-38 11 48)" />
      </g>
      <rect x="-10" y="42" width="20" height="17" rx="8" fill="#8b98ab" />
      <rect x="-12" y="-11" width="24" height="56" rx="12" fill="url(#rb-metal)" />
      <path d="M-11 33H11" stroke="#34d3ff" strokeWidth="3.5" />
    </g>
  );
}

/** Çərçivəni ovuclayan yumulu əl: dörd qısa barmaq üst-üstə */
function Grip({ y }: { y: number }) {
  return (
    <g transform={`translate(0 ${y})`} fill="#75839a" stroke="#46536a">
      {[134.5, 132.5, 133, 135.5].map((x, i) => <g key={x}><rect x={x} y={i * 7} width="32" height="7.4" rx="3.7" /><path d={`M${x + 4} ${i * 7 + 2.2}h6`} stroke="#c3ccd9" strokeWidth="1.6" strokeLinecap="round" /></g>)}
    </g>
  );
}
