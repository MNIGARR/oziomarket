import { useSyncExternalStore } from "react";
import { phoneOf } from "./order";
import { list, persist, str, whole } from "./persist";

export type User = { /** "+994 50 123 45 67", hesabın açarı */ phone: string; name: string; age: number };

/**
 * Server hələ yoxdur: hesablar bu brauzerdə saxlanır və bu, real qoruma deyil.
 * Real istifadədə kodu server yaradıb SMS ilə göndərməli, yoxlamalı və sessiyanı özü açmalıdır.
 */
type State = { users: User[]; /** Daxil olmuş hesabın nömrəsi */ current: string };

const { get, set, use } = persist<State>("ozio-hesab", { users: [], current: "" }, (saved) => {
  const users = list(saved.users).filter((u) => phoneOf(str(u.phone)) && str(u.name)).map((u) => ({ phone: phoneOf(u.phone)!, name: str(u.name), age: whole(u.age) }));
  return { users, current: users.some((u) => u.phone === saved.current) ? saved.current : "" };
});

const userOf = (s: State) => s.users.find((u) => u.phone === s.current);

/** user yoxdursa, giriş edilməyib */
export function useAccount() {
  const s = use();
  return { ready: s.ready, user: userOf(s) };
}
export const currentUser = () => userOf(get());

/** Nömrə ilə hesab varsa, daxil olur. Yalnız kod təsdiqlənəndən sonra çağırılır. */
export function logIn(phone: string) {
  const user = get().users.find((u) => u.phone === phone);
  if (user) set({ current: phone });
  return user;
}
export const addUser = (user: User) => set({ users: [...get().users.filter((u) => u.phone !== user.phone), user], current: user.phone });
export const logOut = () => set({ current: "" });

/** Nümunə: 4 rəqəmli kod brauzerdə yaranır və SMS əvəzinə ekranın yuxarısında bildirişlə görünür */
export const newCode = () => String(1000 + Math.floor(Math.random() * 9000));

/* Giriş pəncərəsi: başlıqda bir dəfə qoyulub (components/Login.tsx), istənilən yerdən açılır ------- */

/** next: girişdən sonra açılacaq səhifə */
type Ask = { next?: string };
let ask: Ask | null = null;
const listeners = new Set<() => void>();
const tell = (value: Ask | null) => {
  ask = value;
  listeners.forEach((fn) => fn());
};
export const openLogin = (next?: string) => tell({ next });
export const closeLogin = () => tell(null);
export const useLoginAsk = () =>
  useSyncExternalStore((fn) => { listeners.add(fn); return () => { listeners.delete(fn); }; }, () => ask, () => null);
