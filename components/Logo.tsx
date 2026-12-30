"use client";

import Link from "next/link";
import { useEffect, useRef } from "react";
import { calm } from "@/lib/fx";
import { rideLogo } from "@/lib/logoRide";
import { BODY, DIAL, FRONT, HELMET, LOGO, REAR, ROAD } from "@/lib/logoShape";

/** Təkərin fırlandığını göstərən üç qövs, uzunluqları fərqlidir (çevrənin 1/360-ı ilə) */
const arcs = "77 43 52 68 29 91";

/** Başlıqdakı loqo. Basanda motor kimi gedib qayıdır (lib/logoRide.ts). */
export default function Logo() {
  const ref = useRef<SVGSVGElement>(null);
  const stop = useRef<(() => void) | null>(null);
  useEffect(() => () => stop.current?.(), []);

  const ride = () => {
    if (stop.current || !ref.current || calm()) return;
    stop.current = rideLogo(ref.current, () => (stop.current = null));
  };

  return (
    <Link className="logo" href="/" aria-label="ozio – ana səhifə" onClick={ride}>
      <svg ref={ref} viewBox={`${LOGO.x} ${LOGO.y} ${LOGO.w} ${LOGO.h}`} aria-hidden="true">
        <g data-part="bike">
          <path data-part="road" d={ROAD} />
          <path fillRule="evenodd" d={BODY} />
          <g data-part="rear">
            <path className="logo-dial" fillRule="evenodd" d={DIAL} />
            <circle data-part="marks" className="logo-arcs" cx={REAR.x} cy={REAR.y} r={136} pathLength={360} strokeDasharray={arcs} opacity={0} />
          </g>
          <g data-part="front">
            <g data-part="marks" opacity={0}>
              <circle className="logo-arcs" cx={FRONT.x} cy={FRONT.y} r={143} pathLength={360} strokeDasharray={arcs} />
              <path className="logo-spokes" d={`M${FRONT.x} ${FRONT.y}h90M${FRONT.x} ${FRONT.y}l-45 78M${FRONT.x} ${FRONT.y}l-45 -78`} />
            </g>
          </g>
          <path data-part="helmet" fillRule="evenodd" d={HELMET} />
        </g>
      </svg>
    </Link>
  );
}
