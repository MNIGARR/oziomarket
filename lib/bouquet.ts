/**
 * Tək güllərdən buket: hər gülün yeri, ölçüsü və əyilməsi burada hesablanır, şəkilləri components/Bouquet.tsx düzür.
 * Şəkillər: scripts/blender/guller.py və bukets.py. Qiymətlər NÜMUNƏDİR.
 */
export type Flower = {
  id: string;
  name: string;
  price: number;
  /** Render kadrının eni, sm (guller.py-dəki FLOWERS ilə eyni olmalıdır) */
  frame: number;
  /** Yaşıllıq və budaq: güllərin arxasında, kənarlarda dayanır */
  green?: boolean;
};

export const flowers: Flower[] = [
  { id: "qizilgul", name: "Qırmızı qızılgül", price: 3.5, frame: 9.4 },
  { id: "ag-gul", name: "Ağ qızılgül", price: 3.5, frame: 9.4 },
  { id: "cehrayi-gul", name: "Çəhrayı qızılgül", price: 3.5, frame: 9.4 },
  { id: "lale", name: "Lalə", price: 3, frame: 7.2 },
  { id: "gunebaxan", name: "Günəbaxan", price: 4, frame: 11.6 },
  { id: "zanbaq", name: "Ağ zanbaq", price: 5.5, frame: 11.4 },
  { id: "qerenfil", name: "Qərənfil", price: 2.5, frame: 7.8 },
  { id: "xrizantem", name: "Xrizantem", price: 3, frame: 8.2 },
  { id: "cobanyastigi", name: "Çobanyastığı", price: 2, frame: 7.4 },
  { id: "gipsofila", name: "Gipsofila", price: 3, frame: 9.6, green: true },
  { id: "evkalipt", name: "Evkalipt", price: 2.5, frame: 13.5, green: true },
];
export const flowerOf = (id: string) => flowers.find((f) => f.id === id);

export const papers = [
  { id: "cehrayi", name: "Çəhrayı", color: "#f0b0c0" },
  { id: "kraft", name: "Kraft", color: "#c49868" },
  { id: "ag", name: "Ağ", color: "#f7f3ec" },
  { id: "qara", name: "Qara", color: "#2c262a" },
  { id: "yasil", name: "Yaşıl", color: "#9eb496" },
];

/** Bağlama kağızı, lent və yığılma */
export const WRAP_PRICE = 5;
export const MIN_BLOOMS = 3;
export const MAX_BLOOMS = 31;
export const MAX_GREENS = 6;

/** Gülün id-si → sayı */
export type Picked = Record<string, number>;

export const ready: { name: string; picked: Picked; paper: string }[] = [
  { name: "Romantik", picked: { qizilgul: 11, gipsofila: 3 }, paper: "qara" },
  { name: "Zərif", picked: { "cehrayi-gul": 5, "ag-gul": 4, lale: 3, evkalipt: 3 }, paper: "cehrayi" },
  { name: "Günəşli", picked: { gunebaxan: 5, cobanyastigi: 7, evkalipt: 2 }, paper: "kraft" },
  { name: "Çöl çiçəkləri", picked: { cobanyastigi: 6, xrizantem: 4, qerenfil: 3, gipsofila: 3 }, paper: "yasil" },
];

const count = (p: Picked, green: boolean) => flowers.reduce((n, f) => n + (!!f.green === green ? p[f.id] ?? 0 : 0), 0);
export const bloomsOf = (p: Picked) => count(p, false);
export const greensOf = (p: Picked) => count(p, true);
export const bouquetPrice = (p: Picked) => WRAP_PRICE + flowers.reduce((n, f) => n + f.price * (p[f.id] ?? 0), 0);
/** "11 × Qırmızı qızılgül, 3 × Gipsofila" */
export const bouquetText = (p: Picked) => flowers.filter((f) => p[f.id]).map((f) => `${p[f.id]} × ${f.name}`).join(", ");

/* Düzülüş ------------------------------------------------------------------ */

/** x, y və eni kadrın faizi ilə, turn dərəcə ilə. pivot: gövdə düyünə çatsın deyə aşağıdan dönür. */
export type Spot = { key: string; src: string; x: number; y: number; w: number; turn: number; pivot?: boolean };

/* Kağız kadrı 880×1100-dür, hündürlüyünə 23 sm düşür (bukets.py-dəki kamera), düyün aşağıdan 32%-dədir */
const X = 100 / (23 * 0.8), Y = 100 / 23, KNOT = 67.8;
const GOLDEN = 2.39996;
const src = (id: string, view = "") => `/hediyye/gul/${id}${view}.webp`;

/** Növlər bir yerə yığılmasın: hər addımda payından ən çox geri qalan növ gəlir */
function mixed(p: Picked): string[] {
  const kinds = flowers.filter((f) => !f.green && p[f.id]).map((f) => ({ id: f.id, all: p[f.id], used: 0 }));
  const n = bloomsOf(p);
  return Array.from({ length: n }, (_, i) => {
    const next = kinds.filter((k) => k.used < k.all).reduce((a, b) => ((b.all * (i + 1)) / n - b.used > (a.all * (i + 1)) / n - a.used ? b : a));
    next.used++;
    return next.id;
  });
}

/** İri güllər (günəbaxan, zanbaq) buketdə bir az kiçilir ki, qalanlarını örtməsin */
const widthOf = (id: string) => { const { frame } = flowerOf(id)!; return frame * Math.min(1, Math.sqrt(8.6 / frame)); };

/** Arxadan önə sıralanmış güllər */
export function arrange(p: Picked): Spot[] {
  const order = mixed(p);
  const n = order.length;
  // Gül çoxaldıqca buket genişlənir, başlar isə bir az kiçilir
  const scale = Math.min(0.74, 0.5 + 0.72 / Math.sqrt(n || 1));
  const rx = Math.min(4.9, 1.25 * Math.sqrt(n)), rz = Math.min(3, 0.8 * Math.sqrt(n));
  const seen: Picked = {};
  const heads = order.map((id, i) => {
    const q = n === 1 ? 0 : Math.sqrt((i + 0.3) / n), a = i * GOLDEN + 0.6;
    const z = 8.7 + rz * q * Math.sin(a), w = widthOf(id) * scale;
    // Aşağıdakı güllər konusdan kənara çıxmır: orada kağız daralır
    const most = z < 9 ? Math.max(0.4, 0.4 + z * 0.6 - w * 0.4) : rx;
    const x = Math.max(-most, Math.min(most, rx * q * Math.cos(a)));
    seen[id] = (seen[id] ?? 0) + 1;
    // Lalə üzdən də yandan kimi görünür: həmişə yandan
    const side = id === "lale" || (q > 0.62 && Math.sin(a) > -0.35);
    return { key: `${id}-${seen[id]}`, src: src(id, side ? "-y" : "-u"), x: 50 + x * X, y: KNOT - z * Y, w: w * X, turn: (Math.atan2(x, z - 1.5) * 180) / Math.PI };
  }).sort((a, b) => a.y - b.y);

  const greens = flowers.filter((f) => f.green).flatMap((f) => Array.from({ length: p[f.id] ?? 0 }, (_, i) => ({ f, i })));
  const back = greens.map(({ f, i }, k): Spot => {
    const spread = greens.length === 1 ? 0.35 : (k / (greens.length - 1)) * 2 - 1;
    const tall = f.id === "evkalipt";
    return { key: `${f.id}-${i + 1}`, src: src(f.id), x: 50, y: KNOT - (tall ? 7.6 : 9.2) * Y, w: f.frame * (tall ? 0.92 : 0.9) * X, turn: spread * (tall ? 20 : 17), pivot: true };
  });
  return [...back, ...heads];
}
