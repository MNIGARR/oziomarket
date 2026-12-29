"use client";

import { useMemo, useState, type CSSProperties } from "react";
import type { Box } from "@/lib/box";
import { RATIO, placeAll, ribbonAt, rimOf } from "@/lib/boxStage";
import css from "./GiftBox.module.css";

const url = (name: string) => `/hediyye/qutu/${name}.webp`;

/** Şəkil dəyişəndə yenisi yüklənib köhnənin üstündə açılır, aralıqda boşluq görünmür */
function Fade({ src, className, style }: { src: string; className?: string; style?: CSSProperties }) {
  const [shown, setShown] = useState(src);
  const [loaded, setLoaded] = useState("");
  return (
    <>
      <img className={className} style={style} src={shown} alt="" draggable={false} />
      {src !== shown && <img key={src} className={className} style={style} data-next={loaded === src || undefined} src={src} alt="" draggable={false} onLoad={() => setLoaded(src)} onAnimationEnd={() => setShown(src)} />}
    </>
  );
}

/** Qutunun canlı görünüşü: açıq qutu, içində seçilənlər, qabağında bant */
export default function BoxStage({ box, label }: { box: Box; label: string }) {
  const spots = useMemo(() => placeAll(box), [box]);
  const [left, top, width, height] = ribbonAt(box.size);
  return (
    <div className={css.stage} style={{ aspectRatio: RATIO }} role="img" aria-label={label}>
      <Fade src={url(`sehne-${box.size}-${box.paper}`)} className={css.scene} />
      <div className={css.inside} style={{ clipPath: rimOf(box.size) }}>
        {spots.map((s) => (
          <div key={s.key} className={css.spot} data-tuft={s.src.startsWith("topa") || undefined} data-flip={s.flip || undefined} style={{ left: `${s.left}%`, top: `${s.top}%`, width: `${s.width}%`, zIndex: s.z }}>
            <img src={url(s.src)} alt="" draggable={false} />
            {s.lit && <i />}
          </div>
        ))}
      </div>
      <Fade src={url(`lent-${box.size}-${box.ribbon}`)} className={css.bow} style={{ left: `${left}%`, top: `${top}%`, width: `${width}%`, height: `${height}%` }} />
    </div>
  );
}
