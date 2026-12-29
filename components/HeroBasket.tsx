import type { CSSProperties } from "react";

/** Səhnə 330×416-dır, box isə ikiqat ölçüdə çəkilmiş şəkillərin pikselləridir: [sol, yuxarı, en, hündürlük] */
const W = 660, H = 832;
type Box = [number, number, number, number];
const place = ([x, y, w, h]: Box) => ({ left: `${(x / W) * 100}%`, top: `${(y / H) * 100}%`, width: `${(w / W) * 100}%`, height: `${(h / H) * 100}%` });

/** Səbətdən qalxan məhsullar. lift: nə qədər qalxır (səhnənin pikseli), tilt: əyilmə (dərəcə), time: bir qalxmanın müddəti (san).
    fly: havada üzür, səhifə açılanda səbətin içindən çıxır. Qalanları səbətdədir: çox qalxsa altı görünər, ona görə onlarda lift 12-dən böyük olmasın */
const items: { name: string; box: Box; lift: number; tilt: number; time: number; fly?: true }[] = [
  { name: "pomidor", box: [108, 133, 115, 126], lift: 9, tilt: 5, time: 4.6, fly: true },
  { name: "avokado", box: [36, 191, 117, 125], lift: 7, tilt: -5, time: 4.6, fly: true },
  { name: "yarpaq1", box: [193, 69, 106, 82], lift: 14, tilt: 12, time: 3.9, fly: true },
  { name: "qulaqliq", box: [294, 139, 145, 142], lift: 13, tilt: -6, time: 5.2, fly: true },
  { name: "telefon", box: [400, 209, 161, 174], lift: 12, tilt: 5, time: 5.8, fly: true },
  { name: "yarpaq2", box: [504, 384, 92, 59], lift: 12, tilt: -14, time: 4.2, fly: true },
  { name: "baget", box: [184, 259, 86, 240], lift: 11, tilt: 2, time: 5 },
  { name: "sud", box: [231, 313, 126, 214], lift: 8, tilt: 0, time: 4.4 },
  { name: "kahi", box: [14, 337, 238, 177], lift: 6, tilt: 0, time: 5.4 },
  { name: "terevez", box: [338, 416, 188, 157], lift: 5, tilt: 0, time: 4.8 },
];

/** Baş şəklin solundakı ozio səbəti: məhsullar içindən asta-asta havalanır. Səbətin ön divarı hamısının üstündədir. Stili app/globals.css-dədir. */
export default function HeroBasket() {
  return (
    <div className="hero-basket" aria-hidden="true">
      <img src="/images/sebet/fon.webp" alt="" style={place([0, 0, W, H])} />
      {items.map(({ name, box, lift, tilt, time, fly }, i) => (
        <span
          key={name}
          data-fly={fly}
          style={{ ...place(box), "--lift": lift, "--tilt": `${tilt}deg`, "--time": `${time}s`, "--i": i, "--dx": (290 - box[0] - box[2] / 2) / 2, "--dy": (560 - box[1] - box[3] / 2) / 2 } as CSSProperties}
        >
          <img src={`/images/sebet/${name}.webp`} alt="" />
        </span>
      ))}
      <img src="/images/sebet/on.webp" alt="" style={place([40, 455, 500, 370])} />
    </div>
  );
}
