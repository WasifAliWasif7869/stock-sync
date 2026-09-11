import Image from "next/image";
import { formatDate, formatMoney, formatQuantity } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { InvoiceDocument as InvoiceDocumentData } from "@/modules/invoices/service";

/**
 * The printable invoice. Kept free of interactive controls so it renders the same
 * on screen, in print and in a PDF export.
 */
export function InvoiceDocument({ data }: { data: InvoiceDocumentData }) {
  const { invoice, business, customer, items, payments } = data;
  const symbol = business.currencySymbol;
  const paid = Number(invoice.paidAmount);
  const due = Number(invoice.dueAmount);

  return (
    <article className="mx-auto w-full max-w-[210mm] bg-white p-4 text-[13px] text-neutral-900 sm:p-8 print:p-0 print:text-[11px]">
      <header className="flex flex-wrap items-start justify-between gap-6 border-b border-neutral-200 pb-6">
        <div className="flex items-start gap-3">
          {business.logoUrl ? (
            <div className="relative size-14 shrink-0 overflow-hidden rounded">
              <Image
                src={business.logoUrl}
                alt=""
                fill
                sizes="56px"
                className="object-contain"
                unoptimized
              />
            </div>
          ) : null}
          <div>
            <h1 className="text-lg font-semibold">{business.name}</h1>
            {business.legalName ? (
              <p className="text-neutral-500">{business.legalName}</p>
            ) : null}
            {business.address ? (
              <p className="max-w-xs whitespace-pre-line text-neutral-500">
                {business.address}
              </p>
            ) : null}
            <p className="text-neutral-500">
              {[business.phone, business.email].filter(Boolean).join(" · ")}
            </p>
            {business.taxNumber ? (
              <p className="text-neutral-500">{business.taxNumber}</p>
            ) : null}
          </div>
        </div>

        <div className="text-right">
          <h2 className="text-2xl font-bold uppercase tracking-wide text-neutral-800">
            Invoice
          </h2>
          <p className="font-mono text-sm">{invoice.number}</p>
          <dl className="mt-2 space-y-0.5 text-neutral-600">
            <div className="flex justify-end gap-3">
              <dt>Issued</dt>
              <dd className="font-medium text-neutral-900">
                {formatDate(invoice.issueDate)}
              </dd>
            </div>
            {invoice.dueDate ? (
              <div className="flex justify-end gap-3">
                <dt>Due</dt>
                <dd className="font-medium text-neutral-900">
                  {formatDate(invoice.dueDate)}
                </dd>
              </div>
            ) : null}
            <div className="flex justify-end gap-3">
              <dt>Status</dt>
              <dd
                className={cn(
                  "font-semibold uppercase",
                  invoice.status === "PAID"
                    ? "text-emerald-600"
                    : invoice.status === "OVERDUE"
                      ? "text-red-600"
                      : "text-amber-600",
                )}
              >
                {invoice.status}
              </dd>
            </div>
          </dl>
        </div>
      </header>

      <section className="grid gap-6 py-6 sm:grid-cols-2">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wide text-neutral-500">
            Bill to
          </p>
          {customer ? (
            <div className="mt-1">
              <p className="font-medium">{customer.name}</p>
              {customer.company ? (
                <p className="text-neutral-600">{customer.company}</p>
              ) : null}
              {customer.address ? (
                <p className="whitespace-pre-line text-neutral-600">{customer.address}</p>
              ) : null}
              <p className="text-neutral-600">
                {[customer.phone, customer.email].filter(Boolean).join(" · ")}
              </p>
            </div>
          ) : (
            <p className="mt-1 text-neutral-600">Walk-in customer</p>
          )}
        </div>

        {data.sale ? (
          <div className="sm:text-right">
            <p className="text-xs font-semibold uppercase tracking-wide text-neutral-500">
              Reference
            </p>
            <p className="mt-1 font-mono">{data.sale.number}</p>
          </div>
        ) : null}
      </section>

      <div className="-mx-1 overflow-x-auto px-1">
        <table className="w-full min-w-[30rem] border-collapse">
          <thead>
            <tr className="border-y border-neutral-200 bg-neutral-50 text-left text-xs uppercase tracking-wide text-neutral-500">
              <th className="py-2 pr-2 font-semibold">#</th>
              <th className="py-2 pr-2 font-semibold">Description</th>
              <th className="py-2 pr-2 text-right font-semibold">Qty</th>
              <th className="py-2 pr-2 text-right font-semibold">Unit price</th>
              <th className="py-2 pr-2 text-right font-semibold">Discount</th>
              <th className="py-2 text-right font-semibold">Amount</th>
            </tr>
          </thead>
          <tbody>
            {items.map((item, index) => (
              <tr key={item.id} className="border-b border-neutral-100 align-top">
                <td className="py-2 pr-2 text-neutral-500">{index + 1}</td>
                <td className="py-2 pr-2">
                  <p className="font-medium">{item.name}</p>
                  <p className="font-mono text-[11px] text-neutral-500">{item.sku}</p>
                </td>
                <td className="py-2 pr-2 text-right tabular-nums">
                  {formatQuantity(item.quantity)}{" "}
                  <span className="text-[11px] text-neutral-500">
                    {item.unit.toLowerCase()}
                  </span>
                </td>
                <td className="py-2 pr-2 text-right tabular-nums">
                  {formatMoney(item.unitPrice, symbol)}
                </td>
                <td className="py-2 pr-2 text-right tabular-nums text-neutral-500">
                  {Number(item.discount) > 0 ? formatMoney(item.discount, symbol) : "—"}
                </td>
                <td className="py-2 text-right font-medium tabular-nums">
                  {formatMoney(item.total, symbol)}
                </td>
              </tr>
            ))}
            {items.length === 0 ? (
              <tr>
                <td colSpan={6} className="py-6 text-center text-neutral-500">
                  This invoice has no line items.
                </td>
              </tr>
            ) : null}
          </tbody>
        </table>
      </div>

      <section className="mt-6 flex justify-end">
        <dl className="w-full max-w-xs space-y-1.5">
          <Line label="Subtotal" value={formatMoney(invoice.subtotal, symbol)} />
          {Number(invoice.discount) > 0 ? (
            <Line label="Discount" value={`− ${formatMoney(invoice.discount, symbol)}`} />
          ) : null}
          {Number(invoice.tax) > 0 ? (
            <Line label="Tax" value={formatMoney(invoice.tax, symbol)} />
          ) : null}
          <div className="flex items-center justify-between border-t border-neutral-200 pt-2 text-base font-semibold">
            <dt>Total</dt>
            <dd className="tabular-nums">{formatMoney(invoice.total, symbol)}</dd>
          </div>
          <Line label="Paid" value={formatMoney(paid, symbol)} />
          <div
            className={cn(
              "flex items-center justify-between border-t border-neutral-200 pt-2 font-semibold",
              due > 0 ? "text-red-600" : "text-emerald-600",
            )}
          >
            <dt>Balance due</dt>
            <dd className="tabular-nums">{formatMoney(due, symbol)}</dd>
          </div>
        </dl>
      </section>

      {payments.length > 0 ? (
        <section className="mt-6">
          <p className="text-xs font-semibold uppercase tracking-wide text-neutral-500">
            Payments received
          </p>
          <table className="mt-2 w-full border-collapse text-[12px]">
            <tbody>
              {payments.map((payment) => (
                <tr key={payment.id} className="border-b border-neutral-100">
                  <td className="py-1.5 pr-2 font-mono text-neutral-500">
                    {payment.number}
                  </td>
                  <td className="py-1.5 pr-2">{formatDate(payment.date)}</td>
                  <td className="py-1.5 pr-2 capitalize">
                    {payment.method.toLowerCase()}
                  </td>
                  <td className="py-1.5 pr-2 text-neutral-500">
                    {payment.reference ?? ""}
                  </td>
                  <td className="py-1.5 text-right tabular-nums">
                    {formatMoney(payment.amount, symbol)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      ) : null}

      {invoice.notes || invoice.terms ? (
        <footer className="mt-8 space-y-3 border-t border-neutral-200 pt-4 text-[12px] text-neutral-600">
          {invoice.notes ? (
            <div>
              <p className="font-semibold text-neutral-800">Notes</p>
              <p className="whitespace-pre-line">{invoice.notes}</p>
            </div>
          ) : null}
          {invoice.terms ? (
            <div>
              <p className="font-semibold text-neutral-800">Terms</p>
              <p className="whitespace-pre-line">{invoice.terms}</p>
            </div>
          ) : null}
        </footer>
      ) : null}
    </article>
  );
}

function Line({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-center justify-between text-neutral-600">
      <dt>{label}</dt>
      <dd className="tabular-nums text-neutral-900">{value}</dd>
    </div>
  );
}
