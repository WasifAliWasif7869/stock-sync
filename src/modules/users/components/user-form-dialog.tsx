"use client";

import { useEffect } from "react";
import { Controller, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation } from "@tanstack/react-query";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";
import { api } from "@/lib/api-client";
import {
  userFormSchema,
  type UserFormInput,
  type UserFormValuesInput,
} from "@/modules/users/schemas";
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
import { useBranches } from "@/modules/branches/api";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";

export interface UserRecord {
  id: string;
  name: string;
  email: string;
  phone: string | null;
  isActive: boolean;
  lastLoginAt: string | null;
  createdAt: string;
  role: { id: string; name: string; label: string };
  branch: { id: string; name: string; code: string } | null;
  activeSessions: number;
}

const NO_BRANCH = "__none__";

interface UserFormDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  user: UserRecord | null;
  roles: { id: string; label: string; description: string | null }[];
  onSaved: () => void;
}

export function UserFormDialog({
  open,
  onOpenChange,
  user,
  roles,
  onSaved,
}: UserFormDialogProps) {
  const branches = useBranches().data?.rows ?? [];

  const form = useForm<UserFormValuesInput, unknown, UserFormInput>({
    resolver: zodResolver(userFormSchema),
    defaultValues: {
      name: "",
      email: "",
      phone: "",
      password: "",
      roleId: roles[0]?.id ?? "",
      branchId: "",
      isActive: true,
    },
  });

  useEffect(() => {
    if (!open) return;
    form.reset(
      user
        ? {
            name: user.name,
            email: user.email,
            phone: user.phone ?? "",
            password: "",
            roleId: user.role.id,
            branchId: user.branch?.id ?? "",
            isActive: user.isActive,
          }
        : {
            name: "",
            email: "",
            phone: "",
            password: "",
            roleId: roles[0]?.id ?? "",
            branchId: "",
            isActive: true,
          },
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, user, roles]);

  const save = useMutation({
    mutationFn: (values: UserFormInput) => {
      if (!user) return api.post("/api/users", values);
      const { password, ...rest } = values;
      return api.patch(`/api/users/${user.id}`, password ? values : rest);
    },
    onSuccess: () => {
      toast.success(user ? "User updated" : "User created");
      onSaved();
      onOpenChange(false);
    },
    onError: (error) => toast.error(error.message),
  });

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{user ? "Edit user" : "New user"}</DialogTitle>
          <DialogDescription>
            {user
              ? "Changing the password or role signs the user out of every device."
              : "The new user can sign in immediately with the password you set here."}
          </DialogDescription>
        </DialogHeader>

        <form
          id="user-form"
          className="grid gap-4"
          onSubmit={form.handleSubmit((values) => {
            // A new account must be given a password; an edit may leave it blank.
            if (!user && (values.password ?? "").length < 8) {
              form.setError("password", {
                message: "Use at least 8 characters.",
              });
              return;
            }
            save.mutate(values);
          })}
          noValidate
        >
          <Field>
            <FieldLabel htmlFor="user-name">Name</FieldLabel>
            <Input id="user-name" autoFocus {...form.register("name")} />
            <FieldError errors={[form.formState.errors.name]} />
          </Field>

          <Field>
            <FieldLabel htmlFor="user-email">Email</FieldLabel>
            <Input id="user-email" type="email" {...form.register("email")} />
            <FieldError errors={[form.formState.errors.email]} />
          </Field>

          <Field>
            <FieldLabel htmlFor="user-phone">Phone</FieldLabel>
            <Input id="user-phone" type="tel" {...form.register("phone")} />
          </Field>

          <Field>
            <FieldLabel htmlFor="user-password">
              {user ? "New password" : "Password"}
            </FieldLabel>
            <Input
              id="user-password"
              type="password"
              autoComplete="new-password"
              {...form.register("password")}
            />
            {user ? (
              <FieldDescription>
                Leave blank to keep the current password.
              </FieldDescription>
            ) : null}
            <FieldError errors={[form.formState.errors.password]} />
          </Field>

          <Field>
            <FieldLabel htmlFor="user-role">Role</FieldLabel>
            <Controller
              control={form.control}
              name="roleId"
              render={({ field }) => (
                <Select value={field.value} onValueChange={field.onChange}>
                  <SelectTrigger id="user-role">
                    <SelectValue placeholder="Choose a role" />
                  </SelectTrigger>
                  <SelectContent>
                    {roles.map((role) => (
                      <SelectItem key={role.id} value={role.id}>
                        {role.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}
            />
            <FieldError errors={[form.formState.errors.roleId]} />
          </Field>

          <Field>
            <FieldLabel htmlFor="user-branch">Branch</FieldLabel>
            <Controller
              control={form.control}
              name="branchId"
              render={({ field }) => (
                <Select
                  value={field.value || NO_BRANCH}
                  onValueChange={(value) =>
                    field.onChange(value === NO_BRANCH ? "" : value)
                  }
                >
                  <SelectTrigger id="user-branch">
                    <SelectValue placeholder="All branches" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value={NO_BRANCH}>All branches (no home)</SelectItem>
                    {branches.map((branch) => (
                      <SelectItem key={branch.id} value={branch.id}>
                        {branch.name}
                        <span className="ml-2 font-mono text-[10px] text-muted-foreground">
                          {branch.code}
                        </span>
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}
            />
            <FieldDescription>
              Assigning a branch locks this account to it — sales and stock are recorded
              there. Leave unset for owners who work across every branch.
            </FieldDescription>
          </Field>

          <Field orientation="horizontal">
            <Controller
              control={form.control}
              name="isActive"
              render={({ field }) => (
                <Switch
                  id="user-active"
                  checked={field.value}
                  onCheckedChange={field.onChange}
                />
              )}
            />
            <FieldLabel htmlFor="user-active" className="font-normal">
              Account is active
            </FieldLabel>
          </Field>
        </form>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button type="submit" form="user-form" disabled={save.isPending}>
            {save.isPending ? <Loader2 className="size-4 animate-spin" /> : null}
            {user ? "Save changes" : "Create user"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
