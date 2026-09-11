"use client";

import { useEffect } from "react";
import { useForm, Controller } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation } from "@tanstack/react-query";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";
import { api } from "@/lib/api-client";
import {
  categorySchema,
  type CategoryFormValues,
  type CategoryInput,
} from "@/modules/categories/schemas";
import type { CategoryNode } from "@/modules/categories/api";
import { CategoryCombobox } from "@/modules/categories/components/category-combobox";
import { ImageUploader, type UploadedImage } from "@/components/shared/image-uploader";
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
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";

interface CategoryFormDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  mode: "create" | "edit";
  parentId: string | null;
  category: CategoryNode | null;
  onSaved: () => void;
}

export function CategoryFormDialog({
  open,
  onOpenChange,
  mode,
  parentId,
  category,
  onSaved,
}: CategoryFormDialogProps) {
  const form = useForm<CategoryFormValues, unknown, CategoryInput>({
    resolver: zodResolver(categorySchema),
    defaultValues: {
      name: "",
      slug: "",
      description: "",
      parentId,
      imageKey: null,
      sortOrder: 0,
      isActive: true,
    },
  });

  useEffect(() => {
    if (mode === "edit" && category) {
      form.reset({
        name: category.name,
        slug: category.slug,
        description: category.description ?? "",
        parentId: category.parentId,
        imageKey: null,
        sortOrder: category.sortOrder,
        isActive: category.isActive,
      });
    } else {
      form.reset({
        name: "",
        slug: "",
        description: "",
        parentId,
        imageKey: null,
        sortOrder: 0,
        isActive: true,
      });
    }
  }, [mode, category, parentId, form]);

  const save = useMutation({
    mutationFn: (values: CategoryInput) =>
      mode === "edit" && category
        ? api.patch(`/api/categories/${category.id}`, values)
        : api.post("/api/categories", values),
    onSuccess: () => {
      toast.success(mode === "edit" ? "Category updated" : "Category created");
      onSaved();
      onOpenChange(false);
    },
    onError: (error) => toast.error(error.message),
  });

  const imageValue: UploadedImage[] = [];

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{mode === "edit" ? "Edit category" : "New category"}</DialogTitle>
          <DialogDescription>
            Categories nest without limit. Products are assigned to a single node.
          </DialogDescription>
        </DialogHeader>

        <form
          id="category-form"
          className="flex flex-col gap-4"
          onSubmit={form.handleSubmit((values) => save.mutate(values))}
          noValidate
        >
          <Field>
            <FieldLabel htmlFor="category-name">Name</FieldLabel>
            <Input id="category-name" autoFocus {...form.register("name")} />
            <FieldError errors={[form.formState.errors.name]} />
          </Field>

          <Field>
            <FieldLabel htmlFor="category-parent">Parent category</FieldLabel>
            <Controller
              control={form.control}
              name="parentId"
              render={({ field }) => (
                <CategoryCombobox
                  id="category-parent"
                  value={field.value ?? null}
                  onChange={field.onChange}
                  placeholder="Top level"
                  excludeSubtreeOf={mode === "edit" ? category?.id : undefined}
                />
              )}
            />
            <FieldDescription>
              Leave empty to create a top-level category.
            </FieldDescription>
          </Field>

          <Field>
            <FieldLabel htmlFor="category-slug">Slug</FieldLabel>
            <Input
              id="category-slug"
              placeholder="Generated from the name"
              {...form.register("slug")}
            />
            <FieldDescription>Used in public catalog URLs.</FieldDescription>
          </Field>

          <Field>
            <FieldLabel htmlFor="category-description">Description</FieldLabel>
            <Textarea
              id="category-description"
              rows={3}
              {...form.register("description")}
            />
          </Field>

          <Field>
            <FieldLabel>Image</FieldLabel>
            <Controller
              control={form.control}
              name="imageKey"
              render={({ field }) => (
                <ImageUploader
                  folder="categories"
                  single
                  value={
                    field.value
                      ? [
                          {
                            key: field.value,
                            url: `/api/files/${field.value}`,
                            sortOrder: 0,
                            isPrimary: true,
                          },
                        ]
                      : imageValue
                  }
                  onChange={(images) => field.onChange(images[0]?.key ?? null)}
                />
              )}
            />
          </Field>

          <Field orientation="horizontal">
            <Controller
              control={form.control}
              name="isActive"
              render={({ field }) => (
                <Switch
                  id="category-active"
                  checked={field.value}
                  onCheckedChange={field.onChange}
                />
              )}
            />
            <FieldLabel htmlFor="category-active" className="font-normal">
              Active — visible when assigning products and in the public catalog
            </FieldLabel>
          </Field>
        </form>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button type="submit" form="category-form" disabled={save.isPending}>
            {save.isPending ? <Loader2 className="size-4 animate-spin" /> : null}
            {mode === "edit" ? "Save changes" : "Create category"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
