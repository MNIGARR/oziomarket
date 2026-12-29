/**
 * Lomiozio: gübrə paketi və ya vitamin şüşəsi gəlir, əyilir və torpağa tökülür.
 * Qablar Blender-də çəkilmiş 3D kadrlardır (scripts/tokulme.mjs), dənələr isə burada hesablanır. Dənələr ağac sulanana qədər torpaqda qalır, su onları əridir.
 */
import data from "./tokulme.json";
import type { Care } from "./lomiozio";
import { GRAVITY, SOIL, SOIL_R, project, smooth, spread, type V } from "./watering";

/** Qabın gəlməsi, əyilməsi, tökməsi və getməsi (ms) */
const IN = 450, TILT = [300, 900], POUR = [800, 2000], OUT = [2020, 2600];
/** Tökəndə qabın mərkəzi haradadır */
const AT: V = [122, -2, 372];
/** Dənənin ölçüsü, saniyədə sayı, qabın ağzının yarımeni, rəngləri: işıqlı, əsas, kölgə */
const KIND = {
  gubre: { size: 5.4, rate: 170, mouth: 54, colors: ["#8d5f3e", "#55341f", "#22120a"], shine: 0.25 },
  vitamin: { size: 5.4, rate: 34, mouth: 22, colors: ["#fff0a0", "#f7c325", "#b87408"], shine: 0.9 },
};

type Grain = { p: V; v: V; size: number; look: number; hits: number; gone: number };
export type Pack = ReturnType<typeof pouring>;

/** Dənənin şəkli: soldan yuxarıdan işıqlanan, bir az əyri kürə */
function drawGrain(kind: Care) {
  const { colors, shine } = KIND[kind], rough = kind === "gubre" ? 0.16 : 0;
  const canvas = document.createElement("canvas"), c = canvas.getContext("2d")!;
  canvas.width = canvas.height = 40;
  c.translate(20, 20);
  c.beginPath();
  for (let i = 0; i < 9; i++) {
    const r = 18 * (1 - Math.random() * rough), a = (i / 9) * Math.PI * 2;
    if (rough) c.lineTo(r * Math.cos(a), r * Math.sin(a));
  }
  if (!rough) c.arc(0, 0, 18, 0, 7);
  c.closePath();
  const g = c.createRadialGradient(-6, -8, 1, 0, 0, 20);
  colors.forEach((color, i) => g.addColorStop([0, 0.45, 1][i], color));
  c.fillStyle = g;
  c.fill();
  c.beginPath();
  c.ellipse(-6, -8, 4.5, 3, -0.6, 0, 7);
  c.fillStyle = `rgba(255, 255, 255, ${shine})`;
  c.fill();
  return canvas;
}

export function pouring(kind: Care, sheet: HTMLImageElement) {
  const { frames, mouth, tilt } = data[kind], look = KIND[kind], last = frames.length - 1;
  const looks = Array.from({ length: 6 }, () => drawGrain(kind));
  const grains: Grain[] = [];
  let owed = 0, soak = 0;

  /** Qab t anında: nə qədər əyilib (0…1), yerindən nə qədər aralıdır, nə qədər görünür */
  const pose = (t: number) => {
    const come = smooth(0, IN, t), go = smooth(OUT[0], OUT[1], t);
    const shake = smooth(POUR[0], POUR[0] + 120, t) * (1 - smooth(POUR[1] - 120, POUR[1], t)) * Math.sin(t / 32);
    return {
      k: smooth(TILT[0], TILT[1], t) - 0.5 * go + 0.03 * shake,
      x: 36 * go,
      y: -80 * (1 - come) - 120 * go + 4 * shake,
      alpha: Math.min(come * 1.6, 1) * (1 - smooth(0.35, 1, go)),
    };
  };

  const emit = () => {
    const [mx, my, mz, dx, dy, dz] = mouth[last];
    // Dənələr ağzın aşağı kənarından axır
    const flat = Math.hypot(dx, dy), low = look.mouth * (0.15 + Math.random() * 0.8), side = spread(look.mouth * 0.3);
    const speed = 70 + Math.random() * 60;
    grains.push({
      p: [AT[0] + mx + (low * dz * dx) / flat - (side * dy) / flat, AT[1] + my + (low * dz * dy) / flat + (side * dx) / flat, AT[2] + mz - low * flat],
      v: [dx * speed + spread(45), dy * speed + spread(60), dz * speed],
      size: look.size * (0.75 + Math.random() * 0.5),
      look: Math.floor(Math.random() * looks.length),
      hits: 0,
      gone: Math.random() * 0.6,
    });
  };

  /** Torpağa dəyəndə bir dəfə atılır, sonra qalır */
  const move = (g: Grain, dt: number) => {
    g.v[2] -= GRAVITY * dt;
    for (let i = 0; i < 3; i++) g.p[i] += g.v[i] * dt;
    const floor = SOIL + g.size * 0.5;
    if (g.p[2] > floor) return;
    g.p[2] = floor;
    // Dibçəyin kənarına düşən dənə içəri sürüşür
    const r = Math.hypot(g.p[0], g.p[1]), edge = SOIL_R - 14;
    if (r > edge) for (const i of [0, 1]) g.p[i] *= edge / r;
    g.hits++;
    g.v = g.hits > 1 ? [0, 0, 0] : [g.v[0] * 0.5 + spread(110), g.v[1] * 0.5 + spread(90), 70 + Math.random() * 90];
  };

  return {
    /** Tökülüb qurtarma və qabın gözdən itmə vaxtı (ms) */
    ready: POUR[1] + 200,
    end: OUT[1],
    /** Animasiyasız: dənələr artıq torpaqdadır */
    settle() {
      for (let n = (look.rate * (POUR[1] - POUR[0])) / 1000; n > 0; n--) emit();
      for (const g of grains) while (g.hits < 2) move(g, 0.008);
    },
    /** t – qabın gəldiyi andan keçən vaxt, wet – suyun nə qədəri tökülüb (0…1) */
    step(dt: number, t: number, wet: number) {
      soak = wet;
      if (t > POUR[0] && t < POUR[1]) for (owed += dt * look.rate; owed > 0; owed--) emit();
      for (const g of grains) if (g.hits < 2) move(g, dt);
    },
    /** Torpaqda qalan (rest) və ya havada olan dənələr */
    grains(c: CanvasRenderingContext2D, rest: boolean) {
      const some = grains.filter((g) => g.hits > 1 === rest);
      if (rest) some.sort((a, b) => b.p[1] - a.p[1]);
      for (const g of some) {
        const left = 1 - smooth(g.gone, g.gone + 0.4, soak);
        if (!left) continue;
        const [x, y] = project(g.p), r = g.size * (0.6 + 0.4 * left);
        c.globalAlpha = left;
        if (rest) {
          c.fillStyle = "rgba(15, 6, 2, .45)";
          c.beginPath();
          c.ellipse(x + r * 0.35, y + r * 0.55, r * 1.1, r * 0.5, 0, 0, 7);
          c.fill();
        }
        c.drawImage(looks[g.look], x - r, y - r, r * 2, r * 2);
      }
      c.globalAlpha = 1;
    },
    pack(c: CanvasRenderingContext2D, t: number) {
      const { k, x, y, alpha } = pose(t);
      if (alpha <= 0) return;
      const f = k * last, i = Math.min(last, Math.max(0, Math.round(f)));
      const [sx, sy, w, h, left, top] = frames[i], [cx, cy] = project(AT);
      c.save();
      c.globalAlpha = alpha;
      c.translate(cx + x, cy + y);
      // Kadrların arasındakı bucaq şəkli döndərməklə tamamlanır
      c.rotate((((i - f) / last) * tilt * Math.PI) / 180);
      c.drawImage(sheet, sx, sy, w, h, left, top, w, h);
      c.restore();
    },
  };
}
