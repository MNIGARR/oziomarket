"use client";

import Link from "next/link";
import { useId, type ReactNode } from "react";
import { useStrip } from "@/lib/useStrip";
import Icon from "./Icon";

type Props = { title: string; href?: string; size?: "wide" | "small"; featured?: boolean; children: ReactNode };

/** Yana sürüşən sıra. wide: 4 kart (geniş ekranda 5), small və yazılmayanda 5. featured: rəngli zolaq */
export default function Rail({ title, href, size, featured, children }: Props) {
  const id = useId();
  const { strip, at, measure, move } = useStrip<HTMLUListElement>();

  return (
    <section className={featured ? "rail is-featured" : "rail"} aria-labelledby={id}>
      <div className="rail-head">
        <h2 id={id}>{title}</h2>
        {href && <Link href={href} aria-label={`${title}: hamısına bax`}>Hamısına bax</Link>}
        {!(at.start && at.end) && (
          <div className="rail-arrows">
            <button type="button" onClick={() => move(-1)} disabled={at.start} aria-label={`${title}: geri`}><Icon name="arrow" /></button>
            <button type="button" onClick={() => move(1)} disabled={at.end} aria-label={`${title}: irəli`}><Icon name="arrow" /></button>
          </div>
        )}
      </div>
      <ul className="rail-list" data-size={size} ref={strip} onScroll={measure}>{children}</ul>
    </section>
  );
}
