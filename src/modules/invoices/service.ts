import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { NotFoundError } from "@/lib/http/errors";
import { money } from "@/lib/money";
import { storage } from "@/lib/storage";
import { getSettings } from "@/modules/settings/service";
import type { InvoiceListQuery, InvoiceUpdateInput } from "@/modules/invoices/schemas";

export async function listInvoices(query: InvoiceListQuery) {
  const where: Prisma.InvoiceWhereInput = {
    ...(query.status !== "all" ? { status: query.status } : {}),
    ...(query.customerId ? { customerId: query.customerId } : {}),
    ...(query.from || query.to
      ? {
          issueDate: {
            ...(query.from ? { gte: new Date(query.from) } : {}),
            ...(query.to ? { lte: new Date(query.to) } : {}),
          },
        }
      : {}),
    ...(query.q
      ? {
          OR: [
            { number: { contains: query.q, mode: "insensitive" } },
            { customer: { name: { contains: query.q, mode: "insensitive" } } },
            { customer: { company: { contains: query.q, mode: "insensitive" } } },
            { sale: { number: { contains: query.q, mode: "insensitive" } } },
          ],
        }
      : {}),
  };

  const [rows, total, aggregate] = await Promise.all([
    prisma.invoice.findMany({
      where,
      orderBy: { [query.sort]: query.direction },
      skip: (query.page - 1) * query.pageSize,
      take: query.pageSize,
      select: {
        id: true,
        number: true,
        issueDate: true,
        dueDate: true,
        status: true,
        total: true,
        paidAmount: true,
        dueAmount: true,
        customer: { select: { id: true, name: true, company: true } },
        sale: { select: { id: true, number: true } },
      },
    }),
    prisma.invoice.count({ where }),
    prisma.invoice.aggregate({
      where: { ...where, status: { not: "CANCELLED" } },
      _sum: { total: true, paidAmount: true, dueAmount: true },
    }),
  ]);

  return {
    rows: rows.map((row) => ({
      ...row,
      issueDate: row.issueDate.toISOString(),
      dueDate: row.dueDate?.toISOString() ?? null,
      total: row.total.toString(),
      paidAmount: row.paidAmount.toString(),
      dueAmount: row.dueAmount.toString(),
      isOverdue:
        row.status !== "PAID" &&
        row.status !== "CANCELLED" &&
        Boolean(row.dueDate && row.dueDate.getTime() < Date.now()),
    })),
    total,
    page: query.page,
    pageSize: query.pageSize,
    pageCount: Math.max(1, Math.ceil(total / query.pageSize)),
    summary: {
      total: money(aggregate._sum.total ?? 0).toString(),
      paid: money(aggregate._sum.paidAmount ?? 0).toString(),
      due: money(aggregate._sum.dueAmount ?? 0).toString(),
    },
  };
}

export interface InvoiceDocument {
  invoice: {
    id: string;
    number: string;
    issueDate: string;
    dueDate: string | null;
    status: string;
    subtotal: string;
    discount: string;
    tax: string;
    total: string;
    paidAmount: string;
    dueAmount: string;
    notes: string | null;
    terms: string | null;
  };
  business: {
    name: string;
    legalName: string | null;
    address: string | null;
    phone: string | null;
    email: string | null;
    website: string | null;
    taxNumber: string | null;
    logoUrl: string | null;
    currencySymbol: string;
  };
  customer: {
    id: string;
    name: string;
    company: string | null;
    phone: string | null;
    email: string | null;
    address: string | null;
  } | null;
  sale: { id: string; number: string } | null;
  items: {
    id: string;
    name: string;
    sku: string;
    unit: string;
    quantity: string;
    unitPrice: string;
    discount: string;
    tax: string;
    total: string;
  }[];
  payments: {
    id: string;
    number: string;
    date: string;
    amount: string;
    method: string;
    reference: string | null;
  }[];
}

export async function getInvoiceDocument(id: string): Promise<InvoiceDocument> {
  const [invoice, settings] = await Promise.all([
    prisma.invoice.findUnique({
      where: { id },
      include: {
        customer: true,
        sale: {
          include: {
            items: {
              include: {
                product: { select: { id: true, name: true, sku: true, unit: true } },
              },
            },
          },
        },
        payments: {
          orderBy: { date: "asc" },
          select: {
            id: true,
            number: true,
            date: true,
            amount: true,
            method: true,
            reference: true,
          },
        },
      },
    }),
    getSettings(),
  ]);

  if (!invoice) throw new NotFoundError("Invoice not found.");

  return {
    invoice: {
      id: invoice.id,
      number: invoice.number,
      issueDate: invoice.issueDate.toISOString(),
      dueDate: invoice.dueDate?.toISOString() ?? null,
      status: invoice.status,
      subtotal: invoice.subtotal.toString(),
      discount: invoice.discount.toString(),
      tax: invoice.tax.toString(),
      total: invoice.total.toString(),
      paidAmount: invoice.paidAmount.toString(),
      dueAmount: invoice.dueAmount.toString(),
      notes: invoice.notes ?? settings.invoiceNotes,
      terms: invoice.terms ?? settings.invoiceTerms,
    },
    business: {
      name: settings.businessName,
      legalName: settings.legalName,
      address: settings.address,
      phone: settings.phone,
      email: settings.email,
      website: settings.website,
      taxNumber: settings.taxNumber,
      logoUrl: storage.getUrl(settings.logoKey),
      currencySymbol: settings.currencySymbol,
    },
    customer: invoice.customer
      ? {
          id: invoice.customer.id,
          name: invoice.customer.name,
          company: invoice.customer.company,
          phone: invoice.customer.phone,
          email: invoice.customer.email,
          address: invoice.customer.address,
        }
      : null,
    sale: invoice.sale ? { id: invoice.sale.id, number: invoice.sale.number } : null,
    items:
      invoice.sale?.items.map((item) => ({
        id: item.id,
        name: item.product.name,
        sku: item.product.sku,
        unit: item.product.unit,
        quantity: item.quantity.toString(),
        unitPrice: item.unitPrice.toString(),
        discount: item.discount.toString(),
        tax: item.tax.toString(),
        total: item.total.toString(),
      })) ?? [],
    payments: invoice.payments.map((payment) => ({
      id: payment.id,
      number: payment.number,
      date: payment.date.toISOString(),
      amount: payment.amount.toString(),
      method: payment.method,
      reference: payment.reference,
    })),
  };
}

export async function updateInvoice(id: string, input: InvoiceUpdateInput) {
  const invoice = await prisma.invoice.findUnique({ where: { id } });
  if (!invoice) throw new NotFoundError("Invoice not found.");

  return prisma.invoice.update({
    where: { id },
    data: {
      ...(input.status !== undefined ? { status: input.status } : {}),
      ...(input.dueDate !== undefined
        ? { dueDate: input.dueDate ? new Date(input.dueDate) : null }
        : {}),
      ...(input.notes !== undefined ? { notes: input.notes } : {}),
      ...(input.terms !== undefined ? { terms: input.terms } : {}),
    },
  });
}

export async function deleteInvoice(id: string) {
  await prisma.invoice.delete({ where: { id } });
  return { deleted: true };
}

/** Flags invoices whose due date has passed and still carry a balance. */
export async function markOverdueInvoices() {
  const result = await prisma.invoice.updateMany({
    where: {
      status: { in: ["SENT", "PARTIAL"] },
      dueDate: { lt: new Date() },
      dueAmount: { gt: 0 },
    },
    data: { status: "OVERDUE" },
  });
  return { updated: result.count };
}
