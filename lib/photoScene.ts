import type { Layer, Scene } from "./builder";
import photos from "./fotolar.json";

/*
 * Hazır məhsulun öz fotosu üstündə əlavələr. Fotolar scripts/fotolar.mjs ilə hazırlanır:
 * burgerin qapağı ayrıca şəkildir və əlavə seçiləndə qalxır, pizzada əlavələr üstlük sahəsinə səpilir.
 */

type Box = number[];
type Burger = { dir: string; set: string; cx: number; cy: number; cm: number; onion?: boolean };
type Pizza = { at: number[]; set: number; clip?: boolean };
const burgers = photos.burgers as Record<string, Burger>;
const pizzas = photos.pizzas as Record<string, Pizza>;
const burgerSets = photos.burgerSets as Record<string, Record<string, Box>>;
const pizzaSets = photos.pizzaSets as Record<string, Record<string, Box>>;

const FOTO = { w: 640, h: 480 };
const dir = "/qatlar/foto";
/** Əlavə, aşağıdan yuxarı, və üstündəkiləri neçə sm qaldırdığı */
const inside: [pic: string, lift: number][] = [["mal", 1.1], ["cedar", 0.16], ["xiyar", 0.36]];
/** Seçimin şəkli → pizzaya səpilən qat */
const onTop: [pic: string, layer: string][] = [["mozzarella", "elave-pendir"], ["gobelek", "gobelek"], ["zeytun", "zeytun"], ["xalapenyo", "xalapenyo"]];

/** Fotonun üstündə əlavə göstərmək mümkün deyilsə, undefined */
export function photoScene(image: string, pics: string[]): Scene | undefined {
  const key = image.replace("/foods/", "").replace(".webp", "");

  const b = burgers[key];
  if (b) {
    const tag = b.onion && pics.includes("sogansiz") ? "-s" : "";
    const layers: Layer[] = [];
    let z = 0;
    for (const [pic, lift] of inside) {
      if (!pics.includes(pic)) continue;
      const [x, y, w, h] = burgerSets[b.set][pic];
      layers.push({ key: pic, src: `${dir}/burger/${pic}-${b.set}.webp`, x: b.cx + x * b.cm, y: b.cy + (y - z) * b.cm, w: w * b.cm, h: h * b.cm });
      z += lift;
    }
    // Qapaq əlavənin üstünə bir az basılır
    if (z) z -= 0.14;
    layers.push({ key: "ust", src: `${dir}/${b.dir}/ust${tag}.webp`, x: 0, y: -z * b.cm, ...FOTO });
    return { ...FOTO, base: `${dir}/${b.dir}/alt${tag}.webp`, layers, shadow: true };
  }

  const p = pizzas[key];
  if (!p) return undefined;
  const [cx, cy, rx, ry] = [p.at[0] * 6.4, p.at[1] * 4.8, p.at[2] * 6.4, p.at[3] * 4.8];
  const layers = onTop.filter(([pic]) => pics.includes(pic)).map(([, name]): Layer => {
    const [x, y, w, h] = pizzaSets[p.set][name];
    return { key: name, src: `${dir}/pizza/${name}-${p.set}.webp`, x: cx + x * rx, y: cy + y * ry, w: w * rx, h: h * ry };
  });
  return { ...FOTO, base: image, layers, clip: p.clip ? `${dir}/pizza/${key}-maska.webp` : undefined };
}
