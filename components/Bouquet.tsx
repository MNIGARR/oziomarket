import type { CSSProperties } from "react";
import { arrange, bouquetText, type Picked } from "@/lib/bouquet";
import css from "./Bouquet.module.css";

/** Seçilmiş güllərdən yığılmış buket. Gül əlavə olunanda qalanları yerini rəvan dəyişir. */
export default function Bouquet({ picked, paper, className }: { picked: Picked; paper: string; className?: string }) {
  return (
    <div className={`${css.bouquet} ${className ?? ""}`} role="img" aria-label={bouquetText(picked) ? `Buket: ${bouquetText(picked)}` : "Boş bağlama kağızı"}>
      <img className={css.paper} src={`/hediyye/kagiz/${paper}-arxa.webp`} alt="" />
      {/* Sıra DOM-da sabitdir, dərinliyi z-index verir: yoxsa yeri dəyişən gül sıçrayır */}
      <div className={css.heads}>
        {arrange(picked).map((s, i) => ({ ...s, i })).sort((a, b) => (a.key < b.key ? -1 : 1)).map((s) => (
          <span key={s.key} data-pivot={s.pivot || undefined} style={{ left: `${s.x}%`, top: `${s.y}%`, width: `${s.w}%`, zIndex: s.i, "--turn": `${s.turn}deg` } as CSSProperties}>
            <img src={s.src} alt="" width={420} height={420} />
          </span>
        ))}
      </div>
      <img className={css.paper} src={`/hediyye/kagiz/${paper}-on.webp`} alt="" />
    </div>
  );
}
