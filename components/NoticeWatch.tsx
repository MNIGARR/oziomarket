"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useCart } from "@/lib/cartStore";
import { WELCOME, readNotices, useNotices, type Notice } from "@/lib/noticeStore";
import { useDemoRun } from "@/lib/useDemoRun";
import Toast from "./Toast";

/** Yeni bildirişi ekranın yuxarısında göstərir. Aid olduğu səhifə açıqdırsa, göstərmir və oxunmuş sayır. */
function Watch({ notices }: { notices: Notice[] }) {
  const path = usePathname();
  /** Səhifə açılanda artıq olan bildirişlər yeni sayılmır */
  const seen = useRef(new Set(notices.map((n) => n.id)));
  const [shown, setShown] = useState<Notice | null>(null);
  // Saytda gəzərkən də sifariş irəliləsin
  useDemoRun(useCart().orders);

  useEffect(() => {
    const here = (n: Notice) => n.href === path && n.id !== WELCOME;
    if (notices.some((n) => !n.read && here(n))) readNotices(here);
    // Eyni anda bir neçəsi gəlibsə, birincisi: çatdırılma sandıqdan əvvəl
    const fresh = notices.filter((n) => !seen.current.has(n.id) && !n.quiet && n.href !== path).at(-1);
    notices.forEach((n) => seen.current.add(n.id));
    if (fresh && path !== "/bildirisler") setShown(fresh);
  }, [notices, path]);
  useEffect(() => {
    if (!shown) return;
    const timer = setTimeout(() => setShown(null), 6000);
    return () => clearTimeout(timer);
  }, [shown]);

  return shown && shown.href !== path && path !== "/bildirisler" && createPortal(
    <Toast key={shown.id} title={shown.title} icon={shown.icon}><Link href={shown.href}>{shown.text}</Link></Toast>,
    document.body,
  );
}

/** Başlıqda bir dəfə qoyulur. key: hesab dəyişəndə onun köhnə bildirişləri yeni kimi görünməsin. */
export default function NoticeWatch() {
  const { ready, who, notices } = useNotices();
  return ready && <Watch key={who} notices={notices} />;
}
