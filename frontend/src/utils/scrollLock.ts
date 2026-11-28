let activeLocks = 0;
let savedOverflow = '';

/**
 * Reference-counted body scroll lock so overlapping drawers and modals
 * never clobber or prematurely clear `document.body.style.overflow`.
 */
export function acquireBodyScrollLock(): () => void {
  if (typeof document === 'undefined') {
    return () => {};
  }

  if (activeLocks === 0) {
    savedOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
  }
  activeLocks += 1;

  let released = false;
  return () => {
    if (released) return;
    released = true;
    activeLocks = Math.max(0, activeLocks - 1);
    if (activeLocks === 0) {
      document.body.style.overflow = savedOverflow;
    }
  };
}

/** Test-only helper to reset lock state between unit tests. */
export function __resetScrollLockForTests(): void {
  activeLocks = 0;
  savedOverflow = '';
  if (typeof document !== 'undefined') {
    document.body.style.overflow = '';
  }
}
