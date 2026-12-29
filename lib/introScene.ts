/**
 * Saytın girişi: loqo motor kimi gəlir, əyləc basır, təkərləri tüstü qoparır, sonra gedəndə
 * izi çəhrayı pərdəni tüstü ilə yarır və səhifə açılır. Pərdənin özü introSmoke.ts-dədir.
 */
import { makeSmoke } from "./introSmoke";
import { BODY, DIAL, FRONT, GROUND, HELMET, LOGO, REAR, ROAD } from "./logoShape";

const PINK = "#cc1053";
const PINK_RGB: [number, number, number] = [0xcc / 255, 0x10 / 255, 0x53 / 255];

/* Zaman, saniyə */
const ARRIVE = 0.95;
const LAUNCH = 1.8; // buradan sonra motor gedir, pərdə açılır
const BIKE_OUT = 0.85;
const GROW = 0.78; // motor keçəndən sonra yarıq bu müddətə tam açılır
const END = LAUNCH + BIKE_OUT + GROW * 1.15;

const CREEP = 0.03; // yerində fırlananda azca irəli gedir (motorun eninə nisbətən)

const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const mix = (a: number, b: number, k: number) => a + (b - a) * k;
const smooth = (k: number) => k * k * (3 - 2 * k);
const rand = (a: number, b: number) => a + Math.random() * (b - a);

/** Tüstü topası: ağ yumşaq ləkələrdən yığılır, altı çəhrayıya çalır ki, açıq temada da görünsün */
function puffImage() {
  const size = 256;
  const c = document.createElement("canvas");
  c.width = c.height = size;
  const g = c.getContext("2d")!;
  const blob = (x: number, y: number, r: number, rgb: string, a: number) => {
    const fill = g.createRadialGradient(x, y, 0, x, y, r);
    fill.addColorStop(0, `rgb(${rgb} / ${a})`);
    fill.addColorStop(0.55, `rgb(${rgb} / ${a * 0.55})`);
    fill.addColorStop(1, `rgb(${rgb} / 0)`);
    g.fillStyle = fill;
    g.fillRect(x - r, y - r, r * 2, r * 2);
  };
  blob(128, 128, 104, "255 255 255", 0.8);
  for (let i = 0; i < 26; i++) {
    const a = rand(0, Math.PI * 2);
    const r = rand(20, 40);
    const far = Math.sqrt(Math.random()) * (122 - r);
    blob(128 + Math.cos(a) * far, 128 + Math.sin(a) * far, r, "255 255 255", rand(0.35, 0.75));
  }
  g.globalCompositeOperation = "source-atop";
  for (let i = 0; i < 9; i++) blob(rand(50, 206), rand(140, 230), rand(34, 60), "232 194 208", rand(0.12, 0.28));
  for (let i = 0; i < 8; i++) blob(rand(60, 196), rand(40, 120), rand(18, 36), "255 255 255", 0.7);
  return c;
}

type Puff = {
  x: number; y: number; vx: number; vy: number;
  from: number; to: number; age: number; life: number;
  turn: number; spin: number; alpha: number; pic: number; near: boolean;
};

type Events = { onStart: () => void; onOpen: () => void; onEnd: () => void };

/** Girişi başladır, dayandıran funksiya qaytarır */
export function playIntro(canvas: HTMLCanvasElement, { onStart, onOpen, onEnd }: Events) {
  const g = canvas.getContext("2d");
  if (!g) {
    queueMicrotask(onEnd);
    return () => {};
  }
  const body = new Path2D(BODY), dial = new Path2D(DIAL), helmet = new Path2D(HELMET), road = new Path2D(ROAD);
  const pics = [puffImage(), puffImage(), puffImage(), puffImage()];
  const puffs: Puff[] = [];
  const curtain = makeSmoke(PINK_RGB);

  let W = 0, H = 0, ratio = 1, s = 1, homeX = 0, homeY = 0;
  const fit = () => {
    W = innerWidth;
    H = innerHeight;
    // Böyük ekranda piksel sayı məhduddur ki, tüstü axıcı qalsın
    ratio = Math.min(devicePixelRatio || 1, 2, Math.sqrt(3.6e6 / (W * H)));
    canvas.width = Math.round(W * ratio);
    canvas.height = Math.round(H * ratio);
    s = Math.min(W * 0.72, 600, H * 1.2) / LOGO.w;
    homeX = (W - LOGO.w * s) / 2 - LOGO.x * s;
    homeY = (H - LOGO.h * s) / 2 - LOGO.y * s;
    curtain?.fit(W, H);
  };

  /** Gedişin uzunluğu. Yolun düsturu (go ** 2.3) introSmoke.ts-də də var. */
  const runOf = () => (W + LOGO.w * s) / 2 + LOGO.w * s * 0.3;
  const bikeAt = (t: number) => {
    const w = LOGO.w * s;
    if (t < ARRIVE) return -((W + w) / 2 + 40) * (1 - t / ARRIVE) ** 2.4;
    const creep = w * CREEP * smooth(clamp((t - ARRIVE) / (LAUNCH - ARRIVE)));
    const go = clamp((t - LAUNCH) / BIKE_OUT, 0, 1.6);
    return creep + runOf() * go ** 2.3;
  };

  const smoke = (x: number, y: number, power: number, near: boolean) => {
    const u = LOGO.w * s;
    puffs.push({
      x: x + rand(-0.02, 0.02) * u, y: y + rand(-0.02, 0.005) * u,
      vx: rand(-0.75, -0.12) * u * power, vy: rand(-0.24, -0.02) * u * power,
      from: rand(0.05, 0.09) * u, to: rand(0.24, 0.42) * u * mix(0.7, 1, power),
      age: 0, life: rand(0.8, 1.5), turn: rand(0, 6.28), spin: rand(-1.2, 1.2),
      alpha: rand(0.55, 0.95), pic: Math.floor(Math.random() * 4), near,
    });
  };

  const stamp = (pic: number, x: number, y: number, size: number, turn: number, alpha: number) => {
    g.globalAlpha = alpha;
    g.translate(x, y);
    g.rotate(turn);
    g.drawImage(pics[pic], -size / 2, -size / 2, size, size);
    g.rotate(-turn);
    g.translate(-x, -y);
  };
  const drawPuffs = (near: boolean) => {
    for (const p of puffs) {
      if (p.near !== near) continue;
      const k = p.age / p.life;
      stamp(p.pic, p.x, p.y, mix(p.from, p.to, 1 - (1 - k) ** 2) * 1.3, p.turn, p.alpha * Math.min(1, k * 8) * (1 - k) ** 1.2);
    }
    g.globalAlpha = 1;
  };

  /** Təkərin fırlanan cizgiləri. Sürətlidirsə, izi də çəkilir. */
  const drawWheel = (at: typeof REAR, turn: number, speed: number, rear: boolean) => {
    const ghosts = Math.abs(speed) > 9 ? 4 : 1;
    const blur = clamp(Math.abs(speed) * 0.016, 0, 0.5);
    g.lineCap = "round";
    for (let i = 0; i < ghosts; i++) {
      g.save();
      g.translate(at.x, at.y);
      g.rotate(turn - (blur * i) / ghosts);
      g.globalAlpha = 1 - i / ghosts;
      g.strokeStyle = PINK;
      g.lineWidth = 13;
      for (let a = 0; a < 3; a++) {
        const from = (a * Math.PI * 2) / 3;
        g.beginPath();
        g.arc(0, 0, rear ? 136 : 143, from, from + [1.35, 0.9, 0.5][a]);
        g.stroke();
      }
      if (rear) {
        g.fillStyle = PINK;
        g.translate(-at.x, -at.y);
        g.fill(dial);
      } else {
        g.strokeStyle = g.fillStyle = "#fff";
        g.lineWidth = 15;
        g.beginPath();
        for (let a = 0; a < 3; a++) {
          const to = (a * Math.PI * 2) / 3;
          g.moveTo(0, 0);
          g.lineTo(Math.cos(to) * 90, Math.sin(to) * 90);
        }
        g.stroke();
        g.beginPath();
        g.arc(0, 0, 24, 0, 6.29);
        g.fill();
      }
      g.restore();
    }
  };

  let t = 0, last = 0, frame = 0, opened = false, shown = false;
  let rearTurn = 0, frontTurn = 0, owed = 0;

  const tick = (now: number) => {
    // İlk kadrlar ləng ola bilər (səhifə yüklənir): animasiya sıçramır, sadəcə gözləyir
    const dt = last ? Math.min((now - last) / 1000, 0.04) : 0;
    const before = bikeAt(t);
    last = now;
    t += dt;
    if (t >= END) {
      stop();
      onEnd();
      return;
    }
    if (t >= LAUNCH && !opened) {
      opened = true;
      onOpen();
    }

    const x = bikeAt(t);
    const speed = dt ? (x - before) / dt : 0;
    const spinning = clamp((t - ARRIVE + 0.1) / 0.25) * (1 - clamp((t - LAUNCH) / 0.5));
    const frontSpeed = speed / (FRONT.r * s) + spinning * 5;
    const rearSpeed = Math.max(speed / (REAR.r * s), spinning * 26);
    frontTurn += frontSpeed * dt;
    rearTurn += rearSpeed * dt;

    /* Motorun əyilməsi: əyləcdə burnu enir, gedəndə qalxır */
    const brake = Math.sin(clamp((t - ARRIVE * 0.4) / (ARRIVE * 0.75)) * Math.PI);
    const go = clamp((t - LAUNCH) / BIKE_OUT);
    const lift = Math.sin(clamp(go * 1.25) ** 0.6 * Math.PI) * 0.8 + go * 0.2;
    const pitch = brake * 0.075 - spinning * 0.018 - lift * 0.3;
    const pivot = pitch > 0 ? FRONT.x : REAR.x;
    const shake = spinning * Math.sin(t * 95) * 3.2;

    const ox = homeX + x, oy = homeY;
    const ground = oy + GROUND * s;
    const rearX = ox + REAR.x * s, frontX = ox + FRONT.x * s;

    /* Yeni tüstü */
    const rate = t < ARRIVE ? 70 * clamp((t / ARRIVE - 0.3) * 2.5) : t < LAUNCH ? 85 : 90 * (1 - clamp(go * 1.6));
    for (owed += rate * dt; owed >= 1; owed--) {
      const braking = t < ARRIVE;
      const front = Math.random() < (braking ? 0.5 : 0.12);
      smoke(front ? frontX : rearX, ground, braking ? 0.45 : front ? 0.35 : 1, Math.random() < 0.32);
    }
    for (let i = puffs.length - 1; i >= 0; i--) {
      const p = puffs[i];
      p.age += t > LAUNCH + 0.25 ? dt * 2.6 : dt;
      if (p.age >= p.life) {
        puffs.splice(i, 1);
        continue;
      }
      const drag = Math.exp(-1.9 * dt);
      p.vx *= drag;
      p.vy = p.vy * drag - LOGO.w * s * 0.06 * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.turn += p.spin * dt;
    }

    /* Çəkiliş */
    // Hesablamalar soldan sağa gedir, kətan isə güzgülənir: motor sağdan gəlib sola gedir
    g.setTransform(-ratio, 0, 0, ratio, W * ratio, 0);
    g.clearRect(0, 0, W, H);
    const gone = t - LAUNCH;
    if (gone <= 0 || !curtain) {
      // WebGL yoxdursa, pərdə sadəcə solur
      g.globalAlpha = 1 - smooth(clamp(gone / BIKE_OUT));
      g.fillStyle = PINK;
      g.fillRect(0, 0, W, H);
      g.globalAlpha = 1;
    } else {
      curtain.draw(gone, H, { x: homeX + LOGO.w * s * CREEP + REAR.x * s, y: ground - LOGO.h * s * 0.12, run: runOf(), ride: BIKE_OUT, grow: GROW });
      g.drawImage(curtain.canvas, 0, 0, W, H);
    }

    drawPuffs(false);
    if (go < 1) {
      g.save();
      g.translate(ox, oy + shake * s);
      g.scale(s, s);
      g.fillStyle = "#fff";
      g.save();
      g.globalAlpha = 1 - clamp(go * 3);
      g.fill(road);
      g.restore();
      g.translate(pivot, GROUND);
      g.rotate(pitch);
      g.translate(-pivot, -GROUND);
      g.fill(body, "evenodd");
      drawWheel(REAR, rearTurn, rearSpeed, true);
      drawWheel(FRONT, frontTurn, frontSpeed, false);
      // Sürücünün başı ətalətlə irəli-geri gedir
      g.translate(805, 157);
      g.rotate(brake * 0.16 - lift * 0.2);
      g.translate(-805 + brake * 16 - lift * 16, -157 - brake * 4);
      g.fillStyle = "#fff";
      g.fill(helmet, "evenodd");
      g.restore();
    }
    drawPuffs(true);

    if (!shown) {
      shown = true;
      onStart();
    }
    frame = requestAnimationFrame(tick);
  };

  const stop = () => {
    cancelAnimationFrame(frame);
    removeEventListener("resize", fit);
    curtain?.free();
  };
  fit();
  addEventListener("resize", fit);
  frame = requestAnimationFrame(tick);
  return stop;
}
