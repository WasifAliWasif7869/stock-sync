"use client";

import { createContext, useContext, useMemo } from "react";
import type { SessionUser } from "@/lib/auth/session";
import type { PermissionKey } from "@/lib/permissions";

export interface Branding {
  name: string;
  logoUrl: string | null;
}

interface SessionContextValue {
  user: SessionUser;
  can: (permission: PermissionKey) => boolean;
  canAny: (permissions: PermissionKey[]) => boolean;
  currencySymbol: string;
  branding: Branding;
}

const SessionContext = createContext<SessionContextValue | null>(null);

export function SessionProvider({
  user,
  currencySymbol,
  branding,
  children,
}: {
  user: SessionUser;
  currencySymbol: string;
  branding: Branding;
  children: React.ReactNode;
}) {
  const value = useMemo<SessionContextValue>(() => {
    const granted = new Set<string>(user.permissions);
    return {
      user,
      currencySymbol,
      branding,
      can: (permission) => granted.has(permission),
      canAny: (permissions) => permissions.some((p) => granted.has(p)),
    };
  }, [user, currencySymbol, branding]);

  return <SessionContext.Provider value={value}>{children}</SessionContext.Provider>;
}

export function useSession(): SessionContextValue {
  const context = useContext(SessionContext);
  if (!context) {
    throw new Error("useSession must be used inside a SessionProvider.");
  }
  return context;
}

/** Convenience hook for the common "can the user do X" check. */
export function useCan(permission: PermissionKey): boolean {
  return useSession().can(permission);
}

export function useCurrency(): string {
  return useSession().currencySymbol;
}

export function useBranding(): Branding {
  return useSession().branding;
}
