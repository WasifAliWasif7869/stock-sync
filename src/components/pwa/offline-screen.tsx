"use client";

import { CloudOff, RotateCcw } from "lucide-react";
import { useOnlineStatus } from "@/hooks/use-online-status";
import { Button } from "@/components/ui/button";

export function OfflineScreen() {
  const online = useOnlineStatus();

  return (
    <div className="flex min-h-svh flex-col items-center justify-center gap-4 px-6 text-center">
      <div className="flex size-12 items-center justify-center rounded-md border bg-muted/40">
        <CloudOff className="size-6 text-muted-foreground" />
      </div>
      <div className="space-y-1">
        <h1 className="text-2xl font-semibold tracking-tight">No connection</h1>
        <p className="max-w-sm text-muted-foreground">
          StockSync needs a connection to read and record your data. Nothing has been lost
          — reconnect and carry on where you left off.
        </p>
      </div>
      <Button onClick={() => window.location.reload()} disabled={!online}>
        <RotateCcw className="size-4" />
        {online ? "Reload" : "Waiting for a connection…"}
      </Button>
    </div>
  );
}
