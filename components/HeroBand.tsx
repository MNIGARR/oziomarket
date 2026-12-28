import type { CSSProperties } from "react";

/** Hero şəklinin zolağındakı rozetlərin mərkəzləri, hero-image.webp-nin pikselləri ilə. Şəkil dəyişsə, bunlar və rozetler.webp də yenilənməlidir */
const rosettes = [[831.2, 251], [873.7, 202.2], [926, 159.7], [982.5, 124.5], [1038, 98.7], [1091, 78], [1159.5, 54.5], [1224.8, 39], [1294.5, 28], [1362, 20], [1438.5, 16.5]];

/** Şəkildəki rozetlərin üstünə düşən və səhifə sürüşdükcə çevrilən surətləri */
export default function HeroBand() {
  return (
    <div className="hero-band" aria-hidden="true">
      {rosettes.map(([x, y], i) => (
        <i key={x} className="spin" style={{ "--x": x, "--y": y, "--i": i } as CSSProperties} />
      ))}
    </div>
  );
}
