import Image from "next/image";
import Link from "next/link";
import type { Venue } from "@/lib/venues";

/** Marka lövhəsi: loqo, ad və çatdırılma vaxtı */
export default function BrandTile({ venue: v }: { venue: Venue }) {
  return (
    <li>
      <Link className="brand" href={`/mekan/${v.id}`}>
        <span className="brand-logo"><Image src={`/brands/${v.id}.webp`} alt="" width={320} height={200} /></span>
        <b>{v.name}</b>
        <span>{v.time.join("–")} dəq</span>
      </Link>
    </li>
  );
}
