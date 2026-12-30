import Link from "next/link";
import Icon from "@/components/Icon";
import { menuOf } from "@/lib/catalog";
import { section } from "@/lib/organic";
import { venueOf } from "@/lib/venues";
import Catalog from "./Catalog";
import css from "./organic.module.css";

export const metadata = { title: "Orqanik məhsullar – ozio" };

export default function Page() {
  const items = menuOf(venueOf("market")!).filter(p => p.section === section);
  return <main className={css.page}>
    <nav className={css.crumb} aria-label="Səhifə yolu">
      <Link href="/" aria-label="Ana səhifə"><Icon name="home" /></Link> ›
      <Link href="/marketplace">Mağazalar</Link> › <b>{section}</b>
    </nav>
    <header className={css.hero}>
      <div><Icon name="leaf" /><h1>Orqanik Məhsullar</h1></div>
      <p>Təzə meyvə və tərəvəzdən kənd pendirinə qədər hər şey bir arada.</p>
      <footer><span><Icon name="leaf" />Təbii seçim</span><span><Icon name="shield" />Təhlükəsiz ödəniş</span><span><Icon name="truck" />Sürətli çatdırılma</span></footer>
    </header>
    <Catalog items={items} />
  </main>;
}
