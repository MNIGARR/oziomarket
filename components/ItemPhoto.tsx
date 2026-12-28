"use client";

import { buildScene, recipeScene } from "@/lib/builder";
import type { Item } from "@/lib/catalog";
import { choicesOf, imageOf } from "@/lib/order";
import { photoScene } from "@/lib/photoScene";
import FoodStack from "./FoodStack";

/** Seçimləri şəkildə görünən məhsulun səhnəsi. Belə məhsul deyilsə, undefined. */
export function sceneOf(item: Item, chosen: string[], finished = true) {
  const pics = choicesOf(item, chosen).flatMap((c) => c.pic ?? []);
  if (item.customizable && item.recipe) return recipeScene(item.customizable, item.recipe, pics, item.id);
  if (item.build) return buildScene(item.build, pics, finished);
  return item.groups?.some((g) => g.choices.some((c) => c.pic)) ? photoScene(imageOf(item, chosen), pics) : undefined;
}

/** Məhsulun seçimlərlə birlikdə kiçik şəkli */
export default function ItemPhoto({ item, chosen }: { item: Item; chosen: string[] }) {
  const scene = sceneOf(item, chosen);
  return scene ? <FoodStack still scene={scene} /> : <img src={imageOf(item, chosen)} alt="" width={480} height={360} />;
}
