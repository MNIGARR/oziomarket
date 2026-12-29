/* Məhsulların müqayisəsi: brauzer və server üçün ortaq hissə (lib/compareServer.ts, components/Compare.tsx) */
export const MIN_COMPARE = 2;
export const MAX_COMPARE = 4;
export const MAX_WISH = 200;

/** Süni intellektin rəyi. best: ümumilikdə ən uyğun məhsulun id-si, seçilməyibsə boşdur */
export type Verdict = {
  best: string;
  text: string;
  /** Meyar üzrə qalib: "Kamera" → məhsul və səbəbi */
  tops: { what: string; id: string; why: string }[];
  /** Məhsulun id-si → kimə uyğundur, güclü və zəif tərəfləri */
  each: Record<string, { fit: string; plus: string[]; minus: string[] }>;
};
