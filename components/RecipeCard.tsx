import Image from "next/image";
import Link from "next/link";
import type { Recipe } from "@/lib/recipes";
import Icon from "./Icon";
import css from "./Recipes.module.css";

/** Resept kartı (<ul> içində): qısa videolar kimi dik şəkil, ad şəklin üstündədir */
export default function RecipeCard({ recipe: r }: { recipe: Recipe }) {
  return (
    <li>
      <Link className={css.card} href={`/reseptler/${r.id}`}>
        <Image src={`/recipes/${r.id}-s.webp`} alt="" width={640} height={800} sizes="(max-width: 767px) 50vw, 25vw" />
        <span className={css.badge}>{/^\d/.test(r.badge) && <span className="sr">Məşhurlaşdığı il: </span>}{r.badge}</span>
        <span className={css.name}>
          <b>{r.name}</b>
          <small><Icon name="clock" />{r.time} dəq{r.wait && " + gözləmə"}</small>
        </span>
      </Link>
    </li>
  );
}
