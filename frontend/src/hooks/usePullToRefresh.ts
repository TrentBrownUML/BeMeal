import { useEffect, useRef, useState } from 'react';

const THRESHOLD = 68;
const MAX_PULL = 104;
const RESTING = 52;

/**
 * Touch pull-to-refresh with iOS-style rubber banding. Only engages when the
 * page is already at the top, so normal scrolling is untouched.
 */
export function usePullToRefresh(onRefresh: () => Promise<unknown>, enabled = true) {
  const [pull, setPull] = useState(0);
  const [refreshing, setRefreshing] = useState(false);
  const startY = useRef<number | null>(null);
  const tracking = useRef(false);
  const distance = useRef(0);
  const threshold = useRef(false);

  useEffect(() => {
    if (!enabled) return;

    const onStart = (event: TouchEvent) => {
      if (refreshing || event.touches.length !== 1 || window.scrollY > 0) return;
      startY.current = event.touches[0]?.clientY ?? null;
      tracking.current = startY.current !== null;
      distance.current = 0;
      threshold.current = false;
    };

    const onMove = (event: TouchEvent) => {
      if (!tracking.current || startY.current === null) return;
      if (window.scrollY > 0) {
        tracking.current = false;
        distance.current = 0;
        setPull(0);
        return;
      }

      const delta = (event.touches[0]?.clientY ?? 0) - startY.current;
      if (delta <= 0) {
        distance.current = 0;
        setPull(0);
        return;
      }

      // Resistance grows as the finger travels.
      const resisted = Math.min(MAX_PULL, delta * 0.55);
      distance.current = resisted;
      threshold.current = resisted >= THRESHOLD;
      setPull(resisted);

      if (delta > 8 && event.cancelable) event.preventDefault();
    };

    const finish = async () => {
      if (!tracking.current) return;
      tracking.current = false;
      startY.current = null;

      if (!threshold.current) {
        distance.current = 0;
        setPull(0);
        return;
      }

      setRefreshing(true);
      setPull(RESTING);
      try {
        await onRefresh();
      } catch {
        // The query surface owns error messaging.
      } finally {
        setRefreshing(false);
        setPull(0);
      }
    };

    window.addEventListener('touchstart', onStart, { passive: true });
    window.addEventListener('touchmove', onMove, { passive: false });
    window.addEventListener('touchend', finish);
    window.addEventListener('touchcancel', finish);

    return () => {
      window.removeEventListener('touchstart', onStart);
      window.removeEventListener('touchmove', onMove);
      window.removeEventListener('touchend', finish);
      window.removeEventListener('touchcancel', finish);
    };
  }, [enabled, onRefresh, refreshing]);

  return { pull, refreshing };
}
