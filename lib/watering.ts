/**
 * Lomiozio: susəpən ağacı sulayır – ya özü (pour), ya da müştərinin əlində (grab, move, drop). Susəpən Blender-də çəkilmiş 3D kadrlardır (scripts/susepen.mjs),
 * su isə burada hesablanır: damcılar başlığın deşiklərindən çıxır, ağırlıq qüvvəsi ilə torpağa düşür və sıçrayır.
 * Ölçü vahidi fon.webp-in pikselidir, (0, 0, 0) dibçəyin altı, z yuxarıdır. Kamera scripts/blender/susepen_render.py-dəki ilə eynidir.
 */
import type { Pack } from "./pouring";
import data from "./susepen.json";

/** Kətanın fondakı yeri: soldan, yuxarıdan, en, hündürlük. Lomiozio.module.css-dəki .water ilə eyni olmalıdır. */
const VIEW = [1010, 130, 1020, 800];
/** Özü sulayanda: qalxıb əyilmə, su tökmə, yerinə qayıtma (ms) */
const GO = 1500, HOLD = 1350, BACK = 1500;
/** Torpağa bu qədər damcı düşəndə ağac sulanmış sayılır: təxminən bir saniyə */
const ENOUGH = 850;
const LAST = data.shadows.length - 1;
/** Əldə tutulan susəpən: dönüb, hələ əyilməyib. Eyni kadrın bulanıqlıqsız şəkli ən sondadır. */
const HELD = 44, SHARP = data.frames.length - 1;
/** Susəpəni apara biləcəyimiz yer: x və hündürlük */
const REACH = { x: [125, 560], z: [0, 470] };
/** Yerindən bir az sola çəkmək kifayətdir: susəpən tökmə yerinə özü qalxır. off – oradan ayrılmaq üçün bu qədər sağa çəkilməlidir. */
const PULL = { on: 390, off: 425 };
/** Tökmə yeri: əl bu hüdudda tərpənsə də, su torpağa düşür */
const OVER = { x: [225, 312], z: [300, 385] };

export const GRAVITY = 1500;
/** Torpağın hündürlüyü və radiusu */
export const SOIL = 184, SOIL_R = 110;
/** Dibçəyin kənarı */
const RIM = 196, RIM_R = 154;
const PITCH = (11 * Math.PI) / 180, FOCAL = 2400;

export type V = [number, number, number];
type Drop = { p: V; v: V; age: number; split: number; size: number; dead?: boolean };

export function project([x, y, z]: V): [number, number] {
  const dy = y + 2280, dz = z - 848;
  const depth = dy * Math.cos(PITCH) - dz * Math.sin(PITCH);
  return [1224 + (FOCAL * x) / depth, 510 - (FOCAL * (dy * Math.sin(PITCH) + dz * Math.cos(PITCH))) / depth];
}

export const smooth = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
export const spread = (n: number) => (Math.random() - 0.5) * 2 * n;

/** Başlığın deşikləri: mərkəzdən məsafə və bucaq */
const holes = [[0, 0], ...[0, 1, 2, 3, 4].map((i) => [10, i * 1.257]), ...[0, 1, 2, 3, 4, 5, 6, 7].map((i) => [22, i * 0.785 + 0.3])];

const clamp = ([a, b]: number[], x: number) => Math.min(b, Math.max(a, x));

/** Avtomatik sulamada t anının kadrı */
function frameAt(t: number) {
  if (t < GO) return (Math.max(0, t) / GO) * LAST;
  if (t < GO + HOLD) return LAST - sway(((t - GO) / HOLD) * 4);
  return Math.max(0, 1 - (t - GO - HOLD) / BACK) * LAST;
}
/** Əl tərpənir: tökəndə susəpən tam donub qalmır */
const sway = (k: number) => 1.1 * (1 - Math.cos(k * Math.PI));

/** Kadrların arası hamarlanır */
function between(list: number[][], f: number) {
  const from = list[Math.floor(f)], to = list[Math.ceil(f)];
  return from.map((n, i) => n + (to[i] - n) * (f % 1));
}
const spot = (f: number) => between(data.at, f) as V;
/** Günəş kölgəni sağa və arxaya salır */
const ground = ([x, y, z]: V) => project([x + z * 0.618, y + z * 0.392, 0]);

/** Damcı nəyə dəyir: torpaq, dibçəyin kənarı və ya masa */
const floorAt = (p: V) => {
  const r = Math.hypot(p[0], p[1]);
  return r < SOIL_R ? SOIL : r < RIM_R ? RIM : 0;
};

export type WateringCan = ReturnType<typeof wateringCan>;

/** onWater: torpaq kifayət qədər islandı (hər sulamada bir dəfə). onReady: gübrə və ya vitamin tökülüb qurtardı. onRest: susəpən yerinə qayıtdı. */
export function wateringCan(canvas: HTMLCanvasElement, sheet: HTMLImageElement, gap: HTMLImageElement, onWater: () => void, onReady: () => void, onRest: () => void) {
  const c = canvas.getContext("2d")!;
  let scale = 1, id = 0, before = 0;

  const jets: Drop[][] = holes.map(() => []);
  let bits: Drop[] = [], rings: { at: [number, number]; age: number }[] = [];
  let wet = 0, owed = 0, puddle = [52, -6];
  /** Fonda susəpən yoxdur (arxada müştərinin şəklidir): yerində duranda da kətanda çəkilir */
  let bare = false;

  /** Susəpənin yeri və kadrı */
  let at = spot(0), f = 0;
  /** Özü sulayır: susəpənin tərpəndiyi andan keçən vaxt, ona qədər mənfidir */
  let auto: { t: number } | null = null;
  /** Əldədir. alone: buraxılıb, amma sulamanı bitirir */
  let hand: { from: [number, number]; at: V; aim: [number, number]; over: boolean; time: number; alone: boolean; left: number } | null = null;
  let back: { at: V; f: number; t: number; time: number } | null = null;
  /** Torpaqdakı gübrə və ya vitamin və onun gəldiyi andan keçən vaxt */
  let pack: Pack | null = null, packT = 0;
  /** Düşən damcıların sayı. told: bu sulama artıq sayılıb */
  let soaked = 0, told = true;
  const begin = () => {
    told = false;
    if (!pack) soaked = 0;
  };

  const emit = (flow: number, late: number) => {
    const [rx, ry, rz, dx, dy, dz] = between(data.rose, f), own = spot(f);
    const px = rx - own[0] + at[0], py = ry - own[1] + at[1], pz = rz - own[2] + at[2];
    // Başlığın üzündə iki perpendikulyar istiqamət
    const flat = Math.hypot(dx, dy) || 1;
    const a = [-dy / flat, dx / flat, 0], b = [-dz * a[1], dz * a[0], dx * a[1] - dy * a[0]];
    const speed = 60 + 125 * flow;
    holes.forEach(([r, w], i) => {
      if (Math.random() > flow * 1.15) return;
      const u = r * Math.cos(w), k = r * Math.sin(w);
      const out = (n: number) => a[n] * u + b[n] * k;
      const v: V = [dx * speed + out(0) * 2.1 + spread(3), dy * speed + out(1) * 2.1 + spread(3), dz * speed + out(2) * 1.5 + spread(3)];
      jets[i].push({ p: [px + out(0) + v[0] * late, py + out(1) + v[1] * late, pz + out(2) + v[2] * late], v, age: late, split: flow < 0.75 ? 0 : 0.06 + Math.random() * 0.13, size: 1.2 + Math.random() * 0.8 });
    });
  };

  /** Damcı hələ havadadırsa, true */
  const fall = (d: Drop, dt: number) => {
    d.age += dt;
    d.p[2] += d.v[2] * dt - (GRAVITY * dt * dt) / 2;
    d.v[2] -= GRAVITY * dt;
    d.p[0] += d.v[0] * dt;
    d.p[1] += d.v[1] * dt;
    return d.p[2] > floorAt(d.p);
  };

  const land = (d: Drop) => {
    const [x, y] = d.p, soil = floorAt(d.p) === SOIL;
    if (soil) {
      wet = Math.min(1, wet + 0.004);
      puddle = [puddle[0] + (clamp([-48, 52], x) - puddle[0]) * 0.01, puddle[1] + (clamp([-20, 20], y) - puddle[1]) * 0.01];
      if (Math.random() < 0.16) rings.push({ at: project([x, y, SOIL]), age: 0 });
      if (!told && (!pack || packT > pack.ready) && ++soaked >= ENOUGH) {
        told = true;
        pack = null;
        onWater();
      }
    }
    if (Math.random() < 0.3) bits.push({ p: [x, y, Math.max(0, soil ? SOIL : d.p[2]) + 1], v: [spread(65), spread(65), 90 + Math.random() * 150], age: 0, split: 0, size: 0.8 + Math.random() * 0.9 });
  };

  const step = (dt: number) => {
    pack?.step(dt, packT, soaked / ENOUGH);
    const flow = smooth(LAST - 8, LAST - 2.5, f);
    if (flow > 0) for (owed += dt; owed > 0; owed -= 1 / 75) emit(flow, owed);
    else wet = Math.max(0, wet - dt / 1.3);
    for (const jet of jets) {
      for (const d of jet) if (!d.dead && !fall(d, dt)) { d.dead = true; land(d); }
      while (jet[0]?.dead) jet.shift();
    }
    bits = bits.filter((d) => fall(d, dt));
    for (const r of rings) r.age += dt;
    rings = rings.filter((r) => r.age < 0.32);
  };

  /** Susəpən yerinə qayıdır */
  const leave = () => {
    const [x, , z] = spot(0), far = Math.hypot(at[0] - x, at[2] - z);
    hand = null;
    back = { at, f, t: 0, time: clamp([0.3, 1], 0.3 + far / 600) };
  };

  /** Susəpəni yerindən tərpədir */
  const move = (dt: number) => {
    if (back) {
      const k = (back.t += dt) / back.time, side = smooth(0, 0.85, k), rest = spot(0);
      f = back.f * (1 - smooth(0, 0.9, k));
      at = [back.at[0] + (rest[0] - back.at[0]) * side, back.at[1] + (rest[1] - back.at[1]) * side, back.at[2] * (1 - smooth(0.2, 1, k))];
      if (k >= 1) {
        back = null;
        if (!auto) onRest();
      }
    } else if (hand) {
      hand.time += dt;
      hand.over = hand.alone || hand.aim[0] < (hand.over ? PULL.off : PULL.on);
      const aim = hand.over ? [clamp(OVER.x, hand.aim[0]), clamp(OVER.z, hand.aim[1])] : hand.aim;
      const near = 1 - Math.exp(-dt * (hand.over ? 8 : 16));
      // Dibçəyin üstünə qalxanda əyilir, başqa yerdə yalnız lüləsi ağaca tərəf dönür
      const to = hand.over && at[0] < OVER.x[1] + 25 && at[2] > OVER.z[0] - 60 ? LAST - sway(hand.time * 3) : HELD;
      f = clamp([0, LAST], f + clamp([-95 * dt, 95 * dt], (to - f) * (1 - Math.exp(-dt * 9))));
      at = [at[0] + (aim[0] - at[0]) * near, spot(f)[1], at[2] + (aim[1] - at[2]) * near];
      if (hand.alone && told && (hand.left -= dt) < 0) leave();
    } else if (auto) {
      f = frameAt(auto.t);
      at = spot(f);
    }
  };

  /** Axın əvvəlcə bütöv sapdır, sonra damcılara bölünür */
  const strands = () => {
    const line: [number, number, number, number, number][] = [];
    for (const jet of jets)
      jet.forEach((d, i) => {
        if (d.dead) return;
        const [x, y] = project(d.p), next = jet[i + 1];
        if (next && d.age < d.split && d.age - next.age < 0.03) line.push([x, y, ...project(next.p), d.size]);
        else line.push([x, y, ...project([d.p[0] - d.v[0] * 0.009, d.p[1] - d.v[1] * 0.009, d.p[2] - d.v[2] * 0.009]), d.size * 1.25]);
      });
    for (const d of bits) line.push([...project(d.p), ...project([d.p[0] - d.v[0] * 0.007, d.p[1] - d.v[1] * 0.007, d.p[2] - d.v[2] * 0.007]), d.size]);
    return line;
  };

  const drawCan = () => {
    // Kölgə: eyni hündürlükdə çəkilmiş kadr, masanın arxa kənarından o yana keçmir
    const high = data.at.findIndex((p) => p[2] >= Math.min(at[2], data.at[LAST][2]));
    const s = auto && !back ? Math.round(f) : high;
    const [gx, gy] = ground(at), [ox, oy] = ground(data.at[s] as V);
    const [sx, sy, sw, sh, x, y, w, h] = data.shadows[s];
    c.save();
    c.beginPath();
    c.rect(VIEW[0], project([0, 254, 0])[1], VIEW[2], VIEW[3]);
    c.clip();
    c.drawImage(sheet, sx, sy, sw, sh, x + gx - ox, y + gy - oy, w, h);
    c.restore();

    const i = hand && Math.abs(f - HELD) < 0.6 ? SHARP : Math.round(f);
    const [kx, ky, kw, kh, left, top, wide, tall] = data.frames[i];
    const [cx, cy] = project(at), [px, py] = project(data.at[i === SHARP ? HELD : i] as V);
    c.save();
    c.translate(cx, cy - 150);
    // Aparanda lülə bir az geri qalır
    if (hand && !hand.over) c.rotate(clamp([-0.14, 0.14], (at[0] - hand.aim[0]) * 0.002) * (1 - smooth(HELD, LAST, f)));
    c.drawImage(sheet, kx, ky, kw, kh, left - px, top - py + 150, wide, tall);
    c.restore();
  };

  const draw = () => {
    c.setTransform(scale, 0, 0, scale, -VIEW[0] * scale, -VIEW[1] * scale);
    c.clearRect(VIEW[0], VIEW[1], VIEW[2], VIEW[3]);
    if (!bare) c.drawImage(gap, data.gap[0], data.gap[1]);

    if (wet > 0) {
      const [x, y] = project([puddle[0], puddle[1], SOIL]);
      c.save();
      c.translate(x, y);
      c.scale(1, 0.33);
      const g = c.createRadialGradient(0, 0, 8, 0, 0, 66);
      g.addColorStop(0, `rgba(20, 8, 3, ${0.62 * wet})`);
      g.addColorStop(0.6, `rgba(20, 8, 3, ${0.45 * wet})`);
      g.addColorStop(1, "rgba(20, 8, 3, 0)");
      c.fillStyle = g;
      c.fillRect(-70, -70, 140, 140);
      c.restore();
    }
    pack?.grains(c, true);
    for (const r of rings) {
      const k = r.age / 0.32;
      c.beginPath();
      c.ellipse(r.at[0], r.at[1], 2 + 9 * k, 0.8 + 3 * k, 0, 0, 7);
      c.lineWidth = 0.9;
      c.strokeStyle = `rgba(214, 236, 244, ${0.6 * (1 - k)})`;
      c.stroke();
    }

    drawCan();

    // Suyun tünd kənarı, sonra parlaq ortası
    const line = strands();
    for (const [color, k, plus] of [["rgba(96, 150, 178, .34)", 1, 0.9], ["rgba(226, 243, 250, .82)", 0.55, 0]] as const) {
      c.strokeStyle = color;
      for (const [x1, y1, x2, y2, size] of line) {
        c.lineWidth = size * k + plus;
        c.beginPath();
        c.moveTo(x1, y1);
        c.lineTo(x2, y2);
        c.stroke();
      }
    }
    pack?.grains(c, false);
    pack?.pack(c, packT);
  };

  /** Heç nə tərpənmir: kətan təmizlənir, fonda yerində duran susəpən görünür. Torpaqda dənə varsa və ya fonda susəpən yoxdursa, son kadr qalır. */
  const rest = () => {
    id = before = 0;
    if (pack) return;
    if (bare) return draw();
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.clearRect(0, 0, canvas.width, canvas.height);
  };

  const tick = (now: number) => {
    // Vərəq arxa planda qalıbsa, animasiya dayandığı yerdən davam edir
    const dt = before ? Math.min(50, now - before) : 0;
    before = now;
    if (auto) auto.t += dt;
    const poured = !pack || packT > pack.ready;
    packT += dt;
    if (!poured && packT > pack!.ready) onReady();
    move(dt / 1000);
    for (let left = dt / 1000; left > 0; left -= 0.008) step(Math.min(0.008, left));
    draw();
    if (auto && auto.t >= GO + HOLD + BACK) {
      auto = null;
      onRest();
    }
    if (auto || hand || back || wet || bits.length || (pack && packT < pack.end) || jets.some((j) => j.length)) id = requestAnimationFrame(tick);
    else rest();
  };
  const run = () => {
    if (id) return;
    scale = (canvas.clientWidth / VIEW[2]) * Math.min(2, devicePixelRatio || 1);
    canvas.width = Math.round(VIEW[2] * scale);
    canvas.height = Math.round(VIEW[3] * scale);
    c.lineCap = "round";
    id = requestAnimationFrame(tick);
  };
  /** Ekrandakı nöqtə fonun pikseli ilə */
  const point = (x: number, y: number): [number, number] => {
    const box = canvas.getBoundingClientRect();
    return [((x - box.left) / box.width) * VIEW[2], ((y - box.top) / box.height) * VIEW[3]];
  };

  const can = {
    backdrop(own: boolean) {
      if (bare === own) return;
      bare = own;
      run();
    },
    /** Gübrə və ya vitamin tökülür. settled: artıq torpaqdadır (səhifə yenidən açılıb) */
    sprinkle(next: Pack, settled: boolean) {
      [pack, packT, soaked, told] = [next, settled ? next.end : 0, 0, false];
      if (settled) next.settle();
      run();
    },
    clear() {
      if (!pack) return;
      pack = null;
      run();
    },
    /** Özü sulayır */
    pour() {
      if (auto || hand?.alone) return;
      if (hand) leave();
      begin();
      // Əvvəl yerinə qayıtmalı, gübrə də tökülüb qurtarmalıdır
      auto = { t: -Math.max(back ? back.time * 1000 : 0, pack ? pack.ready - packT - GO : 0) };
      run();
    },
    grab(x: number, y: number) {
      if (auto) return;
      back = null;
      begin();
      hand = { from: point(x, y), at, aim: [at[0], at[2] + 14], over: false, time: 0, alone: false, left: 0.25 };
      run();
    },
    move(x: number, y: number) {
      if (!hand || hand.alone) return;
      const [px, py] = point(x, y);
      hand.aim = [clamp(REACH.x, hand.at[0] + px - hand.from[0]), clamp(REACH.z, hand.at[2] + 14 - py + hand.from[1])];
    },
    /** Buraxılanda susəpən yerinə qayıdır. Dibçəyin üstündə tez buraxılıbsa, əvvəl sulamanı bitirir. */
    drop() {
      if (!hand || hand.alone) return;
      if (told || !(hand.over || hand.aim[0] < PULL.on)) return leave();
      hand.alone = true;
    },
    /** Hər şeyi dayandırıb susəpəni yerinə qoyur */
    stop() {
      cancelAnimationFrame(id);
      auto = hand = back = pack = null;
      told = true;
      for (const jet of jets) jet.length = 0;
      [bits, rings, wet, at, f] = [[], [], 0, spot(0), 0];
      rest();
    },
  };
  return can;
}
