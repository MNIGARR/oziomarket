"use client";

import Link from "next/link";
import { useId, type ReactNode } from "react";
import { useStrip } from "@/lib/useStrip";
import RailArrows from "./RailArrows";

type Props = { title: string; href?: string; size?: "wide" | "small"; featured?: boolean; children: ReactNode };

/** Yana sürüşən sıra. Kart sayı ekranın eninə görədir (discovery.css, --n), wide dar ekranda bir kart az göstərir. featured: rəngli zolaq */
export default function Rail({ title, href, size, featured, children }: Props) {
  const id = useId();
  const { strip, at, measure, move } = useStrip<HTMLUListElement>();

  return (
    <section className={featured ? "rail is-featured" : "rail"} aria-labelledby={id}>
      <div className="rail-head">
        <h2 id={id}>{title}</h2>
        {href && <Link href={href} aria-label={`${title}: hamısına bax`}>Hamısına bax</Link>}
        <RailArrows title={title} at={at} move={move} />
      </div>
      <ul className="rail-list" data-size={size} ref={strip} onScroll={measure}>{children}</ul>
    </section>
  );
}
