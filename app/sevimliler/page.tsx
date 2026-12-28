import Favorites from "@/components/Favorites";
import { sales } from "@/lib/catalog";

export const metadata = { title: "Sevimlilər – ozio" };

export default function Page() {
  return <Favorites sales={sales} />;
}
