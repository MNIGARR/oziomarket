"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { stores } from "@/lib/app";
import { FLAGS, createFlags, flagBox } from "@/lib/flag";
import { useDismiss } from "@/lib/useDismiss";
import Icon from "./Icon";

/** Düymələrin altında bir çubuqdan asılan QR kodlu bayraqlar (lib/flag.ts). Hamısı yığılıb qurtaranda onGone çağırılır. */
function Flags({ open, onGone }: { open: string[]; onGone: () => void }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const [flags, setFlags] = useState<ReturnType<typeof createFlags> | null>(null);

  useEffect(() => {
    let off = false, made: ReturnType<typeof createFlags> | undefined;
    Promise.all([
      import("uqr"),
      fetch("/icons.svg").then((r) => r.text()),
      document.fonts.load('700 16px "Noto Sans"', "Aə").catch(() => {}),
    ]).then(([{ encode }, svg]) => {
      if (off || !ref.current) return;
      const cloths = stores.map((s) => ({ title: s.name, icon: s.icon, color: s.color, note: s.href ? "" : "Tezliklə", code: encode(s.href || location.origin, { border: 0 }).data }));
      made = createFlags(ref.current, cloths, new DOMParser().parseFromString(svg, "image/svg+xml"), onGone);
      setFlags(made);
    }).catch(onGone);
    return () => { off = true; made?.stop(); };
  }, [onGone]);
  useEffect(() => { flags?.move(stores.map((s) => open.includes(s.name))); }, [flags, open]);

  return (
    <div className="flags" style={{ width: FLAGS.w, height: FLAGS.h }}>
      <canvas ref={ref} aria-hidden="true" />
      {stores.map((s, i) => open.includes(s.name) && (s.href
        ? <a key={s.name} id={`bayraq-${s.icon}`} style={flagBox(i)} href={s.href} target="_blank" rel="noreferrer" aria-label={`${s.name} QR kodu: tətbiqi yükləyin`} />
        : <div key={s.name} id={`bayraq-${s.icon}`} style={flagBox(i)} role="img" aria-label={`${s.name} QR kodu. Tətbiq hazırlanır, kod hələlik saytı açır`} />))}
    </div>
  );
}

/** Başlıqdakı App Store və Google Play düymələri: basanda altından QR kodlu bayraq açılır, təkrar basanda diyirlənib yığılır */
export default function StoreFlags() {
  const ref = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState<string[]>([]);
  /** Bağlanan bayraq da yığılıb qurtarana qədər ekranda qalır */
  const [shown, setShown] = useState(false);
  const close = useCallback(() => setOpen([]), []);
  const gone = useCallback(() => { setShown(false); setOpen([]); }, []);
  useDismiss(ref, open.length > 0, close);

  const press = (name: string) => {
    setOpen((all) => (all.includes(name) ? all.filter((n) => n !== name) : [...all, name]));
    setShown(true);
  };

  return (
    <div className="store-flags" ref={ref} role="group" aria-label="Mobil tətbiq">
      {stores.map((s) => (
        <button key={s.name} type="button" aria-label={`${s.name}: QR kod`} title={s.name} aria-expanded={open.includes(s.name)} aria-controls={open.includes(s.name) ? `bayraq-${s.icon}` : undefined} onClick={() => press(s.name)}>
          <Icon name={s.icon} /><b>{s.name}<small>{s.action}</small></b>
        </button>
      ))}
      {shown && <Flags open={open} onGone={gone} />}
    </div>
  );
}
