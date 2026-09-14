"use client";

import { useMemo, useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { Loader2, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { api } from "@/lib/api-client";
import { formatQuantity, toNumber } from "@/lib/format";
import { cn } from "@/lib/utils";
import { useBranchContext } from "@/components/layout/branch-context";
import { ProductCombobox } from "@/modules/products/components/product-combobox";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Field, FieldDescription, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Alert, AlertDescription } from "@/components/ui/alert";

interface Line {
  key: string;
  productId: string | null;
  name: string;
  quantity: string;
  available: string | null;
}

const emptyLine = (): Line => ({
  key: Math.random().toString(36).slice(2),
  productId: null,
  name: "",
  quantity: "1",
  available: null,
});

export function TransferFormDialog({
  open,
  onOpenChange,
  onSaved,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSaved: () => void;
}) {
  const { branches, homeBranch } = useBranchContext();
  const active = useMemo(() => branches.filter((b) => b.isActive), [branches]);

  const [fromBranchId, setFromBranchId] = useState<string | null>(
    () => homeBranch?.id ?? branches.find((b) => b.isDefault)?.id ?? null,
  );
  const [toBranchId, setToBranchId] = useState<string | null>(null);
  const [notes, setNotes] = useState("");
  const [lines, setLines] = useState<Line[]>(() => [emptyLine()]);
  const [error, setError] = useState<string | null>(null);

  const setLine = (key: string, patch: Partial<Line>) =>
    setLines((current) =>
      current.map((line) => (line.key === key ? { ...line, ...patch } : line)),
    );

  const save = useMutation({
    mutationFn: () =>
      api.post("/api/transfers", {
        fromBranchId,
        toBranchId,
        notes: notes.trim() || null,
        items: lines
          .filter((line) => line.productId && toNumber(line.quantity) > 0)
          .map((line) => ({ productId: line.productId, quantity: line.quantity })),
      }),
    onSuccess: () => {
      toast.success("Stock transferred");
      onSaved();
      onOpenChange(false);
    },
    onError: (mutationError) => setError(mutationError.message),
  });

  const filled = lines.filter((line) => line.productId && toNumber(line.quantity) > 0);
  const overdrawn = lines.some(
    (line) =>
      line.available !== null && toNumber(line.quantity) > toNumber(line.available),
  );
  const canSubmit =
    Boolean(fromBranchId) &&
    Boolean(toBranchId) &&
    fromBranchId !== toBranchId &&
    filled.length > 0 &&
    !overdrawn;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[92svh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>New stock transfer</DialogTitle>
          <DialogDescription>
            Move stock between branches. Both sides are recorded together.
          </DialogDescription>
        </DialogHeader>

        <div className="grid gap-4 sm:grid-cols-2">
          <Field>
            <FieldLabel htmlFor="transfer-from">From</FieldLabel>
            <Select
              value={fromBranchId ?? undefined}
              onValueChange={setFromBranchId}
              disabled={Boolean(homeBranch)}
            >
              <SelectTrigger id="transfer-from">
                <SelectValue placeholder="Source branch" />
              </SelectTrigger>
              <SelectContent>
                {active.map((branch) => (
                  <SelectItem key={branch.id} value={branch.id}>
                    {branch.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            {homeBranch ? (
              <FieldDescription>You can only send from your branch.</FieldDescription>
            ) : null}
          </Field>

          <Field>
            <FieldLabel htmlFor="transfer-to">To</FieldLabel>
            <Select value={toBranchId ?? undefined} onValueChange={setToBranchId}>
              <SelectTrigger id="transfer-to">
                <SelectValue placeholder="Destination branch" />
              </SelectTrigger>
              <SelectContent>
                {active
                  .filter((branch) => branch.id !== fromBranchId)
                  .map((branch) => (
                    <SelectItem key={branch.id} value={branch.id}>
                      {branch.name}
                    </SelectItem>
                  ))}
              </SelectContent>
            </Select>
          </Field>
        </div>

        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <FieldLabel>Products</FieldLabel>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setLines((current) => [...current, emptyLine()])}
            >
              <Plus className="size-3.5" />
              Add line
            </Button>
          </div>

          {lines.map((line) => {
            const over =
              line.available !== null &&
              toNumber(line.quantity) > toNumber(line.available);

            return (
              <div key={line.key} className="rounded-md border p-2">
                <div className="flex items-center gap-2">
                  <div className="min-w-0 flex-1">
                    <ProductCombobox
                      branchId={fromBranchId ?? undefined}
                      value={line.productId}
                      onSelect={(product) =>
                        setLine(line.key, {
                          productId: product.id,
                          name: product.name,
                          available: product.branchStock ?? product.stock,
                        })
                      }
                    />
                  </div>
                  <Input
                    className="w-24 shrink-0 text-right"
                    inputMode="decimal"
                    value={line.quantity}
                    onChange={(event) =>
                      setLine(line.key, { quantity: event.target.value })
                    }
                    aria-label={`Quantity for ${line.name || "product"}`}
                    aria-invalid={over}
                  />
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    className="size-8 shrink-0 text-muted-foreground hover:text-destructive"
                    disabled={lines.length === 1}
                    onClick={() =>
                      setLines((current) => current.filter((l) => l.key !== line.key))
                    }
                  >
                    <Trash2 className="size-4" />
                    <span className="sr-only">Remove line</span>
                  </Button>
                </div>

                {line.available !== null ? (
                  <p
                    className={cn(
                      "mt-1.5 text-[11px]",
                      over ? "text-destructive" : "text-muted-foreground",
                    )}
                  >
                    {formatQuantity(line.available)} available at source
                    {over ? " — not enough stock" : ""}
                  </p>
                ) : null}
              </div>
            );
          })}
        </div>

        <Field>
          <FieldLabel htmlFor="transfer-notes">Notes</FieldLabel>
          <Textarea
            id="transfer-notes"
            rows={2}
            value={notes}
            onChange={(event) => setNotes(event.target.value)}
          />
        </Field>

        {overdrawn ? (
          <Alert variant="destructive">
            <AlertDescription>
              One or more lines exceed the stock available at the source branch.
            </AlertDescription>
          </Alert>
        ) : null}

        {error ? (
          <Alert variant="destructive">
            <AlertDescription>{error}</AlertDescription>
          </Alert>
        ) : null}

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button disabled={!canSubmit || save.isPending} onClick={() => save.mutate()}>
            {save.isPending ? <Loader2 className="size-4 animate-spin" /> : null}
            Transfer stock
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
