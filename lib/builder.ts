import files from "./qatlar.json";

/** "Özünüz yığın" məhsulunun növü. Qatlar Blender modellərindən render olunub: scripts/blender, scripts/qatlar.mjs */
export type Build = "burger" | "pizza";

/** Bütün qatların ortaq kadrı, piksellə */
export const FRAME = { w: 1120, h: 747 };
/** Kadrda 1 sm neçə pikseldir: burger qatlarının hündürlüyü santimetrlədir */
const CM = 1120 / 18.6;
/** Burgerin altı kadrda haradadır */
const GROUND = FRAME.h - 2.1 * CM;

export type Layer = { key: string; src: string; x: number; y: number; w: number; h: number; particleSrc?: string; flip?: boolean };
/** Çəkiləcək şəkil: arxa fon və üstündəki qatlar. w, h: koordinatların ölçüsü. clip: qatlar yalnız bu maskanın içində görünür. */
export type Scene = { w: number; h: number; base: string; layers: Layer[]; shadow?: boolean; clip?: string };

/** Burger qatının üstündəkini neçə sm qaldırdığı. scripts/blender/burger.py-dakı LAYERS ilə eynidir. */
const lift: Record<string, number> = {
  "alt-kuncut": 1.9, "alt-tund": 1.9, mal: 1.15, toyuq: 1.5, cedar: 0.2, "ag-pendir": 0.2,
  ketcup: 0.18, mayonez: 0.18, barbekyu: 0.18, aci: 0.18, xiyar: 0.42, xalapenyo: 0.36, pomidor: 0.55, sogan: 0.42, kahi: 0.4,
};

function burger(has: (pic: string) => boolean, finished: boolean): string[] {
  if (!["bulka-tund", "bulka-sade", "bulka-kuncut"].some(has)) return [];
  const dark = has("bulka-tund");
  const one = (...pics: string[]) => pics.filter(has);
  const cheese = one("cedar", "ag-pendir");
  const meat = has("mal-2") ? ["mal", ...cheese, "mal", ...cheese] : [...one("mal", "toyuq"), ...cheese];
  return [
    dark ? "alt-tund" : "alt-kuncut",
    ...meat,
    ...["ketcup", "mayonez", "barbekyu", "aci"].filter((s) => has(`sous-${s}`)),
    ...one("kahi", "pomidor", "xiyar", "xalapenyo", "sogan"),
    ...(finished ? [dark ? "qapaq-tund" : has("bulka-sade") ? "qapaq-sade" : "qapaq-kuncut"] : []),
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
export function layersOf(build: Build, pics: string[], finished = true): Layer[] {
  const has = (pic: string) => pics.includes(pic);
  const names = (build === "burger" ? burger(has, finished) : pizza.filter(([pic]) => has(pic)).map(([, layer]) => layer)).filter((name) => `${build}/${name}` in files);
  const seen: Record<string, number> = {};
  let z = 0;
  const layers = names.map((name) => {
    const n = (seen[name] = (seen[name] ?? 0) + 1);
    const [x, y, w, h] = (files as Record<string, number[]>)[`${build}/${name}`];
    // İkinci kotlet və pendir güzgü əksidir ki, birincinin surəti kimi görünməsin
    const topping = build === "pizza" && pizza.find(([, id]) => id === name);
    const particleSrc = topping && !/^(klassik|nazik|sous-|mozzarella|dord-pendir)/.test(topping[0]) ? picOf(topping[0]) : undefined;
    const layer = { particleSrc, key: `${name}-${n}`, src: `/qatlar/${build}/${name}.webp`, x: n > 1 ? FRAME.w - x - w : x, y: y - z * CM, w, h, flip: n > 1 };
    if (build === "burger") z += (lift[name] ?? 0) * Math.cos((8 * Math.PI) / 180);
    return layer;
  });
  // Çox hündür burger kadra sığana qədər kiçilir, altı yerində qalır
  const top = Math.min(...layers.map((l) => l.y));
  const k = Math.min(1, (GROUND - 28) / (GROUND - top));
  return k === 1 ? layers : layers.map((l) => ({ ...l, x: FRAME.w / 2 + (l.x - FRAME.w / 2) * k, y: GROUND + (l.y - GROUND) * k, w: l.w * k, h: l.h * k }));
}

export const buildScene = (build: Build, pics: string[], finished = true): Scene => ({ ...FRAME, base: `/qatlar/${build}/fon.webp`, layers: layersOf(build, pics, finished), shadow: build === "burger" });

/** Seçimin kiçik şəkli */
export const picOf = (pic: string) => `/qatlar/kicik/${pic}.webp`;
