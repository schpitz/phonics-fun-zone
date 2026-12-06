import { useEffect, useRef } from "react";

export interface Timeouts {
  /** Like setTimeout, but tracked so it can be cancelled. */
  set: (fn: () => void, ms: number) => ReturnType<typeof setTimeout>;
  clear: (id: ReturnType<typeof setTimeout>) => void;
  clearAll: () => void;
}

/**
 * Tracked timeouts for game screens. Every pending timer is cancelled when the
 * component unmounts, and `clearAll()` cancels them on level change / new round.
 * The returned object is stable between renders.
 */
export const useTimeouts = (): Timeouts => {
  const ids = useRef(new Set<ReturnType<typeof setTimeout>>());
  const api = useRef<Timeouts>();

  if (!api.current) {
    api.current = {
      set: (fn, ms) => {
        const id = setTimeout(() => {
          ids.current.delete(id);
          fn();
        }, ms);
        ids.current.add(id);
        return id;
      },
      clear: (id) => {
        clearTimeout(id);
        ids.current.delete(id);
      },
      clearAll: () => {
        ids.current.forEach((id) => clearTimeout(id));
        ids.current.clear();
      },
    };
  }

  useEffect(() => {
    const timeouts = api.current!;
    return () => timeouts.clearAll();
  }, []);

  return api.current;
};
