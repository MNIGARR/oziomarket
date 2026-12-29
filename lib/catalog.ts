import { customMeal, customSuffix } from "./customMeal";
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
  /** Məcburi seçimlər mətnlə: "Ölçü: 25 sm, 30 sm" */
  options?: string;
  /** Seçimlər: ölçü, sous, əlavələr */
  groups?: Group[];
  /** Müştərinin özü yığdığı məhsul: şəkli seçimlərdən qurulur (components/FoodStack.tsx) */
  build?: Build;
  customizable?: Build;
  recipe?: string;
};

const optionsText = (groups: Group[]) =>
  groups.filter((g) => g.required).map((g) => `${g.name.replace("?", "")}: ${g.choices.map((c) => c.name).join(", ")}`).join(" · ");

export const sectionsOf = (venue: string) => Object.keys(menus[venue]);

export const menuOf = (v: Venue): Item[] =>
  Object.entries(menus[v.id]).flatMap(([section, rows]) =>
    rows.map(([key, name, unit, price, text, more]) => {
      const id = `${v.id}.${key}`;
      const groups = more?.customizable && more.recipe ? withRemovals(more.customizable, id, text, more.recipe, more.groups) : more?.groups ?? [];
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
        options: optionsText(groups) || undefined,
        groups: groups.length ? groups : undefined,
        base: more?.base,
        build: more?.build,
        customizable: more?.customizable,
        recipe: more?.recipe,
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
export function findItems(query: string): Found[] {
  const found = new Map<string, Found>();
  for (const venue of venues) {
    for (const item of menuOf(venue)) {
      if (!matches(`${item.name} ${item.text}`, query)) continue;
      const key = `${item.image}|${item.name}|${item.unit}|${item.price}`;
      const old = found.get(key);
      if (old) old.others++;
      else found.set(key, { item, venue, others: 0 });
    }
  }
  // Əvvəl adı uyğun gələnlər
  const inName = (f: Found) => Number(matches(f.item.name, query));
  return [...found.values()].sort((a, b) => inName(b) - inName(a));
}

export const saleOf = (p: Item) => (p.was && !p.out ? Math.round((1 - p.price / p.was) * 100) : 0);

/** Məkan → menyudakı ən böyük endirim, faizlə. Kartdakı "18%-dək endirim" nişanı üçün */
export const sales: Record<string, number> = Object.fromEntries(
  venues.map((v) => [v.id, Math.max(0, ...menuOf(v).map(saleOf))] as const).filter(([, sale]) => sale > 0),
);
