"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation } from "@tanstack/react-query";
import { KeyRound, Loader2, Save } from "lucide-react";
import { toast } from "sonner";
import { api } from "@/lib/api-client";
import { initials } from "@/lib/format";
import { useSession } from "@/components/layout/session-context";
import {
  changePasswordSchema,
  profileSchema,
  type ChangePasswordInput,
  type ProfileInput,
} from "@/modules/auth/schemas";
import { PageHeader } from "@/components/shared/page-header";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Field, FieldDescription, FieldError, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";

export function AccountView() {
  const router = useRouter();
  const { user } = useSession();

  const profileForm = useForm<ProfileInput>({
    resolver: zodResolver(profileSchema),
    defaultValues: { name: user.name, phone: "" },
  });

  useEffect(() => {
    profileForm.reset({ name: user.name, phone: "" });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user.name]);

  const passwordForm = useForm<ChangePasswordInput>({
    resolver: zodResolver(changePasswordSchema),
    defaultValues: { currentPassword: "", newPassword: "", confirmPassword: "" },
  });

  const saveProfile = useMutation({
    mutationFn: (values: ProfileInput) => api.patch("/api/auth/profile", values),
    onSuccess: () => {
      toast.success("Profile updated");
      router.refresh();
    },
    onError: (error) => toast.error(error.message),
  });

  const changePassword = useMutation({
    mutationFn: (values: ChangePasswordInput) => api.post("/api/auth/password", values),
    onSuccess: () => {
      toast.success("Password changed — sign in again on your other devices.");
      passwordForm.reset();
    },
    onError: (error) => toast.error(error.message),
  });

  return (
    <div className="flex max-w-3xl flex-col gap-4">
      <PageHeader title="Account" description="Your profile and sign-in details." />

      <Card>
        <CardHeader>
          <div className="flex items-center gap-3">
            <Avatar className="size-11 rounded-md">
              <AvatarFallback className="rounded-md">
                {initials(user.name)}
              </AvatarFallback>
            </Avatar>
            <div>
              <CardTitle className="text-base">{user.name}</CardTitle>
              <CardDescription>{user.email}</CardDescription>
            </div>
            <Badge variant="outline" className="ml-auto">
              {user.role.label}
            </Badge>
          </div>
        </CardHeader>
        <CardContent>
          <form
            className="grid gap-4"
            onSubmit={profileForm.handleSubmit((values) => saveProfile.mutate(values))}
            noValidate
          >
            <div className="grid gap-4 sm:grid-cols-2">
              <Field>
                <FieldLabel htmlFor="account-name">Name</FieldLabel>
                <Input id="account-name" {...profileForm.register("name")} />
                <FieldError errors={[profileForm.formState.errors.name]} />
              </Field>
              <Field>
                <FieldLabel htmlFor="account-phone">Phone</FieldLabel>
                <Input id="account-phone" type="tel" {...profileForm.register("phone")} />
              </Field>
            </div>
            <div>
              <Button type="submit" size="sm" disabled={saveProfile.isPending}>
                {saveProfile.isPending ? (
                  <Loader2 className="size-4 animate-spin" />
                ) : (
                  <Save className="size-4" />
                )}
                Save profile
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Change password</CardTitle>
          <CardDescription>
            Changing your password signs you out everywhere else.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form
            className="grid gap-4"
            onSubmit={passwordForm.handleSubmit((values) =>
              changePassword.mutate(values),
            )}
            noValidate
          >
            <Field>
              <FieldLabel htmlFor="current-password">Current password</FieldLabel>
              <Input
                id="current-password"
                type="password"
                autoComplete="current-password"
                {...passwordForm.register("currentPassword")}
              />
              <FieldError errors={[passwordForm.formState.errors.currentPassword]} />
            </Field>

            <div className="grid gap-4 sm:grid-cols-2">
              <Field>
                <FieldLabel htmlFor="new-password">New password</FieldLabel>
                <Input
                  id="new-password"
                  type="password"
                  autoComplete="new-password"
                  {...passwordForm.register("newPassword")}
                />
                <FieldDescription>At least 8 characters.</FieldDescription>
                <FieldError errors={[passwordForm.formState.errors.newPassword]} />
              </Field>
              <Field>
                <FieldLabel htmlFor="confirm-password">Confirm new password</FieldLabel>
                <Input
                  id="confirm-password"
                  type="password"
                  autoComplete="new-password"
                  {...passwordForm.register("confirmPassword")}
                />
                <FieldError errors={[passwordForm.formState.errors.confirmPassword]} />
              </Field>
            </div>

            <div>
              <Button type="submit" size="sm" disabled={changePassword.isPending}>
                {changePassword.isPending ? (
                  <Loader2 className="size-4 animate-spin" />
                ) : (
                  <KeyRound className="size-4" />
                )}
                Change password
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
