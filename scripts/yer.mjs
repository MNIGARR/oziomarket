/**
 * Sahil xəttini, gölləri və parkları lib/land.json üçün yığcamlaşdırır. Sifarişin xəritəsi bununla çəkilir:
 *   curl -A "road-graph-builder/1.0" --data-urlencode "data@sorgu.txt" https://overpass-api.de/api/interpreter -o xam.json
 *   node scripts/yer.mjs xam.json
 * sorgu.txt (mötərizədə: cənub, qərb, şimal, şərq):
 *   [out:json][timeout:120];(way["leisure"~"^(park|garden)$"](40.30,49.70,40.52,50.10);way["natural"="water"](40.30,49.70,40.52,50.10);relation["natural"="water"](40.30,49.70,40.52,50.10);way["natural"="coastline"](40.20,49.60,40.62,50.20););out geom;
 * Məlumat: © OpenStreetMap iştirakçıları, ODbL.
 */
import fs from "node:fs";

const { elements } = JSON.parse(fs.readFileSync(process.argv[2], "utf8"));
const pointsOf = (g) => g.map((p) => [Math.round(p.lat * 1e5), Math.round(p.lon * 1e5)]);
const same = (a, b) => a[0] === b[0] && a[1] === b[1];
const closed = (l) => same(l[0], l.at(-1));

/** Ucları birləşən xətləri bir xəttə yığır */
function chain(lines) {
  const out = lines.map((l) => [...l]);
  for (let i = 0; i < out.length; i++) {
    for (let j = 0; j < out.length; j++) {
      if (i === j || closed(out[i]) || !same(out[i].at(-1), out[j][0])) continue;
      out[i].push(...out[j].slice(1));
      out.splice(j, 1);
      if (j < i) i--;
      j = -1;
    }
  }
  return out;
}

/** Artıq nöqtələri atır (Duqlas-Peyker), far metrlə */
function simplify(p, far) {
  const [a, b] = [p[0], p.at(-1)];
  const dx = (b[1] - a[1]) * 0.76, dy = b[0] - a[0], len = Math.hypot(dx, dy);
  let at = 0, max = 0;
  for (let i = 1; i < p.length - 1; i++) {
    const x = (p[i][1] - a[1]) * 0.76, y = p[i][0] - a[0];
    const d = len ? Math.abs(x * dy - y * dx) / len : Math.hypot(x, y);
    if (d > max) [max, at] = [d, i];
  }
  return max * 1.11 > far ? [...simplify(p.slice(0, at + 1), far).slice(0, -1), ...simplify(p.slice(at), far)] : [a, b];
}
const area = (r) => Math.abs(r.reduce((s, p, i) => { const q = r[(i + 1) % r.length]; return s + p[1] * q[0] - q[1] * p[0]; }, 0) / 2) * 0.76 * 1.11 ** 2;
/** Kiçik sahələr xəritədə görünmür. Bağlı halqanın son nöqtəsi birincinin təkrarıdır, saxlanmır. */
const rings = (lines, min, far) => lines.filter((l) => closed(l) && area(l) >= min).map((l) => simplify(l, far).slice(0, -1)).filter((r) => r.length > 2);
const ways = (key, value) => elements.filter((e) => e.type === "way" && (value ? value.includes(e.tags?.[key]) : e.tags?.[key])).map((e) => pointsOf(e.geometry));

// Sahil: açıq xətt materikdir (quru solda qalır), bağlı xətlər adalardır
const coast = chain(ways("natural", ["coastline"]));
const main = coast.filter((l) => !closed(l)).sort((a, b) => b.length - a.length)[0];
// Bakıdan uzaqda sahil təxminidir: şimal, qərb və cənub nöqtələri əl ilə verilib
const rough = [[4120000, 4910000], [4190000, 4850000], [4250000, 4400000], [3740000, 4400000], [3740000, 4930000], [3840000, 4890000], [3900000, 4890000]];
const land = [[...simplify(main, 8), ...rough], ...rings(coast, 3000, 6)];

// Göl çoxhissəli ola bilər, dənizin özü sahildən alınır
const lakes = elements.filter((e) => e.type === "relation" && e.tags?.natural === "water" && !/Xəzər|Каспий/.test(e.tags.name ?? ""))
  .flatMap((e) => chain(e.members.filter((m) => m.role === "outer" && m.geometry).map((m) => pointsOf(m.geometry))));
const water = rings([...ways("natural", ["water"]), ...lakes], 2500, 5);
const green = rings(ways("leisure", ["park", "garden"]), 2500, 4);

// Bir halqa: 36-lıq rəqəmlər, birinci nöqtə tam, qalanları əvvəlkindən fərq
const pack = (list) => list.map((r) => r.flatMap((p, i) => (i ? [p[0] - r[i - 1][0], p[1] - r[i - 1][1]] : p)).map((n) => n.toString(36)).join(" ")).join("\n");
const text = JSON.stringify({ land: pack(land), water: pack(water), green: pack(green) });
fs.writeFileSync("lib/land.json", text);
console.log(`${land.length} quru, ${water.length} göl, ${green.length} park, ${(text.length / 1e3).toFixed(0)} KB`);
