import { calm } from "./fx";

/** Ölçülər, px. SIDE: çubuğun başlığı və şüalar üçün kənar boşluq, TOP: çubuğun mərkəzi */
const W = 136, H = 238, GAP = 12, SIDE = 36, TOP = 9;
export const FLAGS = { w: SIDE * 2 + W * 2 + GAP, h: TOP + H + 22 };
/** Bayrağın kətandakı yeri: üstündəki link üçün */
export const flagBox = (i: number) => ({ left: SIDE + i * (W + GAP), top: TOP, width: W, height: H });
/** Çubuğun radiusu və parçanın qalınlığı: açılmamış parça çoxdursa, rulon yoğundur */
const ROD = 4.5, THICK = 1.7;
const CREAM = "#f8f0e4", INK = "#1d1216";

/** note: QR kodun altındakı xırda yazı, color: ətəyin rəngi */
export type Cloth = { title: string; icon: string; color: string; note: string; code: boolean[][] };

/** public/icons.svg-dəki ikonun cizgiləri (24×24) */
const iconPaths = (sprite: Document, name: string) => [...(sprite.getElementById(name)?.querySelectorAll("path") ?? [])].map((p) => ({ d: new Path2D(p.getAttribute("d") ?? ""), fill: p.getAttribute("fill") ?? INK }));

/** Bayrağın üzü bir dəfə çəkilir, sonra zolaq-zolaq dalğalandırılır. İkinci bayrağın ətəyi birincinin güzgüsüdür. */
function paint({ title, icon, color, note, code }: Cloth, sprite: Document, mirror: boolean, dpr: number) {
  const face = document.createElement("canvas");
  face.width = W * dpr;
  face.height = H * dpr;
  const c = face.getContext("2d")!;
  c.scale(dpr, dpr);

  // Dalğalı ətək: parça bu xətlə kəsilir, rəngli zolaq da onu təkrarlayır
  const hem = (up: number) => {
    const x = (u: number) => (mirror ? 1 - u : u) * W, y = H - up;
    c.beginPath();
    c.moveTo(x(0), 0);
    c.lineTo(x(0), y - 15);
    c.bezierCurveTo(x(0.32), y - 34, x(0.62), y - 6, x(1), y);
    c.lineTo(x(1), 0);
    c.closePath();
  };
  hem(0);
  c.clip();
  c.fillStyle = color;
  c.fillRect(0, 0, W, H);
  c.save();
  hem(13);
  c.clip();
  c.fillStyle = CREAM;
  c.fillRect(0, 0, W, H);
  c.restore();

  // Kətan toxunuşu və yumşaq qırışlar
  c.fillStyle = "rgb(120 85 50 / .045)";
  for (let x = 0; x < W; x += 2) c.fillRect(x, 0, 1, H);
  for (let y = 0; y < H; y += 2) c.fillRect(0, y, W, 1);
  const folds = c.createLinearGradient(0, 0, W, 0);
  for (const [at, tone] of [[0, "110 70 30 / .2"], [0.07, "255 255 255 / .25"], [0.2, "110 70 30 / .05"], [0.5, "255 255 255 / .2"], [0.82, "110 70 30 / .06"], [0.93, "255 255 255 / .25"], [1, "110 70 30 / .22"]] as const) folds.addColorStop(at, `rgb(${tone})`);
  c.fillStyle = folds;
  c.fillRect(0, 0, W, H);

  c.save();
  c.translate(W / 2 - 15, 15);
  c.scale(30 / 24, 30 / 24);
  for (const { d, fill } of iconPaths(sprite, icon)) {
    c.fillStyle = fill;
    c.fill(d);
  }
  c.restore();

  c.fillStyle = INK;
  c.textAlign = "center";
  c.font = '700 15.5px "Noto Sans", sans-serif';
  c.fillText(title, W / 2, 65, W - 12);
  c.font = '600 11.5px "Noto Sans", sans-serif';
  c.fillText(note, W / 2, 195, W - 12);

  // Xana tam ekran pikselidir ki, aralarında cizgi qalmasın
  const cell = Math.floor((100 * dpr) / code.length) / dpr, size = cell * code.length;
  const left = Math.round(((W - size) / 2) * dpr) / dpr, top = Math.round((128 - size / 2) * dpr) / dpr;
  c.fillStyle = "#fff";
  c.fillRect(left - 5, top - 5, size + 10, size + 10);
  c.fillStyle = "#140b0e";
  code.forEach((row, y) => row.forEach((on, x) => on && c.fillRect(left + x * cell, top + y * cell, cell, cell)));
  return face;
}

/** Ortaq qızılı çubuq: ortadan kənarlara uzanır */
function drawRod(c: CanvasRenderingContext2D, grow: number) {
  const mid = FLAGS.w / 2, half = (mid - SIDE + 7) * grow;
  const gold = c.createLinearGradient(0, TOP - ROD, 0, TOP + ROD);
  for (const [at, tone] of [[0, "#a86f1c"], [0.3, "#ffe9a8"], [0.6, "#dba03a"], [1, "#8a5510"]] as const) gold.addColorStop(at, tone);
  c.fillStyle = gold;
  c.fillRect(mid - half, TOP - ROD, half * 2, ROD * 2);
  for (const side of [-1, 1]) {
    const x = mid + side * half;
    c.fillRect(x - 2, TOP - ROD - 2, 4, ROD * 2 + 4);
    const ball = c.createRadialGradient(x + side * 6 - 2, TOP - 3, 1, x + side * 6, TOP, 7);
    ball.addColorStop(0, "#fff0bd");
    ball.addColorStop(0.45, "#e0a63e");
    ball.addColorStop(1, "#8a5510");
    c.fillStyle = ball;
    c.beginPath();
    c.arc(x + side * 6, TOP, 6.5, 0, 7);
    c.fill();
    c.fillStyle = gold;
  }
}

/** Bayraq açılıb çatanda kənarından çıxan üç sarı şüa */
function drawRays(c: CanvasRenderingContext2D, i: number, size: number) {
  const side = i ? 1 : -1;
  c.save();
  c.translate(i ? FLAGS.w - SIDE + 3 : SIDE - 3, TOP + 84);
  c.strokeStyle = "#ffc52e";
  c.lineWidth = 4.5;
  c.lineCap = "round";
  c.beginPath();
  for (const a of [-0.6, 0, 0.6]) {
    c.moveTo(side * Math.cos(a) * 9, Math.sin(a) * 20);
    c.lineTo(side * Math.cos(a) * (9 + 15 * size), Math.sin(a) * (20 + 15 * size));
  }
  c.stroke();
  c.restore();
}

/** Bir çubuqdan asılan iki bayraq. move([true, false]) hər birinin açıq olub-olmadığını deyir: rulon açılıb dalğalanır, bağlananda diyirlənib yığılır.
    Hamısı yığılanda onGone çağırılır. Sakitləşəndə çəkiliş dayanır. */
export function createFlags(canvas: HTMLCanvasElement, cloths: Cloth[], sprite: Document, onGone: () => void) {
  const dpr = Math.min(3, Math.max(1, devicePixelRatio || 1));
  canvas.width = FLAGS.w * dpr;
  canvas.height = FLAGS.h * dpr;
  const c = canvas.getContext("2d")!;
  const sheet = document.createElement("canvas");
  sheet.width = canvas.width;
  sheet.height = canvas.height;
  const s = sheet.getContext("2d")!;
  // part: açılmış hissə (0–1), wind: dalğanın gücü, ray: şüaların ölçüsü
  const flags = cloths.map((cloth, i) => ({ face: paint(cloth, sprite, i % 2 === 1, dpr), x: SIDE + i * (W + GAP), part: 0, from: 0, to: 0, start: 0, wind: 0, ray: 0 }));
  let frame = 0, last = 0, bar = 0;

  const draw = (now: number) => {
    c.setTransform(dpr, 0, 0, dpr, 0, 0);
    c.clearRect(0, 0, FLAGS.w, FLAGS.h);
    if (bar) drawRod(c, bar);
    flags.forEach(({ face, x, part, wind, ray }, i) => {
      if (!part) return;
      const open = part * H, wave = (y: number) => (y / H) * 5.5 - now / 130, sway = (y: number) => wind * (y / H) * 7 * Math.sin(wave(y));
      s.setTransform(dpr, 0, 0, dpr, 0, 0);
      s.clearRect(0, 0, FLAGS.w, FLAGS.h);
      if (!wind) s.drawImage(face, 0, 0, W * dpr, open * dpr, x, TOP, W, open);
      else for (let y = 0; y < open; y += 2) {
        const h = Math.min(2, open - y);
        s.drawImage(face, 0, y * dpr, W * dpr, h * dpr, x + sway(y), TOP + y, W, h);
      }
      s.globalCompositeOperation = "source-atop";
      // Dalğanın bizə baxan yamacı işıqlı, arxası kölgəlidir
      if (wind) for (let y = 0; y < open; y += 2) {
        const slope = wind * (y / H) * Math.cos(wave(y));
        s.fillStyle = slope > 0 ? `rgb(255 255 255 / ${slope * 0.3})` : `rgb(90 50 20 / ${slope * -0.3})`;
        s.fillRect(x - 12, TOP + y, W + 24, 2);
      }
      s.globalCompositeOperation = "source-over";
      // Parça çubuğun üstündən aşır
      const lip = Math.min(1, part * 8);
      s.fillStyle = CREAM;
      s.fillRect(x, TOP - ROD - 1.5, W, ROD * 2 + 1.5);
      const round = s.createLinearGradient(0, TOP - ROD - 1.5, 0, TOP + ROD + 5);
      for (const [at, tone] of [[0, "110 70 30 / .35"], [0.35, "255 255 255 / .5"], [0.75, "110 70 30 / .32"], [1, "110 70 30 / 0"]] as const) round.addColorStop(at, `rgb(${tone})`);
      s.fillStyle = round;
      s.fillRect(x, TOP - ROD - 1.5, W, (ROD * 2 + 6.5) * lip);

      // Hələ açılmamış hissə aşağıda rulondur, açıldıqca nazilib yox olur
      const r = Math.sqrt(((H - open) * THICK) / Math.PI);
      if (r > 0.8) {
        const rx = x + sway(open) - 1.5, y = TOP + open;
        s.fillStyle = "#efe2cd";
        s.fillRect(rx, y - r, W + 3, r * 2);
        s.fillStyle = "rgb(120 80 40 / .45)";
        for (let k = 0; k < 3; k++) {
          const a = open / Math.max(r, 3) + (k * 2 * Math.PI) / 3;
          if (Math.sin(a) > 0) s.fillRect(rx, y - Math.cos(a) * r, W + 3, 1.2 * Math.sin(a));
        }
        const g = s.createLinearGradient(0, y - r, 0, y + r);
        for (const [at, tone] of [[0, "90 50 20 / .3"], [0.35, "255 255 255 / .55"], [1, "90 50 20 / .55"]] as const) g.addColorStop(at, `rgb(${tone})`);
        s.fillStyle = g;
        s.fillRect(rx, y - r, W + 3, r * 2);
      }
      c.save();
      c.shadowColor = "rgb(50 20 10 / .32)";
      c.shadowBlur = 12 * dpr;
      c.shadowOffsetY = 5 * dpr;
      c.drawImage(sheet, 0, 0, FLAGS.w, FLAGS.h);
      c.restore();
      if (ray > 0.05) drawRays(c, i, ray);
    });
  };

  const tick = (now: number) => {
    const dt = Math.min(50, now - last) / 1000;
    last = now;
    let busy = false;
    for (const f of flags) {
      const t = Math.min(1, Math.max(0, (now - f.start) / (240 + 520 * Math.abs(f.to - f.from))));
      // Açılanda ağırlığı ilə sürətlənir, yığılanda yavaş başlayıb yavaş bitir
      f.part = f.from + (f.to - f.from) * (f.to ? t ** 1.7 : t * t * (3 - 2 * t));
      f.wind = f.to && t < 1 ? Math.min(1, f.wind + dt * 1.6) : f.wind * Math.exp(-dt * (f.to ? 1.5 : 6));
      if (t === 1 && f.wind < 0.01) f.wind = 0;
      f.ray = f.to && t === 1 ? Math.min(1, f.ray + dt * 5) : Math.max(0, f.ray - dt * 8);
      if (t < 1 || (f.to && (f.wind || f.ray < 1))) busy = true;
    }
    const held = flags.some((f) => f.to || f.part);
    bar = held ? Math.min(1, bar + dt * 6) : Math.max(0, bar - dt * 6);
    draw(now);
    if (busy || (held ? bar < 1 : bar > 0)) frame = requestAnimationFrame(tick);
    else if (!held) onGone();
  };

  return {
    move(open: boolean[]) {
      cancelAnimationFrame(frame);
      const now = performance.now();
      flags.forEach((f, i) => {
        if (f.to === Number(open[i])) return;
        // Çubuq hələ yoxdursa, bayraq onu gözləyir
        Object.assign(f, { from: f.part, to: Number(open[i]), start: now + (bar ? 0 : 120) });
      });
      last = now;
      if (!calm()) return void (frame = requestAnimationFrame(tick));
      for (const f of flags) Object.assign(f, { part: f.to, wind: 0, ray: f.to });
      bar = Number(flags.some((f) => f.to));
      draw(0);
      if (!bar) onGone();
    },
    stop: () => cancelAnimationFrame(frame),
  };
}
