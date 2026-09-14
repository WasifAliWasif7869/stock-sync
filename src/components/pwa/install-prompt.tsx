"use client";

import { useEffect, useState } from "react";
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

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

const DISMISSED_KEY = "stocksync:install-dismissed";

const readDismissed = () => {
  if (typeof window === "undefined") return true;
  try {
    return window.localStorage.getItem(DISMISSED_KEY) === "1";
  } catch {
    // Private browsing can make storage throw; treat that as "not dismissed".
    return false;
  }
};

const detectIos = () => {
  if (typeof window === "undefined") return false;
  const ua = window.navigator.userAgent;
  // Every iOS browser is Safari underneath, but only Safari can install.
  return /iphone|ipad|ipod/i.test(ua) && !/crios|fxios/i.test(ua);
};

/**
 * Chromium fires `beforeinstallprompt` and we can install directly. iOS has no
 * such event, so there we show the manual Add to Home Screen steps instead.
 */
export function InstallPrompt({ className }: { className?: string }) {
  const { name: brandName } = useBranding();
  const standalone = useStandalone();
  const isMobile = useIsMobile();
  const [deferred, setDeferred] = useState<BeforeInstallPromptEvent | null>(null);
  const [dismissed, setDismissed] = useState(readDismissed);
  const [iosHelpOpen, setIosHelpOpen] = useState(false);
  const isIos = detectIos();

  useEffect(() => {
    const onPrompt = (event: Event) => {
      event.preventDefault();
      setDeferred(event as BeforeInstallPromptEvent);
    };
    const onInstalled = () => setDeferred(null);

    window.addEventListener("beforeinstallprompt", onPrompt);
    window.addEventListener("appinstalled", onInstalled);
    return () => {
      window.removeEventListener("beforeinstallprompt", onPrompt);
      window.removeEventListener("appinstalled", onInstalled);
    };
  }, []);

  const dismiss = () => {
    setDismissed(true);
    try {
      window.localStorage.setItem(DISMISSED_KEY, "1");
    } catch {
      // Nothing to do — the prompt simply reappears next session.
    }
  };

  const install = async () => {
    if (!deferred) return;
    await deferred.prompt();
    await deferred.userChoice;
    setDeferred(null);
  };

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
          <p className="truncate text-xs font-medium">Install {brandName}</p>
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
