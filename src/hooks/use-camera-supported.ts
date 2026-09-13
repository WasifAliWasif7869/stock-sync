"use client";

import { useSyncExternalStore } from "react";

function subscribe() {
  return () => undefined;
}

/** True when this browser can open a live camera stream (needs HTTPS). */
export function useCameraSupported(): boolean {
  return useSyncExternalStore(
    subscribe,
    () => Boolean(navigator.mediaDevices?.getUserMedia),
    () => false,
  );
}
