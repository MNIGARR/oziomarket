import GiftMaker from "@/components/GiftMaker";
import css from "@/components/Gift.module.css";
import { itemOf } from "@/lib/catalog";
import { giftItems } from "@/lib/gifts";

export const metadata = { title: "Hədiyyə göndər – ozio", description: "Buket və ya hədiyyə qutusu yığın, bonus kart və ya mağazadan hədiyyə seçin, açıqcanı yazın və link ilə göndərin." };

export default function Page() {
  const goods = giftItems.flatMap((id) => { const p = itemOf(id); return p && !p.out ? [{ id: p.id, name: p.name, image: p.image, price: p.price }] : []; });
  return (
    <main className="v-page">
      <h1>Hədiyyə göndər</h1>
      <p className={css.lead}>Hədiyyəni seçin, açıqcanı yazın və linkini sevdiyinizə göndərin.</p>
      <GiftMaker goods={goods} />
    </main>
  );
}
