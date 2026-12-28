import { currentUser, useAccount } from "./accountStore";
import { persist } from "./persist";
import { venueOf } from "./venues";

/** Sevimlilər: məkan və məhsul id-ləri, ən yenisi əvvəldə */
export type Favorites = { venues: string[]; items: string[] };
export type FavKind = keyof Favorites;

const NONE: Favorites = { venues: [], items: [] };
/** Giriş etməyənin siyahısı. Daxil olanda hesaba keçir (keepGuestFavorites). */
const GUEST = "qonaq";

const ids = (v: unknown, ok: (id: string) => boolean) => (Array.isArray(v) ? [...new Set(v.filter((id): id is string => typeof id === "string" && ok(id)))] : []);

/** Yaddaş açarı köhnə addadır ki, artıq əlavə olunanlar itməsin. Server hələ yoxdur: siyahılar bu brauzerdə, hər hesab üçün ayrıca saxlanır. Açar hesabın nömrəsidir. */
const { get, set, use } = persist<{ by: Record<string, Favorites> }>("ozio-secilmisler", { by: {} }, (saved) => ({
  by: Object.fromEntries(
    Object.entries<any>(saved.by ?? {}).map(([who, f]) => [who, { venues: ids(f?.venues, (id) => !!venueOf(id)), items: ids(f?.items, (id) => !!venueOf(id.split(".")[0])) }]),
  ),
}));

export function useFavorites() {
  const { ready, by } = use();
  const account = useAccount();
  return { ready: ready && account.ready, user: account.user, ...(by[account.user?.phone ?? GUEST] ?? NONE) };
}

const change = (kind: FavKind, next: (old: string[]) => string[]) => {
  const { by } = get();
  const who = currentUser()?.phone ?? GUEST;
  const mine = by[who] ?? NONE;
  set({ by: { ...by, [who]: { ...mine, [kind]: next(mine[kind]) } } });
};
export const toggleFavorite = (kind: FavKind, id: string) => change(kind, (old) => (old.includes(id) ? old.filter((x) => x !== id) : [id, ...old]));
export const dropItems = (gone: string[]) => change("items", (old) => old.filter((id) => !gone.includes(id)));

/** Girişdən sonra çağırılır: qonaq kimi seçilənlər hesabın siyahısına əlavə olunur */
export function keepGuestFavorites() {
  const who = currentUser()?.phone;
  const { [GUEST]: guest, ...by } = get().by;
  if (!who || !guest) return;
  const mine = by[who] ?? NONE;
  set({ by: { ...by, [who]: { venues: [...new Set([...guest.venues, ...mine.venues])], items: [...new Set([...guest.items, ...mine.items])] } } });
}
