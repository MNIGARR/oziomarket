import css from "./TimePicker.module.css";

type Day = { day: string; slots: string[] };
type Option = { value: string; label: string; note?: string; on: boolean; disabled?: boolean };

const parts = ["Gecə", "Səhər", "Gündüz", "Axşam"];
/** "Bu gün, 18:00–18:30" → "18:00–18:30" */
const hoursOf = (slot: string) => slot.split(", ")[1];
/** Günün hissəsi: hərəsi 6 saat, ona görə ekranda ən çoxu 12 aralıq olur */
const partOf = (slot: string) => parts[Math.floor(parseInt(hoursOf(slot)) / 6)];

function Choices({ name, label, look, options, onPick }: { name: string; label: string; look: string; options: Option[]; onPick: (value: string) => void }) {
  return (
    <div className={look} role="radiogroup" aria-label={label}>
      {options.map((o) => (
        <label key={o.label}>
          <input type="radio" name={name} checked={o.on} disabled={o.disabled} onChange={() => onPick(o.value)} />
          <span><b>{o.label}</b>{o.note && <small>{o.note}</small>}</span>
        </label>
      ))}
    </div>
  );
}

/**
 * Çatdırılma vaxtı: əvvəl gün, sonra günün hissəsi və yarımsaatlıq aralıq.
 * value: "Bu gün, 18:00–18:30", boşdursa "indi". Gün və ya hissə seçiləndə onun ilk aralığı seçilir ki, yarımçıq seçim qalmasın.
 */
export default function TimePicker({ open, minutes, days, value, onChange }: { open: boolean; minutes: string; days: Day[]; value: string; onChange: (value: string) => void }) {
  const day = days.find((d) => d.slots.includes(value));
  const dayParts = day ? parts.filter((p) => day.slots.some((s) => partOf(s) === p)) : [];
  return (
    <div className={css.picker}>
      <Choices
        name="vaxt-gun" label="Gün" look={css.days} onPick={onChange}
        options={[
          { value: "", label: "İndi", note: open ? `${minutes} dəqiqəyə` : "Bağlıdır", on: open && !value, disabled: !open },
          ...days.map((d) => ({ value: d.slots[0], label: d.day, note: `${hoursOf(d.slots[0]).split("–")[0]}–${hoursOf(d.slots.at(-1)!).split("–")[1]}`, on: d === day })),
        ]}
      />
      {day && dayParts.length > 1 && (
        <Choices
          name="vaxt-hisse" label="Günün hissəsi" look={css.parts} onPick={onChange}
          options={dayParts.map((p) => ({ value: day.slots.find((s) => partOf(s) === p)!, label: p, on: p === partOf(value) }))}
        />
      )}
      {day && (
        <Choices
          name="vaxt-saat" label="Saat" look={css.slots} onPick={onChange}
          options={day.slots.filter((s) => partOf(s) === partOf(value)).map((s) => ({ value: s, label: hoursOf(s), on: s === value }))}
        />
      )}
    </div>
  );
}
