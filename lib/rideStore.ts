import { persist, whole } from "./persist";

/** Kuryer oyununda ən yüksək xal. Yalnız bu brauzerdə saxlanır, bonusa çevrilmir. */
const { get, set, use } = persist<{ best: number }>("ozio-oyun", { best: 0 }, (saved) => ({ best: whole(saved.best) }));

export const useBest = () => use().best;
/** Rekord yenilənibsə, true */
export function saveScore(score: number) {
  if (score <= get().best) return false;
  set({ best: score });
  return true;
}
