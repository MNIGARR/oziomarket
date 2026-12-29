import Link from "next/link";
import HomeChef from "@/components/HomeChef";
import RecipeCard from "@/components/RecipeCard";
import RecipePicker from "@/components/RecipePicker";
import css from "@/components/Recipes.module.css";
import Showcase from "@/components/Showcase";
import { recipeSlides } from "@/lib/recipeSlides";
import { recipes, recipeTags } from "@/lib/recipes";

export const metadata = { title: "Viral reseptlər – ozio", description: "TikTok və Instagram-da məşhurlaşan reseptlər: addım-addım hazırlanma qaydası. Ərzaqları bir düymə ilə səbətə atın." };

export default async function Page({ searchParams }: PageProps<"/reseptler">) {
  const { nov } = await searchParams;
  const tag = recipeTags.find((t) => t.id === nov) ?? recipeTags[0];
  const found = recipes.filter(tag.has);

  return (
    <>
    {!tag.id && <Showcase slides={recipeSlides} />}
    <main className="v-page">
      <RecipePicker recipes={recipes.map(({ id, name, origin, time, wait }) => ({ id, name, origin, time, wait }))} />
      <HomeChef />
      <nav className={css.tags} aria-label="Reseptin növü">
        {recipeTags.map((t) => (
          <Link key={t.id} href={t.id ? `/reseptler?nov=${t.id}` : "/reseptler"} scroll={false} aria-current={t === tag ? "page" : undefined}>{t.name}</Link>
        ))}
      </nav>
      <ul className={css.grid}>{found.map((r) => <RecipeCard key={r.id} recipe={r} />)}</ul>
    </main>
    </>
  );
}
