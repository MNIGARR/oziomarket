/**
 * Lomiozio: kartofun şəkillərini sayt üçün hazırlayır: node scripts/kartof.mjs RENDER_QOVLUĞU
 * Kadrlar: blender -b --factory-startup -P scripts/blender/kartof.py -- RENDER_QOVLUĞU
 *   kartof-k0…k3, kartof-yetisib – ozio dibçəyində (empty.webp) kol
 *   kartof-fidan – dibçəyindən çıxarılan kol, kartof-saxsida – həmin kol saxsı dibçəkdə (saxsi.webp)
 *   kartof – tək kartof
 */
import sharp from "sharp";

const from = process.argv[2], dir = "public/lomiozio/";
const save = (image, name) => image.webp({ quality: 88, alphaQuality: 95, effort: 6 }).toFile(`${dir}${name}.webp`);
const over = (pot, plant) => sharp(dir + pot).composite([{ input: plant }]);

await Promise.all(["k0", "k1", "k2", "k3", "yetisib"].map((k) => save(over("empty.webp", `${from}/${k}.png`), `kartof-${k}`)));
await save(sharp(`${from}/fidan.png`), "kartof-fidan");
// Dibçəkdə kökün torpağı görünmür: torpağın səviyyəsi 319-dur (scripts/fidan.mjs)
const above = await sharp(`${from}/fidan.png`).extract({ left: 0, top: 0, width: 300, height: 319 }).toBuffer();
await save(over("saxsi.webp", above), "kartof-saxsida");
await save(sharp(`${from}/tek.png`).trim(), "kartof");
