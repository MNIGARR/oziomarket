/**
 * Mənbə qovluğundakı qiymət cədvəli (CSV). Nömrə, ad, qiymət və köhnə qiymət sütunlarını başlığından tanıyır.
 * node siyahi.mjs {cədvəl.csv} {şəkil qovluğu}                  cədvəli yazır, şəkillərlə və qiymətlərin məntiqi ilə tutuşdurur
 * node siyahi.mjs {cədvəl.csv} {şəkil qovluğu} {xəritə.json}    saytın menyusunu cədvəllə tutuşdurur: ad çatmır, qiymət fərqlidir. Fərq varsa, 1 kodu ilə bitir.
 */
import fs from "node:fs";
import { registerHooks } from "node:module";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { filesOf } from "./ortaq.mjs";

/** Dırnaq içində ayırıcı və yeni sətir ola bilər */
function parse(text) {
  const head = text.split(/\r?\n/, 1)[0];
  const sep = [";", "\t", ","].sort((a, b) => head.split(b).length - head.split(a).length)[0];
  const rows = [[]];
  let cell = "", quoted = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quoted) {
      if (c !== '"') cell += c;
      else if (text[i + 1] === '"') { cell += c; i++; }
      else quoted = false;
    } else if (c === '"' && !cell) quoted = true;
    else if (c === sep) { rows.at(-1).push(cell); cell = ""; }
    else if (c === "\n") { rows.at(-1).push(cell); cell = ""; rows.push([]); }
    else if (c !== "\r") cell += c;
  }
  rows.at(-1).push(cell);
  return rows.filter((r) => r.some((c) => c.trim()));
}

const number = (s = "") => { const n = parseFloat(s.replace(/[^\d.,]/g, "").replace(",", ".")); return Number.isFinite(n) ? n : undefined; };

/** Cədvəlin sətirləri: { no, name, price, was, section, file } */
function listOf(file) {
  const [head, ...rows] = parse(fs.readFileSync(file, "utf8").replace(/^\uFEFF/, ""));
  const low = head.map((h) => h.trim().toLocaleLowerCase("az"));
  const col = (word, not) => low.findIndex((h) => word.test(h) && !not?.test(h));
  const at = {
    no: col(/^(№|no\.?|n|#|nömrə|sıra)$/), name: col(/ad[ıi]?$|name/, /fayl|file/), was: col(/əvvəlki|köhnə|old|was/),
    price: col(/qiymət|price/, /əvvəlki|köhnə|old|was/), section: col(/bölmə|kateqoriya|section|category/), file: col(/şəkil|image|photo/, /link|url/),
  };
  if (at.name < 0 || at.price < 0) throw new Error(`Ad və ya qiymət sütunu tapılmadı: ${head.join(" | ")}`);
  return rows.map((r, i) => {
    const get = (k) => (at[k] < 0 ? "" : (r[at[k]] ?? "").trim().replace(/\s+/g, " "));
    return { no: number(get("no")) ?? i + 1, name: get("name"), price: number(get("price")), was: number(get("was")), section: get("section"), file: path.basename(get("file")) };
  });
}

function show(list, files) {
  const problems = [];
  let section;
  for (const p of list) {
    if (p.section !== section) console.log(`\n## ${(section = p.section) || "Bölməsiz"}`);
    console.log(`${p.no} | ${p.name} | ${p.price}${p.was ? ` (köhnə ${p.was})` : ""}`);
    const img = files.find((f) => (p.file ? f.name === p.file : f.no === p.no));
    if (!img) problems.push(`${p.no}: şəkli yoxdur ${p.file}`);
    else if (img.no && img.no !== p.no) problems.push(`${p.no}: şəklin nömrəsi başqadır, ${img.name}`);
    if (!p.price) problems.push(`${p.no}: qiyməti yoxdur`);
    if (p.was && p.was <= p.price) problems.push(`${p.no}: köhnə qiymət yenidən böyük deyil, was yazma`);
  }
  const twice = (key) => list.map((p) => p[key]).filter((v, i, a) => a.indexOf(v) !== i);
  twice("no").forEach((n) => problems.push(`Nömrə iki dəfə: ${n}`));
  twice("name").forEach((n) => problems.push(`Ad iki dəfə: ${n}`));
  files.filter((f) => !list.some((p) => p.no === f.no || p.file === f.name)).forEach((f) => problems.push(`Cədvəldə olmayan şəkil: ${f.name}`));
  console.log(`\n${list.length} məhsul, ${files.length} şəkil`);
  return problems;
}

/** lib/menus.ts-i olduğu kimi oxuyur: uzantısız importlara .ts əlavə edir, JSON-u modula çevirir */
async function menuRows(id) {
  registerHooks({
    resolve: (name, ctx, next) => next(/^\.{1,2}\/[^.]+$/.test(name) ? `${name}.ts` : name, ctx),
    load: (url, ctx, next) => (url.endsWith(".json") ? { format: "module", shortCircuit: true, source: `export default ${fs.readFileSync(new URL(url), "utf8")}` } : next(url, ctx)),
  });
  const { menus } = await import(pathToFileURL(path.resolve("lib/menus.ts")));
  if (!menus[id]) throw new Error(`lib/menus.ts-də "${id}" yoxdur`);
  return Object.values(menus[id]).flat();
}

async function compare(list, mapFile) {
  const { id, items } = JSON.parse(fs.readFileSync(mapFile, "utf8"));
  const rows = await menuRows(id);
  const problems = [], placed = new Set();
  for (const [key, value] of Object.entries(items)) {
    const row = rows.find((r) => r[0] === key);
    if (!row) { problems.push(`Menyuda yoxdur: ${key}`); continue; }
    const [, , , base, , more] = row;
    const nos = [value].flat().map((v) => (typeof v === "object" ? v.n : v));
    const choices = more?.groups?.find((g) => g.choices.length === nos.length)?.choices;
    if (nos.length > 1 && !choices) problems.push(`${key}: ${nos.length} variant var, menyuda o sayda seçim yoxdur`);
    nos.forEach((no, i) => {
      const p = list.find((x) => x.no === no);
      if (!p) return problems.push(`${key}: cədvəldə ${no} yoxdur`);
      placed.add(no);
      const price = Math.round((base + (choices?.[i]?.price ?? 0)) * 100) / 100;
      if (price !== p.price) problems.push(`${no} ${p.name}: saytda ${price}, cədvəldə ${p.price}`);
      if (more?.was !== p.was) (i ? console.log : (t) => problems.push(t))(`${no} ${p.name}: köhnə qiymət saytda ${more?.was}, cədvəldə ${p.was}`);
    });
  }
  list.filter((p) => !placed.has(p.no)).forEach((p) => problems.push(`Sayta yerləşməyib: ${p.no} ${p.name}`));
  console.log(`${id}: cədvəldəki ${list.length} məhsuldan ${placed.size} yerləşib, ${rows.length} kartda`);
  return problems;
}

const [csv, dir, mapFile] = process.argv.slice(2);
const list = listOf(csv);
const problems = mapFile ? await compare(list, mapFile) : show(list, filesOf(dir));
console.log(problems.length ? `DİQQƏT:\n  ${problems.join("\n  ")}` : "Problem yoxdur.");
process.exit(mapFile && problems.length ? 1 : 0);
