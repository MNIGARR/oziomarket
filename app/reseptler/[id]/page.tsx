import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import Icon from "@/components/Icon";
import Rail from "@/components/Rail";
import RecipeBasket from "@/components/RecipeBasket";
import RecipeCard from "@/components/RecipeCard";
import RecipeSteps from "@/components/RecipeSteps";
import css from "@/components/Recipes.module.css";
import { recipeOf, recipes } from "@/lib/recipes";

export const dynamicParams = false;
export const generateStaticParams = () => recipes.map(({ id }) => ({ id }));

export async function generateMetadata({ params }: PageProps<"/reseptler/[id]">) {
  const r = recipeOf((await params).id);
  return r ? { title: `${r.name} – resept – ozio`, description: r.text } : {};
}

export default async function Page({ params }: PageProps<"/reseptler/[id]">) {
  const r = recipeOf((await params).id);
  if (!r) notFound();
  const at = recipes.indexOf(r);
  const others = [...recipes.slice(at + 1), ...recipes.slice(0, at)].slice(0, 5);

  return (
    <main className="v-page">
      <Link className="m-back" href="/reseptler"><Icon name="arrow" />Bütün reseptlər</Link>
      <header className={css.head}>
        <Image src={`/recipes/${r.id}.webp`} alt="" width={1200} height={900} sizes="(max-width: 960px) 100vw, 50vw" preload />
        <div>
          <p className={css.origin}>{r.origin}</p>
          <h1>{r.name}</h1>
          <p className={css.lead}>{r.text}</p>
          <dl className={css.facts}>
            <div><dt>Hazırlanma</dt><dd>{r.time} dəq</dd></div>
            {r.wait && <div><dt>Gözləmə</dt><dd>{r.wait}</dd></div>}
            <div><dt>Addım</dt><dd>{r.steps.length}</dd></div>
          </dl>
        </div>
      </header>

      <div className={css.cols}>
        <RecipeBasket ingredients={r.ingredients} serves={r.serves} />
        <section aria-labelledby="hazirlanma">
          <h2 id="hazirlanma">Hazırlanması</h2>
          {r.warning && <p className={css.warning}><b>Ehtiyatlı olun.</b> {r.warning}</p>}
          <RecipeSteps steps={r.steps} />
        </section>
      </div>

      <div className={css.more}>
        <Rail title="Bunları da sınayın" href="/reseptler">{others.map((x) => <RecipeCard key={x.id} recipe={x} />)}</Rail>
      </div>
    </main>
  );
}
