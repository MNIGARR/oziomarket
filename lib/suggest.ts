import { categories, services } from "./data";
import { matches } from "./format";
import { heroes } from "./heroes";
import { venues } from "./venues";

const items = [
  ...venues.map((v) => ({ name: v.name, href: `/mekan/${v.id}`, note: v.kind === "restoran" ? "Restoran" : "Mağaza", text: `${v.name} ${v.text}` })),
  // Kuryer axtarışda təklif olunmur: səhifəsi ana səhifədəki kartdan açılır
  ...services.filter((s) => s.id !== "kuryer").map((s) => ({ name: s.name, href: s.href, note: "Bölmə", text: `${s.name} ${s.description}` })),
  ...categories.map((c) => ({ name: c.name, href: c.href, note: "Kateqoriya", text: c.name })),
  { name: "Qəhrəmanlar", href: "/qehremanlar", note: "Bölmə", text: `OZİO Plus Qəhrəmanları, sandıq, kart, ${heroes.map((h) => h.name).join(", ")}` },
  { name: "Lomiozio", href: "/lomiozio", note: "Bölmə", text: "Lomiozio, limon ağacı, kartof, pulsuz 1 kq, hədiyyə, bonus" },
  { name: "Səbət", href: "/sebet", note: "Bölmə", text: "Səbət" },
  { name: "Sevimlilər", href: "/sevimliler", note: "Bölmə", text: "Sevimlilər, favorilər" },
  { name: "Bildirişlər", href: "/bildirisler", note: "Bölmə", text: "Bildirişlər" },
  { name: "Sifarişlərim", href: "/sifarisler", note: "Bölmə", text: "Sifarişlərim" },
];

/** Yazarkən çıxan təkliflər. Məhsullar isə /axtar səhifəsində axtarılır. */
export function suggest(query: string) {
  const inName = (i: (typeof items)[number]) => Number(matches(i.name, query));
  return items.filter((i) => matches(i.text, query)).sort((a, b) => inName(b) - inName(a)).slice(0, 5);
}
