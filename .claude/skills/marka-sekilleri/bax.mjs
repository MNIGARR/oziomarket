/** node bax.mjs {qovluq} {cədvəl.png} [nömrələr: 16,17,18]. Ölçülər, eyni fayllar və ümumi cədvəl. Nömrə verilsə, yalnız onlar, iri. */
import crypto from "node:crypto";
import fs from "node:fs";
import sharp from "sharp";
import { filesOf, sheet } from "./ortaq.mjs";

const [dir, out, only] = process.argv.slice(2);
const all = filesOf(dir);
if (only) {
  const nos = only.split(",").map(Number);
  await sheet(all.filter((f) => nos.includes(f.no)), out, { w: 480, h: 320, cols: 4 });
} else {
  const sizes = {}, same = {};
  for (const f of all) {
    const { width, height } = await sharp(f.path).metadata();
    (sizes[`${width}x${height}`] ??= []).push(f.no || f.name);
    (same[crypto.createHash("md5").update(fs.readFileSync(f.path)).digest("hex")] ??= []).push(f.name);
  }
  console.log(all.map((f) => f.name).join("\n"));
  console.log(`\n${all.length} şəkil. Ölçülər:`);
  for (const [size, list] of Object.entries(sizes)) console.log(`  ${size}: ${list.length > 12 ? `${list.length} şəkil` : list.join(", ")}`);
  const nos = all.map((f) => f.no).filter(Boolean), gaps = [];
  for (let n = 1; n < Math.max(0, ...nos); n++) if (!nos.includes(n)) gaps.push(n);
  if (gaps.length) console.log("Olmayan nömrələr:", gaps.join(", "));
  for (const list of Object.values(same)) if (list.length > 1) console.log("Eyni fayl:", list.join(" = "));
  const other = fs.readdirSync(dir).filter((f) => !all.some((x) => x.name === f));
  if (other.length) console.log("Şəkil olmayan fayllar:", other.join(", "));
  await sheet(all, out);
}
