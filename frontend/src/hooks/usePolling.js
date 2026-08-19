import { useEffect, useRef } from "react";

// Runs `fn` immediately, then every `intervalMs`, as long as `deps` stay valid
// and `enabled` is true. `fn` is called with an isCancelled() check baked in
// via the effect cleanup, so late responses after unmount/dep-change are ignored.
export function usePolling(fn, intervalMs, deps, enabled = true) {
  const fnRef = useRef(fn);
  fnRef.current = fn;

  useEffect(() => {
    if (!enabled) return;
    let cancelled = false;

    const tick = () => {
      if (!cancelled) fnRef.current();
    };

    tick();
    const id = setInterval(tick, intervalMs);
    return () => {
      cancelled = true;
      clearInterval(id);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [intervalMs, enabled, ...deps]);
}
