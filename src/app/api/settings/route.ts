import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { readBody, route } from "@/lib/http/route";
import { recordAudit } from "@/lib/audit";
import { storage } from "@/lib/storage";
import { settingsSchema } from "@/modules/settings/schemas";
import { getSettings } from "@/modules/settings/service";

export const GET = route({ permission: "settings.view" }, async () => {
  const settings = await getSettings();
  return { ...settings, logoUrl: storage.getUrl(settings.logoKey) };
});

export const PATCH = route(
  { permission: "settings.manage" },
  async ({ request, user }) => {
    const input = await readBody(request, settingsSchema);
    const existing = await getSettings();

    if (
      input.logoKey !== undefined &&
      existing.logoKey &&
      input.logoKey !== existing.logoKey
    ) {
      await storage.delete(existing.logoKey).catch(() => undefined);
    }

    const settings = await prisma.setting.update({
      where: { id: "singleton" },
      data: {
        businessName: input.businessName,
        legalName: input.legalName,
        logoKey: input.logoKey ?? null,
        address: input.address,
        phone: input.phone,
        email: input.email,
        website: input.website,
        taxNumber: input.taxNumber,
        currencyCode: input.currencyCode,
        currencySymbol: input.currencySymbol,
        invoicePrefix: input.invoicePrefix,
        salePrefix: input.salePrefix,
        purchasePrefix: input.purchasePrefix,
        paymentPrefix: input.paymentPrefix,
        expensePrefix: input.expensePrefix,
        invoiceTerms: input.invoiceTerms,
        invoiceNotes: input.invoiceNotes,
        defaultTaxRate: new Prisma.Decimal(input.defaultTaxRate),
        lowStockAlert: input.lowStockAlert,
        publicCatalog: input.publicCatalog,
      },
    });

    await recordAudit({
      userId: user.id,
      action: "settings.updated",
      entity: "Setting",
      entityId: "singleton",
      summary: "Updated business settings",
    });

    return { ...settings, logoUrl: storage.getUrl(settings.logoKey) };
  },
);
