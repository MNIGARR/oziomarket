import { currentUser, useAccount } from "./accountStore";
import { showOf, spotsOf } from "./kinozio";
import { list, persist, str, whole } from "./persist";

/** Alınmış bilet. show: seansın id-si, spots: yerlərin id-ləri (lib/kinozio.ts) */
export type Ticket = { no: string; user: string; show: string; spots: string[]; people: number; sum: number; at: number };

/** Server hələ yoxdur: biletlər bu brauzerdə saxlanır. Real istifadədə yeri server tutmalı və bileti özü yaratmalıdır. */
type State = { tickets: Ticket[] };
const { get, set, use } = persist<State>("ozio-kino", { tickets: [] }, (saved) => ({
  tickets: list(saved.tickets).flatMap((t) => {
    const show = showOf(str(t.show)), known = show ? spotsOf(show.place).map((s) => s.id) : [];
    const spots = Array.isArray(t.spots) ? t.spots.filter((s: unknown) => known.includes(str(s))) : [];
    if (!spots.length || !str(t.no) || !str(t.user) || !whole(t.people) || !whole(t.at) || !(t.sum > 0)) return [];
    return [{ no: t.no, user: t.user, show: t.show, spots, people: t.people, sum: t.sum, at: t.at }];
  }),
}));

/** tickets: yalnız öz hesabının biletləri. sold: bu brauzerdə alınmış bütün yerlər */
export function useTickets() {
  const s = use();
  const { ready, user } = useAccount();
  return { ready: s.ready && ready, user, tickets: s.tickets.filter((t) => t.user === user?.phone), sold: s.tickets };
}

export function addTicket(ticket: Omit<Ticket, "no" | "user" | "at">) {
  const user = currentUser()?.phone;
  if (!user) return;
  const { tickets } = get();
  let no = "";
  do no = `K${100000 + Math.floor(Math.random() * 900000)}`; while (tickets.some((t) => t.no === no));
  set({ tickets: [{ ...ticket, no, user, at: Date.now() }, ...tickets] });
  return no;
}
