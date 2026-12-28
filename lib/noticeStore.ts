import { currentUser, useAccount } from "./accountStore";
import { list, persist, str, whole } from "./persist";

/** id təkrarlanmır: eyni hadisə iki dəfə yazılmır. quiet: müştəri bunu özü edib, ekranın yuxarısında göstərilmir. */
export type Notice = { id: string; at: number; icon: string; title: string; text: string; href: string; read?: boolean; quiet?: boolean };

/** Qeydiyyat hədiyyəsi: getdiyi səhifə kuponu göstərmir, ona görə yalnız basılanda oxunmuş sayılır */
export const WELCOME = "xos-geldiniz";
const MAX = 50;
const GUEST = "qonaq";

const noticesFrom = (v: unknown): Notice[] =>
  list(v)
    .filter((n) => str(n.id) && str(n.title) && /^\/(?!\/)/.test(str(n.href)))
    .map((n) => ({ id: n.id, at: whole(n.at), icon: str(n.icon) || "bell", title: n.title, text: str(n.text), href: n.href, read: n.read === true, quiet: n.quiet === true }));

/** Server hələ yoxdur: bildirişlər bu brauzerdə, hər hesab üçün ayrıca saxlanır. Real istifadədə server push göndərməlidir. */
const { get, set, use } = persist<{ by: Record<string, Notice[]> }>("ozio-bildirisler", { by: {} }, (saved) => ({
  by: Object.fromEntries(Object.entries(saved.by ?? {}).map(([who, v]) => [who, noticesFrom(v)])),
}));

const NONE: Notice[] = [];
export function useNotices() {
  const { ready, by } = use();
  const account = useAccount();
  const who = account.user?.phone ?? GUEST;
  const notices = by[who] ?? NONE;
  return { ready: ready && account.ready, user: account.user, who, notices, unread: notices.filter((n) => !n.read).length };
}

const change = (who: string, next: (old: Notice[]) => Notice[]) => {
  const { by } = get();
  set({ by: { ...by, [who]: next(by[who] ?? NONE).slice(0, MAX) } });
};
const me = () => currentUser()?.phone ?? GUEST;

/** user verilməyibsə, indiki istifadəçi */
export const notify = (n: Omit<Notice, "at" | "read"> & { at?: number }, user?: string) =>
  change(user ?? me(), (old) => [{ ...n, at: n.at ?? Date.now() }, ...old.filter((x) => x.id !== n.id)]);
export const dropNotice = (id: string, user?: string) => change(user ?? me(), (old) => old.filter((n) => n.id !== id));
/** which verilməyibsə, hamısı oxunur */
export const readNotices = (which: (n: Notice) => boolean = () => true) => change(me(), (old) => old.map((n) => (!n.read && which(n) ? { ...n, read: true } : n)));
export const clearNotices = () => change(me(), () => NONE);
