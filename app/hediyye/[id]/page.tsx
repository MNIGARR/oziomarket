import Link from "next/link";
import GiftView from "@/components/GiftView";
import ui from "@/components/ui.module.css";
import { readGift, stateOf } from "@/lib/giftFiles";

/** Link mesajda paylaşılanda məktub və şəkil önbaxışda görünmür, axtarış sistemləri də səhifəni götürmür */
export const metadata = { title: "Sizə hədiyyə var! – ozio", description: "Zərfi açın, sizi sürpriz gözləyir.", robots: { index: false, follow: false }, referrer: "no-referrer" as const };

export default async function Page({ params }: PageProps<"/hediyye/[id]">) {
  const { id } = await params;
  const [gift, state] = await Promise.all([readGift(id), stateOf(id)]);
  if (gift && state) return <GiftView gift={gift} taken={state.taken} />;
  return (
    <main className="v-page">
      <h1>Hədiyyə tapılmadı</h1>
      <div className={ui.empty}><p>Link yarımçıq kopyalanmış ola bilər. Göndərən şəxsdən onu yenidən istəyin.</p><Link href="/" className={ui.btn}>Ana səhifə</Link></div>
    </main>
  );
}
