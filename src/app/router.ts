import { useSyncExternalStore } from 'react';

export const ROUTES = ['home', 'setup', 'calibrate', 'studio'] as const;
export type Route = (typeof ROUTES)[number];

/** Hash routes work on any static host, without server rewrites. */
export const hrefFor = (route: Route) => (route === 'home' ? '#/' : `#/${route}`);

export function parseRoute(hash: string): Route {
  const name = hash.replace(/^#\/?/, '');
  return ROUTES.find((route) => route === name) ?? 'home';
}

export function navigate(route: Route) {
  window.location.hash = hrefFor(route);
}

function subscribe(onChange: () => void) {
  window.addEventListener('hashchange', onChange);
  return () => window.removeEventListener('hashchange', onChange);
}

export const useRoute = () => useSyncExternalStore(subscribe, () => parseRoute(location.hash));
