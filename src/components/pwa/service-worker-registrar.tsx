"use client";

import { useEffect } from "react";

const ENABLED =
  process.env.NODE_ENV === "production" || process.env.NEXT_PUBLIC_ENABLE_SW === "true";

/**
 * Registers the service worker in production, or when explicitly enabled for
 * local testing.
 *
 * `localhost` is a single origin shared by dev and production builds, so a
 * worker installed while testing a production build keeps controlling the origin
 * afterwards and can serve build assets that no longer exist. When the worker is
 * disabled we therefore both unregister it *and* drop its caches, so a dev
 * session always heals itself on the next load.
 */
export function ServiceWorkerRegistrar() {
  useEffect(() => {
    if (!("serviceWorker" in navigator)) return;

    if (!ENABLED) {
      void (async () => {
        const registrations = await navigator.serviceWorker.getRegistrations();
        await Promise.all(registrations.map((r) => r.unregister()));

        if ("caches" in window) {
          const names = await caches.keys();
          await Promise.all(
            names.filter((n) => n.startsWith("stocksync-")).map((n) => caches.delete(n)),
          );
        }

        // A page already served by the old worker keeps its assets until it is
        // reloaded; do that once so development never shows a broken shell.
        if (registrations.length > 0 && navigator.serviceWorker.controller) {
          window.location.reload();
        }
      })();
      return;
    }

    // Remember whether a worker was already in charge: only an *upgrade* should
    // reload the page, never the very first install.
    const hadController = Boolean(navigator.serviceWorker.controller);

    const onControllerChange = () => {
      if (hadController) window.location.reload();
    };
    navigator.serviceWorker.addEventListener("controllerchange", onControllerChange);

    navigator.serviceWorker
      .register("/sw.js", { scope: "/", updateViaCache: "none" })
      .then((registration) => {
        // Pick up a new build without waiting for every tab to close.
        registration.addEventListener("updatefound", () => {
          registration.installing?.addEventListener("statechange", (event) => {
            const worker = event.target as ServiceWorker;
            if (worker.state === "installed" && navigator.serviceWorker.controller) {
              worker.postMessage("SKIP_WAITING");
            }
          });
        });
      })
      .catch((error) => {
        console.error("[pwa] service worker registration failed", error);
      });

    return () =>
      navigator.serviceWorker.removeEventListener("controllerchange", onControllerChange);
  }, []);

  return null;
}
