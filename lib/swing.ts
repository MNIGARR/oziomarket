/**
 * Boş dayanan ana səhifədəki reklamın hərəkəti: kuryer ipdə yellənir, ip keçdiyi yerdə köhnə mətni silib yenisini açır.
 * Burada yalnız hesab və kadrlar var, görünüşü components/CourierSwing.tsx-dədir.
 */
/** Bir tərəfdən o biri tərəfə yellənmə, ms */
const SWEEP = 1650;
/** İpin ən böyük bucağı */
const ANGLE = (27 * Math.PI) / 180;
/** Kuryerin şəkli (public/reklam/kuryer.webp): eni-hündürlüyü və ipin bağlandığı yer, çantanın qulpu */
const PIC = { ratio: 745 / 800, x: 0.256, y: 0.214 };
/** Kuryer ipdən bir qədər geri qalır, ona görə ağır görünür */
const LAG = 70;

type Parts = { root: HTMLElement; rope: HTMLElement; rider: HTMLElement; scenes: HTMLElement[] };

/** scenes növbə ilə açılır, sonuncu keçiddə silinir və onEnd çağırılır. Qaytardığı funksiya hərəkəti dayandırır. */
export function playSwing({ root, rope, rider, scenes }: Parts, onEnd: () => void) {
  const angleAt = (ms: number) => -ANGLE * Math.cos((Math.PI * Math.max(0, ms)) / SWEEP);
  let start = 0;
  let frame = requestAnimationFrame(function draw(now) {
    start ||= now;
    const ms = now - start;
    const sweep = Math.floor(ms / SWEEP);
    // Son keçiddə kuryer ekrandan çıxan kimi bitir ki, loqoya qədər ekran boş qalmasın
    if (ms > (scenes.length + 0.82) * SWEEP) return onEnd();

    const w = root.clientWidth, h = root.clientHeight;
    const size = Math.min(w * 0.6, h * 0.4);
    // İpin ucu ekranın 64%-dədir. Boyu elə seçilir ki, kənarda kuryer ekrandan tam çıxsın
    const length = Math.max(h * 0.64, (w / 2 + size) / Math.sin(ANGLE));
    const top = h * 0.64 - length;
    const angle = angleAt(ms);
    const x = w / 2 + Math.sin(angle) * length, y = top + Math.cos(angle) * length;

    rope.style.height = `${length}px`;
    rope.style.transform = `translate(${w / 2 - 1}px, ${top}px) rotate(${-angle}rad)`;
    rider.style.width = `${size}px`;
    rider.style.transformOrigin = `${PIC.x * 100}% ${PIC.y * 100}%`;
    rider.style.transform = `translate(${x - size * PIC.x}px, ${y - size * PIC.ratio * PIC.y}px) rotate(${-angleAt(ms - LAG)}rad)`;

    // İpin xətti ekranı iki yerə bölür: keçdiyi tərəfdə yeni, qarşısında köhnə səhnə görünür
    const line = `${w / 2 - Math.tan(angle) * top}px 0, ${w / 2 + Math.tan(angle) * (h - top)}px ${h}px`;
    const left = `polygon(0 0, ${line}, 0 ${h}px)`, right = `polygon(${w}px 0, ${line}, ${w}px ${h}px)`;
    const toRight = sweep % 2 === 0;
    scenes.forEach((el, i) => {
      el.style.visibility = i === sweep || i === sweep - 1 ? "visible" : "hidden";
      el.style.clipPath = (i === sweep) === toRight ? left : right;
    });
    frame = requestAnimationFrame(draw);
  });
  return () => cancelAnimationFrame(frame);
}
