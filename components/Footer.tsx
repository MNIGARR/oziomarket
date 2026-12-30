import Link from "next/link";
import { cities, services, supportPhone } from "@/lib/data";
import css from "./Footer.module.css";
import Icon from "./Icon";
import Ornament from "./Ornament";

const groups: { title: string; links: [name: string, href: string][] }[] = [
  {
    title: "Alış-veriş",
    // "/#..." bölmələrinin hələ öz səhifəsi yoxdur. Kuryer aşağıda, "ozio" sütunundadır.
    links: [...services.filter((s) => !s.href.startsWith("/#") && s.id !== "kuryer").map((s): [string, string] => [s.name, s.href]), ["Hədiyyə göndər", "/hediyye"], ["Hədiyyə qutusu", "/hediyye/qutu"]],
  },
  {
    title: "Hesabım",
    links: [["Sifarişlərim", "/sifarisler"], ["Kino biletlərim", "/kinozio/biletler"], ["Sevimlilər", "/sevimliler"], ["Kuponlarım", "/kuponlar"], ["Bildirişlər", "/bildirisler"]],
  },
  {
    title: "ozio",
    links: [["Kinozio", "/kinozio"], ["OZİO Plus Qəhrəmanları", "/qehremanlar"], ["Lomiozio", "/lomiozio"], ["Kuryer ol", "/kuryer"], ["Şəkillərin müəllifləri", "/sekiller"]],
  },
];

export default function Footer() {
  return (
    <footer className={css.footer}>
      <Ornament className={css.ornament} />
      <div className={css.about}>
        <Link className={css.logo} href="/" aria-label="ozio – ana səhifə">
          <Icon name="logo" />
        </Link>
        <p>Nə axtarsan, ozio-da!</p>
        <a className={css.phone} href={`tel:${supportPhone.replace(/ /g, "")}`}>
          <Icon name="headset" />
          <span><small>24/7 dəstək</small>{supportPhone}</span>
        </a>
      </div>
      <nav className={css.links} aria-label="Saytın bölmələri">
        {groups.map((g) => (
          <div key={g.title}>
            <h2>{g.title}</h2>
            <ul>
              {g.links.map(([name, href]) => <li key={href}><Link href={href}>{name}</Link></li>)}
            </ul>
          </div>
        ))}
      </nav>
      <p className={css.end}><span>© ozio</span><span><Icon name="pin" />{cities.join(", ")}</span></p>
    </footer>
  );
}
