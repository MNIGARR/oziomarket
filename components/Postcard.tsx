import type { CSSProperties, Ref } from "react";
import { designOf, type Design, type Postcard } from "@/lib/gifts";
import css from "./Postcard.module.css";

/** Təkrarlanan "təsadüfi" düzülüş: serverdə və brauzerdə eyni olmalıdır */
const scatter = (n: number, seed: number) => Array.from({ length: n }, (_, i) => {
  const r = (k: number) => { const s = Math.sin((i + 1) * 127.1 * k + seed * 311.7) * 43758.5453; return s - Math.floor(s); };
  return { x: Math.round(r(1) * 500), y: Math.round(r(2) * 700), s: Math.round((0.5 + r(3)) * 100) / 100, a: Math.round(r(4) * 360) };
});
const HEART = "M0 6C-9-4-20-2-20 8-20 19-8 25 0 33 8 25 20 19 20 8 20-2 9-4 0 6Z";
const STAR = "M0-12 3-3 12 0 3 3 0 12-3 3-12 0-3-3Z";
const CLOUD = "M-46 16a18 18 0 0 1 2-36 28 28 0 0 1 53-7 21 21 0 0 1 35 14 15 15 0 0 1 0 29Z";

/** Qabığın naxışı, 500×700 */
function Motif({ name }: { name: Design["motif"] }) {
  const all = () => {
    switch (name) {
      case "sar":
        return (
          <>
            {scatter(46, 3).map((p, i) => <rect key={i} x={p.x} y={p.y} width={12 * p.s} height={5 * p.s} rx="2" transform={`rotate(${p.a} ${p.x} ${p.y})`} fill={["#ffd36b", "#fff", "#8fe0ff", "#ffb3cb"][i % 4]} opacity=".75" />)}
            {[[72, 92, "#ffd36b"], [428, 84, "#8fe0ff"], [120, 40, "#fff"], [384, 30, "#ffb3cb"]].map(([x, y, c], i) => (
              <g key={i} transform={`translate(${x} ${y})`}>
                <path d="M0 52C10 90-12 120 4 168" fill="none" stroke="#fff" strokeOpacity=".6" strokeWidth="2" />
                <path d="M-6 58 0 48 6 58Z" fill={c as string} /><ellipse rx="40" ry="50" fill={c as string} /><ellipse cx="-14" cy="-18" rx="9" ry="14" fill="#fff" opacity=".55" transform="rotate(24 -14 -18)" />
              </g>
            ))}
          </>
        );
      case "urek": return scatter(26, 7).map((p, i) => <path key={i} d={HEART} transform={`translate(${p.x} ${p.y}) rotate(${(p.a % 50) - 25}) scale(${p.s * 0.8})`} fill="var(--accent)" opacity={0.16 + (i % 4) * 0.09} />);
      case "qar":
        return scatter(44, 5).map((p, i) => i % 3 ? <circle key={i} cx={p.x} cy={p.y} r={2 + p.s * 2.4} fill="#fff" opacity=".7" /> : (
          <g key={i} transform={`translate(${p.x} ${p.y}) rotate(${p.a}) scale(${p.s})`} stroke="#fff" strokeWidth="2.4" strokeLinecap="round" opacity=".6">{[0, 60, 120].map((a) => <path key={a} transform={`rotate(${a})`} d="M0-18V18M-5-14 0-9 5-14M-5 14 0 9 5 14" fill="none" />)}</g>
        ));
      case "ulduz": return scatter(34, 9).map((p, i) => <path key={i} d={STAR} transform={`translate(${p.x} ${p.y}) scale(${p.s})`} fill="var(--accent)" opacity=".8" />);
      case "bulud":
        return (
          <>
            {scatter(22, 4).map((p, i) => <path key={i} d={STAR} transform={`translate(${p.x} ${p.y}) scale(${p.s * 0.7})`} fill="#fff" opacity=".7" />)}
            {[[90, 80, 1.3], [410, 130, 1.1], [250, 40, 0.8], [60, 470, 0.9], [450, 500, 1]].map(([x, y, s]) => <path key={x} d={CLOUD} transform={`translate(${x} ${y}) scale(${s})`} fill="#fff" opacity=".85" />)}
          </>
        );
      case "semeni":
        return (
          <g transform="translate(250 700)">
            {Array.from({ length: 61 }, (_, i) => { const x = (i - 30) * 5.4, h = 122 + ((i * 37) % 40) - Math.abs(i - 30) * 0.9; return <path key={i} d={`M${x * 0.9}-46Q${x}-${h * 0.7} ${x * 1.12 + ((i * 13) % 14) - 7}-${h}`} fill="none" stroke={["#3f8f2c", "#58ab3a", "#2f7a26"][i % 3]} strokeWidth="5" strokeLinecap="round" />; })}
            <path d="M-172-56H172L150 6H-150Z" fill="#f7efe0" /><path d="M-172-56H172L164-30H-164Z" fill="var(--accent)" /><path d="M-8-26-46-52-40-22-44 2ZM8-26 46-52 40-22 44 2Z" fill="var(--accent)" /><circle cy="-26" r="11" fill="#a50d24" />
          </g>
        );
      case "naxis":
        return (
          <g fill="var(--accent)">
            {[[0, 0], [500, 0], [0, 700], [500, 700]].map(([x, y]) => <use key={`${x}${y}`} href="/icons.svg#naxis" x={x - 130} y={y - 130} width="260" height="260" opacity=".5" />)}
            <use href="/icons.svg#naxis" x="218" y="70" width="64" height="64" />
            <rect x="22" y="22" width="456" height="656" fill="none" stroke="var(--accent)" strokeWidth="1.6" opacity=".7" />
          </g>
        );
      case "cerceve": return <><rect x="24" y="24" width="452" height="652" rx="4" fill="none" stroke="var(--accent)" strokeWidth="2" /><rect x="33" y="33" width="434" height="634" rx="2" fill="none" stroke="var(--accent)" strokeOpacity=".5" /></>;
    }
  };
  return <svg className={css.motif} viewBox="0 0 500 700" preserveAspectRatio="xMidYMid slice" aria-hidden="true">{all()}</svg>;
}

const look = (d: Design) => ({ "--paper": d.paper, "--ink": d.ink, "--accent": d.accent }) as CSSProperties;

/** Açıqcanın üzü. photoRef: şəkli çərçivədə sürüşdürmək üçün (components/GiftMaker.tsx). */
export function CardFront({ card, photoRef, small }: { card: Postcard; photoRef?: Ref<HTMLImageElement>; small?: boolean }) {
  const d = designOf(card.design);
  return (
    <div className={css.card} style={look(d)} data-font={d.font} data-photo={card.photo ? "" : undefined}>
      <Motif name={d.motif} />
      {d.art.map(([src, x, y, w, turn = 0], i) => <img key={i} className={css.art} src={`/hediyye/gul/${src}.webp`} alt="" width={420} height={420} style={{ left: `${x}%`, top: `${y}%`, width: `${w}%`, rotate: `${turn}deg` }} />)}
      <div className={css.face}>
        {card.photo && <span className={css.photo}><img ref={photoRef} src={card.photo} alt="Açıqcadakı şəkil" draggable={false} style={{ objectPosition: `${card.at[0]}% ${card.at[1]}%` }} /></span>}
        <p className={css.title}>{card.title}</p>
        {!small && card.to && <p className={css.to}>{card.to}</p>}
      </div>
    </div>
  );
}

/** Açıqcanın içi: məktub */
export function CardInside({ card, hint }: { card: Postcard; hint?: string }) {
  const d = designOf(card.design);
  // Uzun məktub kiçik hərflə yazılır ki, vərəqə sığsın
  const size = card.text.length > 330 ? "az" : card.text.length > 170 ? "orta" : "cox";
  return (
    <div className={`${css.card} ${css.inside}`} style={look(d)}>
      <div className={css.letter} data-size={size}>
        <p className={css.dear}>{card.to ? `${card.to}!` : "Kimə"}</p>
        <p className={css.text} data-empty={card.text ? undefined : ""}>{card.text || hint}</p>
        <p className={css.from}><small>{d.id === "korporativ" ? "Hörmətlə," : "Sevgi ilə,"}</small>{card.from || "Kimdən"}</p>
      </div>
      {d.art[0] && <img className={css.corner} src={`/hediyye/gul/${d.art[0][0]}.webp`} alt="" />}
    </div>
  );
}
