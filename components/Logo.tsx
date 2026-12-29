"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { stores } from "@/lib/app";
import { calm } from "@/lib/fx";
import { rideLogo } from "@/lib/logoRide";
import { BODY, DIAL, FRONT, HELMET, LOGO, REAR, ROAD } from "@/lib/logoShape";
import Dialog from "./Dialog";
import Icon from "./Icon";

/** Təkərin fırlandığını göstərən üç qövs, uzunluqları fərqlidir (çevrənin 1/360-ı ilə) */
const arcs = "77 43 52 68 29 91";
/** Loqo və "Mobil tətbiqi yüklə" üzünün ekranda qalma müddəti, ms */
const LOGO_MS = 7000, APP_MS = 5000;

/** Başlıqdakı loqo. Basanda motor kimi gedib qayıdır (lib/logoRide.ts). Arada fırlanıb arxa üzünü göstərir: mobil tətbiqi yüklə. */
export default function Logo() {
  const ref = useRef<SVGSVGElement>(null);
  const stop = useRef<(() => void) | null>(null);
  const spot = useRef<HTMLDivElement>(null);
  const [app, setApp] = useState(false);
  const [open, setOpen] = useState(false);
  useEffect(() => () => stop.current?.(), []);

  useEffect(() => {
    if (open) return;
    let timer = 0;
    const turn = () => {
      // Giriş animasiyası, loqonun gedişi, siçan və ya klaviatura fokusu üstündədirsə, gözləyir ki, üz klikin altından qaçmasın
      const busy = document.hidden || document.documentElement.dataset.intro || stop.current || spot.current?.matches(":hover, :has(:focus-visible)");
      if (busy) timer = window.setTimeout(turn, 800);
      else setApp(!app);
    };
    timer = window.setTimeout(turn, app ? APP_MS : LOGO_MS);
    return () => clearTimeout(timer);
  }, [app, open]);

  const ride = () => {
    if (stop.current || !ref.current || calm()) return;
    stop.current = rideLogo(ref.current, () => (stop.current = null));
  };

  return (
    <div ref={spot} className="logo-spot" data-app={app || undefined}>
      <Link className="logo" href="/" aria-label="ozio – ana səhifə" inert={app} onClick={ride}>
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
      <button type="button" className="logo-app" inert={!app} aria-haspopup="dialog" onClick={() => setOpen(true)}>
        <Icon name="phone" /><span>Mobil tətbiqi <b>yüklə</b></span>
      </button>
      {open && (
        <Dialog title="Mobil tətbiq" onClose={() => setOpen(false)}>
          <div className="app-box">
            <Icon name="phone" />
            <h2>ozio telefonunuzda</h2>
            <p>{stores.some((s) => s.href) ? "Tətbiqi yükləyin, sifarişiniz həmişə əlinizin altında olsun." : "Mobil tətbiq hazırlanır. Tezliklə buradan yükləyə biləcəksiniz."}</p>
            <ul>
              {stores.map((s) => <li key={s.name}>{s.href ? <a href={s.href} target="_blank" rel="noreferrer">{s.name}</a> : <span>{s.name}<small>Tezliklə</small></span>}</li>)}
            </ul>
          </div>
        </Dialog>
      )}
    </div>
  );
}
