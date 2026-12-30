import kalzone from "./kalzone.json";
import baseLayers from "./qatlar.json";
import menuLayers from "./menuLayers.json";
import { isSliders, sliderFillings } from "./without";
import { wrapBuild, wrapRecipe } from "./wraps";

const files = { ...baseLayers, ...menuLayers, ...kalzone.files };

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
/** Yığılan burgerin üst çörəyi içlikdən nə qədər yuxarıdadır */
const HOVER = 1.3 * CM;

export type Layer = { key: string; src: string; x: number; y: number; w: number; h: number; quarter?: number; /** Kalzonenin içliyi: yalnız xəmirin ön yarısına qoyulur */ half?: boolean; flip?: boolean; /** Pizzanın üstünə zolaqla tökülən sous, şəkilsiz (components/pizzaMotion.ts) */ drizzle?: { color: string; turn: number }; /** Burger (components/BurgerStack.tsx): üstündəkiləri neçə piksel qaldırır, üst çörəkdirmi, neçənci mini burgerdədir, ölçüsü */ up?: number; lid?: boolean; col?: number; scale?: number };
/** Çəkiləcək şəkil: arxa fon və üstündəki qatlar. w, h: koordinatların ölçüsü. clip: qatlar yalnız bu maskanın içində görünür. ground: yeməyin masaya kölgəsi, yeməklə birgə kiçilir. zoom: yeməyin kölgəsi ilə birgə ölçüsü, fon dəyişmir. names: burgerin qatları aşağıdan yuxarı, 3D görünüşü bunlardan yığılır (lib/tableFood.ts). */
export type Scene = { w: number; h: number; base: string; layers: Layer[]; assemble?: boolean; shadow?: boolean; clip?: string; ground?: Layer[]; zoom?: number; wrap?: boolean; fold?: Fold; names?: string[]; /** Burgerin üst çörəyi: açıqdırsa, hover piksel yuxarıda gözləyir */ burger?: { open: boolean; hover: number } };
/**
 * Lavaşın bükülməsi, çörəyin bağlanması (components/WrapStack.tsx), kalzonenin qatlanması (components/FoodStack.tsx). Birinci qat açıq çörəkdir, bağlananda onun yerinə kadrlar çəkilir.
 * frames: [içliyin altındakı xana, üstündəki xana]. sheet: bütün xanalar bir şəkildə. at: xananın kadrdakı yeri.
 * near: bağlananda kamera k dəfə yaxınlaşır, dy: şəklin sürüşməsi. edges: hər kadrda qapağın orta xətti [x1, y1, x2, y2], qapaq içliyin önündə olanda içlik ondan yuxarıda görünmür.
 * done: bağlı görünüş. whole: done bütün yeməyi əvəz edir (bükülmüş roll), yoxsa yalnız qapaqdır.
 */
export type Fold = { closed: boolean; sheet: string; cols: number; frames: (number | null)[][]; at: Layer; near?: { k: number; dy: number }; edges?: number[][]; whole: boolean; done: Layer[] };
/** Pizzanın mərkəzi kadrda, zoom buradan hər tərəfə işləyir */
export const CENTER = { x: 560, y: 375 };
/** Blender modelindəki pizzanın diametri, sm */
export const PIZZA_CM = 30;
/** Fondakı pizza taxtasının üstündə 30 sm-lik pizzanın ölçüsü: 35 sm-lik də taxtaya sığır. scripts/blender/pizza_render.py-dakı FIT ilə eynidir. */
const PIZZA_FIT = 0.9;

/** Burger qatının üstündəkini neçə sm qaldırdığı. scripts/blender/burger.py-dakı LAYERS ilə eynidir. */
export const lift: Record<string, number> = {
  baliq: 1.5, halqa: .76, kartof: .98, fri: .42, tiftik: .55, avokado: .2, ara: 1.05,
  "alt-kuncut": 1.9, "alt-tund": 1.9, mal: 1.15, toyuq: 1.5, cedar: 0.2, "ag-pendir": 0.2,
  ketcup: 0.18, mayonez: 0.18, barbekyu: 0.18, aci: 0.18, xiyar: 0.42, xalapenyo: 0.36, pomidor: 0.55, sogan: 0.42, kahi: 0.4,
};

/** Seçimin şəkli → burger qatı. Öz qatı olmayan sous rəngcə yaxın olanla göstərilir. */
const burgerLayer = (pic: string) => ({ "sous-ranc": "mayonez", "sous-cili": "ketcup" })[pic] ?? pic.replace(/^sous-/, "");

function burger(pics: string[], finished: boolean): string[] {
  const has = (pic: string) => pics.includes(pic);
  // Bulka hələ seçilməyibsə, içlik masanın üstündə görünür
  const dark = has("bulka-tund");
  const bun = dark || has("bulka-sade") || has("bulka-kuncut");
  const chosen = pics.map(burgerLayer);
  /** Eyni inqrediyent həm seçilib, həm də əlavə olunubsa, iki qatdır */
  const all = (...names: string[]) => names.flatMap((name) => chosen.filter((c) => c === name));
  const cheese = all("cedar", "ag-pendir");
  const more = all("mal", "toyuq", "baliq", "tiftik", "kartof");
  const meat = has("mal-2") ? ["mal", ...cheese, "mal", ...cheese, ...more] : [...more, ...cheese];
  return [
    ...(bun ? [dark ? "alt-tund" : "alt-kuncut"] : []),
    ...meat,
    ...all("ketcup", "mayonez", "barbekyu", "aci", "avokado"),
    ...all("halqa", "fri", "kahi", "pomidor", "xiyar", "xalapenyo", "sogan"),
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
  ["sosis", "sosis"], ["hinduska", "hinduska"], ["tuna", "tuna"], ["tiftik", "tiftik"], ["enginar", "enginar"], ["xiyar", "xiyar"], ["fri", "fri"], ["p-ag-pendir", "ag-pendir"], ["parmezan", "parmezan"],
];
const pizzaLayer = new Map(pizza);

/** Pizzaya əlavə olunan sousun rəngi. Əsas sousdan fərqli olaraq üstlüyün üstünə tökülür. */
const drizzles: Record<string, string> = {
  "sous-pomidor": "#c93a1c", "sous-ranc": "#fbf0d2", "sous-barbekyu": "#4e1a0c", "sous-ketcup": "#b5160c", "sous-mayonez": "#fff8e4",
  "sous-aci": "#e05a14", "sous-baffalo": "#d2480f", "sous-cili": "#a81a12", "sous-sari": "#e7aa36",
};
const pour = (pics: string[]): Layer[] => Object.entries(drizzles).flatMap(([pic, color], turn) => (pics.includes(pic) ? [{ key: `${pic}-ust`, src: "", x: 0, y: 0, ...FRAME, drizzle: { color, turn } }] : []));

/** Seçimlərin şəkillərindən (Choice.pic) üst-üstə çəkiləcək qatlar */
function layersOf(build: Pile, pics: string[], finished: boolean): string[] {
  const has = (pic: string) => pics.includes(pic);
  const names = (build === "burger" ? burger(pics, finished) : pizza.filter(([pic]) => has(pic)).map(([, layer]) => layer)).filter((name) => `${build}/${name}` in files);
  // Xəmir hələ seçilməyibsə, üstlük havada qalmasın
  return build === "pizza" && names.length && !has("klassik") && !has("nazik") ? ["klassik", ...names] : names;
}

type Stack = { layers: Layer[]; ground: Layer[]; names?: string[] };
const shade = (build: Pile): Layer => ({ key: "kolge", src: `/qatlar/${build}/kolge.webp`, x: 0, y: 0, ...FRAME });
/** Yeməyi kölgəsi ilə birgə k dəfə kiçildir, altı masada qalır. dx, dy: yana və yuxarı sürüşmə. */
const shrink = (s: Stack, k: number, dx = 0, dy = 0): Stack => {
  const fit = (l: Layer) => ({ ...l, x: FRAME.w / 2 + (l.x - FRAME.w / 2) * k + dx, y: GROUND + (l.y - GROUND) * k + dy, w: l.w * k, h: l.h * k, ...(l.up !== undefined && { up: l.up * k, scale: (l.scale ?? 1) * k }) });
  return { ...s, layers: s.layers.map(fit), ground: s.ground.map(fit) };
};

/** lid: "açıq" olanda burgerin üst çörəyi (sonuncu qat) havadadır */
function place(build: Pile, names: string[], lid?: "açıq" | "bağlı"): Stack {
  const seen: Record<string, number> = {};
  let z = 0;
  const layers = names.map((name, i) => {
    const n = (seen[name] = (seen[name] ?? 0) + 1);
    const srcName = name === "ara" ? "alt-kuncut" : name;
    const [x, y, w, h] = (files as Record<string, number[]>)[`${build}/${srcName}`];
    const height = name === "ara" ? h * .68 : h;
    // İkinci kotlet və pendir güzgü əksidir ki, birincinin surəti kimi görünməsin
    const layer: Layer = { key: `${name}-${n}`, src: `/qatlar/${build}/${srcName}.webp`, x: n % 2 === 0 ? FRAME.w - x - w : x, y: y + h - height - z * CM, w, h: height, flip: n % 2 === 0 };
    if (build === "burger") {
      const up = (lift[name] ?? 0) * Math.cos((8 * Math.PI) / 180);
      z += up;
      layer.up = up * CM;
      if (lid && i > 0 && i === names.length - 1) {
        layer.lid = true;
        if (lid === "açıq") layer.y -= HOVER;
      }
    }
    return layer;
  });
  // Çox hündür burger kadra sığana qədər kiçilir, altı yerində qalır
  if (!layers.length) return { layers, ground: [] };
  if (build === "pizza") return { layers, ground: [shade(build)] };
  // Çörək bağlananda ölçü dəyişmir, üstündə bayrağa yer qalır
  const top = Math.min(...layers.map((l) => l.y - (l.lid && lid === "bağlı" ? HOVER : 0)));
  const k = Math.min(1, (GROUND - 28) / (GROUND - top));
  const stack = { layers, ground: [shade(build)], names };
  return k === 1 ? stack : shrink(stack, k);
}

const sceneFor = (build: Pile, stack: Stack, open = false): Scene => ({ ...FRAME, burger: build === "burger" ? { open, hover: HOVER } : undefined, base: `/qatlar/${build}/fon.webp`, ...stack, shadow: build === "burger", zoom: build === "pizza" ? PIZZA_FIT : undefined });
/** sauces: "Əlavə sous" qrupunda seçilənlər */
export function buildScene(build: Build, pics: string[], sauces: string[], finished = true, open = false): Scene {
  if (build === "roll" || build === "doner") return wrapBuild(build, [...pics, ...sauces], finished && !open);
  if (build === "burger") {
    // Yığılarkən üst çörək bulka seçilən kimi havada görünür
    const names = layersOf(build, [...pics, ...sauces], finished || open);
    return sceneFor(build, place(build, names, names.at(-1)?.startsWith("qapaq-") ? (open ? "açıq" : "bağlı") : undefined), open);
  }
  // Xəmir hələ seçilməyibsə, əlavə sous da onunla birgə gözləyir
  const stack = place(build, layersOf(build, pics, finished));
  return sceneFor(build, stack.layers.length ? { ...stack, layers: [...stack.layers, ...pour(sauces)] } : stack);
}

/** Seçimin kiçik şəkli */
export const picOf = (pic: string) => `/qatlar/kicik/${pic}.webp`;

/** Uşaq və cunior burgerləri kiçikdir */
export const isSmall = (id: string) => /(-cunior|\.kids-hamburger)$/.test(id);

/** Kalzone: içlik açıq xəmirin ön yarısına yığılır, arxa yarısı üstünə qatlanır. Şəkillər: scripts/blender/kalzone.py. Kölgə onların öz içindədir. */
function calzoneScene(fillings: string[], sauces: Layer[], closed: boolean): Scene {
  const [open, front, ...inside] = place("pizza", ["kalzone-acq", "kalzone-alt", ...fillings]).layers;
  const [x, y, w, h] = kalzone.at;
  return {
    ...sceneFor("pizza", { layers: [open, front, ...[...inside, ...sauces].map((l) => ({ ...l, half: true }))], ground: [] }),
    assemble: true,
    fold: {
      closed, sheet: "/qatlar/pizza/kalzone-kadr.webp", cols: kalzone.cols, frames: Array.from({ length: kalzone.frames }, (_, i) => [null, i]), at: { key: "", src: "", x, y, w, h },
      near: { k: 1.06, dy: -72 }, whole: true, done: place("pizza", ["bagli"]).layers, // bağlı kalzone ön yarıdadır, taxtanın ortasına çəkilir
    },
  };
}

/** Menyudakı hazır reseptdə qatların sırası və təkrarı vacibdir. pics: ölçü, çörək və ət seçimi. added: əlavələr və əlavə souslar. without: müştərinin çıxardığı qatlar. open: roll bükülməmiş, dönər və kalzone bağlanmamış görünür. */
export function recipeScene(build: Build, recipe: string, pics: string[], added: string[], id: string, without: string[] = [], open = false): Scene {
  if (build === "roll" || build === "doner") return wrapRecipe(recipe, pics, added, id, without, !open);
  const extra = build === "burger" ? added.map(burgerLayer) : added.filter((pic) => !(pic in drizzles)).map((pic) => pizzaLayer.get(pic)!);
  const names = recipe.split(" ");
  if (names[0] === "kalzone") return calzoneScene([...names.slice(1).filter((name) => !without.includes(name)), ...extra], pour(added), !open);
  const last = names.at(-1)!;
  const closed = last.startsWith("qapaq-") || (build === "burger" && names[0] === "toyuq");
  // Burgerdə birinci və sonuncu qat çörəkdir və ya onu əvəz edir: içlik kimi çıxarılmır
  const left = (list: string[]) => list.filter((name, i) => (build === "burger" && (i === 0 || i === list.length - 1)) || !without.includes(name));
  const full = (list: string[]) => left(list).toSpliced(left(list).length - Number(closed), 0, ...extra);
  const lid = build === "burger" && closed ? (open ? "açıq" : "bağlı") : undefined;
  let stack: Stack;
  if (isSliders(id)) {
    const parts = sliderFillings.map((filling, i) => {
      const one = shrink(place("burger", full(names.map((name) => (name === "cedar" ? filling : name))), lid), 0.48, (i - 1) * 340, i === 1 ? -110 : 0);
      return { ...one, layers: one.layers.map((l) => ({ ...l, key: `${i}-${l.key}`, col: i })) };
    });
    stack = { layers: parts.flatMap((p) => p.layers), ground: parts.flatMap((p) => p.ground) };
  } else {
    stack = place(build, full(names), lid);
    if (id.endsWith(".papa-miks")) names.slice(3, 7).forEach((name, i) => stack.layers.filter((l) => l.key === `${name}-1`).forEach((l) => { l.quarter = i; })); // dörd dadın hər biri öz rübündə
    if (isSmall(id)) stack = shrink(stack, 0.8);
    if (build === "pizza") stack.layers.push(...pour(added));
  }
  return { ...sceneFor(build, stack, open), assemble: true };
}
