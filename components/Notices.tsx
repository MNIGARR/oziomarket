"use client";

import Link from "next/link";
import { clearNotices, readNotices, useNotices } from "@/lib/noticeStore";
import { dateText } from "@/lib/order";
import Icon from "./Icon";
import { LoginGate } from "./Login";
import css from "./Notices.module.css";
import ui from "./ui.module.css";

export default function Notices() {
  const { ready, user, notices, unread } = useNotices();
  return (
    <main className="v-page">
      <header className={css.head}>
        <h1>Bildirişlər</h1>
        {ready && notices.length > 0 && (
          <div>
            {unread > 0 && <button type="button" className={ui.link} onClick={() => readNotices()}>Hamısını oxunmuş say</button>}
            <button type="button" className={ui.link} onClick={clearNotices}>Hamısını sil</button>
          </div>
        )}
      </header>
      {!ready ? null : notices.length ? (
        <ul className={css.list}>
          {notices.map((n) => (
            <li key={n.id}>
              <Link href={n.href} data-new={n.read ? undefined : ""} onClick={() => readNotices((x) => x.id === n.id)}>
                <i><Icon name={n.icon} /></i>
                <span><b>{n.title}</b>{n.text}<small>{dateText(n.at)}</small></span>
                {!n.read && <span className={css.new}>Yeni</span>}
              </Link>
            </li>
          ))}
        </ul>
      ) : user ? (
        <div className={ui.empty}>
          <p>Bildirişiniz yoxdur. Sifarişiniz qəbul ediləndə, yola çıxanda və çatdırılanda burada xəbər verəcəyik.</p>
          <Link href="/sifarisler" className={ui.btn}>Sifarişlərim</Link>
        </div>
      ) : (
        <LoginGate text="Bildirişlərinizi görmək üçün hesabınıza daxil olun." />
      )}
    </main>
  );
}
