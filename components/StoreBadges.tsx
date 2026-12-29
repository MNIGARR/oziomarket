import { stores } from "@/lib/app";
import Icon from "./Icon";

/** App Store və Google Play nişanları. Linki olmayan (lib/app.ts) basılmır. */
export default function StoreBadges() {
  return (
    <ul className="stores" aria-label="Mobil tətbiq">
      {stores.map((s) => {
        const badge = <><Icon name={s.icon} /><b><small>{s.action}</small>{s.name}</b></>;
        return <li key={s.name}>{s.href ? <a href={s.href} target="_blank" rel="noreferrer" aria-label={`${s.name}: ${s.action}`}>{badge}</a> : <span>{badge}</span>}</li>;
      })}
    </ul>
  );
}
