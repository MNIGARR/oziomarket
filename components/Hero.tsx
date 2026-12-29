import { perks } from "@/lib/data";
import HeroBand from "./HeroBand";
import Icon from "./Icon";
import StoreBadges from "./StoreBadges";

export default function Hero() {
  return (
    <section className="hero">
      <picture className="hero-img">
        <source media="(max-width: 1239px)" srcSet="/images/hero-image-mobile.webp" width={1233} height={535} />
        <img
          src="/images/hero-image.webp"
          width={2173}
          height={598}
          fetchPriority="high"
          alt="ozio çantası və meyvələrlə süfrə ətrafında gülümsəyən ailə, arxada Alov qüllələri"
        />
      </picture>
      <HeroBand />
      <img className="hero-plant" src="/images/hero-plant.webp" width={184} height={258} alt="" />

      <div className="hero-text">
        <h1>
          Nə axtarsan, <strong>ozio-da!</strong>
        </h1>
        <p>
          Alış-veriş, yemək, orqanik məhsullar, <br />
          sürətli çatdırılma və reseptlər — <br />
          hamısı bir ünvanda, sevdiklərinizlə birlikdə!
        </p>
        <ul className="perks">
          {perks.map((p) => (
            <li key={p.text}>
              <Icon name={p.icon} />
              {p.text}
            </li>
          ))}
        </ul>
      </div>
      <div className="hero-apps">
        <StoreBadges />
      </div>
    </section>
  );
}
