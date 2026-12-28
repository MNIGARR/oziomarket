/**
 * Kuryer oyununun qaydaları. Şəkil çəkmir (lib/rideScene.ts), yalnız vəziyyəti dəyişir.
 * Məsafə metrlə, vaxt saniyə ilədir. Çətinlik yalnız bu fayldan dəyişir.
 */
export const LANES = 3;
export const LANE = 3.4;
export const laneX = (lane: number) => (lane - 1) * LANE;
export const laneName = ["Sol zolaq", "Orta zolaq", "Sağ zolaq"];

/** Çanta neçə zərbəyə dözür */
export const HITS = 3;
/** Ünvanlar arası məsafə və ünvandan əvvəl-sonra sayılan yer */
const LEG = 420;
const ZONE = 13;
const START_TIME = 27;
export const MAX_TIME = 34;
const POINTS = { deliver: 100, streak: 20, near: 15 };

/** Yoldakı bütün maşınlar eyni sürətlə gedir: aralarındakı keçid heç vaxt bağlanmır */
const TRAFFIC = 10;
const AHEAD = 175;
const speedOf = (done: number) => Math.min(36, 21 + done * 1.5);
const gapOf = (done: number) => Math.max(27, 48 - done * 2.4);

/** Yarımuzunluq və yarımen */
export const sizes = { sedan: [2.32, 0.92], krossover: [2.28, 0.94], taksi: [2.26, 0.89], avtobus: [5.7, 1.27] } as const;
export type CarKind = keyof typeof sizes;
export type Car = {
  id: number;
  kind: CarKind;
  /** 0–1: rəngi səhnə seçir */
  tint: number;
  at: number;
  x: number;
  lane: number;
  /** Zolağını dəyişəcək maşın: əvvəl dönmə işığını yandırır */
  turn?: { to: number; on: boolean };
};

export type Phase = "ready" | "run" | "over";
export type Ride = {
  phase: Phase;
  /** Gedilən yol, sürət */
  at: number;
  speed: number;
  x: number;
  lane: number;
  from: number;
  /** Bu qədər saniyə yeni zərbə sayılmır */
  safe: number;
  left: number;
  hits: number;
  score: number;
  done: number;
  streak: number;
  stop: { at: number; lane: number };
  cars: Car[];
  /** Son cərgənin yeri */
  row: number;
  nextId: number;
};

export type RideEvent = { type: "deliver" | "near"; points: number } | { type: "miss" | "crash" } | { type: "over"; why: "vaxt" | "zerbe" };
type Random = () => number;
const pick = (n: number, random: Random) => Math.min(n - 1, Math.floor(random() * n));

export const newRide = (random: Random = Math.random): Ride => ({
  phase: "ready", at: 0, speed: 14, x: 0, lane: 1, from: 1, safe: 0, left: START_TIME, hits: 0, score: 0, done: 0, streak: 0,
  stop: { at: LEG, lane: random() < 0.5 ? 0 : 2 }, cars: [], row: 60, nextId: 1,
});

/** Yeni cərgə: ən azı bir zolaq boş qalır. Kuryer ona ünvanın yanında çatacaqsa, boş qalan ünvanın zolağıdır. */
function addRow(r: Ride, random: Random) {
  const speed = speedOf(r.done);
  const meet = r.at + (speed * (r.row - r.at)) / (speed - TRAFFIC);
  const near = Math.abs(meet - r.stop.at) < 60;
  const open = near ? r.stop.lane : pick(LANES, random);
  const lanes = [0, 1, 2].filter((l) => l !== open);
  if (random() > 0.35 + r.done * 0.07) lanes.splice(pick(lanes.length, random), 1);
  let longest = 0;
  for (const lane of lanes) {
    const roll = random();
    const kind: CarKind = roll < 0.4 ? "sedan" : roll < 0.7 ? "krossover" : roll < 0.9 || r.done < 1 ? "taksi" : "avtobus";
    const half = sizes[kind][0];
    longest = Math.max(longest, half);
    const car: Car = { id: r.nextId++, kind, tint: random(), at: r.row + half + random() * 4, x: laneX(lane), lane };
    if (lanes.length === 1 && !near && r.done > 1 && kind !== "avtobus" && random() < 0.4) car.turn = { to: lane === 1 ? pick(2, random) * 2 : 1, on: false };
    r.cars.push(car);
  }
  r.row += longest * 2 + gapOf(r.done) * (0.9 + random() * 0.35);
}

/** Bir zolaq sola (-1) və ya sağa (1). Maşına lap yaxın dönmək xal verir. */
export function steer(r: Ride, side: -1 | 1): RideEvent[] {
  const to = r.lane + side;
  if (r.phase !== "run" || to < 0 || to >= LANES) return [];
  const close = r.cars.some((c) => {
    const gap = c.at - sizes[c.kind][0] - r.at - 1;
    return Math.abs(c.x - r.x) < 1.2 && gap > 0 && gap < (r.speed - TRAFFIC) * 0.7;
  });
  r.from = r.lane;
  r.lane = to;
  if (!close) return [];
  r.score += POINTS.near;
  return [{ type: "near", points: POINTS.near }];
}

/** Vəziyyəti dt saniyə irəlilədir. Başlanğıc ekranda ("ready") kuryer boş yolda gedir. */
export function step(r: Ride, dt: number, random: Random = Math.random): RideEvent[] {
  const events: RideEvent[] = [];
  if (r.phase === "over") {
    r.speed = Math.max(0, r.speed - 14 * dt);
    r.at += r.speed * dt;
    for (const c of r.cars) c.at += TRAFFIC * dt;
    return events;
  }

  const goal = r.phase === "ready" ? 14 : speedOf(r.done);
  r.speed = r.speed < goal ? Math.min(goal, r.speed + 7 * dt) : Math.max(goal, r.speed - 9 * dt);
  r.at += r.speed * dt;
  r.x += (laneX(r.lane) - r.x) * (1 - Math.exp(-9.5 * dt));
  r.safe = Math.max(0, r.safe - dt);
  if (r.phase === "ready") {
    r.stop.at = r.at + LEG;
    r.row = r.at + 60;
    return events;
  }

  for (const c of r.cars) {
    c.at += TRAFFIC * dt;
    const gap = c.at - r.at;
    if (c.turn && !c.turn.on && gap < 62 && gap > 40) {
      c.turn.on = true;
      c.lane = c.turn.to;
    }
    if (c.turn?.on) c.x += Math.sign(laneX(c.lane) - c.x) * Math.min(Math.abs(laneX(c.lane) - c.x), 2.6 * dt);
  }
  r.row += TRAFFIC * dt;
  while (r.row - r.at < AHEAD) addRow(r, random);
  r.cars = r.cars.filter((c) => c.at > r.at - 26);

  const hit = !r.safe && r.cars.find((c) => {
    const [long, wide] = sizes[c.kind];
    return Math.abs(c.at - r.at) < long + 0.9 && Math.abs(c.x - r.x) < wide + 0.22;
  });
  if (hit) {
    const long = sizes[hit.kind][0];
    const behind = hit.at - r.at > long + 0.2;
    if (behind) {
      r.speed = 4;
      r.at = Math.min(r.at, hit.at - long - 0.95);
    } else {
      // Yandan toxunma: kuryer gəldiyi zolağa qayıdır
      r.speed *= 0.55;
      r.lane = r.from;
    }
    r.safe = 2;
    r.hits++;
    r.streak = 0;
    events.push({ type: "crash" });
  }

  const past = r.at - r.stop.at;
  if (Math.abs(past) < ZONE && Math.abs(r.x - laneX(r.stop.lane)) < 1.2) {
    const points = POINTS.deliver + r.streak * POINTS.streak;
    r.score += points;
    r.done++;
    r.streak++;
    r.left = Math.min(MAX_TIME, r.left + (LEG / speedOf(r.done)) * 1.12);
    events.push({ type: "deliver", points });
    nextStop(r, random);
  } else if (past >= ZONE) {
    r.streak = 0;
    events.push({ type: "miss" });
    nextStop(r, random);
  }

  r.left = Math.max(0, r.left - dt);
  const why = r.hits >= HITS ? "zerbe" : r.left <= 0 ? "vaxt" : null;
  if (why) {
    r.phase = "over";
    events.push({ type: "over", why });
  }
  return events;
}

function nextStop(r: Ride, random: Random) {
  const others = [0, 1, 2].filter((l) => l !== r.stop.lane);
  r.stop = { at: r.stop.at + LEG, lane: others[pick(others.length, random)] };
}
