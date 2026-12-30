import list from "./bits.json";

/** x, y: ekranın faizi ilə yer (mx, my telefonda); size: ekranın kiçik tərəfinin faizi; depth: siçana reaksiya */
export type Bit = { src: string; ratio: number; x: number; y: number; mx: number; my: number; size: number; depth: number; turn: number; front: boolean };

const spots = [
  { x: 50, y: 17, mx: 13, my: 16, size: 17, depth: 1.5, turn: -14, front: true },
  { x: 93, y: 25, mx: 88, my: 22, size: 16, depth: 1.1, turn: 18, front: false },
  { x: 95, y: 60, mx: 93, my: 46, size: 14, depth: 1.9, turn: -26, front: true },
  { x: 45, y: 67, mx: 7, my: 45, size: 14, depth: 2.2, turn: 30, front: true },
  { x: 70, y: 9, mx: 52, my: 11, size: 12, depth: 0.7, turn: 8, front: false },
  { x: 33, y: 14, mx: 32, my: 13, size: 8, depth: 0.5, turn: 48, front: false },
];
/** Hansı parça hansı yerə: birincilər iri, ikincilər qırıntı kimi */
const plan: Record<string, [number[], number[]]> = {
  pizza: [[1, 2, 3, 2, 5, 1], [4, 6, 4]],
  burger: [[1, 3, 5, 2, 4, 3], []],
  naggets: [[2, 1, 3, 1, 4, 3], [5, 6, 7, 8, 9]],
  fri: [[3, 2, 4, 1, 2, 4], [5, 6, 7, 8, 9, 10, 11]],
  kokteyl: [[1, 2, 4, 3, 5, 2], [6, 7, 8, 9]],
  tiramisu: [[4, 1, 5, 4], [6, 7, 8, 9]],
  kabab: [[], []], // öz qığılcımı var
  soba: [[], []],
  iphone: [[1, 2, 4, 3], []],
  nar: [[1, 3, 2, 1], [4, 5, 4, 5, 4, 5, 4]],
  krossovka: [[1, 2, 3, 4], []],
  rubik: [[1, 4, 2, 3], []],
  voleybol: [[1, 2], [3, 4, 3, 4, 3, 4]],
};

/** Tiramisunun qaymağı və şokoladı kokteylin parçalarıdır */
const find = (id: string, n: number) => list.find((b) => b.src === `${id === "tiramisu" ? "kokteyl" : id}-${n}.webp`)!;

export const bits: Record<string, Bit[]> = Object.fromEntries(
  Object.entries(plan).map(([id, [big, small]]) => [
    id,
    [
      ...big.map((n, i) => {
        const b = find(id, n);
        return { ...spots[i], src: `/bits/${b.src}`, ratio: b.w / b.h, size: spots[i].size * Math.min(1.35, Math.max(0.85, b.w / b.h)) };
      }),
      ...small.map((n, i) => {
        const b = find(id, n);
        const x = 48 + ((i * 19 + 7) % 48), y = 12 + ((i * 31 + 16) % 56);
        return { src: `/bits/${b.src}`, ratio: b.w / b.h, x, y, mx: 6 + ((i * 37) % 88), my: 14 + ((i * 11) % 34), size: Math.max(1.7, b.w / 26), depth: 0.6 + (i % 3) * 0.7, turn: (i * 47) % 90, front: i % 2 === 0 };
      }),
    ],
  ]),
);
