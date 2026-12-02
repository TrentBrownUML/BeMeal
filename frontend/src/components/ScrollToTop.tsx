import { useEffect } from 'react';
import { useLocation, useNavigationType } from 'react-router-dom';

/**
 * New tabs start at the top. Back/forward (POP) keeps the browser's restored
 * scroll position, which is what a native app would do.
 */
export function ScrollToTop() {
  const { pathname } = useLocation();
  const navigationType = useNavigationType();

  useEffect(() => {
    if (navigationType === 'POP') return;
    window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
  }, [pathname, navigationType]);

  return null;
}
