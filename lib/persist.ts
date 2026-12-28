import { useSyncExternalStore } from "react";

/**
 * Brauzerin yaddaşında (localStorage) saxlanan vəziyyət. Vərəqlər arasında sinxrondur.
 * parse: yaddaşdakı məlumata etibar etmək olmur, hər sahəni yoxlayıb qaytarmalıdır.
 * ready: yaddaş oxunana qədər (serverdə) false, səhifələr "boşdur" yazmağa tələsməsin.
 */
export function persist<T extends object>(key: string, empty: T, parse: (saved: Record<string, any>) => T) {
  type State = T & { ready: boolean };
  const EMPTY: State = { ...empty, ready: false };
  let state = EMPTY;
  const listeners = new Set<() => void>();
  const tell = () => listeners.forEach((fn) => fn());

  const read = (): State => {
    let saved = {};
    try {
      saved = JSON.parse(localStorage.getItem(key) ?? "{}") ?? {};
    } catch {
      // yaddaş bağlıdır və ya korlanıb: boş vəziyyətlə davam edirik
    }
    return { ...parse(saved), ready: true };
  };
  const get = () => {
    if (!state.ready) state = read();
    return state;
  };
  const set = (next: Partial<T>) => {
    state = { ...get(), ...next };
    const { ready, ...rest } = state;
    try {
      localStorage.setItem(key, JSON.stringify(rest));
    } catch {
      // yaddaş bağlıdırsa, dəyişiklik yalnız səhifə açıq olanda qalır
    }
    tell();
  };

  const onStorage = (e: StorageEvent) => {
    if (e.key !== key && e.key !== null) return;
    state = read();
    tell();
  };
  const subscribe = (fn: () => void) => {
    if (!listeners.size) addEventListener("storage", onStorage);
    listeners.add(fn);
    return () => {
      listeners.delete(fn);
      if (!listeners.size) removeEventListener("storage", onStorage);
    };
  };
  const use = () => useSyncExternalStore(subscribe, get, () => EMPTY);

  return { get, set, use };
}

/* Yaddaşdan gələni yoxlamaq üçün */
export const list = (v: unknown): any[] => (Array.isArray(v) ? v.filter((x) => x && typeof x === "object") : []);
export const str = (v: unknown) => (typeof v === "string" ? v : "");
export const whole = (v: unknown) => (Number.isInteger(v) && (v as number) > 0 ? (v as number) : 0);
