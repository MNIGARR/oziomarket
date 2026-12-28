import type { ComponentProps } from "react";
import { useRoll } from "@/lib/useRoll";
import css from "./ui.module.css";

export function Stepper({ name, qty, onChange, min = 0 }: { name: string; qty: number; onChange: (qty: number) => void; min?: number }) {
  const count = useRoll<HTMLOutputElement>(qty);
  return (
    <div className={css.stepper}>
      <button type="button" onClick={() => onChange(qty - 1)} disabled={qty <= min} aria-label={`${name}: birini götür`}>−</button>
      <output ref={count} aria-label={`${name}: say`}>{qty}</output>
      <button type="button" onClick={() => onChange(qty + 1)} aria-label={`${name}: birini əlavə et`}>+</button>
    </div>
  );
}

type FieldProps = { id: string; label: string; error?: string; hint?: string } & ComponentProps<"input">;
export function Field({ label, error, hint, id, ...input }: FieldProps) {
  const text = error || hint;
  return (
    <div className={css.field}>
      <label htmlFor={id}>{label}</label>
      <input id={id} aria-invalid={error ? true : undefined} aria-describedby={text ? `${id}-izah` : undefined} {...input} />
      {text && <small id={`${id}-izah`} data-error={error ? "" : undefined}>{text}</small>}
    </div>
  );
}

export function Radios({ legend, name, options, value, onChange }: { legend: string; name: string; options: string[]; value: string; onChange: (v: string) => void }) {
  return (
    <fieldset className={css.radios}>
      <legend>{legend}</legend>
      {options.map((o) => (
        <label key={o}><input type="radio" name={name} checked={value === o} onChange={() => onChange(o)} /><span>{o}</span></label>
      ))}
    </fieldset>
  );
}
