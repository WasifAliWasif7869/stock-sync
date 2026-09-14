"use client";

import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { ArrowDownLeft, ArrowUpRight, History, SlidersHorizontal } from "lucide-react";
import type { StockMovementType } from "@prisma/client";
import { api } from "@/lib/api-client";
import { formatDateTime, formatMoney, formatQuantity, toNumber } from "@/lib/format";
import { cn } from "@/lib/utils";
import { useSession } from "@/components/layout/session-context";
import { MovementTypeBadge } from "@/modules/inventory/components/movement-type-badge";
import { StockAdjustDialog } from "@/modules/inventory/components/stock-adjust-dialog";
import { EmptyState } from "@/components/shared/empty-state";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";

interface BranchStockRow {
  branchId: string;
  branchName: string;
  branchCode: string;
  isDefault: boolean;
  quantity: string;
}

interface MovementRow {
  id: string;
  quantity: string;
  balanceAfter: string;
  unitCost: string | null;
  type: StockMovementType;
  reason: string | null;
  createdAt: string;
  user: { name: string } | null;
}

export function ProductStockPanel({ productId }: { productId: string }) {
  const { can, currencySymbol } = useSession();
  const [adjusting, setAdjusting] = useState(false);

  const movements = useQuery({
    queryKey: ["product-movements", productId],
    queryFn: () =>
      api.get<{ rows: MovementRow[] }>(`/api/products/${productId}/movements`),
    enabled: can("inventory.view"),
  });

  const branchStock = useQuery({
    queryKey: ["product-branch-stock", productId],
    queryFn: () =>
      api.get<{ rows: BranchStockRow[] }>(`/api/products/${productId}/stock`),
    enabled: can("inventory.view"),
  });

  const branches = branchStock.data?.rows ?? [];

  if (!can("inventory.view")) return null;

  return (
    <Card>
      <CardHeader className="flex-row items-start justify-between space-y-0">
        <div className="space-y-1">
          <CardTitle className="text-base">Stock movements</CardTitle>
          <CardDescription>
            Every change to this product&apos;s balance, newest first.
          </CardDescription>
        </div>
        {can("inventory.adjust") ? (
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => setAdjusting(true)}
          >
            <SlidersHorizontal className="size-3.5" />
            Adjust stock
          </Button>
        ) : null}
      </CardHeader>

      {branches.length > 0 ? (
        <div className="border-y bg-muted/20 px-4 py-3">
          <p className="mb-2 text-xs font-medium text-muted-foreground">
            Stock by branch
          </p>
          <div className="flex flex-wrap gap-2">
            {branches.map((branch) => {
              const empty = toNumber(branch.quantity) <= 0;
              return (
                <div
                  key={branch.branchId}
                  className={cn(
                    "flex min-w-28 flex-col rounded-md border px-3 py-2",
                    empty && "opacity-60",
                  )}
                >
                  <span className="truncate text-xs text-muted-foreground">
                    {branch.branchName}
                  </span>
                  <span className="text-lg font-semibold tabular-nums">
                    {formatQuantity(branch.quantity)}
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      ) : null}

      <CardContent className="px-0">
        {movements.isLoading ? (
          <div className="space-y-2 px-6">
            {[0, 1, 2, 3].map((index) => (
              <Skeleton key={index} className="h-10 w-full" />
            ))}
          </div>
        ) : (movements.data?.rows.length ?? 0) === 0 ? (
          <EmptyState
            icon={History}
            title="No movements yet"
            description="Purchases, sales and adjustments will show up here."
          />
        ) : (
          <div className="divide-y">
            {movements.data?.rows.map((movement) => {
              const amount = toNumber(movement.quantity);
              const inbound = amount >= 0;
              return (
                <div
                  key={movement.id}
                  className="flex items-center gap-3 px-6 py-2.5 text-sm"
                >
                  <div
                    className={cn(
                      "flex size-7 shrink-0 items-center justify-center rounded-md",
                      inbound
                        ? "bg-emerald-500/10 text-emerald-500"
                        : "bg-red-500/10 text-red-500",
                    )}
                  >
                    {inbound ? (
                      <ArrowDownLeft className="size-3.5" />
                    ) : (
                      <ArrowUpRight className="size-3.5" />
                    )}
                  </div>

                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <MovementTypeBadge type={movement.type} />
                      <span
                        className={cn(
                          "font-medium tabular-nums",
                          inbound ? "text-emerald-500" : "text-red-500",
                        )}
                      >
                        {inbound ? "+" : ""}
                        {formatQuantity(movement.quantity)}
                      </span>
                    </div>
                    {movement.reason ? (
                      <p className="truncate text-xs text-muted-foreground">
                        {movement.reason}
                      </p>
                    ) : null}
                  </div>

                  <div className="shrink-0 text-right text-xs text-muted-foreground">
                    <p className="tabular-nums text-foreground">
                      balance {formatQuantity(movement.balanceAfter)}
                    </p>
                    <p>
                      {formatDateTime(movement.createdAt)}
                      {movement.user ? ` · ${movement.user.name}` : ""}
                    </p>
                    {can("product.cost") && movement.unitCost ? (
                      <p>@ {formatMoney(movement.unitCost, currencySymbol)}</p>
                    ) : null}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </CardContent>

      <StockAdjustDialog
        open={adjusting}
        onOpenChange={setAdjusting}
        productId={productId}
      />
    </Card>
  );
}
