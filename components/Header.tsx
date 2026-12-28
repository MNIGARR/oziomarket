"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense, useCallback, useRef, useState } from "react";
import { logOut, openLogin, useAccount } from "@/lib/accountStore";
import { useCart } from "@/lib/cartStore";
import { categories, cities } from "@/lib/data";
import { useFavorites } from "@/lib/favStore";
import { useNotices } from "@/lib/noticeStore";
import { countOf } from "@/lib/order";
import { useDismiss } from "@/lib/useDismiss";
import { useRoll } from "@/lib/useRoll";
import CategoryIcon from "./CategoryIcon";
import Icon from "./Icon";
import Login from "./Login";
import NoticeWatch from "./NoticeWatch";
import Radio from "./Radio";
import SearchForm from "./SearchForm";
import SmartLink from "./SmartLink";
import ThemeToggle from "./ThemeToggle";

type Dropdown = "categories" | "city" | "user" | null;

/** /axtar?q=... səhifəsində sözü axtarış xanasında saxlayır */
function UrlSearch() {
  const q = useSearchParams().get("q") ?? "";
  return <SearchForm key={q} defaultValue={q} />;
}

export default function Header() {
  const ref = useRef<HTMLElement>(null);
  const [dropdown, setDropdown] = useState<Dropdown>(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const [city, setCity] = useState(cities[0]);

  const count = countOf(useCart().lines);
  const badge = useRoll<HTMLSpanElement>(count);
  const { user } = useAccount();
  const { unread } = useNotices();
  const liked = useFavorites();
  const likes = liked.venues.length + liked.items.length;

  const closeAll = useCallback(() => {
    setDropdown(null);
    setMenuOpen(false);
  }, []);
  useDismiss(ref, dropdown !== null || menuOpen, closeAll);

  const toggle = (name: Dropdown) => setDropdown((d) => (d === name ? null : name));

  return (
    <header className="header" ref={ref}>
      <Link className="logo" href="/" aria-label="ozio – ana səhifə">
        <svg aria-hidden="true">
          <use href="/icons.svg#logo" />
        </svg>
      </Link>

      <div className={menuOpen ? "menu is-open" : "menu"} id="menu">
        <div className="dropdown location">
          <button
            className="loc-btn"
            type="button"
            aria-expanded={dropdown === "city"}
            aria-controls="city-list"
            onClick={() => toggle("city")}
          >
            <Icon name="pin" />
            <span>{city}, Azərbaycan</span>
            <Icon name="down" className="caret" />
          </button>
          {dropdown === "city" && (
            <ul className="dropdown-panel" id="city-list">
              {cities.map((c) => (
                <li key={c}>
                  <button
                    type="button"
                    aria-current={c === city || undefined}
                    onClick={() => {
                      setCity(c);
                      setDropdown(null);
                    }}
                  >
                    {c}
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>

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
            <ul className="dropdown-panel cat-list" id="cat-list">
              {categories.map((c) => (
                <li key={c.id}>
                  <SmartLink href={c.href} onClick={closeAll}>
                    <CategoryIcon name={c.icon} />
                    {c.name}
                  </SmartLink>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>

      <Suspense fallback={<SearchForm />}>
        <UrlSearch />
      </Suspense>

      <Radio />
      <div className="actions">
        <ThemeToggle />
        <Link className="action" href="/sevimliler" aria-label={likes ? `Sevimlilər: ${likes}` : "Sevimlilər"} onClick={closeAll}>
          <Icon name={likes ? "heartfill" : "heart"} />
        </Link>
        <Link className={unread ? "action has-dot" : "action"} href="/bildirisler" aria-label={unread ? `Bildirişlər: ${unread} yeni` : "Bildirişlər"} onClick={closeAll}>
          <Icon name="bell" />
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
      <NoticeWatch />
    </header>
  );
}
