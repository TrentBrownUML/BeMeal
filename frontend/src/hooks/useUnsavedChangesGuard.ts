import { useCallback, useEffect, useRef } from 'react';

type BlockHandler = (href: string | null) => void;

/**
 * Guards a dirty form against every way out of a page: in-app links, browser
 * back, and a full reload or tab close.
 *
 * The app uses `BrowserRouter`, which is not a data router, so `useBlocker` is
 * unavailable. Instead the guard adds a same-URL sentinel history entry while
 * the form is dirty, which turns the first browser-back into a pop we can catch
 * before the route changes. Leaving through a link is caught in the capture
 * phase before React Router sees the click.
 */
export function useUnsavedChangesGuard(dirty: boolean, onBlock: BlockHandler) {
  const dirtyRef = useRef(dirty);
  const onBlockRef = useRef(onBlock);
  const sentinel = useRef(false);
  const suppressNextPop = useRef(false);

  dirtyRef.current = dirty;
  onBlockRef.current = onBlock;

  const arm = useCallback(() => {
    if (!dirtyRef.current || sentinel.current) return;
    window.history.pushState({ ...window.history.state }, '', window.location.href);
    sentinel.current = true;
  }, []);

  useEffect(() => {
    if (dirty) arm();
    else sentinel.current = false;
  }, [dirty, arm]);

  useEffect(() => {
    function onPopState() {
      if (suppressNextPop.current) {
        suppressNextPop.current = false;
        return;
      }
      if (!dirtyRef.current) return;
      // The sentinel has been consumed; we are back on the page's own entry.
      sentinel.current = false;
      onBlockRef.current(null);
    }
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  useEffect(() => {
    function onClick(event: MouseEvent) {
      if (!dirtyRef.current || event.defaultPrevented || event.button !== 0) return;
      if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;

      const anchor = (event.target as Element | null)?.closest?.('a[href]');
      if (!(anchor instanceof HTMLAnchorElement)) return;
      if (anchor.target && anchor.target !== '_self') return;
      if (anchor.hasAttribute('download')) return;

      const url = new URL(anchor.href, window.location.href);
      if (url.origin !== window.location.origin) return;
      if (url.pathname === window.location.pathname && url.search === window.location.search)
        return;

      event.preventDefault();
      event.stopPropagation();
      onBlockRef.current(`${url.pathname}${url.search}${url.hash}`);
    }
    document.addEventListener('click', onClick, true);
    return () => document.removeEventListener('click', onClick, true);
  }, []);

  useEffect(() => {
    if (!dirty) return;
    function onBeforeUnload(event: BeforeUnloadEvent) {
      event.preventDefault();
      event.returnValue = '';
    }
    window.addEventListener('beforeunload', onBeforeUnload);
    return () => window.removeEventListener('beforeunload', onBeforeUnload);
  }, [dirty]);

  /** Drop the sentinel without changing history (leaving for another route). */
  const dismiss = useCallback(() => {
    sentinel.current = false;
  }, []);

  /** Pop the sentinel and stay on this page. */
  const release = useCallback(() => {
    if (!sentinel.current) return;
    sentinel.current = false;
    suppressNextPop.current = true;
    window.history.back();
  }, []);

  /** Re-arm after the person chooses to keep editing. */
  const rearm = useCallback(() => {
    arm();
  }, [arm]);

  /**
   * Leave the page backwards. Accounts for the sentinel entry when it is still
   * in front of us, so one action lands on the previous route.
   */
  const exitBack = useCallback(() => {
    suppressNextPop.current = true;
    window.history.go(sentinel.current ? -2 : -1);
  }, []);

  return { dismiss, release, rearm, exitBack };
}
