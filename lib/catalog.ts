import { customMeal, customSuffix, withExtras } from "./customMeal";
import type { Build } from "./builder";
import { matches } from "./format";
import { menus } from "./menus";
import { venues, type Group, type Venue } from "./venues";
import { withRemovals } from "./without";

/* Bütün menyular buradadır (3500+ məhsul). Yalnız server komponentlərində import et ki, brauzerə getməsin. */

export type Item = {
  id: string;
  section: string;
  name: string;
  unit: string;
  price: number;
  /** Müştərinin özü yığdığı məhsulda inqrediyentlərsiz qiymət, price isə ən ucuz variantıdır */
  base?: number;
  /** Qiymət seçimdən (ölçü, say) asılıdır: "7 ₼-dan" */
  from?: boolean;
  was?: number;
  text: string;
  image: string;
  out?: boolean;
  /** Seçimlər: ölçü, sous, əlavələr */
  groups?: Group[];
  /** Müştərinin özü yığdığı məhsul: şəkli seçimlərdən qurulur (components/FoodStack.tsx) */
  build?: Build;
  customizable?: Build;
  recipe?: string;
  /** Məhsul pəncərədə yox, bu səhifədə yığılır (hədiyyə qutusu) */
  page?: string;
};

export const sectionsOf = (venue: string) => Object.keys(menus[venue]);

export const menuOf = (v: Venue): Item[] =>
  Object.entries(menus[v.id]).flatMap(([section, rows]) =>
    rows.map(([key, name, unit, price, text, more]) => {
      const id = `${v.id}.${key}`;
      const groups = more?.customizable && more.recipe ? withRemovals(more.customizable, id, text, more.recipe, withExtras(more.customizable, more.groups)) : more?.groups ?? [];
      return {
        id,
        section,
        name,
        unit,
        price,
        text,
        image: more?.image ?? `/foods/${v.photos ? `${v.id}/` : ""}${key}.webp`,
        was: more?.was,
        out: more?.out,
        from: groups.some((g) => g.required && g.choices.some((c) => c.price > 0)) || undefined,
        groups: groups.length ? groups : undefined,
        base: more?.base,
        build: more?.build,
        customizable: more?.customizable,
        recipe: more?.recipe,
        page: more?.page,
      };
    }),
  );

const byId = new Map(venues.flatMap(menuOf).map((p) => [p.id, p]));
for (const item of byId.values()) {
  if (item.customizable) byId.set(item.id + customSuffix, customMeal(item));
}
export const itemOf = (id: string) => byId.get(id);

export type Found = { item: Item; venue: Venue; others: number };

/** Marketlərin rəfi ortaqdır: eyni məhsul bir dəfə çıxır, others neçə başqa məkanda da olduğunu deyir */
function collect(fits: (item: Item) => unknown): Found[] {
  const found = new Map<string, Found>();
  for (const venue of venues) {
    for (const item of menuOf(venue)) {
      if (!fits(item)) continue;
      const key = `${item.image}|${item.name}|${item.unit}|${item.price}`;
      const old = found.get(key);
      if (old) old.others++;
      else found.set(key, { item, venue, others: 0 });
    }
  }
  return [...found.values()];
}

export function findItems(query: string): Found[] {
  // Əvvəl adı uyğun gələnlər
  const inName = (f: Found) => Number(matches(f.item.name, query));
  return collect((item) => matches(`${item.name} ${item.text}`, query)).sort((a, b) => inName(b) - inName(a));
}

export const saleOf = (p: Item) => (p.was && !p.out ? Math.round((1 - p.price / p.was) * 100) : 0);

/** Bütün endirimli məhsullar: əvvəl hər məkanın ən böyük endirimi, sonra ikincisi... Siyahının əvvəli bir mağaza ilə dolmur. */
export function saleFound(): Found[] {
  const seen: Record<string, number> = {};
  return collect(saleOf)
    .sort((a, b) => saleOf(b.item) - saleOf(a.item))
    .map((f) => ({ f, turn: (seen[f.venue.id] = (seen[f.venue.id] ?? 0) + 1) }))
    .sort((a, b) => a.turn - b.turn)
    .map(({ f }) => f);
}

/** Məkan → menyudakı ən böyük endirim, faizlə. Kartdakı "18%-dək endirim" nişanı üçün */
export const sales: Record<string, number> = Object.fromEntries(
  venues.map((v) => [v.id, Math.max(0, ...menuOf(v).map(saleOf))] as const).filter(([, sale]) => sale > 0),
);
