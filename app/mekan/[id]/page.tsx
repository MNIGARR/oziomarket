import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import FavButton from "@/components/FavButton";
import Icon from "@/components/Icon";
import OpenStatus from "@/components/OpenStatus";
import VenueMenu from "@/components/VenueMenu";
import { menuOf, sectionsOf } from "@/lib/catalog";
import { hoursText, money, rateText } from "@/lib/format";
import { categoriesOf } from "@/lib/sections";
import { cover, venueOf, venues } from "@/lib/venues";

export const dynamicParams = false;
export const generateStaticParams = () => venues.map(({ id }) => ({ id }));

export async function generateMetadata({ params }: PageProps<"/mekan/[id]">) {
  const v = venueOf((await params).id);
  return v ? { title: `${v.name} – ozio`, description: `${v.text}. Çatdırılma ${v.time.join("–")} dəqiqə.` } : {};
}

export default async function Page({ params }: PageProps<"/mekan/[id]">) {
  const v = venueOf((await params).id);
  if (!v) notFound();
  const food = v.kind === "restoran";

  return (
    <main className="v-page">
      <Link className="m-back" href={food ? "/restoranlar" : "/marketplace"}>
        <Icon name="arrow" />{food ? "Bütün restoranlar" : "Bütün mağazalar"}
      </Link>
      <header className="m-head">
        <div className="m-cover">
          <Image src={cover(v, true)} alt="" width={1280} height={400} preload style={{ background: v.color }} />
        </div>
        <div className="m-about">
          {v.logo && !v.banner && <Image className="v-logo" src={`/brands/${v.id}.webp`} alt="" width={320} height={200} />}
          <div className="m-name">
            <div className="fav-title"><h1>{v.name}</h1><FavButton kind="venues" id={v.id} name={v.name} /></div>
            <p>{v.text}</p>
            <OpenStatus venue={v} />
          </div>
          <dl>
            <div><dt>Reytinq</dt><dd className="v-rate"><Icon name="starfill" />{rateText(v)}</dd></div>
            <div><dt>Müddət</dt><dd>{v.time.join("–")} dəq</dd></div>
            <div><dt>Çatdırılma</dt><dd>{money(v.fee)}</dd></div>
            <div><dt>Pulsuz çatdırılma</dt><dd>{money(v.freeFrom)}-dan</dd></div>
            <div><dt>Minimum</dt><dd>{money(v.min)}</dd></div>
            <div><dt>İş saatı</dt><dd>{hoursText(v)}</dd></div>
          </dl>
        </div>
      </header>
      {v.id === "gul" && <p className="m-gift">Gülləri tək-tək seçib öz buketinizi yığmaq istəyirsiniz? <Link href="/hediyye">Buket yığ</Link></p>}
      {v.id === "alsovve" && <p className="m-gift">Qutunun ölçüsünü, içindəkiləri və lentini özünüz seçin. <Link href="/hediyye/qutu">Qutunu yığ</Link></p>}
      <VenueMenu venue={v.id} categories={categoriesOf(v.id, sectionsOf(v.id))} items={menuOf(v)} comparable={v.tags.includes("elektronika")} />
    </main>
  );
}
