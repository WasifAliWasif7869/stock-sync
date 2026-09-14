"use client";

import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useSyncExternalStore,
} from "react";
import { useSession } from "@/components/layout/session-context";
import { useBranches, type BranchDto } from "@/modules/branches/api";

const STORAGE_KEY = "stocksync:active-branch";

export const ALL_BRANCHES = "all";

interface BranchContextValue {
  branches: BranchDto[];
  /** The branch new documents are filed against, or `all` when viewing everything. */
  activeBranchId: string;
  /** Null while "all branches" is selected. */
  activeBranch: BranchDto | null;
  /** The branch the signed-in user belongs to, if any. */
  homeBranch: { id: string; name: string; code: string } | null;
  /** Only owners without a home branch may look across every branch. */
  canSeeAllBranches: boolean;
  setActiveBranchId: (id: string) => void;
  isLoading: boolean;
}

const BranchContext = createContext<BranchContextValue | null>(null);

const listeners = new Set<() => void>();

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
};

const readStored = () => {
  try {
    return window.localStorage.getItem(STORAGE_KEY);
  } catch {
    return null;
  }
};

const writeStored = (id: string) => {
  try {
    window.localStorage.setItem(STORAGE_KEY, id);
  } catch {
    // A blocked storage just means the choice resets next session.
  }
  listeners.forEach((listener) => listener());
};

export function BranchProvider({ children }: { children: React.ReactNode }) {
  const { user } = useSession();
  const query = useBranches();
  const branches = useMemo(() => query.data?.rows ?? [], [query.data]);

  const homeBranch = user.branch;
  const canSeeAllBranches = !homeBranch;

  const stored = useSyncExternalStore(subscribe, readStored, () => null);

  const activeBranchId = useMemo(() => {
    // A user tied to a branch always works in it — switching is an owner's
    // privilege, not something a branch employee can do from the toolbar.
    if (homeBranch) return homeBranch.id;
    if (stored && (stored === ALL_BRANCHES || branches.some((b) => b.id === stored))) {
      return stored;
    }
    return ALL_BRANCHES;
  }, [homeBranch, stored, branches]);

  const setActiveBranchId = useCallback(
    (id: string) => {
      if (homeBranch) return;
      writeStored(id);
    },
    [homeBranch],
  );

  const value = useMemo<BranchContextValue>(
    () => ({
      branches,
      activeBranchId,
      activeBranch: branches.find((b) => b.id === activeBranchId) ?? null,
      homeBranch,
      canSeeAllBranches,
      setActiveBranchId,
      isLoading: query.isLoading,
    }),
    [
      branches,
      activeBranchId,
      homeBranch,
      canSeeAllBranches,
      setActiveBranchId,
      query.isLoading,
    ],
  );

  return <BranchContext.Provider value={value}>{children}</BranchContext.Provider>;
}

export function useBranchContext(): BranchContextValue {
  const context = useContext(BranchContext);
  if (!context) {
    throw new Error("useBranchContext must be used inside a BranchProvider.");
  }
  return context;
}

/**
 * The branch id to send with a query, or undefined when every branch should be
 * included — which is exactly what the list APIs expect.
 */
export function useBranchFilter(): string | undefined {
  const { activeBranchId } = useBranchContext();
  return activeBranchId === ALL_BRANCHES ? undefined : activeBranchId;
}

/** The branch a new sale, purchase or adjustment should be filed against. */
export function useDefaultDocumentBranch(): string | undefined {
  const { activeBranchId, branches } = useBranchContext();
  if (activeBranchId !== ALL_BRANCHES) return activeBranchId;
  return branches.find((branch) => branch.isDefault)?.id;
}
