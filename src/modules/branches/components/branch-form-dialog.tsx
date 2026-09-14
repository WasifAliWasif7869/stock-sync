"use client";

import { useEffect } from "react";
import { Controller, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation } from "@tanstack/react-query";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";
import { api } from "@/lib/api-client";
import {
  branchSchema,
  type BranchFormValues,
  type BranchInput,
} from "@/modules/branches/schemas";
import type { BranchDto } from "@/modules/branches/api";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Field, FieldDescription, FieldError, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";

interface BranchFormDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  branch: BranchDto | null;
  onSaved: () => void;
}

const EMPTY: BranchFormValues = {
  name: "",
  code: "",
  address: "",
  phone: "",
  email: "",
  isActive: true,
};

export function BranchFormDialog({
  open,
  onOpenChange,
  branch,
  onSaved,
}: BranchFormDialogProps) {
  const form = useForm<BranchFormValues, unknown, BranchInput>({
    resolver: zodResolver(branchSchema),
    defaultValues: EMPTY,
  });

  useEffect(() => {
    form.reset(
      branch
        ? {
            name: branch.name,
            code: branch.code,
            address: branch.address ?? "",
            phone: branch.phone ?? "",
            email: branch.email ?? "",
            isActive: branch.isActive,
          }
        : EMPTY,
    );
  }, [branch, form]);

  const save = useMutation({
    mutationFn: (values: BranchInput) =>
      branch
        ? api.patch(`/api/branches/${branch.id}`, values)
        : api.post("/api/branches", values),
    onSuccess: () => {
      toast.success(branch ? "Branch updated" : "Branch created");
      onSaved();
      onOpenChange(false);
    },
    onError: (error) => toast.error(error.message),
  });

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{branch ? "Edit branch" : "New branch"}</DialogTitle>
          <DialogDescription>
            Branches are the locations your business trades from.
          </DialogDescription>
        </DialogHeader>

        <form
          id="branch-form"
          className="flex flex-col gap-4"
          onSubmit={form.handleSubmit((values) => save.mutate(values))}
          noValidate
        >
          <Field>
            <FieldLabel htmlFor="branch-name">Name</FieldLabel>
            <Input id="branch-name" autoFocus {...form.register("name")} />
            <FieldError errors={[form.formState.errors.name]} />
          </Field>

          <Field>
            <FieldLabel htmlFor="branch-code">Code</FieldLabel>
            <Input
              id="branch-code"
              placeholder="Generated from the name"
              {...form.register("code")}
            />
            <FieldDescription>A short label such as HO or LHR-2.</FieldDescription>
            <FieldError errors={[form.formState.errors.code]} />
          </Field>

          <Field>
            <FieldLabel htmlFor="branch-address">Address</FieldLabel>
            <Textarea id="branch-address" rows={2} {...form.register("address")} />
          </Field>

          <div className="grid gap-4 sm:grid-cols-2">
            <Field>
              <FieldLabel htmlFor="branch-phone">Phone</FieldLabel>
              <Input id="branch-phone" inputMode="tel" {...form.register("phone")} />
            </Field>
            <Field>
              <FieldLabel htmlFor="branch-email">Email</FieldLabel>
              <Input id="branch-email" inputMode="email" {...form.register("email")} />
              <FieldError errors={[form.formState.errors.email]} />
            </Field>
          </div>

          {branch?.isDefault ? (
            <FieldDescription>
              This is the head branch. It can be renamed, but not deactivated or deleted.
            </FieldDescription>
          ) : (
            <Field orientation="horizontal">
              <Controller
                control={form.control}
                name="isActive"
                render={({ field }) => (
                  <Switch
                    id="branch-active"
                    checked={field.value}
                    onCheckedChange={field.onChange}
                  />
                )}
              />
              <FieldLabel htmlFor="branch-active" className="font-normal">
                Active
              </FieldLabel>
            </Field>
          )}
        </form>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button type="submit" form="branch-form" disabled={save.isPending}>
            {save.isPending ? <Loader2 className="size-4 animate-spin" /> : null}
            {branch ? "Save changes" : "Create branch"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
