import Link from "next/link";
import { menuOf, sales, saleOf } from "@/lib/catalog";
import { recipes } from "@/lib/recipes";
import { venueOf, venues, type Venue } from "@/lib/venues";
import BrandTile from "./BrandTile";
import ProductCard from "./ProductCard";
import Rail from "./Rail";
import RecipeCard from "./RecipeCard";
import VenueCards from "./VenueCards";

/* Ana səhifədə hər başlıqda ən çoxu bu qədər kart olur, qalanı "Hamısına bax" səhifəsindədir */
const MAX = 5;

const pick = (ids: string) => ids.split(" ").map((id) => venueOf(id)!);
const tagged = (...ids: string[]) => venues.filter((v) => ids.some((id) => v.tags.includes(id)));
const byRate = (list: Venue[]) => [...list].sort((a, b) => b.rate - a.rate);
const restaurants = venues.filter((v) => v.kind === "restoran");
const shops = venues.filter((v) => v.kind === "magaza");

const bySale = (list: Venue[]) => list.filter((v) => sales[v.id]).sort((a, b) => sales[b.id] - sales[a.id]).slice(0, 12);
const fastest = [...venues].sort((a, b) => a.time[1] - b.time[1] || b.rate - a.rate).slice(0, 12);
/* Hər məkandan ən böyük endirimli bir məhsul: sıra bir mağaza ilə dolmasın */
const saleItems = pick("mcdonalds ispace papa-johns adidas starbucks tiflis sephora goyerti baskin decathlon samfi ikea bombey gul").flatMap((venue) => {
  const [item] = menuOf(venue).filter(saleOf).sort((a, b) => saleOf(b) - saleOf(a));
  return item ? [{ venue, item }] : [];
}).slice(0, MAX);

const cards = (list: Venue[]) => <VenueCards venues={list} sales={sales} max={MAX} />;

function All({ title, href, list, more }: { title: string; href: string; list: Venue[]; more: string }) {
  return (
    <div>
      <Rail title={title} size="wide">{cards(list.slice(0, 12))}</Rail>
      <Link className="all-more" href={href}>{more} ({list.length})</Link>
    </div>
  );
}

/** Ana səhifənin aşağısı: restoran və mağaza sıraları */
export default function Discovery() {
  return (
    <div className="discovery">
      <Rail title="Populyar restoranlar" href="/restoranlar" size="small">
        {pick("mcdonalds kfc papa-johns burger-king starbucks").map((v) => <BrandTile key={v.id} venue={v} />)}
      </Rail>
      <Rail title="Endirimli restoranlar" href="/restoranlar" size="wide">{cards(bySale(restaurants))}</Rail>
      <Rail title="Supermarket alış-verişi" href="/marketplace?nov=supermarket" size="wide">{cards(tagged("supermarket", "dukan"))}</Rail>
      <Rail title="Bu gün endirimdə" featured>
        {saleItems.map(({ venue, item }) => (
          <ProductCard key={item.id} item={item}>
            <Link className="p-venue" href={`/mekan/${venue.id}`}>{venue.name}</Link>
          </ProductCard>
        ))}
      </Rail>
      <Rail title="Viral reseptlər" href="/reseptler">{recipes.slice(0, MAX).map((r) => <RecipeCard key={r.id} recipe={r} />)}</Rail>
      <Rail title="Ən sürətli çatdırılma" size="wide">{cards(fastest)}</Rail>
      <Rail title="Yeməkdən başqa hər şey" href="/marketplace" size="wide">{cards(pick("ispace zoosevimliler gul oyuncaq vereq sephora ikea adidas decathlon loccitane"))}</Rail>
      <Rail title="Burger, toyuq, pizza" href="/restoranlar?nov=burger" size="wide">{cards(tagged("burger", "toyuq", "pizza"))}</Rail>
      <Rail title="Kofe və şirniyyat" href="/restoranlar?nov=desert" size="wide">{cards(byRate(tagged("kofe", "desert")))}</Rail>
      <Rail title="Yüksək qiymətləndirilən" size="wide">{cards(byRate(venues).slice(0, 12))}</Rail>
      <Rail title="OZİO-da yeni" size="wide">{cards(venues.filter((v) => v.isNew))}</Rail>
      <Rail title="Brendlər" href="/marketplace" size="small">
        {pick("sephora ikea adidas decathlon loccitane").map((v) => <BrandTile key={v.id} venue={v} />)}
      </Rail>
      <All title="Restoranlar" href="/restoranlar" list={restaurants} more="Bütün restoranlar" />
      <All title="Mağazalar" href="/marketplace" list={shops} more="Bütün mağazalar" />
    </div>
  );
}
