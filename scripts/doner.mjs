/**
 * Roll və dönər renderlərini sayt üçün hazırlayır: node scripts/doner.mjs RENDER_QOVLUĞU
 * Renderlər: blender -b --factory-startup -P scripts/blender/doner_render.py
 * Qatların kadrdakı yeri, hündürlüyü və bükülmə kadrlarının sırası lib/doner.json-a yazılır.
 */
import { mkdir, readFile, readdir, writeFile } from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";

const from = process.argv[2];
const out = "public/qatlar/doner";
const W = 1120, H = 747, COLS = 6, CELL = [560, 374];
await mkdir(out, { recursive: true });
const json = async (file) => JSON.parse(await readFile(path.join(from, file), "utf8"));

await sharp(path.join(from, "fon/fon.png")).resize(W, H).flatten().webp({ quality: 80 }).toFile(`${out}/fon.webp`);

/** Kölgə kadrın kənarında sönür: kiçildiləndə düz kəsilmiş xətt görünməsin */
async function faded(src) {
  const { data, info } = await sharp(src).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const { width: w, height: h } = info;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const d = Math.min(x, y, w - 1 - x, h - 1 - y) / 48;
    if (d < 1) data[(y * w + x) * 4 + 3] *= d * d * (3 - 2 * d);
  }
  return sharp(data, { raw: { width: w, height: h, channels: 4 } }).png().toBuffer();
}

// Menyu şəkilləri: dönər bütöv render olunub, roll isə saytdakı kimi qatlardan yığılır
await sharp(path.join(from, "kart/doner.png")).resize(640, 480).flatten().webp({ quality: 86 }).toFile("public/qatlar/doner.webp");
const roll = [await faded(path.join(from, "corek/lavas-son.png")), ...["kahi", "strips", "pomidor", "mayonez"].map((n) => path.join(from, `iclik/uc-${n}.png`))];
const small = await Promise.all(roll.map(async (input) => ({ input: await sharp(input).resize(620, 413).png().toBuffer(), left: 10, top: 34 })));
await sharp(path.join(from, "fon/fon.png")).resize(720, 480).extract({ left: 40, top: 0, width: 640, height: 480 }).composite(small).flatten().webp({ quality: 86 }).toFile("public/qatlar/roll.webp");

/** Boş kənarı kəsilir. Şəkil kadrdan 1.35 dəfə böyük saxlanır: yaxınlaşdırılanda da aydın qalır. */
const files = {};
const layers = (await Promise.all(["corek", "iclik"].map(async (dir) => (await readdir(path.join(from, dir))).filter((f) => f.endsWith(".png")).map((f) => path.join(from, dir, f))))).flat();
await Promise.all(layers.map(async (src) => {
  const name = path.parse(src).name;
  const k = (await sharp(src).metadata()).width / W;
  const { data, info } = await sharp(path.basename(path.dirname(src)) === "corek" ? await faded(src) : src).trim({ background: "#00000000", threshold: 2 }).webp({ quality: 82, alphaQuality: 88 }).toBuffer({ resolveWithObject: true });
  await writeFile(`${out}/${name}.webp`, data);
  files[name] = [-info.trimOffsetLeft / k, -info.trimOffsetTop / k, info.width / k, info.height / k].map((n) => Math.round(n * 10) / 10);
}));

/** Bükülmə kadrları bir vərəqdə: hər kadrda [içliyin altındakı xana, üstündəki xana] */
const plan = {};
for (const f of await readdir(path.join(from, "kadr"))) if (f.endsWith(".json")) plan[path.parse(f).name] = await json(`kadr/${f}`);
const folds = {};
for (const [bread, frames] of Object.entries(plan)) {
  const names = frames.flat().filter(Boolean);
  folds[bread] = frames.map((f) => f.map((n) => (n ? names.indexOf(n) : null)));
  await sharp({ create: { width: CELL[0] * COLS, height: CELL[1] * Math.ceil(names.length / COLS), channels: 4, background: "#00000000" } })
    .composite(names.map((n, i) => ({ input: path.join(from, "kadr", `${n}.png`), left: (i % COLS) * CELL[0], top: Math.floor(i / COLS) * CELL[1] })))
    .webp({ quality: 72, alphaQuality: 80 }).toFile(`${out}/${bread}-kadr.webp`);
}

const lines = (o) => `{\n${Object.keys(o).sort().map((k) => `  ${JSON.stringify(k)}: ${JSON.stringify(o[k])}`).join(",\n")}\n }`;
await writeFile("lib/doner.json", `{\n "cols": ${COLS},\n "files": ${lines(files)},\n "lift": ${lines(await json("iclik/qaldirma.json"))},\n "folds": ${lines(folds)}\n}\n`);

// Seçimlərin kiçik şəkilləri. Burger və pizzada da olan inqrediyentlərin öz şəkli qalır.
const thumb = { pendir: "erimis-pendir", ...Object.fromEntries(["et-doner", "toyuq-doner", "strips", "kelem", "goyerti", "teze-xiyar", "lavas", "lahmacun", "tendir", "turk", "tombik"].map((n) => [n, n])) };
for (const [name, to] of Object.entries(thumb)) await sharp(path.join(from, "kicik", `${name}.png`)).resize(200, 200).webp({ quality: 84 }).toFile(`public/qatlar/kicik/${to}.webp`);
for (const name of ["et-doner", "toyuq-doner"]) { // ikiqat: iki qalaq üst-üstə
  const one = await sharp(path.join(from, "kicik", `${name}.png`)).resize(150, 150).png().toBuffer();
  await sharp({ create: { width: 200, height: 200, channels: 4, background: "#00000000" } })
    .composite([{ input: one, left: 4, top: 8 }, { input: one, left: 46, top: 48 }]).webp({ quality: 84 }).toFile(`public/qatlar/kicik/${name}-2.webp`);
}
console.log(Object.keys(files).length, "qat");
