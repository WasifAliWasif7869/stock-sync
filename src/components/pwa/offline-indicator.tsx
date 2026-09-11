"use client";

import { WifiOff } from "lucide-react";
import { useOnlineStatus } from "@/hooks/use-online-status";

/**
 * A persistent, unmissable bar while the device is offline — in a business app
 * it matters that nobody believes a sale was saved when it was not.
 */
export function OfflineIndicator() {
  const online = useOnlineStatus();
  if (online) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="flex items-center justify-center gap-2 bg-warning/15 px-3 py-1.5 text-center text-xs font-medium text-warning"
    >
      <WifiOff className="size-3.5 shrink-0" />
      You are offline — changes cannot be saved until the connection returns.
    </div>
  );
}
