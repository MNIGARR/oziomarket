import Image from "next/image";

/** Kateqoriya ikonu: public/icons/{name}.webp */
export default function CategoryIcon({ name }: { name: string }) {
  return <Image className="cat-icon" src={`/icons/${name}.webp`} alt="" width={168} height={168} />;
}
