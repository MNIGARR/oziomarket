import Image from "next/image";
import { services } from "@/lib/data";
import Icon from "./Icon";
import Ornament from "./Ornament";
import SmartLink from "./SmartLink";

export default function Services() {
  return (
    <section className="services" aria-label="Xidmətlər">
      {services.map((s) => (
        <SmartLink key={s.id} className={`card card-${s.id}`} id={s.id} href={s.href}>
          <Ornament className="card-ornament" />
          <Image src={`/images/card-${s.id}.webp`} alt="" fill loading="eager" />
          <span className="card-icon">
            <Icon name={s.cardIcon} />
          </span>
          <h2>
            {s.name}
            <span className="card-arrow">
              <Icon name="arrow" />
            </span>
          </h2>
        </SmartLink>
      ))}
    </section>
  );
}
