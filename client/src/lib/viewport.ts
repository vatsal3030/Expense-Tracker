/**
 * Mobile Viewport, Keyboard & Performance Monitor
 */

export function trackKeyboard(): () => void {
  if (typeof window === 'undefined') return () => {};

  const vv = window.visualViewport;
  if (!vv) return () => {};

  const handleResizeOrScroll = () => {
    const kb = Math.max(0, window.innerHeight - vv.height - vv.offsetTop);
    document.documentElement.style.setProperty('--kb', `${kb}px`);
    document.documentElement.classList.toggle('kb-open', kb > 120);
  };

  vv.addEventListener('resize', handleResizeOrScroll);
  vv.addEventListener('scroll', handleResizeOrScroll);
  handleResizeOrScroll();

  return () => {
    vv.removeEventListener('resize', handleResizeOrScroll);
    vv.removeEventListener('scroll', handleResizeOrScroll);
  };
}

export function detectPerfLite(): void {
  if (typeof window === 'undefined') return;

  try {
    const nav = navigator as any;
    const isLowMemory = typeof nav.deviceMemory === 'number' && nav.deviceMemory <= 4;
    const isLowCores = typeof nav.hardwareConcurrency === 'number' && nav.hardwareConcurrency <= 4;
    const isSaveData = Boolean(nav.connection?.saveData);

    if (isLowMemory || isLowCores || isSaveData) {
      document.documentElement.classList.add('perf-lite');
    }
  } catch {
    // Ignore errors in non-standard browsers
  }
}

export function releaseScrollLock(): void {
  if (typeof document === 'undefined') return;
  const b = document.body;
  const h = document.documentElement;
  b.style.removeProperty('overflow');
  b.style.removeProperty('padding-right');
  b.style.removeProperty('margin-right');
  b.style.removeProperty('pointer-events');
  b.removeAttribute('data-scroll-locked');
  h.style.removeProperty('overflow');
}

export function checkScrollHealth(): void {
  if (typeof document === 'undefined') return;
  const overlayRoot = document.getElementById('overlay-root');
  const hasActiveOverlay = overlayRoot && overlayRoot.children.length > 0;
  if (!hasActiveOverlay) {
    const overflow = getComputedStyle(document.body).overflow;
    const pointerEvents = getComputedStyle(document.body).pointerEvents;
    if (overflow === 'hidden' || pointerEvents === 'none') {
      releaseScrollLock();
    }
  }
}

