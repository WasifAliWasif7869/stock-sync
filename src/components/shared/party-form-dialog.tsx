"use client";

import { useEffect } from "react";
import { Controller, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation } from "@tanstack/react-query";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";
import { api } from "@/lib/api-client";
import {
  partySchema,
  type PartyFormValues,
  type PartyInput,
} from "@/modules/vendors/schemas";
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

export interface PartyRecord {
  id: string;
  name: string;
  company?: string | null;
  phone?: string | null;
  email?: string | null;
  address?: string | null;
  notes?: string | null;
  isActive: boolean;
  openingBalance?: string;
}

interface PartyFormDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  party: PartyRecord | null;
  endpoint: string;
  kind: "vendor" | "customer";
  onSaved: (id: string) => void;
}

const EMPTY: PartyFormValues = {
  name: "",
  company: "",
  phone: "",
  email: "",
  address: "",
  notes: "",
  isActive: true,
  openingBalance: "0",
};

export function PartyFormDialog({
  open,
  onOpenChange,
  party,
  endpoint,
  kind,
  onSaved,
}: PartyFormDialogProps) {
  const form = useForm<PartyFormValues, unknown, PartyInput>({
    resolver: zodResolver(partySchema),
    defaultValues: EMPTY,
  });

  useEffect(() => {
    form.reset(
      party
        ? {
            name: party.name,
            company: party.company ?? "",
            phone: party.phone ?? "",
            email: party.email ?? "",
            address: party.address ?? "",
            notes: party.notes ?? "",
            isActive: party.isActive,
            openingBalance: party.openingBalance ?? "0",
          }
        : EMPTY,
    );
  }, [party, form, open]);

  const save = useMutation({
    mutationFn: (values: PartyInput) =>
      party
        ? api.patch<{ id: string }>(`${endpoint}/${party.id}`, values)
        : api.post<{ id: string }>(endpoint, values),
    onSuccess: (result) => {
      toast.success(
        party ? "Saved" : `${kind === "vendor" ? "Vendor" : "Customer"} created`,
      );
      onSaved(result.id);
      onOpenChange(false);
    },
    onError: (error) => toast.error(error.message),
  });

  const label = kind === "vendor" ? "Vendor" : "Customer";

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>
            {party ? `Edit ${label.toLowerCase()}` : `New ${label.toLowerCase()}`}
          </DialogTitle>
          <DialogDescription>
            {kind === "vendor"
              ? "Vendors are who you buy stock from. Their balance is what you still owe."
              : "Customers are who you sell to. Their balance is what they still owe you."}
          </DialogDescription>
        </DialogHeader>

        <form
          id="party-form"
          className="grid gap-4"
          onSubmit={form.handleSubmit((values) => save.mutate(values))}
          noValidate
        >
          <div className="grid gap-4 sm:grid-cols-2">
            <Field>
              <FieldLabel htmlFor="party-name">Name</FieldLabel>
              <Input id="party-name" autoFocus {...form.register("name")} />
              <FieldError errors={[form.formState.errors.name]} />
            </Field>
            <Field>
              <FieldLabel htmlFor="party-company">Company</FieldLabel>
              <Input id="party-company" {...form.register("company")} />
            </Field>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <Field>
              <FieldLabel htmlFor="party-phone">Phone</FieldLabel>
              <Input id="party-phone" type="tel" {...form.register("phone")} />
            </Field>
            <Field>
              <FieldLabel htmlFor="party-email">Email</FieldLabel>
              <Input id="party-email" type="email" {...form.register("email")} />
              <FieldError errors={[form.formState.errors.email]} />
            </Field>
          </div>

          <Field>
            <FieldLabel htmlFor="party-address">Address</FieldLabel>
            <Textarea id="party-address" rows={2} {...form.register("address")} />
          </Field>

          <Field>
            <FieldLabel htmlFor="party-opening">Opening balance</FieldLabel>
            <Input
              id="party-opening"
              type="number"
              step="0.01"
              {...form.register("openingBalance")}
            />
            <FieldDescription>
              {kind === "vendor"
                ? "Amount already owed to this vendor before you started using StockSync."
                : "Amount this customer already owed before you started using StockSync."}
            </FieldDescription>
            <FieldError errors={[form.formState.errors.openingBalance]} />
          </Field>

          <Field>
            <FieldLabel htmlFor="party-notes">Notes</FieldLabel>
            <Textarea id="party-notes" rows={2} {...form.register("notes")} />
          </Field>

          <Field orientation="horizontal">
            <Controller
              control={form.control}
              name="isActive"
              render={({ field }) => (
                <Switch
                  id="party-active"
                  checked={field.value}
                  onCheckedChange={field.onChange}
                />
              )}
            />
            <FieldLabel htmlFor="party-active" className="font-normal">
              Active
            </FieldLabel>
          </Field>
        </form>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button type="submit" form="party-form" disabled={save.isPending}>
            {save.isPending ? <Loader2 className="size-4 animate-spin" /> : null}
            {party ? "Save changes" : `Create ${label.toLowerCase()}`}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
