"use client";

import { Building2, Check, ChevronsUpDown, Lock } from "lucide-react";
import { cn } from "@/lib/utils";
import { ALL_BRANCHES, useBranchContext } from "@/components/layout/branch-context";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";

export function BranchSwitcher({ className }: { className?: string }) {
  const {
    branches,
    activeBranchId,
    activeBranch,
    homeBranch,
    canSeeAllBranches,
    setActiveBranchId,
    isLoading,
  } = useBranchContext();

  if (isLoading || branches.length === 0) return null;

  const label =
    activeBranchId === ALL_BRANCHES ? "All branches" : (activeBranch?.name ?? "Branch");

  if (!canSeeAllBranches) {
    return (
      <Tooltip>
        <TooltipTrigger asChild>
          <span
            className={cn(
              "flex h-8 items-center gap-1.5 rounded-md border bg-muted/40 px-2.5 text-xs font-medium text-muted-foreground",
              className,
            )}
          >
            <Building2 className="size-3.5" />
            <span className="max-w-32 truncate">{homeBranch?.name}</span>
            <Lock className="size-3 opacity-60" />
          </span>
        </TooltipTrigger>
        <TooltipContent>
          Your account is assigned to this branch. Sales and stock are recorded here.
        </TooltipContent>
      </Tooltip>
    );
  }

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          variant="outline"
          size="sm"
          className={cn("h-8 gap-1.5 px-2.5 text-xs", className)}
        >
          <Building2 className="size-3.5" />
          <span className="max-w-32 truncate">{label}</span>
          <ChevronsUpDown className="size-3 opacity-60" />
        </Button>
      </DropdownMenuTrigger>

      <DropdownMenuContent align="end" className="w-56">
        <DropdownMenuLabel className="text-xs">Working branch</DropdownMenuLabel>
        <DropdownMenuSeparator />

        <DropdownMenuItem onSelect={() => setActiveBranchId(ALL_BRANCHES)}>
          <Check
            className={cn(
              "size-4",
              activeBranchId === ALL_BRANCHES ? "opacity-100" : "opacity-0",
            )}
          />
          All branches
        </DropdownMenuItem>

        {branches.map((branch) => (
          <DropdownMenuItem
            key={branch.id}
            disabled={!branch.isActive}
            onSelect={() => setActiveBranchId(branch.id)}
          >
            <Check
              className={cn(
                "size-4",
                activeBranchId === branch.id ? "opacity-100" : "opacity-0",
              )}
            />
            <span className="min-w-0 flex-1 truncate">{branch.name}</span>
            <span className="font-mono text-[10px] text-muted-foreground">
              {branch.code}
            </span>
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
