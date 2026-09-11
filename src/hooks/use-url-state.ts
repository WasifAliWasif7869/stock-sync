"use client";

import { useCallback, useMemo, useTransition } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";

export type UrlValue = string | number | boolean | null | undefined;

/**
 * Reads and writes a set of query parameters so table state survives refreshes
 * and can be shared as a link. Empty values are removed from the URL entirely.
 */
export function useUrlState<T extends Record<string, UrlValue>>(defaults: T) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [isPending, startTransition] = useTransition();

  const state = useMemo(() => {
    const result = { ...defaults } as Record<string, UrlValue>;
    for (const key of Object.keys(defaults)) {
      const raw = searchParams.get(key);
      if (raw === null) continue;
      const fallback = defaults[key];
      if (typeof fallback === "number") {
        const parsed = Number(raw);
        result[key] = Number.isFinite(parsed) ? parsed : fallback;
      } else if (typeof fallback === "boolean") {
        result[key] = raw === "true";
      } else {
        result[key] = raw;
      }
    }
    return result as T;
  }, [searchParams, defaults]);

  const setState = useCallback(
    (patch: Partial<T>, options: { replace?: boolean; resetPage?: boolean } = {}) => {
      const params = new URLSearchParams(searchParams.toString());

      for (const [key, value] of Object.entries(patch)) {
        const fallback = defaults[key as keyof T];
        if (value === null || value === undefined || value === "" || value === fallback) {
          params.delete(key);
        } else {
          params.set(key, String(value));
        }
      }

      if (options.resetPage !== false && !("page" in patch) && "page" in defaults) {
        params.delete("page");
      }

      const query = params.toString();
      const url = query ? `${pathname}?${query}` : pathname;

      startTransition(() => {
        if (options.replace) router.replace(url, { scroll: false });
        else router.push(url, { scroll: false });
      });
    },
    [defaults, pathname, router, searchParams],
  );

  const reset = useCallback(() => {
    startTransition(() => router.replace(pathname, { scroll: false }));
  }, [pathname, router]);

  return { state, setState, reset, isPending, searchParams };
}
