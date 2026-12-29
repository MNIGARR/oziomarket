import { sentFrom, type Sent } from "./gifts";
import { persist } from "./persist";

/** Göndərilən hədiyyələrin siyahısı bu brauzerdədir, hədiyyənin özü serverdə (lib/giftFiles.ts) */
const { get, set, use } = persist<{ sent: Sent[] }>("ozio-hediyyeler", { sent: [] }, (saved) => ({ sent: sentFrom(saved.sent) }));

export const useSent = use;
export const addSent = (s: Sent) => set({ sent: [s, ...get().sent].slice(0, 50) });
export const isMine = (id: string) => get().sent.some((s) => s.id === id);
