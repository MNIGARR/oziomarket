import css from "./PlaceDialog.module.css";

const Cloud = ({ x, y, s = 1 }: { x: number; y: number; s?: number }) => (
  <g transform={`translate(${x} ${y}) scale(${s})`}>
    <path className={css.cloud} d="M12 40a12 12 0 0 1 0-24h10a22 22 0 0 1 43-4 15 15 0 0 1 14 4h5a12 12 0 0 1 0 24z" />
  </g>
);

/** Zolaqlı mağaza çardağı: n zolaq, aşağısı dalğalı */
const Awning = ({ x, y, w, n, color }: { x: number; y: number; w: number; n: number; color: string }) => {
  const s = w / n;
  return Array.from({ length: n }, (_, i) => (
    <path key={i} d={`M${x + i * s} ${y}h${s}v24a${s / 2} ${s / 2} 0 0 1 ${-s} 0z`} fill={i % 2 ? "#fff4ee" : color} />
  ));
};

const towers = [
  { x: 236, d: "M236 290V178C236 132 262 106 274 62 290 94 304 132 304 178V290z", shade: "M274 62C290 94 304 132 304 178V290H274z" },
  { x: 362, d: "M362 290V186C362 148 386 124 396 84 412 114 428 148 428 188V290z", shade: "M396 84C412 114 428 148 428 188V290H396z" },
  { x: 294, d: "M294 290V152C294 102 326 72 338 16 356 56 374 102 374 154V290z", shade: "M338 16C356 56 374 102 374 154V290H338z" },
];

/** Ünvan pəncərəsinin altındakı Bakı mənzərəsi: Alov qüllələri, Qız qalası və iki mağaza */
export default function BakuScene() {
  return (
    <svg className={css.scene} viewBox="0 0 640 290" preserveAspectRatio="xMidYMax meet" aria-hidden="true">
      <Cloud x={34} y={44} />
      <Cloud x={176} y={4} s={0.8} />
      <Cloud x={452} y={14} s={0.9} />

      {/* Alov qüllələri */}
      {towers.map((t) => (
        <g key={t.x}>
          <path d={t.d} fill="#ff9dbb" />
          <path d={t.shade} fill="#f47aa1" />
          <clipPath id={`qulle-${t.x}`}><path d={t.d} /></clipPath>
          <path clipPath={`url(#qulle-${t.x})`} d={Array.from({ length: 18 }, (_, i) => `M${t.x} ${40 + i * 14}q40 9 80 0`).join("")} fill="none" stroke="#ffd9e4" strokeWidth="3.5" />
        </g>
      ))}

      {/* Yaşayış binası */}
      <path d="M84 122H232V290H84z" fill="#ffe6d6" />
      <path d="M78 112H238V124H78z" fill="#cc1053" />
      {[0, 1, 2, 3].flatMap((c) => [0, 1].map((r) => (
        <g key={`${c}${r}`} transform={`translate(${96 + c * 33} ${134 + r * 32})`}>
          <path d="M0 24V9a12.5 12.5 0 0 1 25 0V24z" fill="#ffc46b" />
          <path d="M12.5-3V20" stroke="#ffe6d6" strokeWidth="2.5" />
          <path d="M-2 18H27V25H-2z" fill="#f47aa1" />
        </g>
      )))}

      {/* Qız qalası */}
      <path d="M508 130h22a8 8 0 0 1 8 8V290H508z" fill="#c98a5c" />
      <path d="M446 104H514V290H446z" fill="#eebd8f" />
      <path d="M490 104H514V290H490z" fill="#dda474" />
      <path d="M446 124H514M446 138H514M446 152H514M446 166H514M446 180H514M446 194H514" stroke="#c98a5c" strokeWidth="3" />
      <path d="M442 92h12v6h10v-6h12v6h8v-6h12v6h10v-6h12v16H442z" fill="#c98a5c" />
      <path d="M470 156v-9a6 6 0 0 1 12 0v9z" fill="#6b3a2a" />

      {/* Ozio mağazası */}
      <path d="M36 204H258V290H36z" fill="#ffd3e0" />
      <path d="M50 236H142V290H50zM190 236H244V290H190z" fill="#fff4ee" />
      <path d="M50 290 96 236H120L74 290zM190 290 226 236H240L204 290z" fill="#ffe3ec" />
      <path d="M150 236H182V290H150z" fill="#8a0c3a" />
      <circle cx="175" cy="268" r="2.5" fill="#ffc46b" />
      <path d="M30 188H264V222H30z" fill="#cc1053" />
      <use href="/icons.svg#logo" x="115" y="191" width="64" height="28" fill="#fff" />
      <Awning x={30} y={222} w={234} n={13} color="#cc1053" />

      {/* Restoran */}
      <path d="M394 212H606V290H394z" fill="#ffcf9e" />
      <path d="M408 240H466V290H408zM514 240H592V290H514z" fill="#fff4ee" />
      <path d="M408 290 446 240H460L422 290zM514 290 556 240H576L534 290z" fill="#ffead9" />
      <path d="M474 240H506V290H474z" fill="#8c3d12" />
      <circle cx="499" cy="270" r="2.5" fill="#ffc46b" />
      <path d="M388 200H612V230H388z" fill="#ef6a2e" />
      <path d="M446 205H554V224H446z" fill="#ffc46b" />
      <Awning x={388} y={230} w={224} n={13} color="#ef6a2e" />

      {/* Kollar */}
      <path d="M0 290a24 24 0 0 1 46-10 16 16 0 0 1 22 10zM586 290a20 20 0 0 1 36-12 14 14 0 0 1 18 12z" fill="#5f9e6e" />

      {/* Yolda olan kuryer */}
      <path d="M266 290a18 18 0 0 1 30-14 24 24 0 0 1 44-2 20 20 0 0 1 46 16z" fill="#3f7a50" />
      <use href="/icons.svg#moped" x="284" y="206" width="88" height="88" fill="#fff" />

      <g className={css.goal}>
        <path d="M570 214C558 194 534 180 534 152a36 36 0 0 1 72 0C606 180 582 194 570 214z" fill="#cc1053" />
        <circle cx="570" cy="152" r="26" fill="#fff4ee" />
        <use href="/icons.svg#fork" x="553" y="135" width="34" height="34" fill="#cc1053" />
      </g>
    </svg>
  );
}
