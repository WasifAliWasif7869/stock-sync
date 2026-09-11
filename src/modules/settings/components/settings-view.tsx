"use client";

import { useEffect } from "react";
import { Controller, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Loader2, Save } from "lucide-react";
import { toast } from "sonner";
import { api } from "@/lib/api-client";
import { useSession } from "@/components/layout/session-context";
import {
  settingsSchema,
  type SettingsFormValues,
  type SettingsInput,
} from "@/modules/settings/schemas";
import { PageHeader } from "@/components/shared/page-header";
import { ErrorState } from "@/components/shared/error-state";
import { ImageUploader } from "@/components/shared/image-uploader";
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
import { Skeleton } from "@/components/ui/skeleton";
import { Switch } from "@/components/ui/switch";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";

interface SettingsResponse extends SettingsInput {
  logoUrl: string | null;
}

export function SettingsView() {
  const queryClient = useQueryClient();
  const { can } = useSession();
  const canManage = can("settings.manage");

  const query = useQuery({
    queryKey: ["settings"],
    queryFn: () => api.get<SettingsResponse>("/api/settings"),
  });

  const form = useForm<SettingsFormValues, unknown, SettingsInput>({
    resolver: zodResolver(settingsSchema),
    defaultValues: {
      businessName: "",
      currencyCode: "PKR",
      currencySymbol: "Rs.",
      invoicePrefix: "INV-",
      salePrefix: "SAL-",
      purchasePrefix: "PUR-",
      paymentPrefix: "PAY-",
      expensePrefix: "EXP-",
      defaultTaxRate: "0",
      lowStockAlert: true,
      publicCatalog: true,
    },
  });

  useEffect(() => {
    if (!query.data) return;
    form.reset({
      businessName: query.data.businessName,
      legalName: query.data.legalName ?? "",
      logoKey: query.data.logoKey ?? null,
      address: query.data.address ?? "",
      phone: query.data.phone ?? "",
      email: query.data.email ?? "",
      website: query.data.website ?? "",
      taxNumber: query.data.taxNumber ?? "",
      currencyCode: query.data.currencyCode,
      currencySymbol: query.data.currencySymbol,
      invoicePrefix: query.data.invoicePrefix,
      salePrefix: query.data.salePrefix,
      purchasePrefix: query.data.purchasePrefix,
      paymentPrefix: query.data.paymentPrefix,
      expensePrefix: query.data.expensePrefix,
      invoiceTerms: query.data.invoiceTerms ?? "",
      invoiceNotes: query.data.invoiceNotes ?? "",
      defaultTaxRate: String(query.data.defaultTaxRate ?? "0"),
      lowStockAlert: query.data.lowStockAlert,
      publicCatalog: query.data.publicCatalog,
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [query.data]);

  const save = useMutation({
    mutationFn: (values: SettingsInput) => api.patch("/api/settings", values),
    onSuccess: () => {
      toast.success("Settings saved");
      queryClient.invalidateQueries({ queryKey: ["settings"] });
    },
    onError: (error) => toast.error(error.message),
  });

  if (query.isLoading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-9 w-64" />
        <Skeleton className="h-96" />
      </div>
    );
  }

  if (query.error) {
    return <ErrorState error={query.error} onRetry={() => query.refetch()} />;
  }

  const logoKey = form.watch("logoKey");

  return (
    <form
      className="flex flex-col gap-4"
      onSubmit={form.handleSubmit((values) => save.mutate(values))}
      noValidate
    >
      <PageHeader
        title="Settings"
        description="Business details, document numbering and invoice defaults."
        actions={
          canManage ? (
            <Button type="submit" size="sm" disabled={save.isPending}>
              {save.isPending ? (
                <Loader2 className="size-4 animate-spin" />
              ) : (
                <Save className="size-4" />
              )}
              Save changes
            </Button>
          ) : null
        }
      />

      <fieldset disabled={!canManage || save.isPending} className="contents">
        <Tabs defaultValue="business">
          <TabsList>
            <TabsTrigger value="business">Business</TabsTrigger>
            <TabsTrigger value="documents">Documents</TabsTrigger>
            <TabsTrigger value="preferences">Preferences</TabsTrigger>
          </TabsList>

          <TabsContent value="business" className="mt-4 space-y-4">
            <Card>
              <CardHeader>
                <CardTitle className="text-base">Business details</CardTitle>
                <CardDescription>
                  Shown on invoices and across the public catalog.
                </CardDescription>
              </CardHeader>
              <CardContent className="grid gap-4">
                <div className="grid gap-4 sm:grid-cols-2">
                  <Field>
                    <FieldLabel htmlFor="businessName">Business name</FieldLabel>
                    <Input id="businessName" {...form.register("businessName")} />
                    <FieldError errors={[form.formState.errors.businessName]} />
                  </Field>
                  <Field>
                    <FieldLabel htmlFor="legalName">Legal name</FieldLabel>
                    <Input id="legalName" {...form.register("legalName")} />
                  </Field>
                </div>

                <Field>
                  <FieldLabel htmlFor="address">Address</FieldLabel>
                  <Textarea id="address" rows={2} {...form.register("address")} />
                </Field>

                <div className="grid gap-4 sm:grid-cols-3">
                  <Field>
                    <FieldLabel htmlFor="phone">Phone</FieldLabel>
                    <Input id="phone" type="tel" {...form.register("phone")} />
                  </Field>
                  <Field>
                    <FieldLabel htmlFor="email">Email</FieldLabel>
                    <Input id="email" type="email" {...form.register("email")} />
                    <FieldError errors={[form.formState.errors.email]} />
                  </Field>
                  <Field>
                    <FieldLabel htmlFor="website">Website</FieldLabel>
                    <Input id="website" {...form.register("website")} />
                  </Field>
                </div>

                <Field>
                  <FieldLabel htmlFor="taxNumber">Tax / registration number</FieldLabel>
                  <Input id="taxNumber" {...form.register("taxNumber")} />
                </Field>

                <Field>
                  <FieldLabel>Logo</FieldLabel>
                  <Controller
                    control={form.control}
                    name="logoKey"
                    render={({ field }) => (
                      <ImageUploader
                        folder="settings"
                        single
                        value={
                          field.value
                            ? [
                                {
                                  key: field.value,
                                  url:
                                    logoKey === query.data?.logoKey && query.data?.logoUrl
                                      ? query.data.logoUrl
                                      : `/api/files/${field.value}`,
                                  sortOrder: 0,
                                  isPrimary: true,
                                },
                              ]
                            : []
                        }
                        onChange={(images) => field.onChange(images[0]?.key ?? null)}
                      />
                    )}
                  />
                </Field>
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="documents" className="mt-4 space-y-4">
            <Card>
              <CardHeader>
                <CardTitle className="text-base">Numbering</CardTitle>
                <CardDescription>
                  Prefixes are applied to newly created documents only.
                </CardDescription>
              </CardHeader>
              <CardContent className="grid gap-4 sm:grid-cols-3">
                <Field>
                  <FieldLabel htmlFor="invoicePrefix">Invoice prefix</FieldLabel>
                  <Input id="invoicePrefix" {...form.register("invoicePrefix")} />
                </Field>
                <Field>
                  <FieldLabel htmlFor="salePrefix">Sale prefix</FieldLabel>
                  <Input id="salePrefix" {...form.register("salePrefix")} />
                </Field>
                <Field>
                  <FieldLabel htmlFor="purchasePrefix">Purchase prefix</FieldLabel>
                  <Input id="purchasePrefix" {...form.register("purchasePrefix")} />
                </Field>
                <Field>
                  <FieldLabel htmlFor="paymentPrefix">Payment prefix</FieldLabel>
                  <Input id="paymentPrefix" {...form.register("paymentPrefix")} />
                </Field>
                <Field>
                  <FieldLabel htmlFor="expensePrefix">Expense prefix</FieldLabel>
                  <Input id="expensePrefix" {...form.register("expensePrefix")} />
                </Field>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="text-base">Invoice defaults</CardTitle>
              </CardHeader>
              <CardContent className="grid gap-4">
                <Field>
                  <FieldLabel htmlFor="invoiceNotes">Default notes</FieldLabel>
                  <Textarea
                    id="invoiceNotes"
                    rows={2}
                    {...form.register("invoiceNotes")}
                  />
                </Field>
                <Field>
                  <FieldLabel htmlFor="invoiceTerms">Default terms</FieldLabel>
                  <Textarea
                    id="invoiceTerms"
                    rows={3}
                    {...form.register("invoiceTerms")}
                  />
                </Field>
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="preferences" className="mt-4 space-y-4">
            <Card>
              <CardHeader>
                <CardTitle className="text-base">Money</CardTitle>
              </CardHeader>
              <CardContent className="grid gap-4 sm:grid-cols-3">
                <Field>
                  <FieldLabel htmlFor="currencyCode">Currency code</FieldLabel>
                  <Input id="currencyCode" {...form.register("currencyCode")} />
                </Field>
                <Field>
                  <FieldLabel htmlFor="currencySymbol">Currency symbol</FieldLabel>
                  <Input id="currencySymbol" {...form.register("currencySymbol")} />
                  <FieldDescription>Used everywhere amounts are shown.</FieldDescription>
                </Field>
                <Field>
                  <FieldLabel htmlFor="defaultTaxRate">Default tax rate (%)</FieldLabel>
                  <Input
                    id="defaultTaxRate"
                    type="number"
                    step="0.001"
                    min="0"
                    {...form.register("defaultTaxRate")}
                  />
                  <FieldError errors={[form.formState.errors.defaultTaxRate]} />
                </Field>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="text-base">Behaviour</CardTitle>
              </CardHeader>
              <CardContent className="grid gap-4">
                <Field orientation="horizontal">
                  <Controller
                    control={form.control}
                    name="lowStockAlert"
                    render={({ field }) => (
                      <Switch
                        id="lowStockAlert"
                        checked={field.value}
                        onCheckedChange={field.onChange}
                      />
                    )}
                  />
                  <div className="grid gap-0.5">
                    <FieldLabel htmlFor="lowStockAlert" className="font-normal">
                      Low stock alerts
                    </FieldLabel>
                    <FieldDescription>
                      Surface low and out-of-stock products on the dashboard.
                    </FieldDescription>
                  </div>
                </Field>

                <Field orientation="horizontal">
                  <Controller
                    control={form.control}
                    name="publicCatalog"
                    render={({ field }) => (
                      <Switch
                        id="publicCatalog"
                        checked={field.value}
                        onCheckedChange={field.onChange}
                      />
                    )}
                  />
                  <div className="grid gap-0.5">
                    <FieldLabel htmlFor="publicCatalog" className="font-normal">
                      Public catalog
                    </FieldLabel>
                    <FieldDescription>
                      Products marked public are browsable at /products.
                    </FieldDescription>
                  </div>
                </Field>
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      </fieldset>
    </form>
  );
}
