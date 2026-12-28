import baseLayers from "./qatlar.json";
import menuLayers from "./menuLayers.json";
import { isSliders, sliderFillings } from "./without";
import { wrapBuild, wrapRecipe } from "./wraps";

const files = { ...baseLayers, ...menuLayers };

/** "Özünüz yığın" məhsulunun növü. Qatlar Blender modellərindən render olunub: scripts/blender, scripts/qatlar.mjs */
export type Build = "burger" | "pizza" | "roll" | "doner";
/** Qatları üst-üstə düşən məhsullar. Roll və dönər isə bükülür, onlar lib/wraps.ts faylındadır. */
type Pile = "burger" | "pizza";

/** Bütün qatların ortaq kadrı, piksellə */
export const FRAME = { w: 1120, h: 747 };
/** Kadrda 1 sm neçə pikseldir: burger qatlarının hündürlüyü santimetrlədir */
const CM = 1120 / 18.6;
/** Burgerin altı kadrda haradadır */
const GROUND = FRAME.h - 2.1 * CM;

export type Layer = { key: string; src: string; x: number; y: number; w: number; h: number; quarter?: number; flip?: boolean };
/** Çəkiləcək şəkil: arxa fon və üstündəki qatlar. w, h: koordinatların ölçüsü. clip: qatlar yalnız bu maskanın içində görünür. ground: yeməyin masaya kölgəsi, yeməklə birgə kiçilir. zoom: yeməyin kölgəsi ilə birgə ölçüsü, fon dəyişmir. names: burgerin qatları aşağıdan yuxarı, 3D görünüşü bunlardan yığılır (lib/tableFood.ts). */
export type Scene = { w: number; h: number; base: string; layers: Layer[]; assemble?: boolean; shadow?: boolean; clip?: string; ground?: Layer[]; zoom?: number; wrap?: boolean; fold?: Fold; names?: string[] };
/**
 * Lavaşın bükülməsi, çörəyin bağlanması (components/WrapStack.tsx). Birinci qat açıq çörəkdir, bağlananda onun yerinə kadrlar çəkilir.
 * frames: [içliyin altındakı xana, üstündəki xana]. sheet: bütün xanalar bir şəkildə. at: xananın kadrdakı yeri.
 * near: bağlananda kamera k dəfə yaxınlaşır, dy: şəklin sürüşməsi. edges: hər kadrda qapağın orta xətti [x1, y1, x2, y2], qapaq içliyin önündə olanda içlik ondan yuxarıda görünmür.
 * done: bağlı görünüş. whole: done bütün yeməyi əvəz edir (bükülmüş roll), yoxsa yalnız qapaqdır.
 */
export type Fold = { closed: boolean; sheet: string; cols: number; frames: (number | null)[][]; at: Layer; near?: { k: number; dy: number }; edges?: number[][]; whole: boolean; done: Layer[] };
/** Pizzanın mərkəzi kadrda, zoom buradan hər tərəfə işləyir */
export const CENTER = { x: 560, y: 375 };
/** Blender modelindəki pizzanın diametri, sm */
export const PIZZA_CM = 30;

/** Burger qatının üstündəkini neçə sm qaldırdığı. scripts/blender/burger.py-dakı LAYERS ilə eynidir. */
export const lift: Record<string, number> = {
  baliq: 1.5, halqa: .76, kartof: .98, fri: .42, tiftik: .55, avokado: .2, ara: 1.05,
  "alt-kuncut": 1.9, "alt-tund": 1.9, mal: 1.15, toyuq: 1.5, cedar: 0.2, "ag-pendir": 0.2,
  ketcup: 0.18, mayonez: 0.18, barbekyu: 0.18, aci: 0.18, xiyar: 0.42, xalapenyo: 0.36, pomidor: 0.55, sogan: 0.42, kahi: 0.4,
};

function burger(has: (pic: string) => boolean, finished: boolean): string[] {
  // Bulka hələ seçilməyibsə, içlik masanın üstündə görünür
  const dark = has("bulka-tund");
  const bun = dark || has("bulka-sade") || has("bulka-kuncut");
  const one = (...pics: string[]) => pics.filter(has);
  const cheese = one("cedar", "ag-pendir");
  const meat = has("mal-2") ? ["mal", ...cheese, "mal", ...cheese] : [...one("mal", "toyuq"), ...cheese];
  return [
    ...(bun ? [dark ? "alt-tund" : "alt-kuncut"] : []),
    ...meat,
    ...["ketcup", "mayonez", "barbekyu", "aci"].filter((s) => has(`sous-${s}`)),
    ...one("kahi", "pomidor", "xiyar", "xalapenyo", "sogan"),
    ...(finished && bun ? [dark ? "qapaq-tund" : has("bulka-sade") ? "qapaq-sade" : "qapaq-kuncut"] : []),
  ];
}

/** Seçimin şəkli → pizza qatı, aşağıdan yuxarı */
const pizza: [pic: string, layer: string][] = [
  ["klassik", "klassik"], ["nazik", "nazik"],
  ["sous-pomidor", "pomidor-sousu"], ["sous-ranc", "ranc"], ["sous-barbekyu", "barbekyu"],
  ["mozzarella", "mozzarella"], ["mozzarella-2", "ikiqat"], ["mozzarella-cedar", "cedar"], ["dord-pendir", "dord"],
  ["pepperoni", "pepperoni"], ["pomidor", "pomidor"], ["p-toyuq", "toyuq"], ["qiyme", "qiyme"], ["gobelek", "gobelek"], ["bibor", "bibor"],
  ["p-sogan", "sogan"], ["ananas", "ananas"], ["zeytun", "zeytun"], ["xalapenyo", "xalapenyo"], ["qargidali", "qargidali"], ["reyhan", "reyhan"],
];

/** Seçimlərin şəkillərindən (Choice.pic) üst-üstə çəkiləcək qatlar */
function layersOf(build: Pile, pics: string[], finished: boolean): string[] {
  const has = (pic: string) => pics.includes(pic);
  const names = (build === "burger" ? burger(has, finished) : pizza.filter(([pic]) => has(pic)).map(([, layer]) => layer)).filter((name) => `${build}/${name}` in files);
  // Xəmir hələ seçilməyibsə, üstlük havada qalmasın
  return build === "pizza" && names.length && !has("klassik") && !has("nazik") ? ["klassik", ...names] : names;
}

type Stack = { layers: Layer[]; ground: Layer[]; names?: string[] };
const shade = (build: Pile): Layer => ({ key: "kolge", src: `/qatlar/${build}/kolge.webp`, x: 0, y: 0, ...FRAME });
/** Yeməyi kölgəsi ilə birgə k dəfə kiçildir, altı masada qalır. dx, dy: yana və yuxarı sürüşmə. */
const shrink = (s: Stack, k: number, dx = 0, dy = 0): Stack => {
  const fit = (l: Layer) => ({ ...l, x: FRAME.w / 2 + (l.x - FRAME.w / 2) * k + dx, y: GROUND + (l.y - GROUND) * k + dy, w: l.w * k, h: l.h * k });
  return { ...s, layers: s.layers.map(fit), ground: s.ground.map(fit) };
};

function place(build: Pile, names: string[]): Stack {
  const seen: Record<string, number> = {};
  let z = 0;
  const layers = names.map((name) => {
    const n = (seen[name] = (seen[name] ?? 0) + 1);
    const srcName = name === "ara" ? "alt-kuncut" : name;
    const [x, y, w, h] = (files as Record<string, number[]>)[`${build}/${srcName}`];
    const height = name === "ara" ? h * .68 : h;
    // İkinci kotlet və pendir güzgü əksidir ki, birincinin surəti kimi görünməsin
    const layer = { key: `${name}-${n}`, src: `/qatlar/${build}/${srcName}.webp`, x: n % 2 === 0 ? FRAME.w - x - w : x, y: y + h - height - z * CM, w, h: height, flip: n % 2 === 0 };
    if (build === "burger") z += (lift[name] ?? 0) * Math.cos((8 * Math.PI) / 180);
    return layer;
  });
  // Çox hündür burger kadra sığana qədər kiçilir, altı yerində qalır
  if (!layers.length) return { layers, ground: [] };
  // Kalzone qabdadır, xəmirin taxtaya kölgəsi ona aid deyil
  if (build === "pizza") return { layers, ground: names[0] === "qab" ? [] : [shade(build)] };
  const top = Math.min(...layers.map((l) => l.y));
  const k = Math.min(1, (GROUND - 28) / (GROUND - top));
  const stack = { layers, ground: [shade(build)], names };
  return k === 1 ? stack : shrink(stack, k);
}

const sceneFor = (build: Pile, stack: Stack): Scene => ({ ...FRAME, base: `/qatlar/${build}/fon.webp`, ...stack, shadow: build === "burger" });
export const buildScene = (build: Build, pics: string[], finished = true, open = false): Scene =>
  build === "roll" || build === "doner" ? wrapBuild(build, pics, finished && !open) : sceneFor(build, place(build, layersOf(build, pics, finished)));

/** Seçimin kiçik şəkli */
export const picOf = (pic: string) => `/qatlar/kicik/${pic}.webp`;

/** Uşaq və cunior burgerləri kiçikdir */
export const isSmall = (id: string) => /(-cunior|\.kids-hamburger)$/.test(id);

/** Menyudakı hazır reseptdə qatların sırası və təkrarı vacibdir. without: müştərinin çıxardığı qatlar. open: roll bükülməmiş, dönər bağlanmamış görünür. */
export function recipeScene(build: Build, recipe: string, added: string[], id: string, without: string[] = [], open = false): Scene {
  if (build === "roll" || build === "doner") return wrapRecipe(recipe, added, id, without, !open);
  const names = recipe.split(" ");
  const last = names.at(-1)!;
  const closed = last.startsWith("qapaq-") || last === "bagli" || (build === "burger" && names[0] === "toyuq");
  // Burgerdə birinci və sonuncu qat çörəkdir və ya onu əvəz edir: içlik kimi çıxarılmır
  const left = (list: string[]) => list.filter((name, i) => (build === "burger" && (i === 0 || i === list.length - 1)) || !without.includes(name));
  const full = (list: string[]) => left(list).toSpliced(left(list).length - Number(closed), 0, ...added);
  let stack: Stack;
  if (isSliders(id)) {
    const parts = sliderFillings.map((filling, i) => {
      const one = shrink(place("burger", full(names.map((name) => (name === "cedar" ? filling : name)))), 0.48, (i - 1) * 340, i === 1 ? -110 : 0);
      return { ...one, layers: one.layers.map((l) => ({ ...l, key: `${i}-${l.key}` })) };
    });
    stack = { layers: parts.flatMap((p) => p.layers), ground: parts.flatMap((p) => p.ground) };
  } else {
    stack = place(build, full(names));
    if (id.endsWith(".papa-miks")) names.slice(3, 7).forEach((name, i) => stack.layers.filter((l) => l.key === `${name}-1`).forEach((l) => { l.quarter = i; })); // dörd dadın hər biri öz rübündə
    if (isSmall(id)) stack = shrink(stack, 0.8);
  }
  return { ...sceneFor(build, stack), assemble: true };
}
