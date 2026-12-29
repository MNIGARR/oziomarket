/**
 * Roll və dönər renderlərini sayt üçün hazırlayır: node scripts/doner.mjs RENDER_QOVLUĞU [fon|qat|kadr|kart|kicik ...]
 * Hissələrin adı verilməsə, hamısı hazırlanır. Verilsə, qalan şəkillər və ölçülər olduğu kimi qalır.
 * Renderlər: blender -b --factory-startup -P scripts/blender/doner_render.py
 * Qatların kadrdakı yeri, hündürlüyü və bükülmə kadrlarının sırası lib/doner.json-a yazılır.
 */
import { mkdir, readFile, readdir, writeFile } from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";

const [from, ...parts] = process.argv.slice(2);
const want = (part) => !parts.length || parts.includes(part);
const out = "public/qatlar/doner";
const W = 1120, H = 747, COLS = 6, CELL = [560, 374], LID = 1.4, TALL = 60;
/** Rollun taxtanın üstündəki ölçüsü (lib/wraps.ts) */
const FIT = 0.78;
await mkdir(out, { recursive: true });
const json = async (file) => JSON.parse(await readFile(path.join(from, file), "utf8"));

const old = JSON.parse(await readFile("lib/doner.json", "utf8").catch(() => "{}"));
if (want("fon")) await sharp(path.join(from, "fon/fon.png")).resize(W, H).flatten().webp({ quality: 80 }).toFile(`${out}/fon.webp`);

/** Kölgə kadrın kənarında sönür: kiçildiləndə düz kəsilmiş xətt görünməsin */
async function faded(src, edge = 48) {
  const { data, info } = await sharp(src).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const { width: w, height: h } = info;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const d = Math.min(x, y, w - 1 - x, h - 1 - y) / edge;
    if (d < 1) data[(y * w + x) * 4 + 3] *= d * d * (3 - 2 * d);
  }
  return sharp(data, { raw: { width: w, height: h, channels: 4 } }).png().toBuffer();
}

/** Çörəyin üstündə qara kölgə boz görünür, ona görə kölgələr isti qəhvəyidir */
const SHADE = [58, 26, 8];
/** Yeməyin kölgəsi: zəiflədilir ki, qatlar yığılanda qaralmasın, soft: yan ucları sönür */
async function lighter(src, much, soft = 0) {
  const { data, info } = await sharp(src).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const w = info.width, dark = (i) => data[i] + data[i + 1] + data[i + 2] < 12 && data[i + 3] < 250;
  let [a, b] = [w, 0];
  if (soft) for (let i = 0; i < data.length; i += 4) if (data[i + 3] > 12 && dark(i)) { const x = (i / 4) % w; a = Math.min(a, x); b = Math.max(b, x); }
  for (let i = 0; i < data.length; i += 4) if (dark(i)) {
    const x = (i / 4) % w, t = soft ? Math.max(0, Math.min(1, (x - a) / soft, (b - x) / soft)) : 1;
    data[i + 3] *= much * t * t * (3 - 2 * t);
    data.set(SHADE, i);
  }
  return sharp(data, { raw: { width: w, height: info.height, channels: 4 } }).png().toBuffer();
}
const ready = (src, name) => (name.includes("-qapaq") ? lighter(src, 0.75, 260) : path.basename(path.dirname(src)) === "corek" ? lighter(src, 0.8).then((shaded) => faded(shaded)) : lighter(src, 0.35));

/** Boş kənarı kəsilir. Şəkil kadrdan 1.35 dəfə böyük saxlanır: yaxınlaşdırılanda da aydın qalır. */
const files = want("qat") ? {} : old.files;
if (want("qat")) {
  const layers = (await Promise.all(["corek", "iclik"].map(async (dir) => (await readdir(path.join(from, dir))).filter((f) => f.endsWith(".png")).map((f) => path.join(from, dir, f))))).flat();
  await Promise.all(layers.map(async (src) => {
    const name = path.parse(src).name;
    const wide = name.endsWith("-ust") ? LID : 1; // açıq qapaq daha geniş kadrdadır
    const k = (await sharp(src).metadata()).width / (W * wide);
    const { data, info } = await sharp(await ready(src, name)).trim({ background: "#00000000", threshold: 2 }).webp({ quality: 82, alphaQuality: 88 }).toBuffer({ resolveWithObject: true });
    await writeFile(`${out}/${name}.webp`, data);
    files[name] = [-info.trimOffsetLeft / k - (W * (wide - 1)) / 2, -info.trimOffsetTop / k - (H * (wide - 1)) / 2, info.width / k, info.height / k].map((n) => Math.round(n * 10) / 10);
  }));
}

/** Bükülmə kadrları bir vərəqdə: hər kadrda [içliyin altındakı xana, üstündəki xana] */
const plan = {};
if (want("kadr")) for (const f of await readdir(path.join(from, "kadr"))) if (f.endsWith(".json")) plan[path.parse(f).name] = await json(`kadr/${f}`);
const folds = { ...old.folds }, degs = { ...old.degs };
for (const [bread, p] of Object.entries(plan)) {
  const frames = p.cells ?? p;
  if (p.degs) degs[bread] = p.degs;
  const names = frames.flat().filter(Boolean);
  folds[bread] = frames.map((f) => f.map((n) => (n ? names.indexOf(n) : null)));
  const h = CELL[1] + (p.degs ? 0 : TALL); // lavaşın kadrı yuxarıya doğru hündürdür
  await sharp({ create: { width: CELL[0] * COLS, height: h * Math.ceil(names.length / COLS), channels: 4, background: "#00000000" } })
    .composite((await Promise.all(names.map((n) => lighter(path.join(from, "kadr", `${n}.png`), 0.8).then((shaded) => faded(shaded, 26))))).map((input, i) => ({ input, left: (i % COLS) * CELL[0], top: Math.floor(i / COLS) * h })))
    .webp({ quality: 72, alphaQuality: 80 }).toFile(`${out}/${bread}-kadr.webp`);
}

const lift = want("qat") ? {} : old.lift;
if (want("qat")) for (const f of await readdir(path.join(from, "iclik"))) if (f.endsWith(".json")) lift[path.parse(f).name] = await json(`iclik/${f}`);
const lines = (o) => `{\n${Object.keys(o).sort().map((k) => `  ${JSON.stringify(k)}: ${JSON.stringify(o[k])}`).join(",\n")}\n }`;
await writeFile("lib/doner.json", `{\n "cols": ${COLS},\n "files": ${lines(files)},\n "lift": ${lines(lift)},\n "folds": ${lines(folds)},\n "degs": ${lines(degs)}\n}\n`);

// Menyu şəkilləri: dönər bütöv render olunub, roll isə saytdakı kimi hazır qatlardan yığılır
if (want("kart")) {
  await sharp(path.join(from, "kart/doner.png")).resize(640, 480).flatten().webp({ quality: 86 }).toFile("public/qatlar/doner.webp");
  const k = (640 / W) * FIT;
  const roll = await Promise.all(["lavas-son", "kagiz", "uc-kahi", "uc-strips", "uc-pomidor", "uc-mayonez"].map(async (name) => {
    const [x, y, w, h] = files[name];
    return { input: await sharp(`${out}/${name}.webp`).resize(Math.round(w * k), Math.round(h * k)).png().toBuffer(), left: Math.round(320 + (x - W / 2) * k), top: Math.round(240 + (y - H / 2) * k) };
  }));
  await sharp(await sharp(path.join(from, "fon/fon-kart.png")).resize(640, 480).toBuffer()).composite(roll).flatten().webp({ quality: 86 }).toFile("public/qatlar/roll.webp");
}

// Seçimlərin kiçik şəkilləri. Burger və pizzada da olan inqrediyentlərin öz şəkli qalır.
if (want("kicik")) {
  const thumb = { pendir: "erimis-pendir", ...Object.fromEntries(["et-doner", "toyuq-doner", "strips", "kelem", "goyerti", "teze-xiyar", "lavas", "lahmacun", "tendir", "turk", "tombik"].map((n) => [n, n])) };
  for (const [name, to] of Object.entries(thumb)) await sharp(path.join(from, "kicik", `${name}.png`)).resize(200, 200).webp({ quality: 84 }).toFile(`public/qatlar/kicik/${to}.webp`);
  for (const name of ["et-doner", "toyuq-doner"]) { // ikiqat: iki qalaq üst-üstə
    const one = await sharp(path.join(from, "kicik", `${name}.png`)).resize(150, 150).png().toBuffer();
    await sharp({ create: { width: 200, height: 200, channels: 4, background: "#00000000" } })
      .composite([{ input: one, left: 4, top: 8 }, { input: one, left: 46, top: 48 }]).webp({ quality: 84 }).toFile(`public/qatlar/kicik/${name}-2.webp`);
  }
}
console.log(Object.keys(files).length, "qat");
