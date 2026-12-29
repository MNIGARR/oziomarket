/* Kənardan (yaddaş, sorğu) gələni yoxlamaq üçün. React-ə bağlı deyil: serverdə də işləyir. */
export const list = (v: unknown): any[] => (Array.isArray(v) ? v.filter((x) => x && typeof x === "object") : []);
export const str = (v: unknown) => (typeof v === "string" ? v : "");
export const whole = (v: unknown) => (Number.isInteger(v) && (v as number) > 0 ? (v as number) : 0);
