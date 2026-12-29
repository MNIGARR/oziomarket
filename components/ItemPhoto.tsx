"use client";

import { buildScene, PIZZA_CM, recipeScene, type Scene } from "@/lib/builder";
import type { Item } from "@/lib/catalog";
import { choicesOf, imageOf } from "@/lib/order";
import { photoScene } from "@/lib/photoScene";
import { tableFood } from "@/lib/tableFood";
import FoodStack from "./FoodStack";

/** Seçimləri şəkildə görünən məhsulun səhnəsi. Belə məhsul deyilsə, undefined. */
export function sceneOf(item: Item, chosen: string[], finished = true, open = false): Scene | undefined {
  const scene = foodOf(item, chosen, finished, open);
  // Ölçü hələ seçilməyibsə, qiymətdəki kimi birincisi göstərilir
  const sizes = item.groups?.flatMap((g) => g.choices).filter((c) => c.cm) ?? [];
  const cm = (sizes.find((c) => chosen.includes(c.id)) ?? sizes[0])?.cm;
  return scene && cm ? { ...scene, zoom: ((scene.zoom ?? 1) * cm) / PIZZA_CM } : scene;
}

function foodOf(item: Item, chosen: string[], finished: boolean, open: boolean) {
  const choices = choicesOf(item, chosen);
  /** Seçimlərin şəkilləri, qrupun id-sinə görə */
  const picsOf = (test: RegExp) => item.groups?.filter((g) => test.test(g.id)).flatMap((g) => g.choices).filter((c) => !c.without && chosen.includes(c.id)).flatMap((c) => c.pic ?? []) ?? [];
  if (item.customizable && item.recipe) return recipeScene(item.customizable, item.recipe, picsOf(/^(?!elave)/), picsOf(/^elave/), item.id, choices.flatMap((c) => c.without ?? []), open);
  if (item.build) return buildScene(item.build, picsOf(/^(?!elave-sous$)/), picsOf(/^elave-sous$/), finished, open);
  return item.groups?.some((g) => g.choices.some((c) => c.pic)) ? photoScene(imageOf(item, chosen), picsOf(/^/)) : undefined;
}

/** Məhsulun 3D görünüşü. Hələlik yalnız burgerlərin modeli var, qalanlarında undefined. */
export function tableOf(item: Item, chosen: string[]) {
  const names = foodOf(item, chosen, true, false)?.names;
  return names && tableFood(item.id, names);
}

/** Məhsulun seçimlərlə birlikdə kiçik şəkli */
export default function ItemPhoto({ item, chosen }: { item: Item; chosen: string[] }) {
  const scene = sceneOf(item, chosen);
  return scene ? <FoodStack still scene={scene} /> : <img src={imageOf(item, chosen)} alt="" width={480} height={360} />;
}
