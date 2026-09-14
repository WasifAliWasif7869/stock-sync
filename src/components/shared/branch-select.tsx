"use client";

import { Lock } from "lucide-react";
import { useBranchContext } from "@/components/layout/branch-context";
import { Field, FieldDescription, FieldLabel } from "@/components/ui/field";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

interface BranchSelectProps {
  value: string | null;
  onChange: (branchId: string) => void;
  label?: string;
  description?: string;
  id?: string;
}

export function BranchSelect({
  value,
  onChange,
  label = "Branch",
  description,
  id = "branch",
}: BranchSelectProps) {
  const { branches, homeBranch, isLoading } = useBranchContext();
  const selectable = branches.filter((branch) => branch.isActive);

  if (isLoading || selectable.length === 0) return null;

  // Someone assigned to a branch records against it and nothing else.
  if (homeBranch) {
    return (
      <Field>
        <FieldLabel htmlFor={id}>{label}</FieldLabel>
        <div
          id={id}
          className="flex h-9 items-center gap-2 rounded-md border bg-muted/40 px-3 text-sm"
        >
          <span className="min-w-0 flex-1 truncate">{homeBranch.name}</span>
          <Lock className="size-3.5 shrink-0 text-muted-foreground" />
        </div>
        <FieldDescription>
          Your account is assigned to this branch, so stock moves here.
        </FieldDescription>
      </Field>
    );
  }

  return (
    <Field>
      <FieldLabel htmlFor={id}>{label}</FieldLabel>
      <Select value={value ?? undefined} onValueChange={onChange}>
        <SelectTrigger id={id}>
          <SelectValue placeholder="Choose a branch" />
        </SelectTrigger>
        <SelectContent>
          {selectable.map((branch) => (
            <SelectItem key={branch.id} value={branch.id}>
              {branch.name}
              <span className="ml-2 font-mono text-[10px] text-muted-foreground">
                {branch.code}
              </span>
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
      {description ? <FieldDescription>{description}</FieldDescription> : null}
    </Field>
  );
}
