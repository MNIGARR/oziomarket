// After rendering menu_layers.py: node scripts/menu-layers.mjs /tmp/menu-layers
import { readdir, writeFile } from "node:fs/promises";
import sharp from "sharp";

const source = process.argv[2];
const bounds = {};
for (const kind of ["burger", "pizza"]) {
  for (const file of (await readdir(`${source}/${kind}`)).sort()) {
    if (!file.endsWith(".png")) continue;
    const key = kind + "/" + file.slice(0, -4);
    const info = await sharp(`${source}/${kind}/${file}`).trim({ threshold: 2 })
      .median(3).webp({ quality: 86 }).toFile(`public/qatlar/${key}.webp`);
    bounds[key] = [-info.trimOffsetLeft, -info.trimOffsetTop, info.width, info.height];
  }
}
await writeFile("lib/menuLayers.json", JSON.stringify(bounds, null, 2) + "\n");
