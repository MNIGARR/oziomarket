/** node yoxla.mjs {id}. Menyu ilə şəkil fayllarını tutuşdurur, heç nə dəyişmir. Problem varsa, 1 kodu ilə bitir. */
import fs from "node:fs";

const id = process.argv[2];
const menus = fs.readFileSync("lib/menus.ts", "utf8").replace(/\r/g, "");
const venues = fs.readFileSync("lib/venues.ts", "utf8").replace(/\r/g, "");
const photos = JSON.parse(fs.readFileSync("lib/photos.json", "utf8"));
const problems = [];

const row = venues.match(new RegExp(`^  \\["${id}", .*$`, "m"))?.[0];
if (!row) problems.push(`lib/venues.ts-də "${id}" yoxdur`);
else if (!row.includes("photos: true")) problems.push(`lib/venues.ts: "${id}" sətrində photos: true yoxdur`);
for (const f of [`covers/${id}`, `covers/${id}-s`]) if (!fs.existsSync(`public/${f}.webp`)) problems.push(`Üz şəkli yoxdur: ${f}`);
if (row && /\blogo: true|\.\.\.[GO]\b|, [GO]\],?$/.test(row) && !fs.existsSync(`public/brands/${id}.webp`)) problems.push("Loqo faylı yoxdur");

/** Məkanın menus.ts-dəki bölməsi */
const sectionOf = (v) => menus.match(new RegExp(`^  "?${v}"?: \\{\\n[\\s\\S]*?^  \\},$`, "m"))?.[0] ?? "";
const mine = sectionOf(id);
const rows = [...mine.matchAll(/^ {6}\["([^"]+)", .*$/gm)].map((m) => ({ key: m[1], image: m[0].match(/image: "([^"]+)"/)?.[1] }));
if (!rows.length) problems.push(`lib/menus.ts-də "${id}" menyusu tapılmadı`);
const keys = rows.map((r) => r.key);
keys.filter((k, i) => keys.indexOf(k) !== i).forEach((k) => problems.push(`Açar iki dəfə: ${k}`));
for (const r of rows) {
  const file = r.image ?? `/foods/${id}/${r.key}.webp`;
  if (!fs.existsSync(`public${file}`)) problems.push(`Şəkil yoxdur: ${r.key} → ${file}`);
}
const dir = `public/foods/${id}`;
const files = fs.existsSync(dir) ? fs.readdirSync(dir).map((f) => f.replace(/\.webp$/, "")) : [];
files.filter((f) => !keys.includes(f) && !keys.includes(f.replace(/-\d+$/, "")) && !mine.includes(`/foods/${id}/${f}.webp`)).forEach((f) => problems.push(`Artıq şəkil: ${dir}/${f}.webp`));

// public/foods kökündəki şəkillərdən öz qovluğu olmayan heç bir məkanın istifadə etmədikləri
let shared = menus;
for (const m of venues.matchAll(/^  \["([^"]+)", .*photos: true/gm)) shared = shared.replace(sectionOf(m[1]), "");
const used = new Set([...shared.matchAll(/\["([\w-]+)", "/g)].map((m) => m[1]));
for (const m of menus.matchAll(/\/foods\/([\w-]+)\.webp/g)) used.add(m[1]);
const old = fs.readdirSync("public/foods").filter((f) => f.endsWith(".webp")).map((f) => f.slice(0, -5)).filter((k) => !used.has(k));
const lost = Object.keys(photos).filter((k) => !fs.existsSync(`public/${k.includes("/") ? k : `foods/${k}`}.webp`));
lost.forEach((k) => problems.push(`lib/photos.json-da faylı olmayan qeyd: ${k}`));

console.log(`${id}: ${rows.length} məhsul, ${files.length} şəkil`);
console.log(old.length ? `Heç bir menyuda görünməyən köhnə şəkillər (silməzdən əvvəl axtar): ${old.join(", ")}` : "Köhnə artıq şəkil yoxdur.");
console.log(problems.length ? `PROBLEM:\n  ${problems.join("\n  ")}` : "Problem yoxdur.");
process.exit(problems.length ? 1 : 0);
