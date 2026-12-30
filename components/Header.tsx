"use client";

import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { Suspense, useCallback, useRef, useState } from "react";
import { logOut, openLogin, useAccount } from "@/lib/accountStore";
import { useCart } from "@/lib/cartStore";
import { useCourier } from "@/lib/courierStore";
import { categories, cities } from "@/lib/data";
import { useFavorites } from "@/lib/favStore";
import { countOf, labelIcon, labelOf } from "@/lib/order";
import { useDismiss } from "@/lib/useDismiss";
import { useRoll } from "@/lib/useRoll";
import { tags, type Kind } from "@/lib/venues";
import CategoryIcon from "./CategoryIcon";
import Icon from "./Icon";
import Login from "./Login";
import Logo from "./Logo";
import NoticeWatch from "./NoticeWatch";
import PlaceDialog, { useFirstAsk } from "./PlaceDialog";
import Radio from "./Radio";
import SearchForm from "./SearchForm";
import SmartLink from "./SmartLink";
import StoreFlags from "./StoreFlags";

type Dropdown = "categories" | "user" | null;

/** Növlərin linkləri; ana səhifədəki kateqoriyalarda olanlar təkrarlanmır */
const tagLinks = (kind: Kind, path: string) =>
  tags
    .filter((t) => t.kind === kind && !categories.some((c) => c.icon === t.id))
    .map((t) => ({ id: t.id, name: t.name, href: `${path}?nov=${t.id}`, icon: t.id }));

/** Menyuda saytın bütün kateqoriyaları görünür */
const catGroups = [
  { id: "cat-magaza", title: "Mağazalar", list: [...categories, ...tagLinks("magaza", "/marketplace")] },
  { id: "cat-restoran", title: "Restoranlar", list: tagLinks("restoran", "/restoranlar") },
];

/** /axtar?q=... səhifəsində sözü axtarış xanasında saxlayır */
function UrlSearch() {
  const q = useSearchParams().get("q") ?? "";
  return <SearchForm key={q} defaultValue={q} />;
}

export default function Header() {
  const ref = useRef<HTMLElement>(null);
  const [dropdown, setDropdown] = useState<Dropdown>(null);
  const [menuOpen, setMenuOpen] = useState(false);
  /** Ünvan pəncərəsi açıqdır */
  const [asking, setAsking] = useState(false);

  const cart = useCart();
  const place = cart.addresses.find((a) => a.id === cart.address);
  const count = countOf(cart.lines);
  const badge = useRoll<HTMLSpanElement>(count);
  const { user } = useAccount();
  const { courier } = useCourier();
  const liked = useFavorites();
  const likes = liked.venues.length + liked.items.length;
  const likesBadge = useRoll<HTMLSpanElement>(likes);

  const closeAll = useCallback(() => {
    setDropdown(null);
    setMenuOpen(false);
  }, []);
  useFirstAsk(usePathname() === "/" && cart.ready && !cart.user && !place, () => setAsking(true));
  useDismiss(ref, dropdown !== null || menuOpen, closeAll);

  const toggle = (name: Dropdown) => setDropdown((d) => (d === name ? null : name));

  return (
    <header className="header" ref={ref}>
      <Logo />

      <div className={menuOpen ? "menu is-open" : "menu"} id="menu">
        <button className="loc-btn" type="button" aria-haspopup="dialog" onClick={() => { closeAll(); setAsking(true); }}>
          <Icon name={user && place ? labelIcon(place) : "pin"} />
          <span>{user && place ? `${labelOf(place)} (${place.street})` : `${place?.city ?? cities[0]}, ${place?.street ?? "Azərbaycan"}`}</span>
          <Icon name="down" className="caret" />
        </button>

        <div className="dropdown">
          <button
            className="cat-btn"
            type="button"
            aria-expanded={dropdown === "categories"}
            aria-controls="cat-list"
            onClick={() => toggle("categories")}
          >
            <Icon name="grid" />
            <span>Kateqoriyalar</span>
            <Icon name="down" className="caret" />
          </button>
          {dropdown === "categories" && (
            <div className="dropdown-panel cat-panel" id="cat-list">
              {catGroups.map((g) => (
                <section key={g.id} aria-labelledby={g.id}>
                  <h2 id={g.id}>{g.title}</h2>
                  <ul className="cat-list">
                    {g.list.map((c) => (
                      <li key={c.id}>
                        <SmartLink href={c.href} onClick={closeAll}>
                          <CategoryIcon name={c.icon} />
                          {c.name}
                        </SmartLink>
                      </li>
                    ))}
                  </ul>
                </section>
              ))}
            </div>
          )}
        </div>
      </div>

      <Suspense fallback={<SearchForm />}>
        <UrlSearch />
      </Suspense>

      <StoreFlags />
      <Radio />
      <div className="actions">
        <Link className="action" href="/sevimliler" aria-label={likes ? `Sevimlilər: ${likes}` : "Sevimlilər"} onClick={closeAll}>
          <Icon name={likes ? "heartfill" : "heart"} />
          {likes > 0 && <span ref={likesBadge} className="badge" aria-hidden="true">{likes}</span>}
        </Link>
        <div className="dropdown">
          <button
            className="action"
            type="button"
            aria-label={user ? `Hesabım: ${user.name}` : "Daxil ol"}
            aria-expanded={user ? dropdown === "user" : undefined}
            aria-controls={user ? "user-panel" : undefined}
            onClick={() => {
              if (user) return toggle("user");
              closeAll();
              openLogin();
            }}
          >
            <Icon name="user" />
          </button>
          {user && dropdown === "user" && (
            <div className="dropdown-panel user-panel" id="user-panel">
              <p><b>{user.name}</b>{user.phone}</p>
              <Link href="/sifarisler" onClick={closeAll}><Icon name="bag" />Sifarişlərim</Link>
              <Link href="/kinozio/biletler" onClick={closeAll}><Icon name="popcorn" />Kino biletlərim</Link>
              <Link href="/kuponlar" onClick={closeAll}><Icon name="percent" />Kuponlarım</Link>
              <Link href="/hediyye" onClick={closeAll}><Icon name="heart" />Hədiyyə göndər</Link>
              <Link href="/hediyye/qutu" onClick={closeAll}><Icon name="gift" />Hədiyyə qutusu</Link>
              <Link href={courier ? "/kuryer/rejim" : "/kuryer"} onClick={closeAll}><Icon name="moped" />{courier ? `Kuryer rejimi: ${courier.on ? "aktiv" : "söndürülüb"}` : "Kuryer ol"}</Link>
              <button type="button" onClick={() => { closeAll(); logOut(); }}><Icon name="lock" />Hesabdan çıx</button>
            </div>
          )}
        </div>
        <Link id="sebet-duymesi" className="cart" href="/sebet" aria-label={`Səbət, ${count} məhsul`} onClick={closeAll}>
          <Icon name="cart" />
          {count > 0 && <span ref={badge} className="badge" aria-hidden="true">{count}</span>}
        </Link>
        <button
          className="burger"
          type="button"
          aria-label="Menyu"
          aria-expanded={menuOpen}
          aria-controls="menu"
          onClick={() => setMenuOpen((o) => !o)}
        >
          <Icon name={menuOpen ? "close" : "menu"} />
        </button>
      </div>

      <Login />
      {asking && <PlaceDialog onClose={() => setAsking(false)} />}
      <NoticeWatch />
    </header>
  );
}
