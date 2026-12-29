/**
 * Blender renderlərini (scripts/blender/guller.py, bukets.py) saytın şəkillərinə çevirir.
 * node scripts/guller.mjs GÜL_QOVLUĞU KAĞIZ_QOVLUĞU
 * Kadrın ölçüsü dəyişmir: güllərin nisbəti və yeri ona görə hesablanır (lib/bouquet.ts).
 */
import { mkdir, readdir } from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";

const [guller, kagiz] = process.argv.slice(2);
const WHITE = ["ag-gul", "zanbaq", "cobanyastigi", "gipsofila"];

async function convert(from, to, size, gain) {
  await mkdir(to, { recursive: true });
  const files = (await readdir(from)).filter((f) => f.endsWith(".png"));
  await Promise.all(files.map((f) => {
    const g = gain(f);
    return sharp(path.join(from, f)).resize({ width: size }).linear([g, g, g, 1], [0, 0, 0, 0]).webp({ quality: 84, alphaQuality: 90 }).toFile(path.join(to, f.replace(".png", ".webp")));
  }));
  console.log(to, files.length);
}
await convert(guller, "public/hediyye/gul", 420, (f) => (WHITE.some((w) => f.startsWith(w)) ? 1.24 : 1.2));
await convert(kagiz, "public/hediyye/kagiz", 880, () => 1.22);
