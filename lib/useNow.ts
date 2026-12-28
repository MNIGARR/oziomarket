import { useSyncExternalStore } from "react";

const subscribe = (fn: () => void) => {
  const timer = setInterval(fn, 15e3);
  return () => clearInterval(timer);
};

/** Dəqiqədə bir yenilənən vaxt. Serverdə 0-dır: hidratasiya zamanı fərq yaranmasın. */
export const useNow = () => useSyncExternalStore(subscribe, () => Math.floor(Date.now() / 60e3) * 60e3, () => 0);
