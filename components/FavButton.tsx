"use client";

import { toggleFavorite, useFavorites, type FavKind } from "@/lib/favStore";
import Icon from "./Icon";

/** Ürək düyməsi: məkanı və ya məhsulu sevimlilərə əlavə edir, təkrar basanda çıxarır */
export default function FavButton({ kind, id, name }: { kind: FavKind; id: string; name: string }) {
  const on = useFavorites()[kind].includes(id);
  const label = `${name}: ${on ? "sevimlilərdən çıxar" : "sevimlilərə əlavə et"}`;
  return (
    <button type="button" className="fav" data-on={on || undefined} aria-label={label} onClick={() => toggleFavorite(kind, id)}>
      <Icon name={on ? "heartfill" : "heart"} />
    </button>
  );
}
