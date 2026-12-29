import Link from "next/link";
import AlsovveLogo from "@/components/AlsovveLogo";
import GiftBox from "@/components/GiftBox";
import css from "@/components/GiftBox.module.css";
import { BOX } from "@/lib/box";
import { itemOf } from "@/lib/catalog";

export const metadata = { title: "Öz hədiyyə qutunu yarat – ozio", description: "Alsovve ilə hədiyyə qutusu yığ: ölçüsünü, məhsulları, içliyi və lenti seç, mesajını yaz." };

export default function Page() {
  return (
    <main className={`v-page ${css.page}`}>
      <img className={css.corner} src="/hediyye/qutu/kunc.webp" alt="" width={1100} height={880} />
      <nav className={css.crumbs} aria-label="Səhifənin yeri">
        <Link href="/">Ana səhifə</Link>
        <Link href="/hediyye">Hədiyyə göndər</Link>
        <span aria-current="page">Öz qutunu yarat</span>
      </nav>
      <GiftBox item={itemOf(BOX)!}>
        <header className={css.head}>
          <Link href="/mekan/alsovve" aria-label="Alsovve mağazası"><AlsovveLogo /></Link>
          <div>
            <h1>Öz hədiyyə qutunu yarat</h1>
            <p>Sevdiklərin üçün unudulmaz hədiyyəni özün hazırla</p>
          </div>
        </header>
      </GiftBox>
    </main>
  );
}
