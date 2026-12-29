import { goods, type Box, type SizeId } from "./box";
import stage from "./boxStage.json";

/**
 * Məhsulların qutunun şəklindəki yeri. Qutu və məhsullar Blender-də eyni bucaqdan çəkilib (scripts/blender/qutu.py),
 * kameranın proyeksiyası boxStage.json-dadır: qutunun içində santimetrlə düzürük, ekranda faiz alınır.
 */
type Shot = { en: number; der: number; hun: number; sev: number; m: number[][]; lent: number[] };
const shots = stage.olcu as unknown as Record<SizeId, Shot>;
const [W, H] = stage.kadr;
export const RATIO = `${W} / ${H}`;

/** Yer şəklin faizi ilə, k: kameradan məsafə */
function point({ m }: Shot, x: number, y: number, z: number) {
  const [u, v, k] = m.map((r) => r[0] * x + r[1] * y + r[2] * z + r[3]);
  return { x: (u / k) * 100, y: (v / k) * 100, k };
}
/** Bu məsafədə 1 sm şəklin neçə faizidir */
const perCm = ({ m: [u, , d] }: Shot, k: number) => (Math.hypot(...[0, 1, 2].map((i) => u[i] - 0.5 * d[i])) / k) * 100;

export type Spot = { key: string; src: string; left: number; top: number; width: number; z: number; flip?: boolean; lit?: boolean };

/** Hündür məhsullar arxa sırada, alçaqlar qabaqda. Sıraya sığmayanda hamısı birlikdə kiçilir. */
export function placeAll({ size, items, paper }: Box): Spot[] {
  const shot = shots[size];
  const all = goods.flatMap((g) => Array.from({ length: items[g.id] ?? 0 }, (_, i) => ({ ...g, key: `${g.id}-${i + 1}` }))).sort((a, b) => b.tall - a.tall);
  if (!all.length) return [];
  const count = all.length < 3 ? 1 : all.length < 9 ? 2 : 3;
  const rows = Array.from({ length: count }, (_, r) => all.slice(Math.ceil((all.length * r) / count), Math.ceil((all.length * (r + 1)) / count)));
  const room = shot.en - 2.4;
  const wide = (row: typeof all) => row.reduce((n, g) => n + g.wide, 0);
  /** Qonşular bir-birinin üstünə az keçə bilər: qutu dolu görünür */
  const scale = Math.min(0.96, ...rows.map((r) => (room * 1.12) / wide(r)));
  const depth = count === 1 ? [0] : count === 2 ? [0.2, -0.25] : [0.27, 0, -0.29];

  return rows.flatMap((row, r) => {
    // Ən hündür ortada: sıra kənarlara doğru alçalır
    const line = row.reduce<typeof all>((out, g, i) => (i % 2 ? [...out, g] : [g, ...out]), []);
    const free = room - wide(line) * scale;
    const gap = free / (line.length + (free > 0 ? 1 : -1) || 1);
    let x = -room / 2 + (free > 0 ? gap : 0);
    return line.flatMap((g, i): Spot[] => {
      const w = g.wide * scale, at = x + w / 2;
      x += w + gap;
      const y = shot.der * depth[r] + (i % 2 ? -0.5 : 0.3);
      const p = point(shot, at, y, shot.sev), t = point(shot, at, y - 2.3 * scale, shot.sev + 0.2);
      const { kadr, x: ax, y: ay } = stage.ic, tuft = stage.topa;
      const big = kadr * scale * perCm(shot, p.k), low = tuft.kadr * (w / 8.6) * perCm(shot, t.k);
      return [
        { key: g.key, src: `ic-${g.id}`, left: p.x - ax * big, top: p.y - (ay * big * W) / H, width: big, z: r * 20 + i, lit: g.id === "sam" },
        { key: `${g.key}-topa`, src: `topa-${paper}-${(i % 2) + 1}`, left: t.x - tuft.x * low, top: t.y - (tuft.y * 0.5 * low * W) / H, width: low, z: r * 20 + 10 + i, flip: i % 3 === 1 },
      ];
    });
  });
}

/** Qabaq və sağ divarın üst kənarı: məhsulun ondan aşağıda qalan hissəsi görünmür */
export function rimOf(size: SizeId) {
  const s = shots[size], w = s.en / 2 - 0.32, d = s.der / 2 - 0.32;
  const [left, right, back] = [point(s, -w, -d, s.hun), point(s, w, -d, s.hun), point(s, w, d, s.hun)];
  const at = (p: { x: number; y: number }) => `${p.x.toFixed(2)}% ${p.y.toFixed(2)}%`;
  return `polygon(0 0, 100% 0, 100% ${back.y.toFixed(2)}%, ${at(back)}, ${at(right)}, ${at(left)}, 0 ${left.y.toFixed(2)}%)`;
}
export const ribbonAt = (size: SizeId) => shots[size].lent;
