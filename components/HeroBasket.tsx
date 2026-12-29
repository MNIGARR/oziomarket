"use client";

import { useEffect, useState, type CSSProperties } from "react";

/** Səbətin bütün parçaları bir fayldadır: ya hamısı görünür, ya heç biri */
const SHEET = "/images/sebet.webp", SHEET_W = 1176, SHEET_H = 928;
/** Səhnə 330×416-dır, box isə ikiqat ölçüdə çəkilmiş parçanın pikselləridir: [sol, yuxarı, en, hündürlük]. at: parçanın fayldakı yeri */
const W = 660, H = 832;
type Box = [number, number, number, number];
type At = [number, number];
const place = ([x, y, w, h]: Box) => ({ left: `${(x / W) * 100}%`, top: `${(y / H) * 100}%`, width: `${(w / W) * 100}%`, height: `${(h / H) * 100}%` });
const cut = ([, , w, h]: Box, [x, y]: At) => ({ backgroundSize: `${(SHEET_W / w) * 100}% ${(SHEET_H / h) * 100}%`, backgroundPosition: `${(x / (SHEET_W - w)) * 100}% ${(y / (SHEET_H - h || 1)) * 100}%` });

const back: Box = [0, 0, W, H], front: Box = [40, 455, 500, 370];

/** Səbətdən qalxan məhsullar. lift: nə qədər qalxır (səhnənin pikseli), tilt: əyilmə (dərəcə), time: bir qalxmanın müddəti (san).
    fly: havada üzür, səhifə açılanda səbətin içindən çıxır. Qalanları səbətdədir: çox qalxsa altı görünər, ona görə onlarda lift 12-dən böyük olmasın */
const items: { name: string; box: Box; at: At; lift: number; tilt: number; time: number; fly?: true }[] = [
  { name: "pomidor", box: [108, 133, 115, 126], at: [666, 802], lift: 9, tilt: 5, time: 4.6, fly: true },
  { name: "avokado", box: [36, 191, 117, 125], at: [787, 802], lift: 7, tilt: -5, time: 4.6, fly: true },
  { name: "yarpaq1", box: [193, 69, 106, 82], at: [910, 802], lift: 14, tilt: 12, time: 3.9, fly: true },
  { name: "qulaqliq", box: [294, 139, 145, 142], at: [1027, 622], lift: 13, tilt: -6, time: 5.2, fly: true },
  { name: "telefon", box: [400, 209, 161, 174], at: [666, 622], lift: 12, tilt: 5, time: 5.8, fly: true },
  { name: "yarpaq2", box: [504, 384, 92, 59], at: [1022, 802], lift: 12, tilt: -14, time: 4.2, fly: true },
  { name: "baget", box: [184, 259, 86, 240], at: [666, 376], lift: 11, tilt: 2, time: 5 },
  { name: "sud", box: [231, 313, 126, 214], at: [758, 376], lift: 8, tilt: 0, time: 4.4 },
  { name: "kahi", box: [14, 337, 238, 177], at: [890, 376], lift: 6, tilt: 0, time: 5.4 },
  { name: "terevez", box: [338, 416, 188, 157], at: [833, 622], lift: 5, tilt: 0, time: 4.8 },
];

/** Baş şəklin solundakı ozio səbəti: məhsullar içindən asta-asta havalanır. Səbətin ön divarı hamısının üstündədir. Stili app/globals.css-dədir. */
export default function HeroBasket() {
  const [sheet, setSheet] = useState(SHEET);

  // Şəbəkə qırılanda brauzer şəkli təkrar istəmir: özümüz bir neçə dəfə yenidən yükləyirik
  useEffect(() => {
    let timer = 0, off = false;
    const load = (url: string, tries: number) => {
      const img = new Image();
      img.onload = () => { if (!off) setSheet(url); };
      img.onerror = () => { if (!off && tries < 5) timer = window.setTimeout(load, 1000 * 2 ** tries, `${SHEET}?${tries + 1}`, tries + 1); };
      img.src = url;
    };
    load(SHEET, 0);
    return () => { off = true; clearTimeout(timer); };
  }, []);

  return (
    <div className="hero-basket" aria-hidden="true" style={{ "--sheet": `url("${sheet}")` } as CSSProperties}>
      <i style={{ ...place(back), ...cut(back, [0, 0]) }} />
      {items.map(({ name, box, at, lift, tilt, time, fly }, i) => (
        <span
          key={name}
          data-fly={fly}
          style={{ ...place(box), "--lift": lift, "--tilt": `${tilt}deg`, "--time": `${time}s`, "--i": i, "--dx": (290 - box[0] - box[2] / 2) / 2, "--dy": (560 - box[1] - box[3] / 2) / 2 } as CSSProperties}
        >
          <i style={cut(box, at)} />
        </span>
      ))}
      <i style={{ ...place(front), ...cut(front, [666, 0]) }} />
    </div>
  );
}
