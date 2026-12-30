import type { Slide } from "./products";
import { recipeOf } from "./recipes";

/* Reseptlər səhifəsinin başındakı slaydlar. Reseptləri oxuyur, ona görə yalnız serverdə import et. */

const list: (Omit<Slide, "goods" | "recipe"> & { of: string })[] = [
  { id: "tiramisu", of: "qatiqli-tiramisu", name: "Qatıqlı tiramisu", short: "Tiramisu", scene: "tiramisu", ms: 9000, text: "Kofeli peçenye, süzmə qatıq və üstünə ələnən kakao. Sobaya ehtiyac yoxdur.", bg: "#5a3420", light: "#94603d", ink: "#fff1e0" },
  { id: "kabab", of: "tike-kabab", name: "Tikə kabab", short: "Kabab", scene: "kabab", ms: 9000, text: "Qızmar köz, şirəli ət və manqalın tüstüsü. Qalanını soğan və sumaq edir.", bg: "#100604", light: "#2c0f06", ink: "#ffe9cf" },
  { id: "soba", of: "pizza-marqarita", name: "Pizza", short: "Pizza", scene: "soba", ms: 10000, text: "Pomidor, reyhan və dilimdən ayrılmaq istəməyən ərimiş pendir. Evdəki sobada da alınır.", bg: "#140803", light: "#3a1a0b", ink: "#fff3df" },
];

export const recipeSlides: Slide[] = list.flatMap(({ of, ...s }) => {
  const r = recipeOf(of);
  return r ? [{ ...s, recipe: { href: `/reseptler/${r.id}`, time: r.time } }] : [];
});
