/** Başlıqdakı loqonun gedişi: girişin (introScene.ts) son hərəkəti. Yerində təkər fırladır, burnunu qaldırıb gedir, o biri tərəfdən qayıdıb əyləc basır. */
import { FRONT, GROUND, LOGO, REAR } from "./logoShape";

/* Zaman, saniyə */
const SPIN = 0.4;
const OUT = 0.85;
const BACK = 0.95;
const END = SPIN + OUT + BACK * 1.15;

const SMALL = 0.14; // burnu qalxanda kiçilir ki, başlığın hündürlüyünə sığsın

const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const deg = (rad: number) => (rad * 180) / Math.PI;

/** Loqonu bir dəfə sürür, dayandıran funksiya qaytarır */
export function rideLogo(svg: SVGSVGElement, onEnd: () => void) {
  const part = (name: string) => svg.querySelector(`[data-part="${name}"]`)!;
  const bike = part("bike"), rear = part("rear"), front = part("front"), helmet = part("helmet"), road = part("road");
  const marks = svg.querySelectorAll('[data-part="marks"]');

  // Yolun uzunluğu loqonun öz vahidləri ilə: ekranın sağ kənarına və sol kənardan yerinə qədər
  const box = svg.getBoundingClientRect();
  const unit = box.width / LOGO.w;
  const away = (innerWidth - box.left) / unit + 150;
  const home = box.right / unit + 60;

  let t = 0, last = 0, frame = 0, rearTurn = 0, frontTurn = 0, before = 0;

  const tick = (now: number) => {
    // Səhifə keçidi kadrları ləngitsə, animasiya sıçramır, sadəcə gözləyir
    const dt = last ? Math.min((now - last) / 1000, 0.04) : 0;
    last = now;
    t += dt;
    if (t >= END) return stop();

    const go = clamp((t - SPIN) / OUT);
    const back = (t - SPIN - OUT) / BACK;
    const returning = back >= 0;
    const spinning = returning ? 0 : clamp(t / 0.15) * (1 - clamp((t - SPIN) / 0.5));
    const x = returning ? -home * (1 - clamp(back)) ** 2.4 : away * go ** 2.3 + 40 * clamp(t / SPIN);

    if (returning) {
      // Qayıdanda təkər yolla düz diyirlənir: yerinə çatanda bucaq sıfırdır, loqo əvvəlki halını alır
      rearTurn = x / REAR.r;
      frontTurn = x / FRONT.r;
    } else {
      rearTurn += Math.max((x - before) / REAR.r, spinning * 26 * dt);
      frontTurn += (x - before) / FRONT.r;
    }
    before = x;

    const brake = Math.sin(clamp((back - 0.4) / 0.75) * Math.PI);
    const lift = returning ? 0 : Math.sin(clamp(go * 1.25) ** 0.6 * Math.PI) * 0.8 + go * 0.2;
    const pitch = brake * 0.075 - spinning * 0.018 - lift * 0.3;
    const pivot = pitch > 0 ? FRONT.x : REAR.x;
    const shake = spinning * Math.sin(t * 95) * 7;

    bike.setAttribute("transform", `translate(${x + pivot} ${GROUND + shake}) scale(${1 - lift * SMALL}) rotate(${deg(pitch)}) translate(${-pivot} ${-GROUND})`);
    rear.setAttribute("transform", `rotate(${deg(rearTurn)} ${REAR.x} ${REAR.y})`);
    front.setAttribute("transform", `rotate(${deg(frontTurn)} ${FRONT.x} ${FRONT.y})`);
    // Sürücünün başı ətalətlə irəli-geri gedir
    helmet.setAttribute("transform", `translate(${brake * 16 - lift * 16} ${-brake * 4}) rotate(${deg(brake * 0.16 - lift * 0.2)} 805 157)`);
    const shown = clamp(t / 0.12) * clamp((END - t) / 0.25);
    marks.forEach((m) => m.setAttribute("opacity", String(shown)));
    road.setAttribute("opacity", String(returning ? clamp((back - 0.85) / 0.3) : 1 - clamp(go * 3)));

    frame = requestAnimationFrame(tick);
  };

  const stop = () => {
    cancelAnimationFrame(frame);
    for (const el of [bike, rear, front, helmet]) el.removeAttribute("transform");
    marks.forEach((m) => m.setAttribute("opacity", "0"));
    road.removeAttribute("opacity");
    onEnd();
  };
  frame = requestAnimationFrame(tick);
  return stop;
}
