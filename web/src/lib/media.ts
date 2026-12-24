import { useSyncExternalStore } from 'react';

/** Ab dieser Breite steht die Navigation links; gleicher Wert in base.css. */
const WIDE = '(min-width: 1000px)';

function subscribe(notify: () => void) {
  const query = window.matchMedia(WIDE);
  query.addEventListener('change', notify);
  return () => query.removeEventListener('change', notify);
}

export function useWideScreen(): boolean {
  return useSyncExternalStore(subscribe, () => window.matchMedia(WIDE).matches);
}
