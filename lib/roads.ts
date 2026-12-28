import type { Point } from "./order";
import data from "./roads.json";

/* Bakının yol şəbəkəsi, © OpenStreetMap iştirakçıları (ODbL). Yalnız serverdə import et ki, brauzerə getməsin. scripts/yollar.mjs qurur. */

type Edge = { a: number; b: number; speed: number; oneway: boolean; points: Point[]; length: number };
/** Yolun üstündə nöqtə: hansı yol, neçənci hissə, yolun əvvəlindən neçə metr */
type Spot = { edge: Edge; part: number; at: Point; along: number; away: number };

const M = 111_320;
const WIDTH = Math.cos((40.4 * Math.PI) / 180);
const meters = (p: Point, q: Point) => Math.hypot(p[0] - q[0], (p[1] - q[1]) * WIDTH) * M;
/** Bundan uzaqda yol yoxdursa (başqa şəhər, dəniz), marşrut verilmir */
const FAR = 1000;
const FASTEST = 60;

let graph: { edges: Edge[]; from: { edge: Edge; to: number }[][] } | undefined;
function load() {
  if (graph) return graph;
  const from: { edge: Edge; to: number }[][] = Array.from({ length: data.nodes }, () => []);
  const edges = data.edges.split("\n").map((row) => {
    const [a, b, speed, oneway, ...rest] = row.split(" ").map((n) => parseInt(n, 36));
    const points: Point[] = [];
    for (let i = 0; i < rest.length; i += 2) points.push([(rest[i] + data.lat) / 1e5, (rest[i + 1] + data.lon) / 1e5]);
    const edge: Edge = { a, b, speed, oneway: oneway === 1, points, length: points.slice(1).reduce((n, p, i) => n + meters(points[i], p), 0) };
    from[a].push({ edge, to: b });
    if (!edge.oneway) from[b].push({ edge, to: a });
    return edge;
  });
  return (graph = { edges, from });
}

/** Bütün yollar: xəritəni çəkmək üçün */
export const edgesOf = () => load().edges;

/** Ən yaxın yolun ən yaxın nöqtəsi */
function snap(p: Point): Spot | null {
  let best: Spot | null = null;
  for (const edge of load().edges) {
    let along = 0;
    for (let i = 1; i < edge.points.length; i++) {
      const [s, e] = [edge.points[i - 1], edge.points[i]];
      const dy = e[0] - s[0], dx = (e[1] - s[1]) * WIDTH;
      const size = dx * dx + dy * dy;
      const t = size ? Math.min(1, Math.max(0, ((p[0] - s[0]) * dy + (p[1] - s[1]) * WIDTH * dx) / size)) : 0;
      const at: Point = [s[0] + (e[0] - s[0]) * t, s[1] + (e[1] - s[1]) * t];
      const away = meters(p, at), long = meters(s, e);
      if (away < (best?.away ?? FAR)) best = { edge, part: i, at, along: along + long * t, away };
      along += long;
    }
  }
  return best;
}

/** Ən kiçik dəyər əvvəl çıxan növbə */
class Heap {
  private list: [cost: number, node: number][] = [];
  get size() { return this.list.length; }
  push(cost: number, node: number) {
    const l = this.list;
    let i = l.push([cost, node]) - 1;
    while (i > 0) {
      const up = (i - 1) >> 1;
      if (l[up][0] <= l[i][0]) break;
      [l[up], l[i]] = [l[i], l[up]];
      i = up;
    }
  }
  pop() {
    const l = this.list, top = l[0], last = l.pop()!;
    if (l.length) {
      l[0] = last;
      for (let i = 0; ;) {
        let k = 2 * i + 1;
        if (k >= l.length) break;
        if (k + 1 < l.length && l[k + 1][0] < l[k][0]) k++;
        if (l[i][0] <= l[k][0]) break;
        [l[i], l[k]] = [l[k], l[i]];
        i = k;
      }
    }
    return top;
  }
}

const START = -1, END = -2;

/** Küçələrlə ən tez yol (A*), birtərəfli küçələrə əməl edir. Yaxında yol yoxdursa null. */
export function routeOf(from: Point, to: Point): Point[] | null {
  const s = snap(from), e = snap(to);
  if (!s || !e) return null;
  const { from: links } = load();
  const cost = (edge: Edge, length: number) => length / edge.speed;

  // Eyni küçədə: kəsişməyə qədər getməyə ehtiyac yoxdur
  if (s.edge === e.edge && (s.along <= e.along || !s.edge.oneway)) {
    const mid = s.along <= e.along ? s.edge.points.slice(s.part, e.part) : s.edge.points.slice(e.part, s.part).reverse();
    return [from, s.at, ...mid, e.at, to];
  }

  const best = new Map<number, number>();
  const came = new Map<number, { node: number; points: Point[] }>();
  const heap = new Heap();
  const reach = (node: number, at: Point, total: number, prev: number, points: Point[]) => {
    if (total >= (best.get(node) ?? Infinity)) return;
    best.set(node, total);
    came.set(node, { node: prev, points });
    heap.push(total + meters(at, e.at) / FASTEST, node);
  };

  reach(s.edge.b, s.edge.points.at(-1)!, cost(s.edge, s.edge.length - s.along), START, [s.at, ...s.edge.points.slice(s.part)]);
  if (!s.edge.oneway) reach(s.edge.a, s.edge.points[0], cost(s.edge, s.along), START, [s.at, ...s.edge.points.slice(0, s.part).reverse()]);

  const done = new Set<number>();
  while (heap.size) {
    const [, node] = heap.pop();
    if (node === END) break;
    if (done.has(node)) continue;
    done.add(node);
    const total = best.get(node)!;
    if (node === e.edge.a) reach(END, e.at, total + cost(e.edge, e.along), node, [...e.edge.points.slice(0, e.part), e.at]);
    if (node === e.edge.b && !e.edge.oneway) reach(END, e.at, total + cost(e.edge, e.edge.length - e.along), node, [...e.edge.points.slice(e.part).reverse(), e.at]);
    for (const { edge, to: next } of links[node]) {
      const points = edge.a === node ? edge.points : [...edge.points].reverse();
      reach(next, points.at(-1)!, total + cost(edge, edge.length), node, points);
    }
  }
  if (!came.has(END)) return null;

  const pieces: Point[][] = [];
  for (let node = END; node !== START;) {
    const step = came.get(node)!;
    pieces.unshift(step.points);
    node = step.node;
  }
  return [from, ...pieces.flatMap((p, i) => (i ? p.slice(1) : p)), to];
}
