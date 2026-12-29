import type { Layer, Scene } from "./builder";
import data from "./doner.json";

/*
 * Roll və dönər: içlik açıq lavaşın və ya çörəyin üstünə yığılır, sonra lavaş bükülür, çörəyin qapağı bağlanır.
 * Şəkillər scripts/blender/doner_render.py ilə render olunub, scripts/doner.mjs ilə hazırlanıb.
 */

type Box = number[];
const files = data.files as Record<string, Box>;
const lift = data.lift as Record<string, number>;
const folds = data.folds as Record<string, (number | null)[][]>;
/** Qapağın hər kadrda neçə dərəcə açıq olduğu */
const degs = data.degs as Record<string, number[]>;

const FRAME = { w: 1120, h: 747 };
/** Kadrda 1 sm neçə pikseldir. Kamera 30° yuxarıdan baxır: 1 sm hündürlük ekranda cos 30° qədərdir. */
const CM = FRAME.w / 33;
const UP = Math.cos(Math.PI / 6) * CM;
/** İçliyin mərkəzi (0, 0, 0) kadrda haradadır */
const O = { x: FRAME.w / 2, y: FRAME.h / 2 + 2.08 * CM };

/** Yeməyin fondakı pizza taxtasının üstündəki ölçüsü: lavaş çörəkdən enlidir */
const FIT = { wrap: 0.78, loaf: 0.9 };
/** Lavaşın bükülmə kadrları adi kadrdan nə qədər hündürdür, artığı yuxarıdadır (scripts/blender/doner_render.py, TALL) */
const TALL = 60 / 560;
/** Qapağın kadrları bu qədər geniş çəkilib (scripts/blender/doner_render.py, LID) */
const LID = 1.4;

/** Çörəyin ölçüləri scripts/blender/doner.py-dakı BREADS və TURN ilə eynidir: yarımuzunluq, yarımen, alt yarının hündürlüyü, çəp duruşu */
type Loaf = { half: number; wide: number; low: number; turn: number; near: { k: number; dy: number } };
/** z: içliyin oturduğu hündürlük. zoom, dy: açıq çörəyin kadrdakı ölçüsü və yeri. loaf: yarılmış çörək, olmasa düz lavaşdır. */
const breads: Record<string, { z: number; view: "uzun" | "corek" | "girde"; zoom: number; dy: number; loaf?: Loaf }> = {
  lavas: { z: 0.1, view: "uzun", zoom: 1, dy: 0 },
  lahmacun: { z: 0.15, view: "uzun", zoom: 1, dy: 0 },
  tendir: { z: 1.13, view: "corek", zoom: 1, dy: 20, loaf: { half: 12.5, wide: 5.5, low: 2.3, turn: 9, near: { k: 1.13, dy: 5 } } },
  turk: { z: 1.18, view: "corek", zoom: 1, dy: 20, loaf: { half: 12.4, wide: 4.9, low: 2.4, turn: 9, near: { k: 1.15, dy: 5 } } },
  tombik: { z: 1.73, view: "girde", zoom: 1.02, dy: 60, loaf: { half: 7.2, wide: 7, low: 2.2, turn: 0, near: { k: 1.36, dy: -42 } } },
};
/** Bağlı qapağın mümkün bucaqları (doner.py, SHUT) */
const SHUT = [12, 19, 26];
export const isWrapBread = (name: string) => name in breads;

const sauces = ["mayonez", "ranc", "ketcup", "barbekyu", "aci"];
const meats = ["et-doner", "toyuq-doner", "strips", "baliq", "kotlet"];
/** Müştəri özü yığanda qatların sırası, aşağıdan yuxarı */
const order = ["kahi", "kelem", ...meats, "kartof", "fri", "pendir", "ag-pendir", "pomidor", "xiyar", "teze-xiyar", "xalapenyo", "zeytun", "sogan", "goyerti", ...sauces];
/** Rulonun ağzında geridən önə: göyərti kənarda, sous ən öndə */
const mouth = ["kahi", "kelem", "goyerti", ...meats, "fri", "kartof", "pendir", "ag-pendir", "teze-xiyar", "xiyar", "pomidor", "zeytun", "xalapenyo", "sogan", ...sauces];

/** Seçimin şəkli (public/qatlar/kicik) → qat. "-2" ikiqat deməkdir. */
const layersOfPic = (pic: string): string[] => {
  const twice = pic.endsWith("-2");
  const name = pic.replace(/^sous-/, "").replace(/-2$/, "");
  const layer = { mal: "kotlet", "erimis-pendir": "pendir", cili: "ketcup" }[name] ?? name;
  return order.includes(layer) ? (twice ? [layer, layer] : [layer]) : [];
};

const layer = (key: string, name: string, dx = 0, dy = 0): Layer => {
  const [x, y, w, h] = files[name];
  return { key, src: `/qatlar/doner/${name}.webp`, x: x + dx, y: y + dy, w, h };
};
const around = (l: Layer, k: number, dy = 0): Layer => ({ ...l, x: O.x + (l.x - O.x) * k, y: O.y + (l.y - O.y) * k + dy, w: l.w * k, h: l.h * k });

const greens = ["kahi", "kelem"];
/** Topaların çörəkdəki yeri, sm: x sağa, y arxaya */
const zigzag = (n: number, half: number, back: number, front: number) => Array.from({ length: n }, (_, i) => [-half + (2 * half * (i + 0.5)) / n, i % 2 ? front : back]);
const disc = (n: number, r: number) => Array.from({ length: n }, (_, i) => [r * Math.sqrt((i + 0.5) / n) * Math.cos(i * 2.4 + 0.5), r * Math.sqrt((i + 0.5) / n) * Math.sin(i * 2.4 + 0.5)]).sort((a, b) => b[1] - a[1]);
const places = {
  corek: { meat: zigzag(6, 9.6, 0.9, -0.3), top: zigzag(10, 9.8, 0.3, -1.6) },
  uzun: { meat: zigzag(6, 9, 1.2, -0.6), top: zigzag(10, 8.4, 0.7, -1.4) },
  girde: { meat: disc(6, 4.6), top: disc(10, 5) },
};

/**
 * Çox inqrediyent bütöv qatlarla yığılanda havada duran qülləyə oxşayır. Ona görə hər növ kiçik topalara bölünür və topalar yan-yana düzülür:
 * altda kahı, sonra ətlər, üstdə qarışıq tərəvəz. Hündürlük inqrediyentlərin sayından asılı olmur.
 */
function heaps(b: (typeof breads)[string], names: string[]): { pile: Layer[]; z: number } {
  const kinds = [...new Set(names)];
  const pile: Layer[] = [];
  let z = b.z;
  const full = (name: string, part = 1) => {
    pile.push(layer(`${name}-1`, `${b.view}-${name}`, 0, -z * UP));
    z += lift[`${b.view}-${name}`] * part;
  };
  const t = ((b.loaf?.turn ?? 0) * Math.PI) / 180;
  const spread = (list: string[], where: number[][], size: number) => {
    where
      .map(([x, y], i) => ({ x, y, name: list[i % list.length], twin: Math.floor(i / list.length) % 2 === 1, i }))
      .sort((p, q) => q.y - p.y) // arxadakı topa əvvəl çəkilir
      .forEach(({ x, y, name, twin, i }) => {
        const l = around(layer(`${name}-topa${size}-${i}`, `topa-${name}${twin ? "-2" : ""}`), name === "fri" ? size * 0.72 : size); // kartof çubuqları uzundur, topadan bayıra çıxmasın
        const [side, back] = [x * Math.cos(t) - y * Math.sin(t), x * Math.sin(t) + y * Math.cos(t)];
        pile.push({ ...l, x: l.x + side * CM, y: l.y - (back / 2) * CM - z * UP });
      });
  };
  const pick = (list: string[]) => kinds.filter((k) => list.includes(k));
  const meat = pick(meats);
  const top = kinds.filter((k) => ![...greens, ...meats, ...sauces, "pendir"].includes(k));
  pick(greens).forEach((g) => full(g, 0.6));
  if (meat.length > 1) { spread(meat, places[b.view].meat, 1.1); z += 1; } else meat.forEach((m) => full(m));
  pick(["pendir"]).forEach((c) => full(c));
  if (top.length > 2) { spread(top, places[b.view].top, b.view === "girde" ? 0.85 : 1); z += 0.7; } else top.forEach((k) => full(k));
  pick(sauces).forEach((s) => full(s));
  return { pile, z };
}

function scene(bread: string | undefined, fillings: string[], closed: boolean, zoom = 1): Scene {
  const b = breads[bread ?? "lavas"];
  // Sous ən sonda, hər şeyin üstünə çəkilir
  const names = [...fillings.filter((f) => !sauces.includes(f)), ...fillings.filter((f) => sauces.includes(f))];

  const seen: Record<string, number> = {};
  let z = b.z;
  const kinds = new Set(names);
  const count = (list: string[]) => list.filter((k) => kinds.has(k)).length;
  const many = count(meats) > 1 || count(order.filter((k) => ![...greens, ...meats, ...sauces, "pendir"].includes(k))) > 2;
  const mixed = many ? heaps(b, names) : undefined;
  const pile = mixed?.pile ?? names.map((name) => {
    const n = (seen[name] = (seen[name] ?? 0) + 1);
    // Eyni içliyin ikinci qatı başqa cür düzülüb ki, birincinin surəti kimi görünməsin
    const file = `${b.view}-${name}`;
    const l = layer(`${name}-${n}`, n % 2 === 0 && `${file}-2` in files ? `${file}-2` : file, 0, -z * UP);
    z += lift[file];
    return l;
  });
  if (mixed) z = mixed.z;
  const fit = (l: Layer) => around(l, b.zoom * zoom, b.dy);
  const common = { ...FRAME, base: "/qatlar/doner/fon.webp", wrap: true, zoom: b.loaf ? FIT.loaf : FIT.wrap };
  if (!bread) return { ...common, layers: pile.map(fit) };

  const cell = { key: "", src: "", x: 0, y: 0, ...FRAME };
  const sheet = { closed, sheet: `/qatlar/doner/${bread}-kadr.webp`, cols: data.cols };
  if (!b.loaf) return {
    ...common, layers: [fit(layer(`${bread}-acq`, bread)), ...pile.map(fit)],
    fold: { ...sheet, frames: folds[bread], at: fit({ ...cell, y: -TALL * FRAME.w, h: FRAME.h + TALL * FRAME.w }), whole: true, done: [layer(`${bread}-son`, `${bread}-son`), layer("kagiz", "kagiz"), ...mouth.filter((m) => names.includes(m)).map((m) => layer(`uc-${m}`, `uc-${m}`))].map(fit) },
  };

  // Qapaq içliyin üstünə söykənir: içlik hündürdürsə, çörək daha aralı qalır
  const { half, wide, low, turn, near } = b.loaf;
  const need = (Math.atan2(Math.max(0, z - low + 0.4), 1.15 * wide) * 180) / Math.PI;
  const shut = SHUT.reduce((a, d) => (Math.abs(d - need) < Math.abs(a - need) ? d : a));
  const steps = degs[bread].filter((d) => d >= shut);
  const t = (turn * Math.PI) / 180;
  /** Qapağın ucunun modeldəki yeri çəp duruşla birgə ekrana köçürülür */
  const tip = (deg: number, side: number) => {
    const a = (deg * Math.PI) / 180;
    const [x, y, h] = [half * side, wide * (1 - Math.cos(a)), low + wide * Math.sin(a) + 0.4];
    const back = x * Math.sin(t) + y * Math.cos(t);
    const p = fit({ key: "", src: "", x: O.x + (x * Math.cos(t) - y * Math.sin(t)) * CM, y: O.y - (back / 2) * CM - h * UP, w: 0, h: 0 });
    return [p.x, p.y];
  };
  return {
    ...common,
    // Alt çörəyin ön kənarı ("-on") sonda çəkilir: içlik onun arxasında, çörəyin içində oturur
    layers: [layer(`${bread}-acq`, `${bread}-ust`), layer(bread, bread), ...pile, layer(`${bread}-on`, `${bread}-on`)].map(fit),
    fold: {
      ...sheet, frames: folds[bread].slice(0, steps.length), near, edges: steps.map((d) => [...tip(d, -1), ...tip(d, 1)]), whole: false,
      at: fit({ ...cell, x: (FRAME.w * (1 - LID)) / 2, y: (FRAME.h * (1 - LID)) / 2, w: FRAME.w * LID, h: FRAME.h * LID }),
      done: [fit(layer(`${bread}-qapaq`, `${bread}-qapaq${shut}`))],
    },
  };
}

/** Müştərinin özü yığdığı. Rollda lavaş əvvəlcədən sərilib, dönərdə çörəyi müştəri seçir. */
export function wrapBuild(build: "roll" | "doner", pics: string[], closed: boolean): Scene {
  const bread = pics.find(isWrapBread) ?? (build === "roll" ? "lavas" : undefined);
  const chosen = pics.flatMap(layersOfPic);
  return scene(bread, order.flatMap((name) => chosen.filter((c) => c === name)), closed);
}

/** Menyudakı resept: birinci söz çörəkdir, "qab" açıq qalan lavaşdır. pics: çörək və ət seçimi, reseptdəkini əvəz edir. added: əlavələr. */
export function wrapRecipe(recipe: string, pics: string[], added: string[], id: string, without: string[], closed: boolean): Scene {
  const [first, ...names] = recipe.split(" ");
  const twice = pics.filter((p) => p.endsWith("-2")).flatMap(layersOfPic);
  const fillings = names.flatMap((n) => (without.includes(n) ? [] : twice.includes(n) ? [n, n] : [n]));
  const more = added.flatMap(layersOfPic).sort((a, b) => order.indexOf(a) - order.indexOf(b));
  const made = scene(first === "qab" ? "lavas" : (pics.find(isWrapBread) ?? first), [...fillings, ...more], closed, id.endsWith(".i-tvister") ? 0.82 : 1);
  return { ...made, fold: first === "qab" ? undefined : made.fold, assemble: true };
}

/** Roll və dönərin içliyi. Adları lib/without.ts-dəki kimidir: siyahıda, səbətdə, kiçik şəkli. */
export function wrapWording(layer: string, text: string): [label: string, name: string, pic: string] {
  const kind = text.match(/(sezar|teriyaki) sousu/i)?.[1];
  const sauce = kind ? `${kind[0].toLocaleUpperCase("az")}${kind.slice(1)} sous` : "Sous";
  switch (layer) {
    case "et-doner": return /mal əti/i.test(text) ? ["Mal əti", "Mal ətsiz", layer] : ["Ət", "Ətsiz", layer];
    case "toyuq-doner": case "strips": return ["Toyuq", "Toyuqsuz", layer];
    case "kotlet": return ["Kotlet", "Kotletsiz", "mal"];
    case "kartof": return ["Kartof", "Kartofsuz", layer];
    case "fri": return ["Kartof fri", "Kartof frisiz", layer];
    case "kahi": return ["Kahı", "Kahısız", layer];
    case "kelem": return ["Kələm", "Kələmsiz", layer];
    case "goyerti": return ["Göyərti", "Göyərtisiz", layer];
    case "teze-xiyar": return ["Xiyar", "Xiyarsız", layer];
    case "zeytun": return ["Qara zeytun", "Zeytunsuz", layer];
    case "pendir": return [/ərimiş/i.test(text) ? "Ərimiş pendir" : "Pendir", "Pendirsiz", "erimis-pendir"];
    case "aci": return ["Acı sous", "Acı soussuz", "sous-aci"];
    case "ketcup": return ["Ketçup", "Ketçupsuz", "sous-ketcup"];
    case "mayonez": case "ranc": case "barbekyu":
      if (/iki sous/i.test(text)) return ["Mayonez", "Mayonezsiz", "sous-mayonez"];
      return [kind ? `${sauce}u` : sauce, `${sauce}suz`, `sous-${layer}`];
    case "pomidor": return ["Pomidor", "Pomidorsuz", layer];
    case "xiyar": return ["Turşu xiyar", "Turşu xiyarsız", layer];
    case "xalapenyo": return /acı bibər/i.test(text) ? ["Acı bibər", "Acı bibərsiz", layer] : ["Xalapenyo", "Xalapenyosuz", layer];
    case "sogan": return ["Soğan", "Soğansız", layer];
    case "baliq": return ["Balıq", "Balıqsız", layer];
    case "ag-pendir": return ["Ağ pendir", "Ağ pendirsiz", layer];
    default: throw new Error(`Çıxarılan içliyin adı yoxdur: ${layer}`);
  }
}
