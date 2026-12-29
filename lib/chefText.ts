import type { Recipe } from "./recipes";

/* Evdəki məhsullardan resept: brauzer və server üçün ortaq hissə (lib/chef.ts, components/HomeChef.tsx) */
export type ChefRecipe = Pick<Recipe, "name" | "text" | "time" | "wait" | "serves" | "warning" | "ingredients" | "steps">;
export const MAX_FOOD = 300;
/** Neçə əvvəlki təklif yadda qalır ki, "Başqa resept" təkrarlamasın */
export const MAX_PAST = 5;
