import { bought, countOf, linesOf, type Order } from "./order";
import { groupOf, heroOf, type Hero, type Perk } from "./heroes";
import { MINI_PERCENT, perks } from "./miniPerks";
import { venueOf } from "./venues";

export type Mini = Perk & { how: string; collection: number };
type Purchase = {
  marketCount: number; sportCount: number; electronicsCount: number;
  names: string; tags: string[]; count: number; shops: number; total: number;
  discount: boolean; market: boolean; restaurant: boolean; number: number;
  burger: boolean; pizza: boolean; different: number; asap: boolean;
};
type Rule = [string, string, string, (p: Purchase) => boolean];
const product = (pattern: RegExp) => (p: Purchase) => pattern.test(p.names);
const tag = (...ids: string[]) => (p: Purchase) => ids.some(id => p.tags.includes(id));
const nth = (n: number) => (p: Purchase) => p.number === n;

// Keep the poster order within each collection.
const first: Rule[] = [
  ["hero", "Hero", "İlk sifariş", nth(1)],
  ["girl", "Girl", "Kosmetika al", tag("kosmetika")],
  ["bot", "Bot", "Elektronika al", tag("elektronika")],
  ["dog", "Dog", "Ev heyvanı üçün alış-veriş et", tag("heyvan")],
  ["professor", "Professor", "Kitab və ya dəftər al", tag("kitab")],
  ["panda", "Panda", "Endirimli məhsul al", p => p.discount],
  ["cat", "Cat", "Üçüncü sifariş", nth(3)],
  ["bunny", "Bunny", "İkinci sifariş", nth(2)],
  ["penguin", "Penguin", "Suşi sifariş et", tag("susi")],
  ["unicorn", "Unicorn", "Gül sifariş et", tag("gul")],
  ["bear", "Bear", "Ev üçün alış-veriş et", tag("ev")],
  ["fox", "Fox", "Bir sifarişdə 3 fərqli məhsul al", p => p.different >= 3],
  ["shark", "Shark", "Balıq məhsulu al", product(/balıq|somon|salmon|tuna|forel/)],
  ["lion", "Lion", "Onuncu sifariş", nth(10)],
  ["tiger", "Tiger", "Ən azı 5 məhsul al", p => p.count >= 5],
  ["dino", "Dino", "Oyuncaq al", tag("usaq")],
  ["drone", "Drone", "İki məkandan birlikdə sifariş et", p => p.shops >= 2],
  ["astronaut", "Astronaut", "Dünya mətbəxindən sifariş et", tag("dunya")],
  ["wizard", "Wizard", "Endirimlə 3 və ya daha çox məhsul al", p => p.discount && p.count >= 3],
  ["ninja", "Ninja", "Dönər sifariş et", product(/dönər|şaurma/)],
  ["raccoon", "Raccoon", "Marketdən ən azı 5 məhsul al", p => p.marketCount >= 5],
  ["panther", "Panther", "İdman mağazasından al", tag("idman")],
  ["frog", "Frog", "İçki al", product(/limonad|şirə|ayran|mineral su/)],
  ["chick", "Chick", "Toyuq sifariş et", product(/toyuq|qanad|strips|naggets/)],
  ["chef", "Chef", "Restorandan sifariş et", p => p.restaurant],
  ["supergirl", "Supergirl", "Sağlam yemək sifariş et", tag("saglam")],
  ["superboy", "Superboy", "İdman geyimi və ya ayaqqabı al", product(/idman|krossovka|ayaqqabı/)],
  ["hippo", "Hippo", "Səbətə 10 məhsul yığ", p => p.count >= 10],
  ["koala", "Koala", "Çay al", product(/çay/)],
  ["llama", "Llama", "Tərəvəz və ya salat al", product(/tərəvəz|salat|xiyar|pomidor/)],
  ["hotdog", "Hotdog", "Hot-doq sifariş et", product(/hot[ -]?do[qg]/)],
  ["dondurma", "Icecream", "Dondurma sifariş et", product(/dondurma|makfluri|mcflurry/)],
  ["pizza", "Pizza", "Pizza sifariş et", p => p.pizza],
  ["fri", "Fries", "Kartof fri sifariş et", product(/kartof fri|fri kartof|french fries/)],
  ["cola", "Cola", "Kola al", product(/cola|kola(?:\s|$)|pepsi/)],
  ["star", "Star", "Beşinci sifariş", nth(5)],
  ["bolt", "Bolt", "Dərhal çatdırılma seç", p => p.asap],
  ["heart", "Heart", "Şokolad al", product(/şokolad/)],
  ["diamond", "Diamond", "100 ₼ və daha çox alış-veriş et", p => p.total >= 100],
  ["gift", "Gift", "Hədiyyə sifariş et", tag("hediyye", "gul")],
];
const second: Rule[] = [
  ["captain", "Captain", "Marketdən sifariş et", p => p.market],
  ["flash", "Flash", "Dərhal restoran sifarişi et", p => p.asap && p.restaurant],
  ["queen", "Queen", "50 ₼ və daha çox alış-veriş et", p => p.total >= 50],
  ["king", "King", "Ən azı 8 fərqli məhsul al", p => p.different >= 8],
  ["eagle", "Eagle", "Endirimli market alış-verişi et", p => p.market && p.discount],
  ["wolf", "Wolf", "Kombo və ya set sifariş et", product(/kombo|set |menyu|boks/)],
  ["robotx", "Robot X", "Telefon və ya qulaqcıq al", product(/telefon|iphone|qulaqcıq|airpods/)],
  ["farmer", "Farmer", "Meyvə və ya tərəvəz al", product(/alma |banan|armud|çiyələk|tərəvəz|pomidor|avokado/)],
  ["chefpro", "Chef Pro", "Milli mətbəxdən sifariş et", tag("milli")],
  ["courier", "Courier", "Dördüncü sifariş", nth(4)],
  ["guardian", "Guardian", "Altıncı sifariş", nth(6)],
  ["banker", "Banker", "Yeddinci sifariş", nth(7)],
  ["magnet", "Magnet", "Endirimli restoran sifarişi et", p => p.restaurant && p.discount],
  ["explorer", "Explorer", "Bir sifarişdə 3 məkan seç", p => p.shops >= 3],
  ["pilot", "Pilot", "Səkkizinci sifariş", nth(8)],
  ["doctor", "Doctor", "Vitamin və ya sağlam yemək al", p => tag("saglam")(p) || /vitamin/.test(p.names)],
  ["athlete", "Athlete", "İdman mağazasından iki məhsul al", p => p.sportCount >= 2],
  ["gamer", "Gamer", "Oyun və ya oyuncaq al", p => tag("usaq")(p) || /oyun|playstation/.test(p.names)],
  ["inventor", "Inventor", "Elektronika mağazasından iki məhsul al", p => p.electronicsCount >= 2],
  ["treasure", "Treasure", "Doqquzuncu sifariş", nth(9)],
  ["strawberry", "Strawberry", "Çiyələkli məhsul al", product(/çiyələk/)],
  ["avocado", "Avocado", "Avokadolu məhsul al", product(/avokado|quakamole/)],
  ["cheese", "Cheese", "Pendirli məhsul al", product(/pendir|mozzarella|çedar|çizburger/)],
  ["eggy", "Eggy", "Yumurta və ya omlet al", product(/yumurta|omlet/)],
  ["milkman", "Milkman", "Süd və ya qatıq al", product(/süd|qatıq/)],
  ["burger", "Burger", "Burger sifariş et", p => p.burger],
  ["donut", "Donut", "Donat sifariş et", product(/donat|donut|ponçik/)],
  ["coffee", "Coffee", "Qəhvə sifariş et", product(/qəhvə|kofe|latte|kapuçino|espresso|americano|amerikano/)],
  ["wallet", "Wallet", "Endirimlə 20 ₼-lik alış-veriş et", p => p.discount && p.total >= 20],
  ["giftbox", "Giftbox", "Hədiyyə qutusu al", p => tag("hediyye")(p) || /hədiyyə qutusu/.test(p.names)],
];

const rules = [...first, ...second];
export const minis: Mini[] = rules.map(([id, name, how], i) => ({
  id, name: "Ozio " + name, how, collection: i < first.length ? 1 : 2,
  gain: `${perks[id][0]} ${MINI_PERCENT}% endirim`, percent: MINI_PERCENT, at: () => true, item: perks[id][1],
}));
export const miniById = new Map(minis.map(m => [m.id, m]));
/** İstənilən kart: böyük və ya kiçik qəhrəman */
export const cardOf = (id: string): Hero | Mini | undefined => heroOf(id) ?? miniById.get(id);

export function matchMinis(venues: string[], number: number, order?: Pick<Order, "lines" | "totals" | "asap" | "pickup">) {
  const places = venues.flatMap(id => venueOf(id) ?? []);
  const lines = bought(order?.lines ?? []);
  const quantities = places.map(v => ({ venue: v, qty: countOf(linesOf(v.id, lines)) }));
  const matchingCount = (match: (v: typeof places[number]) => boolean) =>
    quantities.reduce((n, { venue, qty }) => match(venue) ? n + qty : n, 0);
  const data: Purchase = {
    marketCount: matchingCount(v => groupOf(v) === "market"),
    sportCount: matchingCount(v => v.tags.includes("idman")),
    electronicsCount: matchingCount(v => v.tags.includes("elektronika")),
    names: lines.map(l => l.item.name).join("\n").toLocaleLowerCase("az"),
    tags: places.flatMap(v => v.tags), number, shops: places.length,
    restaurant: places.some(v => groupOf(v) === "restoran"), market: places.some(v => groupOf(v) === "market"),
    discount: !!order?.totals.discount || lines.some(l => !!l.item.was),
    total: order?.totals.items ?? 0, asap: !!order?.asap && !order.pickup,
    different: new Set(lines.map(l => l.item.id)).size,
    count: countOf(lines),
    burger: lines.some(({item}) => (item.build ?? item.customizable) === "burger"),
    pizza: lines.some(({item}) => (item.build ?? item.customizable) === "pizza"),
  };
  return rules.filter(([, , , matches]) => matches(data)).map(([id]) => id);
}
