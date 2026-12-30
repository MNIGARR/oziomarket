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
      <svg className={css.whole} viewBox="240 150 770 1070" aria-hidden="true">
        <defs>
          <radialGradient id="rb-glow"><stop stopColor="#ff5c8f" stopOpacity=".7" /><stop offset="1" stopColor="#ff5c8f" stopOpacity="0" /></radialGradient>
          <radialGradient id="rb-pool"><stop stopColor="#ff3d80" /><stop offset=".45" stopColor="#e0085a" stopOpacity=".95" /><stop offset=".75" stopColor="#b8004a" stopOpacity=".5" /><stop offset="1" stopColor="#8f0039" stopOpacity="0" /></radialGradient>
          <linearGradient id="rb-beam" x2="0" y2="1"><stop stopColor="#ff1f6b" stopOpacity=".85" /><stop offset="1" stopColor="#e0085a" stopOpacity=".25" /></linearGradient>
          <radialGradient id="rb-joint" cx=".4" cy=".35"><stop stopColor="#8d8d95" /><stop offset="1" stopColor="#38383d" /></radialGradient>
          <linearGradient id="rb-metal"><stop stopColor="#fff" /><stop offset=".55" stopColor="#e4e4e8" /><stop offset="1" stopColor="#a5a5ad" /></linearGradient>
        </defs>
        {/* Yerə düşən işıq: robotun havada durduğu uzaqdan da görünsün */}
        <g transform="translate(625 1172)"><g className={css.shadow}><ellipse rx="285" ry="48" fill="url(#rb-pool)" opacity=".45" /><ellipse rx="215" ry="36" fill="url(#rb-pool)" /></g></g>
        <g className={css.jump}><g className={css.float}>
          <g fill="url(#rb-beam)"><path d="M505 1070H745L800 1172Q625 1200 450 1172Z" opacity=".55" /><path d="M540 1070H710L745 1176Q625 1194 505 1176Z" /></g>
          <Arm side="sol" />
          <Arm side="sag" />
          <Part name="govde" />
          <ellipse cx="625" cy="604" rx="104" ry="15" fill="#3b3b40" />
          <g transform="translate(625 596)"><g className={css.head}><g transform="translate(-625 -596)"><Head face={act.face} /></g></g></g>
        </g></g>
      </svg>
      <svg className={css.peek} viewBox="0 0 150 215" aria-hidden="true">
        <g className={css.lean}><g transform="translate(97 92) rotate(-13)"><g className={css.head}><g transform="scale(.235) translate(-625 -390)"><Head face={act.face} /></g></g></g></g>
        <rect className={css.frame} x="141" y="4" width="16" height="207" rx="5" fill="url(#rb-metal)" stroke="#a5a5ad" />
        <g transform="translate(166 190)"><g className={css.wave}><g transform="scale(-.27 .27) translate(-922 -662)">
          <Part name="dirsek-sag" />
          <g transform="translate(1008 556)"><g className={css.hand}><g transform="translate(-1008 -556)"><Part name="el-aciq" /></g></g></g>
        </g></g></g>
        <g className={css.grip}><Grip y={18} /></g>
        <g className={`${css.grip} ${css.low}`}><Grip y={160} /></g>
      </svg>
    </div>
  );
}

/** Robotun şəklindən kəsilmiş hissələr: şəkildəki yeri, x y en hündürlük (public/robot) */
const parts = {
  "bas": [316, 162, 616, 454], "govde": [406, 598, 440, 512],
  "ciyin-sol": [308, 642, 128, 170], "dirsek-sol": [250, 758, 138, 158], "el-asagi": [258, 884, 108, 134],
  "ciyin-sag": [806, 620, 150, 140], "dirsek-sag": [888, 520, 170, 174], "el-aciq": [962, 406, 164, 170],
} as const;
function Part({ name, className }: { name: keyof typeof parts; className?: string }) {
  const [x, y, width, height] = parts[name];
  return <image className={className} href={`/robot/${name}.webp`} x={x} y={y} width={width} height={height} />;
}

/** Oynaqların şəkildəki yeri. Sol qol şəkildə aşağı sallanır, sağ qol əl edir: Robot.module.css-dəki 0° məhz bu vəziyyətdir */
const joints = {
  sol: { shoulder: [408, 712], elbow: [345, 786], wrist: [308, 892] },
  sag: { shoulder: [840, 700], elbow: [922, 662], wrist: [1008, 556] },
} as const;

/** Üç oynaqlı qol: çiyin → dirsək → bilək. Hər oynağın bucağı CSS-də ayrıca dəyişir. Gövdənin arxasında çəkilir */
function Arm({ side }: { side: "sol" | "sag" }) {
  const j = joints[side], other = side === "sol" ? "sag" : "sol";
  const from = ([x, y]: readonly [number, number]) => `translate(${x} ${y})`, back = ([x, y]: readonly [number, number]) => `translate(${-x} ${-y})`;
  const own = side === "sol" ? "el-asagi" : "el-aciq", borrowed = side === "sol" ? "el-aciq" : "el-asagi";
  const look = { "el-aciq": css.open, "el-asagi": css.relaxed };
  return (
    <g className={side === "sol" ? css.left : css.right}>
      <g transform={from(j.shoulder)}><g className={css.shoulder}>
        <circle r="30" fill="url(#rb-joint)" />
        <g transform={back(j.shoulder)}>
          <circle cx={j.elbow[0]} cy={j.elbow[1]} r="34" fill="url(#rb-joint)" />
          {side === "sol" ? <Part name="ciyin-sol" /> : <>
            <Part name="ciyin-sag" className={css.open} />
            {/* Aşağı sallananda sağ çiyin də sol çiyin kimi qapaqlıdır */}
            <g transform={`${from(j.shoulder)} rotate(-74) scale(-1 1) ${back(joints.sol.shoulder)}`}><Part name="ciyin-sol" className={css.relaxed} /></g>
          </>}
          <g transform={from(j.elbow)}><g className={css.elbow}><g transform={back(j.elbow)}>
            <circle cx={j.wrist[0]} cy={j.wrist[1]} r="26" fill="url(#rb-joint)" />
            <Part name={side === "sol" ? "dirsek-sol" : "dirsek-sag"} />
            <g transform={from(j.wrist)}><g className={css.hand}>
              <g transform={back(j.wrist)}><Part name={own} className={look[own]} /></g>
              {/* O biri qolun əli güzgüdə: açıq və sərbəst əl hər iki qolda var */}
              <g transform={`rotate(-123) scale(-1 1) ${back(joints[other].wrist)}`}><Part name={borrowed} className={look[borrowed]} /></g>
            </g></g>
          </g></g></g>
        </g>
      </g></g>
    </g>
  );
}

function Head({ face }: { face: Face }) {
  return (
    <>
      <Part name="bas" />
      <ellipse className={css.lamp} cx="625" cy="248" rx="80" ry="30" fill="url(#rb-glow)" />
      <g transform="translate(625 421) scale(4.6)"><g className={css.gaze}><g key={face} className={css.face} fill={pink}><Look face={face} /></g></g></g>
    </>
  );
}

const pink = "#ff4d83";
const line = { fill: "none", stroke: pink, strokeWidth: 3.6, strokeLinecap: "round" } as const;
const arc = (x: number) => `M${x - 9} -2a9 9 0 0 1 18 0`;

function Look({ face }: { face: Face }) {
  if (face === "baxis") return <><g className={css.blink}><ellipse cx="-22" cy="-4" rx="8" ry="11" /><ellipse cx="22" cy="-4" rx="8" ry="11" /></g><path d="M-7 17q7 6 14 0" {...line} /></>;
  if (face === "goz") return <><ellipse cx="-22" cy="-4" rx="8" ry="11" /><path d="M12-2q10-7 20 0" {...line} strokeWidth={5} /><path d="M-9 15q11 11 20-1" {...line} /></>;
  if (face === "heyret") return <><circle cx="-22" cy="-6" r="11" /><circle cx="22" cy="-6" r="11" /><circle cx="-19" cy="-9" r="4" fill="#fff" /><circle cx="25" cy="-9" r="4" fill="#fff" /><ellipse cy="19" rx="5" ry="7" /></>;
  if (face === "urek") return <>{[-22, 22].map((x) => <path key={x} transform={`translate(${x} -4)`} d="M0 11C-20-2-11-14-4-11Q-1-10 0-6 1-10 4-11C11-14 20-2 0 11Z" fill="#ff2d6c" />)}<path d="M-11 13h22a11 12 0 0 1-22 0Z" /></>;
  return <><path d={arc(-23)} {...line} /><path d={arc(23)} {...line} /><path d="M-9 10q9 9 18 0" {...line} /></>;
}

/** Çərçivəni ovuclayan yumulu əl: dörd qısa barmaq üst-üstə, oynaqları tünd */
function Grip({ y }: { y: number }) {
  return (
    <g transform={`translate(0 ${y})`}>
      {[134.5, 132.5, 133, 135.5].map((x, i) => <g key={x}><rect x={x} y={i * 7} width="32" height="7.4" rx="3.7" fill="url(#rb-metal)" stroke="#8b8b93" strokeWidth=".7" /><path d={`M${x + 11} ${i * 7 + .8}v5.8`} stroke="#4a4a50" strokeWidth="2.6" /></g>)}
    </g>
  );
}
