"use client";

import { useState } from "react";
import { Download, Share, SquarePlus, X } from "lucide-react";
import { useIsMobile } from "@/hooks/use-mobile";
import { useStandalone } from "@/hooks/use-standalone";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { useBranding } from "@/components/layout/session-context";
import { useInstallPrompt } from "@/components/pwa/install-prompt-provider";

/**
 * Chromium fires `beforeinstallprompt` and we can install directly. iOS has no
 * such event, so there we show the manual Add to Home Screen steps instead.
 */
export function InstallPrompt({ className }: { className?: string }) {
  const { name: brandName } = useBranding();
  const standalone = useStandalone();
  const isMobile = useIsMobile();
  const { deferred, isIos, dismissed, dismiss, install } = useInstallPrompt();
  const [iosHelpOpen, setIosHelpOpen] = useState(false);

  const canOffer = Boolean(deferred) || (isIos && isMobile);
  if (standalone || dismissed || !canOffer) return null;

  return (
    <>
      <div
        className={
          className ??
          "flex items-center gap-2 rounded-md border bg-sidebar-accent/40 p-2"
        }
      >
        <Download className="size-4 shrink-0 text-muted-foreground" />
        <div className="min-w-0 flex-1">
          <p className="line-clamp-2 text-xs font-medium">Install {brandName}</p>
          <p className="truncate text-[11px] text-muted-foreground">
            Full screen, works faster
          </p>
        </div>
        <Button
          size="sm"
          className="h-7 shrink-0 px-2 text-xs"
          onClick={() => (deferred ? install() : setIosHelpOpen(true))}
        >
          Install
        </Button>
        <Button
          variant="ghost"
          size="icon"
          className="size-6 shrink-0 text-muted-foreground"
          onClick={dismiss}
        >
          <X className="size-3.5" />
          <span className="sr-only">Dismiss install prompt</span>
        </Button>
      </div>

      <Dialog open={iosHelpOpen} onOpenChange={setIosHelpOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Add {brandName} to your home screen</DialogTitle>
            <DialogDescription>
              Safari installs web apps from the share menu.
            </DialogDescription>
          </DialogHeader>
          <ol className="space-y-3 text-sm">
            <li className="flex items-start gap-2.5">
              <span className="mt-0.5 flex size-6 shrink-0 items-center justify-center rounded border">
                <Share className="size-3.5" />
              </span>
              <span>
                Tap the <strong>Share</strong> button in Safari&apos;s toolbar.
              </span>
            </li>
            <li className="flex items-start gap-2.5">
              <span className="mt-0.5 flex size-6 shrink-0 items-center justify-center rounded border">
                <SquarePlus className="size-3.5" />
              </span>
              <span>
                Choose <strong>Add to Home Screen</strong>, then tap <strong>Add</strong>.
              </span>
            </li>
          </ol>
        </DialogContent>
      </Dialog>
    </>
  );
}
