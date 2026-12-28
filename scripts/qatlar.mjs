/**
 * Blender renderlərini sayt üçün hazırlayır: node scripts/qatlar.mjs RENDER_QOVLUĞU
 * Renderlər: blender -b --factory-startup -P scripts/blender/{burger,pizza,thumbs}_render.py
 * Hər qatın boş kənarı kəsilir, kadrdakı yeri lib/qatlar.json-a yazılır: [x, y, en, hündürlük].
 */
import { mkdir, readdir, writeFile } from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";

const from = process.argv[2];
const out = "public/qatlar";
const W = 1120, H = 747;
/** Kadrda 1 sm neçə piksel, burgerin altı kadrın altından 2.1 sm yuxarıdadır */
const CM = W / 18.6;
const places = {};

for (const [kind, view] of Object.entries({
  burger: { width: 15 * CM, cx: W / 2, cy: H - 2.1 * CM },
  pizza: { width: W, cx: W / 2, cy: H / 2 },
})) {
  await mkdir(`${out}/${kind}`, { recursive: true });
  for (const file of await readdir(path.join(from, kind))) {
    const name = path.parse(file).name;
    if (!file.endsWith(".png") || name.startsWith("stack")) continue;
    const src = path.join(from, kind, file);
    if (name === "kart") {
      await sharp(src).resize(640, 480).flatten().webp({ quality: 86 }).toFile(`${out}/${kind}.webp`);
      continue;
    }
    if (name === "kolge") { // yeməyin masaya kölgəsi: kadrın hamısı, şəffaf
      const { data } = await sharp(src).resize(W, H).extractChannel(3).blur(1.5).raw().toBuffer({ resolveWithObject: true });
      // Burgerdə kənara doğru tam sönür: kiçildiləndə kölgənin düz kəsilmiş kənarı görünməsin
      const ground = H - 2.1 * CM;
      const rgba = Buffer.alloc(W * H * 4);
      for (let i = 0; i < W * H; i++) {
        const y = Math.floor(i / W), far = Math.hypot((i % W - W / 2) / (W / 2), (y - ground) / (y > ground ? H - ground : ground));
        const k = kind === "pizza" ? 1 : Math.min(1, Math.max(0, (1 - far) / 0.4));
        rgba.set([30, 18, 10, Math.max(0, data[i] - 14) * (255 / 241) * k * k * (3 - 2 * k)], i * 4);
      }
      await sharp(rgba, { raw: { width: W, height: H, channels: 4 } }).webp({ quality: 80, alphaQuality: 80 }).toFile(`${out}/${kind}/kolge.webp`);
      continue;
    }
    if (name === "fon") {
      await sharp(src).resize(W, H).flatten().webp({ quality: 80 }).toFile(`${out}/${kind}/fon.webp`);
      continue;
    }
    const meta = await sharp(src).metadata();
    const w = Math.round(view.width), h = Math.round((view.width * meta.height) / meta.width);
    // width: renderin bütün eni kadrda neçə pikseldir
    const { data, info } = await sharp(await sharp(src).resize(w, h).png().toBuffer()).trim({ background: "#00000000", threshold: 2 }).webp({ quality: 84, alphaQuality: 90 }).toBuffer({ resolveWithObject: true });
    await writeFile(`${out}/${kind}/${name}.webp`, data);
    places[`${kind}/${name}`] = [Math.round(view.cx - w / 2 - info.trimOffsetLeft), Math.round(view.cy - h / 2 - info.trimOffsetTop), info.width, info.height];
  }
}

await writeFile("lib/qatlar.json", `{\n${Object.entries(places).map(([k, v]) => ` ${JSON.stringify(k)}: [${v.join(", ")}]`).join(",\n")}\n}\n`);

await mkdir(`${out}/kicik`, { recursive: true });
const save = (img, name) => img.resize(200, 200).webp({ quality: 84 }).toFile(`${out}/kicik/${name}.webp`);
for (const file of await readdir(path.join(from, "thumbs"))) if (file.endsWith(".png")) await save(sharp(path.join(from, "thumbs", file)), path.parse(file).name);

// Kahı vərəqi tək halda uçan parçalardakı şəkildən götürülür
await save(sharp("public/bits/burger-1.webp").resize(200, 200, { fit: "contain", background: "#00000000" }), "kahi");

// "Soğansız", "Pendirsiz" kimi seçimlər: solğun şəkil və üstündən xətt
const strike = Buffer.from('<svg width="320" height="320"><g fill="none" stroke-linecap="round"><path d="M52 268 268 52" stroke="#fff" stroke-width="26"/><path d="M52 268 268 52" stroke="#cc1053" stroke-width="14"/></g></svg>');
for (const [name, base] of [["sogansiz", "sogan"], ["pendirsiz", "cedar"], ["soussuz", "sous-ketcup"]]) {
  const faded = await sharp(path.join(from, "thumbs", `${base}.png`)).ensureAlpha().linear([1, 1, 1, 0.55], [0, 0, 0, 0]).png().toBuffer();
  await save(sharp(await sharp(faded).composite([{ input: strike }]).png().toBuffer()), name);
}

console.log(Object.keys(places).length, "qat");
