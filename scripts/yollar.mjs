/**
 * OpenStreetMap yollarını lib/roads.json üçün yığcamlaşdırır. Yollar dəyişəndə və ya başqa şəhər lazım olanda:
 *   curl -A "road-graph-builder/1.0" --data-urlencode "data@sorgu.txt" https://overpass-api.de/api/interpreter -o xam.json
 *   node scripts/yollar.mjs xam.json
 * sorgu.txt (mötərizədə: cənub, qərb, şimal, şərq):
 *   [out:json][timeout:90];way["highway"~"^(motorway|trunk|primary|secondary|tertiary|unclassified|residential|living_street|motorway_link|trunk_link|primary_link|secondary_link|tertiary_link)$"]["access"!~"^(private|no)$"](40.30,49.70,40.52,50.10);out body;>;out skel qt;
 * Məlumat: © OpenStreetMap iştirakçıları, ODbL.
 */
import fs from "node:fs";

const speeds = { motorway: 60, trunk: 60, primary: 50, secondary: 45, tertiary: 40, unclassified: 30, residential: 25, living_street: 12 };
const { elements } = JSON.parse(fs.readFileSync(process.argv[2], "utf8"));
const at = new Map(elements.filter((e) => e.type === "node").map((n) => [n.id, [Math.round(n.lat * 1e5), Math.round(n.lon * 1e5)]]));
const ways = elements.filter((e) => e.type === "way").map((w) => ({ ...w, nodes: w.nodes.filter((id) => at.has(id)) })).filter((w) => w.nodes.length > 1);

// Kəsişmə: bir neçə yolda olan və ya yolun ucundakı nöqtə
const uses = new Map();
for (const w of ways) w.nodes.forEach((id, i) => uses.set(id, (uses.get(id) ?? 0) + (i === 0 || i === w.nodes.length - 1 ? 2 : 1)));

/** Düz hissələrdəki artıq nöqtələri atır (Duqlas-Peyker, təxminən 4 metr) */
function simplify(p) {
  const [a, b] = [p[0], p.at(-1)];
  const dx = (b[1] - a[1]) * 0.76, dy = b[0] - a[0], len = Math.hypot(dx, dy);
  let far = 0, max = 0;
  for (let i = 1; i < p.length - 1; i++) {
    const x = (p[i][1] - a[1]) * 0.76, y = p[i][0] - a[0];
    const d = len ? Math.abs(x * dy - y * dx) / len : Math.hypot(x, y);
    if (d > max) [max, far] = [d, i];
  }
  return max > 4 ? [...simplify(p.slice(0, far + 1)).slice(0, -1), ...simplify(p.slice(far))] : [a, b];
}

let edges = [];
for (const { tags, nodes } of ways) {
  const speed = speeds[tags.highway.replace("_link", "")];
  const oneway = ["yes", "1", "true", "-1"].includes(tags.oneway) || (tags.oneway !== "no" && (tags.junction === "roundabout" || tags.junction === "circular" || tags.highway.startsWith("motorway")));
  const line = tags.oneway === "-1" ? [...nodes].reverse() : nodes;
  let from = 0;
  for (let i = 1; i < line.length; i++) {
    if (uses.get(line[i]) < 2) continue;
    edges.push({ a: line[from], b: line[i], oneway, speed, points: simplify(line.slice(from, i + 1).map((id) => at.get(id))) });
    from = i;
  }
}

// Yalnız bir-birinə hər iki istiqamətdə çatan yollar qalır: kuryer dalanda ilişməsin
const reach = (start, next) => {
  const seen = new Set([start]);
  for (const id of seen) for (const n of next.get(id) ?? []) seen.add(n);
  return seen;
};
const out = new Map(), into = new Map();
const link = (map, x, y) => (map.get(x) ?? map.set(x, []).get(x)).push(y);
for (const e of edges) {
  link(out, e.a, e.b); link(into, e.b, e.a);
  if (!e.oneway) { link(out, e.b, e.a); link(into, e.a, e.b); }
}
let main = new Set();
for (const start of [...out.keys()].filter((_, i) => i % 997 === 0)) {
  if (main.has(start)) continue;
  const back = reach(start, into);
  const both = new Set([...reach(start, out)].filter((id) => back.has(id)));
  if (both.size > main.size) main = both;
}
const all = edges.length;
edges = edges.filter((e) => main.has(e.a) && main.has(e.b));

const ids = new Map([...main].map((id, i) => [id, i]));
const [lat, lon] = [0, 1].map((k) => edges.reduce((m, e) => Math.min(m, ...e.points.map((p) => p[k])), Infinity));
const n36 = (n) => n.toString(36);
// Bir yol: "kəsişmə kəsişmə sürət birtərəfli en uzunluq en uzunluq ...", rəqəmlər 36-lıq
const text = edges.map((e) => [ids.get(e.a), ids.get(e.b), e.speed, e.oneway ? 1 : 0, ...e.points.flatMap((p) => [p[0] - lat, p[1] - lon])].map(n36).join(" ")).join("\n");
fs.writeFileSync("lib/roads.json", JSON.stringify({ lat, lon, nodes: ids.size, edges: text }));
console.log(`${edges.length}/${all} yol, ${ids.size} kəsişmə, ${(text.length / 1e6).toFixed(2)} MB`);
