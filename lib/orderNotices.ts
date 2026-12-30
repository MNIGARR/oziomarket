import { PER_MANAT } from "./lomiozio";
import { dropNotice, notify } from "./noticeStore";
import { kindOf, namesOf, spentOf, unpaid, type Order, type Status } from "./order";
import { payUrl } from "./payment";

const payId = (o: Order) => `${o.no}-odenis`;

/** Sifarişin indiki halını müştəriyə bildirir. Sifariş yarananda, ödəniləndə və mərhələsi dəyişəndə çağırılır. */
export function notifyOrder(o: Order) {
  const about = `${namesOf(o)}, ${o.no}`;
  const at = o.stepAt;
  if (unpaid(o))
    return notify({ id: payId(o), at, icon: "clock", title: "Ödəniş gözlənilir", text: `${about}. Sifariş ödənişdən sonra qəbul ediləcək.`, href: payUrl(o.no), quiet: true }, o.user);
  dropNotice(payId(o), o.user);

  const bonus = Math.floor(spentOf(o.totals) * PER_MANAT) + (o.totals.cashback ?? 0);
  const back = [o.paid === "odenilib" && "Məbləğ kartınıza qaytarılacaq.", o.totals.bonus && `${o.totals.bonus} bonus hesabınıza qaytarıldı.`].filter(Boolean).join(" ");
  const news: Record<Status, { icon: string; title: string; more?: string; quiet?: boolean }> = {
    qebul: { icon: "check", title: "Sifarişiniz qəbul edildi", more: o.paid === "odenilib" ? "Ödəniş alındı." : "", quiet: true },
    hazirlanir: kindOf(o) === "restoran" ? { icon: "chef", title: "Sifarişiniz hazırlanır" } : { icon: "basket", title: "Sifarişiniz yığılır" },
    yolda: o.pickup ? { icon: "bag", title: "Sifarişiniz hazırdır", more: "Gəlib götürə bilərsiniz." } : { icon: "moped", title: "Kuryer yola çıxdı", more: "Kuryeri xəritədə izləyə bilərsiniz." },
    catdirildi: { icon: "bag", title: o.pickup ? "Sifarişinizi götürdünüz" : "Sifarişiniz çatdırıldı", more: bonus ? `${bonus} bonus qazandınız.` : "" },
    legv: { icon: "close", title: "Sifariş ləğv edildi", more: back, quiet: true },
  };
  const { more, ...n } = news[o.status];
  notify({ ...n, id: `${o.no}-${o.status}`, at, text: [`${about}.`, more].filter(Boolean).join(" "), href: `/sifaris/${o.no}` }, o.user);
}
