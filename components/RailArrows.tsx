import type { useStrip } from "@/lib/useStrip";
import Icon from "./Icon";

/** Yana sürüşən sıranın oxları. Hamısı ekrana sığanda görünmür. */
export default function RailArrows({ title, at, move }: { title: string } & Pick<ReturnType<typeof useStrip>, "at" | "move">) {
  if (at.start && at.end) return null;
  return (
    <div className="rail-arrows">
      <button type="button" onClick={() => move(-1)} disabled={at.start} aria-label={`${title}: geri`}><Icon name="arrow" /></button>
      <button type="button" onClick={() => move(1)} disabled={at.end} aria-label={`${title}: irəli`}><Icon name="arrow" /></button>
    </div>
  );
}
