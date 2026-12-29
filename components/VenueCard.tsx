"use client";

import Image from "next/image";
import Link from "next/link";
import { hoursText, isOpen, money, rateText } from "@/lib/format";
import { useNow } from "@/lib/useNow";
import { cover, type Venue } from "@/lib/venues";
import FavButton from "./FavButton";
import Icon from "./Icon";

/** sale: menyudakı ən böyük endirim, faizlə */
export default function VenueCard({ venue: v, sale }: { venue: Venue; sale?: number }) {
  const now = useNow();
  const closed = now > 0 && !isOpen(v, now);

  return (
    <li className="v-item">
      <Link className="v-card" href={`/mekan/${v.id}`}>
        <div className={closed ? "v-photo is-closed" : "v-photo"} style={{ background: v.color }}>
          <Image src={cover(v)} alt="" width={640} height={360} />
          {v.logo && !v.banner && <Image className="v-logo" src={`/brands/${v.id}.webp`} alt="" width={320} height={200} />}
          <div className="v-badges">
            {closed && <span className="v-badge">Bağlıdır, {hoursText(v)}</span>}
            {!closed && sale && <span className="v-badge is-sale">{sale}%-dək endirim</span>}
            {!closed && v.isNew && <span className="v-badge">Yeni</span>}
          </div>
        </div>
        <div className="v-info">
          <h3>{v.name}</h3>
          <p>{v.text}</p>
        </div>
        <p className="v-facts">
          <span><Icon name="moped" /><span className="sr">Çatdırılma müddəti </span>{v.time.join("–")} dəq</span>
          <span><Icon name="basket" />Min. {money(v.min)}</span>
          <span><Icon name="truck" /><span className="sr">Çatdırılma haqqı </span>{money(v.fee)}</span>
          <span className="v-rate"><Icon name="starfill" /><span className="sr">Reytinq </span>{rateText(v)}</span>
        </p>
      </Link>
      <FavButton kind="venues" id={v.id} name={v.name} />
    </li>
  );
}
