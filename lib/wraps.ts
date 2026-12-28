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

const FRAME = { w: 1120, h: 747 };
/** Kadrda 1 sm neçə pikseldir. Kamera 30° yuxarıdan baxır: 1 sm hündürlük ekranda cos 30° qədərdir. */
const CM = FRAME.w / 33;
const UP = Math.cos(Math.PI / 6) * CM;
/** İçliyin mərkəzi (0, 0, 0) kadrda haradadır */
const O = { x: FRAME.w / 2, y: FRAME.h / 2 + 2.08 * CM };

/** Qapağın kadrları bu qədər geniş çəkilib (scripts/blender/doner_render.py, LID) */
const LID = 1.4;

/** z: içliyin oturduğu hündürlük. fill: içliyin ensizləşməsi. zoom, dy: çörəyin kadrdakı ölçüsü və yeri. */
const breads: Record<string, { flat?: boolean; z: number; view: "uzun" | "girde"; fill: number; zoom: number; dy: number }> = {
  lavas: { flat: true, z: 0.1, view: "uzun", fill: 1, zoom: 1, dy: 0 },
  lahmacun: { flat: true, z: 0.15, view: "uzun", fill: 1, zoom: 1, dy: 0 },
  tendir: { z: 1.4, view: "uzun", fill: 0.9, zoom: 1.08, dy: 40 },
  turk: { z: 1.7, view: "uzun", fill: 0.95, zoom: 1.08, dy: 40 },
  tombik: { z: 1.5, view: "girde", fill: 1, zoom: 1.4, dy: 85 },
};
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
  const layer = { mal: "kotlet", "erimis-pendir": "pendir" }[name] ?? name;
  return order.includes(layer) ? (twice ? [layer, layer] : [layer]) : [];
};

const layer = (key: string, name: string, dx = 0, dy = 0): Layer => {
  const [x, y, w, h] = files[name];
  return { key, src: `/qatlar/doner/${name}.webp`, x: x + dx, y: y + dy, w, h };
};
const around = (l: Layer, k: number, dy = 0): Layer => ({ ...l, x: O.x + (l.x - O.x) * k, y: O.y + (l.y - O.y) * k + dy, w: l.w * k, h: l.h * k });

function scene(bread: string | undefined, fillings: string[], closed: boolean, zoom = 1): Scene {
  const b = breads[bread ?? "lavas"];
  // Çörəkdə sous ətin üstünə çəkilir, lavaşda isə ən sonda
  const sauce = fillings.filter((f) => sauces.includes(f));
  const rest = fillings.filter((f) => !sauces.includes(f));
  const at = rest.findLastIndex((f) => meats.includes(f)) + 1 || rest.length;
  const names = b.flat ? [...rest, ...sauce] : rest.toSpliced(at, 0, ...sauce);

  const seen: Record<string, number> = {};
  let z = b.z;
  const pile = names.map((name) => {
    const n = (seen[name] = (seen[name] ?? 0) + 1);
    const l = around(layer(`${name}-${n}`, `${b.view}-${name}`), b.fill);
    // Eyni içliyin ikinci qatı güzgü əksidir ki, birincinin surəti kimi görünməsin
    const placed = { ...l, x: n % 2 ? l.x : FRAME.w - l.x - l.w, y: l.y - z * UP, flip: n % 2 === 0 };
    z += lift[name];
    return placed;
  });
  const fit = (l: Layer) => around(l, b.zoom * zoom, b.dy);
  const common = { ...FRAME, base: "/qatlar/doner/fon.webp", wrap: true };
  if (!bread) return { ...common, layers: pile.map(fit) };

  const rise = Math.max(0, z - b.z - 0.5) * UP;
  const done = b.flat
    ? [layer(`${bread}-son`, `${bread}-son`), ...mouth.filter((m) => names.includes(m)).map((m) => layer(`uc-${m}`, `uc-${m}`))]
    : [layer(`${bread}-qapaq`, `${bread}-qapaq`, 0, -rise)];
  return {
    ...common,
    layers: [fit(layer(`${bread}-acq`, b.flat ? bread : `${bread}-ust`)), ...(b.flat ? [] : [fit(layer(bread, bread))]), ...pile.map(fit)],
    fold: {
      closed, sheet: `/qatlar/doner/${bread}-kadr.webp`, cols: data.cols, frames: folds[bread],
      at: fit(b.flat ? { key: "", src: "", x: 0, y: 0, ...FRAME } : { key: "", src: "", x: (FRAME.w * (1 - LID)) / 2, y: (FRAME.h * (1 - LID)) / 2, w: FRAME.w * LID, h: FRAME.h * LID }), rise: b.flat ? 0 : rise * b.zoom * zoom,
      whole: !!b.flat, done: done.map(fit),
    },
  };
}

/** Müştərinin özü yığdığı. Rollda lavaş əvvəlcədən sərilib, dönərdə çörəyi müştəri seçir. */
export function wrapBuild(build: "roll" | "doner", pics: string[], closed: boolean): Scene {
  const bread = pics.find(isWrapBread) ?? (build === "roll" ? "lavas" : undefined);
  const chosen = pics.flatMap(layersOfPic);
  return scene(bread, order.flatMap((name) => chosen.filter((c) => c === name)), closed);
}

/** Menyudakı resept: birinci söz çörəkdir, "qab" açıq qalan lavaşdır. Çörək seçimi varsa, onu əvəz edir. */
export function wrapRecipe(recipe: string, pics: string[], id: string, without: string[], closed: boolean): Scene {
  const [first, ...names] = recipe.split(" ");
  const twice = pics.filter((p) => p.endsWith("-2")).flatMap(layersOfPic);
  const fillings = names.flatMap((n) => (without.includes(n) ? [] : twice.includes(n) ? [n, n] : [n]));
  const made = scene(first === "qab" ? "lavas" : (pics.find(isWrapBread) ?? first), fillings, closed, id.endsWith(".i-tvister") ? 0.82 : 1);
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
