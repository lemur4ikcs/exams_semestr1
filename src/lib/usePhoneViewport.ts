import { useSyncExternalStore } from 'react';

// Same phone-only breakpoint as the tab bar sizing in index.css.
const PHONE_VIEWPORT =
  '(width < 768px), (768px <= width < 1024px) and (height <= 480px) and (orientation: landscape) and (pointer: coarse)';
// The whole kit observes one query, including when a phone rotates.
const query = typeof window !== 'undefined' ? window.matchMedia(PHONE_VIEWPORT) : null;
export const viewportIsPhone = () => query?.matches ?? false;
function subscribeToPhoneViewport(listener: () => void) {
  query?.addEventListener('change', listener);
  return () => query?.removeEventListener('change', listener);
}

export function usePhoneViewport() {
  return useSyncExternalStore(subscribeToPhoneViewport, viewportIsPhone, () => false);
}
