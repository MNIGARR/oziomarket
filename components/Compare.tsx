"use client";

import { useEffect, useRef, useState, type CSSProperties, type FormEvent } from "react";
import { addLine, useCart } from "@/lib/cartStore";
import type { Item } from "@/lib/catalog";
import { MAX_WISH, type Verdict } from "@/lib/compare";
import { flyToBasket } from "@/lib/fly";
import { money } from "@/lib/format";
import { readEvents } from "@/lib/helper";
import { bought, countOf } from "@/lib/order";
import { specRows, specs } from "@/lib/specs";
import Dialog from "./Dialog";
import Icon from "./Icon";
import ProductDialog from "./ProductDialog";
import css from "./Compare.module.css";
import ui from "./ui.module.css";

const phoneWishes = ["Yaxşı kamera", "Uzun batareya", "Sərfəli qiymət", "Yüngül olsun"];
const wishes = ["Sərfəli qiymət", "Səyahət üçün", "İş masası üçün"];
/** Eyni müqayisə təkrar açılanda modelə ikinci dəfə sorğu getmir */
const done = new Map<string, Verdict>();

/** Seçilmiş məhsullar yan-yana: göstəricilər lib/specs.ts-dən, rəy süni intellektdən */
export default function Compare({ items, onClose }: { items: Item[]; onClose: () => void }) {
  const [wish, setWish] = useState("");
  const [verdict, setVerdict] = useState<Verdict | null>(null);
  const [busy, setBusy] = useState(true);
  const [error, setError] = useState("");
  const [open, setOpen] = useState<Item | null>(null);
  const run = useRef<AbortController | null>(null);
  const lines = bought(useCart().lines);
  const nameOf = (id: string) => items.find((p) => p.id === id)?.name;
  const known = items.some((p) => specs[p.id]);
  const rows = specRows.filter((row) => items.some((p) => specs[p.id]?.[row]));

  async function ask(about: string) {
    const said = about.trim(), key = [...items.map((p) => p.id), said].join("|"), old = done.get(key);
    run.current?.abort();
    setError("");
    setBusy(!old);
    if (old) return setVerdict(old);
    const stop = new AbortController();
    run.current = stop;
    let failed = "";
    try {
      const res = await fetch("/api/muqayise", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ids: items.map((p) => p.id), wish: said }), signal: stop.signal });
      failed = await readEvents(res, (e) => {
        if (e.type === "error") failed = e.text;
        if (e.type !== "verdict" || stop.signal.aborted) return;
        done.set(key, e.verdict);
        setVerdict(e.verdict);
      }) || failed;
    } catch {
      failed = "Əlaqə alınmadı. İnterneti yoxlayıb yenidən cəhd edin.";
    }
    // Yeni sual verilibsə və ya pəncərə bağlanıbsa, köhnə cavab heç nəyi dəyişmir
    if (stop.signal.aborted) return;
    setError(failed);
    setBusy(false);
  }
  useEffect(() => {
    const start = setTimeout(() => ask(""));
    return () => { clearTimeout(start); run.current?.abort(); };
    // Pəncərə hər dəfə yeni siyahı ilə açılır, siyahı açıq pəncərədə dəyişmir
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const submit = (e: FormEvent) => { e.preventDefault(); ask(wish); };

  const points = (all: string[]) => (all.length ? <ul>{all.map((x) => <li key={x}>{x}</li>)}</ul> : "—");
  return (
    <Dialog title="Müqayisə" onClose={onClose} wide="compare">
      <div className={css.box}>
        <h2>Müqayisə</h2>
        <section className={css.ai} aria-label="Süni intellektin rəyi" aria-busy={busy}>
          <h3><Icon name="sparkle" />Süni intellektin rəyi</h3>
          <p className={css.wait} role="status">{busy && `${verdict ? "Rəy yenilənir" : "Məhsullar müqayisə olunur"}, bir neçə saniyə çəkir…`}</p>
          {error && <p className={ui.error} role="alert">{error} <button type="button" className={ui.link} onClick={() => ask(wish)}>Yenidən cəhd et</button></p>}
          {verdict && (
            <div data-old={busy || undefined}>
              <p className={css.text}>{verdict.text}</p>
              {verdict.tops.length > 0 && <dl>{verdict.tops.map((t) => <div key={t.what}><dt>{t.what}</dt><dd><b>{nameOf(t.id)}</b>{t.why}</dd></div>)}</dl>}
            </div>
          )}
          <form onSubmit={submit}>
            <input value={wish} maxLength={MAX_WISH} onChange={(e) => setWish(e.target.value)} aria-label="Sizə nə vacibdir?" placeholder="Sizə nə vacibdir?" autoComplete="off" enterKeyHint="go" />
            <button type="submit" className={ui.btn} disabled={busy || !wish.trim()}>Soruş</button>
          </form>
          <p className={css.tries}>{(known ? phoneWishes : wishes).map((x) => <button key={x} type="button" disabled={busy} onClick={() => { setWish(x); ask(x); }}>{x}</button>)}</p>
        </section>

        <div className={css.scroll} tabIndex={0} role="region" aria-label="Müqayisə cədvəli">
          <table style={{ "--n": items.length } as CSSProperties}>
            <thead>
              <tr>
                <td />
                {items.map((p) => {
                  const plain = !p.customizable && !p.groups?.length, qty = countOf(lines.filter((l) => l.item.id === p.id));
                  return (
                    <th key={p.id} scope="col" data-best={verdict?.best === p.id || undefined}>
                      <img src={p.image} alt="" width={160} height={120} />
                      <small>{verdict?.best === p.id && "Məsləhət görülür"}</small>
                      <button type="button" className={css.name} onClick={() => setOpen(p)}>{p.name}</button>
                      <b>{money(p.price)}{p.from && "-dan"}</b>
                      {p.out ? <span className={css.out}>Bitib</span> : (
                        <button type="button" className={css.add} data-on={qty > 0 || undefined} aria-label={`${p.name}: ${plain ? "səbətə at" : "seçimlərə bax"}${qty ? `. Səbətdə ${qty}` : ""}`} onClick={(e) => {
                          if (!plain) return setOpen(p);
                          flyToBasket(e.currentTarget.closest("th")?.querySelector("img"));
                          addLine(p);
                        }}>{!plain ? "Seçin" : qty ? `Səbətdə: ${qty}` : "Səbətə at"}</button>
                      )}
                    </th>
                  );
                })}
              </tr>
            </thead>
            <tbody>
              {verdict && (
                <>
                  <tr><th scope="row">Kimə uyğundur</th>{items.map((p) => <td key={p.id}>{verdict.each[p.id].fit}</td>)}</tr>
                  <tr data-mark="plus"><th scope="row">Üstünlüyü</th>{items.map((p) => <td key={p.id}>{points(verdict.each[p.id].plus)}</td>)}</tr>
                  <tr data-mark="minus"><th scope="row">Zəif tərəfi</th>{items.map((p) => <td key={p.id}>{points(verdict.each[p.id].minus)}</td>)}</tr>
                </>
              )}
              {known
                ? rows.map((row) => <tr key={row}><th scope="row">{row}</th>{items.map((p) => <td key={p.id}>{specs[p.id]?.[row] ?? <i>göstərilməyib</i>}</td>)}</tr>)
                : (
                  <>
                    <tr><th scope="row">Qısaca</th>{items.map((p) => <td key={p.id}>{p.text}</td>)}</tr>
                    <tr><th scope="row">Ölçü, say</th>{items.map((p) => <td key={p.id}>{p.unit}</td>)}</tr>
                  </>
                )}
            </tbody>
          </table>
        </div>
        <p className={css.note}>Rəyi süni intellekt yazıb və səhv edə bilər. Almazdan əvvəl göstəricilərə baxın.</p>
      </div>
      {open && <ProductDialog item={open} onClose={() => setOpen(null)} />}
    </Dialog>
  );
}
