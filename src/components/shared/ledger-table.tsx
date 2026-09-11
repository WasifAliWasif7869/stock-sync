"use client";

import Link from "next/link";
import { BookOpen } from "lucide-react";
import { formatDate, formatMoney } from "@/lib/format";
import { cn } from "@/lib/utils";
import { EmptyState } from "@/components/shared/empty-state";
import { Badge } from "@/components/ui/badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

export interface LedgerRow {
  id: string;
  date: string;
  type: string;
  reference: string;
  description: string;
  debit: string;
  credit: string;
  balance: string;
  href: string | null;
}

export function LedgerTable({
  rows,
  currencySymbol,
  creditLabel,
  debitLabel,
}: {
  rows: LedgerRow[];
  currencySymbol: string;
  creditLabel: string;
  debitLabel: string;
}) {
  if (rows.length === 0) {
    return (
      <EmptyState
        icon={BookOpen}
        title="No ledger entries yet"
        description="Entries appear as documents and payments are recorded."
      />
    );
  }

  return (
    <div className="overflow-x-auto">
      <Table>
        <TableHeader className="bg-muted/40">
          <TableRow className="hover:bg-transparent">
            <TableHead className="h-9 text-xs">Date</TableHead>
            <TableHead className="h-9 text-xs">Reference</TableHead>
            <TableHead className="h-9 text-xs">Description</TableHead>
            <TableHead className="h-9 text-right text-xs">{creditLabel}</TableHead>
            <TableHead className="h-9 text-right text-xs">{debitLabel}</TableHead>
            <TableHead className="h-9 text-right text-xs">Balance</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {rows.map((row) => (
            <TableRow key={`${row.type}-${row.id}`}>
              <TableCell className="whitespace-nowrap text-muted-foreground">
                {formatDate(row.date)}
              </TableCell>
              <TableCell>
                {row.href ? (
                  <Link href={row.href} className="font-mono text-xs hover:underline">
                    {row.reference}
                  </Link>
                ) : (
                  <span className="font-mono text-xs">{row.reference}</span>
                )}
              </TableCell>
              <TableCell>
                <div className="flex items-center gap-2">
                  <Badge variant="outline" className="text-[10px]">
                    {row.type.toLowerCase()}
                  </Badge>
                  <span className="truncate">{row.description}</span>
                </div>
              </TableCell>
              <TableCell className="text-right tabular-nums">
                {Number(row.credit) > 0 ? formatMoney(row.credit, currencySymbol) : "—"}
              </TableCell>
              <TableCell className="text-right tabular-nums">
                {Number(row.debit) > 0 ? formatMoney(row.debit, currencySymbol) : "—"}
              </TableCell>
              <TableCell
                className={cn(
                  "text-right font-medium tabular-nums",
                  Number(row.balance) > 0 ? "text-amber-500" : "text-muted-foreground",
                )}
              >
                {formatMoney(row.balance, currencySymbol)}
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );
}
