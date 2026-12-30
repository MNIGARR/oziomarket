import Link from "next/link";
import GiftView from "@/components/GiftView";
import ui from "@/components/ui.module.css";
import { readGift, stateOf } from "@/lib/giftFiles";
import { arrivalText } from "@/lib/gifts";

/** Link mesajda paylaşılanda məktub və şəkil önbaxışda görünmür, axtarış sistemləri də səhifəni götürmür */
export const metadata = { title: "Sizə hədiyyə var! – ozio", description: "Zərfi açın, sizi sürpriz gözləyir.", robots: { index: false, follow: false }, referrer: "no-referrer" as const };

export default async function Page({ params, searchParams }: PageProps<"/hediyye/[id]">) {
  const [{ id }, { al }] = await Promise.all([params, searchParams]);
  const [gift, state] = await Promise.all([readGift(id), stateOf(id)]);
  // Ünvan və telefon brauzerə getmir: link başqasının əlinə keçə bilər, orada yalnız vaxt görünür
  if (gift && state) return <GiftView gift={{ ...gift, delivery: undefined }} arrives={gift.delivery && arrivalText(gift.delivery.when, gift.at)} taken={state.taken} scanned={al !== undefined && gift.present.kind === "bonus"} />;
  return (
    <main className="v-page">
      <h1>Hədiyyə tapılmadı</h1>
      <div className={ui.empty}><p>Link yarımçıq kopyalanmış ola bilər. Göndərən şəxsdən onu yenidən istəyin.</p><Link href="/" className={ui.btn}>Ana səhifə</Link></div>
    </main>
  );
}
