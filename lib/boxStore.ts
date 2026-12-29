import { boxFrom, sample, type Box } from "./box";
import { persist } from "./persist";

/** Yığılan, amma hələ səbətə atılmayan qutu: səhifə yenilənəndə itmir */
const { get, set, use } = persist<{ box: Box }>("ozio-qutu", { box: sample }, (saved) => ({ box: boxFrom(saved.box) }));

export const useBox = use;
export const changeBox = (next: Partial<Box>) => set({ box: { ...get().box, ...next } });
