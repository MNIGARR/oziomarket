"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { MAX_FOOD, MAX_PAST, type ChefRecipe } from "@/lib/chefText";
import { readEvents } from "@/lib/helper";
import Icon from "./Icon";
import RecipeBasket from "./RecipeBasket";
import RecipeSteps from "./RecipeSteps";
import css from "./Recipes.module.css";
import ui from "./ui.module.css";

const examples = ["Toyuq, kartof, qaymaq", "Yumurta, pomidor, pendir", "Mal qiyməsi, makaron, soğan"];
const KEY = "ozio-ev-resepti";

/** "Evdə nə var?": yazılan məhsullardan süni intellekt resept qurur, çatmayanlar səbətə atılır */
export default function HomeChef() {
  const [food, setFood] = useState("");
  const [recipe, setRecipe] = useState<ChefRecipe | null>(null);
  /** Hansı məhsullar üçün və nələr təklif olunub */
  const [past, setPast] = useState<{ food: string; names: string[] }>({ food: "", names: [] });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const run = useRef<AbortController | null>(null);
  const title = useRef<HTMLHeadingElement>(null);

  // Səbətə keçib qayıdanda resept yerində olsun
  useEffect(() => {
    try {
      const old = JSON.parse(sessionStorage.getItem(KEY) ?? "null");
      if (old) { setFood(old.past.food); setPast(old.past); setRecipe(old.recipe); }
    } catch {
      // Yaddaş bağlıdır və ya köhnə yazı pozulub: boş başlayırıq
    }
    return () => run.current?.abort();
  }, []);

  async function cook(asked: string) {
    const said = asked.trim();
    if (!said || busy) return;
    const stop = new AbortController();
    run.current = stop;
    const names = past.food === said ? past.names : [];
    let failed = "";
    setBusy(true);
    setError("");
    try {
      const res = await fetch("/api/resept", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ food: said, past: names }), signal: stop.signal });
      failed = await readEvents(res, (e) => {
        if (e.type === "error") setError(e.text);
        if (e.type !== "recipe") return;
        const next = { food: said, names: [...names, e.recipe.name].slice(-MAX_PAST) };
        setRecipe(e.recipe);
        setPast(next);
        try { sessionStorage.setItem(KEY, JSON.stringify({ recipe: e.recipe, past: next })); } catch { /* yadda qalmasa da, ekranda var */ }
        requestAnimationFrame(() => { title.current?.focus({ preventScroll: true }); title.current?.scrollIntoView({ block: "start" }); });
      });
    } catch {
      if (!stop.signal.aborted) failed = "Əlaqə alınmadı. İnterneti yoxlayıb yenidən cəhd edin.";
    }
    if (failed) setError(failed);
    setBusy(false);
  }
  const submit = (e: FormEvent) => { e.preventDefault(); cook(food); };

  return (
    <section className={css.chef} aria-labelledby="evde">
      <form className={ui.panel} onSubmit={submit}>
        <h2 id="evde"><Icon name="sparkle" />Evdə nə var?</h2>
        <p>Olan məhsulları yazın, süni intellekt resept qursun. Çatmayanları bir düymə ilə səbətə atın.</p>
        <div className={css.ask}>
          <input value={food} maxLength={MAX_FOOD} onChange={(e) => setFood(e.target.value)} aria-label="Evdə olan məhsullar" placeholder="Məsələn: toyuq, kartof, qaymaq var" autoComplete="off" enterKeyHint="go" />
          {busy
            ? <button type="button" className={ui.ghost} onClick={() => run.current?.abort()}>Dayandır</button>
            : <button type="submit" className={ui.btn} disabled={!food.trim()}>Resept yaz</button>}
        </div>
        {!recipe && !busy && <p className={css.tries}><span>Sınayın:</span>{examples.map((x) => <button key={x} type="button" onClick={() => { setFood(x); cook(x); }}>{x}</button>)}</p>}
        <p className={css.cooking} role="status">{busy && <><Icon name="pot" />Resept hazırlanır, bir neçə saniyə çəkir…</>}</p>
        {error && <p className={ui.error} role="alert">{error}</p>}
      </form>

      {recipe && (
        <article className={css.made} aria-busy={busy}>
          <p className={css.origin}>Evinizdəkilərdən</p>
          <h2 ref={title} tabIndex={-1}>{recipe.name}</h2>
          <p className={css.lead}>{recipe.text}</p>
          <dl className={css.facts}>
            <div><dt>Hazırlanma</dt><dd>{recipe.time} dəq</dd></div>
            {recipe.wait && <div><dt>Gözləmə</dt><dd>{recipe.wait}</dd></div>}
            <div><dt>Addım</dt><dd>{recipe.steps.length}</dd></div>
          </dl>
          <button type="button" className={ui.ghost} disabled={busy} onClick={() => cook(past.food)}>Başqa resept</button>
          <div className={css.cols} key={past.names.join("|")}>
            <RecipeBasket ingredients={recipe.ingredients} serves={recipe.serves} />
            <section aria-labelledby="hazirlanma">
              <h2 id="hazirlanma">Hazırlanması</h2>
              {recipe.warning && <p className={css.warning}><b>Ehtiyatlı olun.</b> {recipe.warning}</p>}
              <RecipeSteps steps={recipe.steps} />
              <p className={css.byAi}>Resepti süni intellekt yazıb. Allergiyanız varsa, ərzaqların tərkibini yoxlayın.</p>
            </section>
          </div>
        </article>
      )}
    </section>
  );
}
