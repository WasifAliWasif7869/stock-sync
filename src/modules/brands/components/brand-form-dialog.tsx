"use client";

import { useEffect } from "react";
import { Controller, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation } from "@tanstack/react-query";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";
import { api } from "@/lib/api-client";
import {
  brandSchema,
  type BrandFormValues,
  type BrandInput,
} from "@/modules/brands/schemas";
import type { BrandDto } from "@/modules/brands/api";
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

interface BrandFormDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  brand: BrandDto | null;
  onSaved: () => void;
}

export function BrandFormDialog({
  open,
  onOpenChange,
  brand,
  onSaved,
}: BrandFormDialogProps) {
  const form = useForm<BrandFormValues, unknown, BrandInput>({
    resolver: zodResolver(brandSchema),
    defaultValues: { name: "", slug: "", description: "", isActive: true },
  });

  useEffect(() => {
    form.reset(
      brand
        ? {
            name: brand.name,
            slug: brand.slug,
            description: brand.description ?? "",
            isActive: brand.isActive,
          }
        : { name: "", slug: "", description: "", isActive: true },
    );
  }, [brand, form]);

  const save = useMutation({
    mutationFn: (values: BrandInput) =>
      brand
        ? api.patch(`/api/brands/${brand.id}`, values)
        : api.post("/api/brands", values),
    onSuccess: () => {
      toast.success(brand ? "Brand updated" : "Brand created");
      onSaved();
      onOpenChange(false);
    },
    onError: (error) => toast.error(error.message),
  });

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{brand ? "Edit brand" : "New brand"}</DialogTitle>
          <DialogDescription>
            Brands appear in product filters and the public catalog.
          </DialogDescription>
        </DialogHeader>

        <form
          id="brand-form"
          className="flex flex-col gap-4"
          onSubmit={form.handleSubmit((values) => save.mutate(values))}
          noValidate
        >
          <Field>
            <FieldLabel htmlFor="brand-name">Name</FieldLabel>
            <Input id="brand-name" autoFocus {...form.register("name")} />
            <FieldError errors={[form.formState.errors.name]} />
          </Field>

          <Field>
            <FieldLabel htmlFor="brand-slug">Slug</FieldLabel>
            <Input
              id="brand-slug"
              placeholder="Generated from the name"
              {...form.register("slug")}
            />
            <FieldDescription>Used in public catalog URLs.</FieldDescription>
          </Field>

          <Field>
            <FieldLabel htmlFor="brand-description">Description</FieldLabel>
            <Textarea id="brand-description" rows={3} {...form.register("description")} />
          </Field>

          <Field orientation="horizontal">
            <Controller
              control={form.control}
              name="isActive"
              render={({ field }) => (
                <Switch
                  id="brand-active"
                  checked={field.value}
                  onCheckedChange={field.onChange}
                />
              )}
            />
            <FieldLabel htmlFor="brand-active" className="font-normal">
              Active
            </FieldLabel>
          </Field>
        </form>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button type="submit" form="brand-form" disabled={save.isPending}>
            {save.isPending ? <Loader2 className="size-4 animate-spin" /> : null}
            {brand ? "Save changes" : "Create brand"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
