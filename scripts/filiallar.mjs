/**
 * Məkanların Bakıdakı filiallarını OpenStreetMap-dən lib/branches.json üçün yığır. Filial açılanda, bağlananda və ya yeni marka əlavə olunanda:
 *   curl -A "road-graph-builder/1.0" --data-urlencode "data@sorgu.txt" https://overpass-api.de/api/interpreter -o xam.json
 *   node scripts/filiallar.mjs xam.json
 * sorgu.txt (mötərizədə: cənub, qərb, şimal, şərq):
 *   [out:json][timeout:50];nwr["name"~"grandmart|bolmart|megastore|mcdonald|kfc|burger king|papa john|domino|pizza hut|starbucks|costa|cinnabon|coffeemania|azcake|occitane|ispace|ikea|adidas|şaurma",i][~"^(shop|amenity)$"~"."](40.30,49.70,40.52,50.10);out center tags;
 * Məlumat: © OpenStreetMap iştirakçıları, ODbL.
 */
import fs from "node:fs";

/** Məkanın id-si (lib/venues.ts) → xəritədəki adı */
const names = {
  mcdonalds: /mcdonald/i, kfc: /^kfc/i, "burger-king": /^burger king/i, "papa-johns": /^papa john/i, dominos: /^domino('s| pizza)/i, "pizza-hut": /^pizza hut/i,
  starbucks: /^starbucks/i, costa: /^costa/i, cinnabon: /^cinnabon/i, coffeemania: /^coffeemania/i, azcake: /azcake(?!.*ofis)/i, "saurma-n1": /^şaurma n/i,
  grandmart: /^grandmart/i, bolmart: /^bolmart/i, megastore: /^megastore/i, loccitane: /occitane/i, ispace: /^ispace/i, ikea: /^ikea/i, adidas: /^adidas/i,
};
const { elements } = JSON.parse(fs.readFileSync(process.argv[2], "utf8"));
const out = {};
for (const [id, name] of Object.entries(names)) {
  const at = [];
  for (const e of elements) {
    if (!name.test(e.tags.name) || e.tags.amenity === "parking") continue;
    const { lat, lon } = e.center ?? e;
    // Eyni filial həm nöqtə, həm bina kimi çəkilə bilər
    if (!at.some((p) => Math.hypot(p[0] - lat, (p[1] - lon) * 0.76) * 111_320 < 60)) at.push([+lat.toFixed(5), +lon.toFixed(5)]);
  }
  if (at.length) out[id] = at;
  else console.warn(`${id}: filial tapılmadı`);
}
fs.writeFileSync("lib/branches.json", `{\n${Object.entries(out).map(([id, at]) => `  ${JSON.stringify(id)}: ${JSON.stringify(at)}`).join(",\n")}\n}\n`);
console.log(Object.entries(out).map(([id, at]) => `${id} ${at.length}`).join(", "));
