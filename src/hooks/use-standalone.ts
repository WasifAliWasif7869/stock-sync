"use client";

import { useSyncExternalStore } from "react";

const QUERY = "(display-mode: standalone)";

function subscribe(onChange: () => void) {
  const mql = window.matchMedia(QUERY);
  mql.addEventListener("change", onChange);
  return () => mql.removeEventListener("change", onChange);
}

/** True when the app is running as an installed PWA rather than in a browser tab. */
export function useStandalone(): boolean {
  return useSyncExternalStore(
    subscribe,
    () =>
      window.matchMedia(QUERY).matches ||
      // iOS Safari predates display-mode and exposes its own flag.
      (window.navigator as Navigator & { standalone?: boolean }).standalone === true,
    () => false,
  );
}
