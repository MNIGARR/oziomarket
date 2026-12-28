import { isSmall, lift } from "./builder";

/**
 * Burgerin masada 3D görünüşü: resept qatlarının hansı modellərdən yığıldığı. Ölçülər santimetrlədir.
 * Modellər public/modeller/burger qovluğundadır (scripts/blender/burger_model.py), səhnəni lib/tableScene.ts qurur.
 */

/** at: qatın içində modelin yeri. y: qatın altından hündürlüyü. squash: hündürlüyünü dəyişir. tint: modelin rəngi əvəzinə bu rəng */
export type Part = { model: string; at: [x: number, y: number, z: number]; turn: number; squash?: number; tint?: number };

/** n dilim dairə boyu düzülür */
const round = (model: string, n: number, r: number, from = 0): Part[] =>
  Array.from({ length: n }, (_, i) => {
    const a = from + (i * Math.PI * 2) / n;
    // Dilimlər bir-birinin üstünə azca minir, düz sıra süni görünür
    return { model, at: [Math.cos(a) * r, (i % 2) * 0.06, Math.sin(a) * r], turn: a * 1.7 + i };
  });
const whole = (model: string, more?: Partial<Part>): Part[] => [{ model, at: [0, 0, 0], turn: 0, ...more }];

const parts: Record<string, Part[]> = {
  "alt-kuncut": whole("alt-corek"),
  "alt-tund": whole("alt-corek-tund"),
  ara: whole("alt-corek", { squash: lift.ara / lift["alt-kuncut"] }),
  "qapaq-kuncut": whole("ust-corek-kuncutlu"),
  "qapaq-sade": whole("ust-corek-kuncutsuz"),
  "qapaq-tund": whole("ust-corek-tund"),
  mal: whole("mal-kotlet"),
  toyuq: whole("toyuq-xirtildayan"),
  file: whole("toyuq-xirtildayan"),
  baliq: whole("baliq"),
  cedar: whole("cedar"),
  "ag-pendir": whole("cedar", { tint: 0xf4ead0 }),
  kahi: whole("kahi"),
  pomidor: round("pomidor", 3, 2.6, 0.5),
  xiyar: round("tursu-xiyar", 5, 3.2, 0.3),
  xalapenyo: [...round("jalapeno", 7, 3.7), ...round("jalapeno", 3, 1.4, 0.4)],
  sogan: round("qirmizi-sogan-halqalari", 3, 2.4, 1.1),
  halqa: whole("qizardilmis-sogan"),
  ketcup: whole("ketcup"),
  mayonez: whole("mayonez"),
  barbekyu: whole("barbeku"),
  aci: whole("aci-sous"),
  avokado: whole("mayonez", { tint: 0x8fa83c }),
};

export type TableFood = { parts: Part[]; scale: number };

/** Yığılmış burger. Qatlardan birinin modeli yoxdursa (kartof, didilmiş ət, mini burgerlər), undefined. */
export function tableFood(id: string, layers: string[]): TableFood | undefined {
  if (layers.length < 2 || layers.some((name) => !(name in parts))) return;
  let y = 0;
  const all = layers.flatMap((name, i) => {
    const here = y;
    y += lift[name] ?? 0;
    // Hər qat bir az dönür və sürüşür: eyni iki kotlet surət kimi görünmür
    const turn = i * 2.4, off = i ? 0.14 : 0;
    return parts[name].map((p): Part => {
      const [px, py, pz] = p.at, c = Math.cos(turn), s = Math.sin(turn);
      return { ...p, at: [px * c + pz * s + off * Math.cos(i * 5), here + py, pz * c - px * s + off * Math.sin(i * 5)], turn: p.turn + turn };
    });
  });
  return { parts: all, scale: isSmall(id) ? 0.8 : 1 };
}
