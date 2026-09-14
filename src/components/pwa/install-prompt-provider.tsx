"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";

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

interface InstallPromptContextValue {
  deferred: BeforeInstallPromptEvent | null;
  isIos: boolean;
  dismissed: boolean;
  dismiss: () => void;
  install: () => Promise<void>;
}

const InstallPromptContext = createContext<InstallPromptContextValue | null>(null);

export function InstallPromptProvider({ children }: { children: React.ReactNode }) {
  const [deferred, setDeferred] = useState<BeforeInstallPromptEvent | null>(null);
  const [dismissed, setDismissed] = useState(readDismissed);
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

  const dismiss = useCallback(() => {
    setDismissed(true);
    try {
      window.localStorage.setItem(DISMISSED_KEY, "1");
    } catch {
      // Nothing to do — the prompt simply reappears next session.
    }
  }, []);

  const install = useCallback(async () => {
    if (!deferred) return;
    await deferred.prompt();
    await deferred.userChoice;
    setDeferred(null);
  }, [deferred]);

  const value = useMemo<InstallPromptContextValue>(
    () => ({ deferred, isIos, dismissed, dismiss, install }),
    [deferred, isIos, dismissed, dismiss, install],
  );

  return (
    <InstallPromptContext.Provider value={value}>
      {children}
    </InstallPromptContext.Provider>
  );
}

export function useInstallPrompt(): InstallPromptContextValue {
  const context = useContext(InstallPromptContext);
  if (!context) {
    throw new Error("useInstallPrompt must be used inside an InstallPromptProvider.");
  }
  return context;
}
