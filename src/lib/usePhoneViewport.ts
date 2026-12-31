import { useSyncExternalStore } from 'react';

// Same phone-only breakpoint as the tab bar sizing in index.css.
const PHONE_VIEWPORT =
  '(width < 768px), (768px <= width < 1024px) and (height <= 480px) and (orientation: landscape) and (pointer: coarse)';
const viewportIsPhone = () => window.matchMedia(PHONE_VIEWPORT).matches;
function subscribeToPhoneViewport(listener: () => void) {
  const query = window.matchMedia(PHONE_VIEWPORT);
  query.addEventListener('change', listener);
  return () => query.removeEventListener('change', listener);
}

export function usePhoneViewport() {
  return useSyncExternalStore(subscribeToPhoneViewport, viewportIsPhone, () => false);
}
