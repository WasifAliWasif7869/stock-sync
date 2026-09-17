"use client";

import { useEffect, useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import type { ColumnDef } from "@tanstack/react-table";
import { ScrollText, Search } from "lucide-react";
import { api } from "@/lib/api-client";
import { formatDateTime } from "@/lib/format";
import { useUrlState } from "@/hooks/use-url-state";
import { useDebouncedValue } from "@/hooks/use-debounced-value";
import { PageHeader } from "@/components/shared/page-header";
import { DataTable } from "@/components/shared/data-table";
import { EmptyState } from "@/components/shared/empty-state";
import { MobileCard } from "@/components/shared/mobile-card";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

interface AuditRow {
  id: string;
  action: string;
  entity: string;
  entityId: string | null;
  summary: string | null;
  metadata: unknown;
  ip: string | null;
  createdAt: string;
  user: { id: string; name: string; email: string } | null;
}

interface AuditResponse {
  rows: AuditRow[];
  total: number;
  page: number;
  pageSize: number;
  pageCount: number;
  entities: { entity: string; count: number }[];
}

const DEFAULTS = { q: "", entity: "all", page: 1, pageSize: 50 };

export function AuditView() {
  const { state, setState } = useUrlState(DEFAULTS);
  const [term, setTerm] = useState(state.q);
  const debounced = useDebouncedValue(term, 350);

  useEffect(() => {
    if (debounced !== state.q) setState({ q: debounced }, { replace: true });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [debounced]);

  const query = useQuery({
    queryKey: ["audit", state],
    queryFn: () =>
      api.get<AuditResponse>("/api/audit", {
        q: state.q || undefined,
        entity: state.entity,
        page: state.page,
        pageSize: state.pageSize,
      }),
    placeholderData: (previous) => previous,
  });

  const columns = useMemo<ColumnDef<AuditRow, unknown>[]>(
    () => [
      {
        id: "createdAt",
        enableSorting: false,
        header: "When",
        cell: ({ row }) => (
          <span className="whitespace-nowrap text-muted-foreground">
            {formatDateTime(row.original.createdAt)}
          </span>
        ),
      },
      {
        id: "user",
        enableSorting: false,
        header: "Who",
        cell: ({ row }) => (
          <div className="flex min-w-0 flex-col">
            <span className="truncate font-medium">
              {row.original.user?.name ?? "System"}
            </span>
            {row.original.user ? (
              <span className="truncate text-xs text-muted-foreground">
                {row.original.user.email}
              </span>
            ) : null}
          </div>
        ),
      },
      {
        id: "action",
        enableSorting: false,
        header: "Action",
        cell: ({ row }) => (
          <Badge variant="outline" className="font-mono text-[10px]">
            {row.original.action}
          </Badge>
        ),
      },
      {
        id: "entity",
        enableSorting: false,
        header: "Entity",
        cell: ({ row }) => (
          <span className="text-sm">
            {row.original.entity}
            {row.original.entityId ? (
              <span className="ml-1 font-mono text-[11px] text-muted-foreground">
                #{row.original.entityId.slice(-6)}
              </span>
            ) : null}
          </span>
        ),
      },
      {
        id: "summary",
        enableSorting: false,
        header: "Summary",
        cell: ({ row }) => (
          <span className="truncate">{row.original.summary ?? "—"}</span>
        ),
      },
      {
        id: "ip",
        enableSorting: false,
        header: "IP",
        cell: ({ row }) => (
          <span className="font-mono text-xs text-muted-foreground">
            {row.original.ip ?? "—"}
          </span>
        ),
      },
    ],
    [],
  );

  return (
    <div className="flex flex-col gap-4 md:min-h-0 md:flex-1">
      <PageHeader
        title="Audit log"
        description="An append-only record of who changed what, and when."
      />

      <DataTable
        fillHeight
        columns={columns}
        data={query.data?.rows ?? []}
        getRowId={(row) => row.id}
        isLoading={query.isLoading}
        isFetching={query.isFetching}
        error={query.error}
        onRetry={() => query.refetch()}
        page={state.page}
        pageSize={state.pageSize}
        pageCount={query.data?.pageCount ?? 1}
        total={query.data?.total ?? 0}
        onPageChange={(page) => setState({ page }, { resetPage: false })}
        onPageSizeChange={(pageSize) => setState({ pageSize })}
        renderMobileRow={(entry) => (
          <MobileCard
            title={entry.summary ?? `${entry.action} · ${entry.entity}`}
            subtitle={`${entry.user?.name ?? "System"} · ${formatDateTime(entry.createdAt)}`}
            badges={
              <Badge variant="outline" className="font-mono text-[10px]">
                {entry.action}
              </Badge>
            }
          />
        )}
        emptyState={
          <EmptyState
            icon={ScrollText}
            title="Nothing logged yet"
            description="Product, stock, sale, purchase and user changes all land here."
          />
        }
        toolbar={
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative w-full sm:min-w-[200px] sm:flex-1">
              <Search className="absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                className="h-9 pl-8 sm:h-8"
                placeholder="Search action, entity, user…"
                value={term}
                onChange={(event) => setTerm(event.target.value)}
              />
            </div>
            <Select
              value={state.entity}
              onValueChange={(value) => setState({ entity: value })}
            >
              <SelectTrigger
                size="sm"
                className="h-9 min-w-[calc(50%-0.25rem)] flex-1 sm:h-8 sm:w-[160px] sm:min-w-0 sm:flex-none"
              >
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All entities</SelectItem>
                {(query.data?.entities ?? []).map((entry) => (
                  <SelectItem key={entry.entity} value={entry.entity}>
                    {entry.entity} ({entry.count})
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        }
      />
    </div>
  );
}
