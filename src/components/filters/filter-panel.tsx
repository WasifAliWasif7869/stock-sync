"use client";

import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Bookmark, Check, Filter, Loader2, Trash2, Users } from "lucide-react";
import { toast } from "sonner";
import { api } from "@/lib/api-client";
import { cn } from "@/lib/utils";
import { emptyGroup, countConditions, type FilterGroup } from "@/lib/filters/types";
import { encodeFilter } from "@/lib/filters/url";
import { useIsMobile } from "@/hooks/use-mobile";
import { useSession } from "@/components/layout/session-context";
import type { FilterFieldMeta } from "@/components/filters/types";
import { FilterBuilder } from "@/components/filters/filter-builder";
import type { SavedFilterDto } from "@/modules/filters/service";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Separator } from "@/components/ui/separator";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import { Switch } from "@/components/ui/switch";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

interface FilterPanelProps {
  module: string;
  fieldsEndpoint: string;
  value: FilterGroup | null;
  onApply: (filter: FilterGroup | null, encoded: string | null) => void;
}

export function FilterPanel({
  module,
  fieldsEndpoint,
  value,
  onApply,
}: FilterPanelProps) {
  const isMobile = useIsMobile();
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState<FilterGroup>(value ?? emptyGroup());

  // The draft is seeded from the applied filter each time the panel opens.
  const setOpenAndSeed = (next: boolean) => {
    if (next) setDraft(value ?? emptyGroup());
    setOpen(next);
  };

  const fields = useQuery({
    queryKey: ["filter-fields", fieldsEndpoint],
    queryFn: () => api.get<{ fields: FilterFieldMeta[] }>(fieldsEndpoint),
    staleTime: 5 * 60_000,
  });

  const activeCount = countConditions(value);

  const body = (
    <FilterPanelBody
      module={module}
      draft={draft}
      setDraft={setDraft}
      fields={fields.data?.fields ?? []}
      loading={fields.isLoading}
      onApply={(next) => {
        onApply(next.rules.length > 0 ? next : null, encodeFilter(next));
        setOpen(false);
      }}
      onClear={() => {
        setDraft(emptyGroup());
        onApply(null, null);
        setOpen(false);
      }}
    />
  );

  const trigger = (
    <Button
      variant={activeCount > 0 ? "secondary" : "outline"}
      size="sm"
      className="h-9 gap-1.5 sm:h-8"
    >
      <Filter className="size-3.5" />
      Filters
      {activeCount > 0 ? (
        <Badge variant="default" className="ml-0.5 h-4 px-1 text-[10px]">
          {activeCount}
        </Badge>
      ) : null}
    </Button>
  );

  if (isMobile) {
    return (
      <Sheet open={open} onOpenChange={setOpenAndSeed}>
        <SheetTrigger asChild>{trigger}</SheetTrigger>
        <SheetContent side="bottom" className="h-[85svh] p-0">
          <SheetHeader className="border-b">
            <SheetTitle>Filters</SheetTitle>
          </SheetHeader>
          <ScrollArea className="h-[calc(85svh-4rem)]">
            <div className="p-4">{body}</div>
          </ScrollArea>
        </SheetContent>
      </Sheet>
    );
  }

  return (
    <Popover open={open} onOpenChange={setOpenAndSeed}>
      <PopoverTrigger asChild>{trigger}</PopoverTrigger>
      <PopoverContent align="start" className="w-[min(46rem,calc(100vw-2rem))] p-0">
        <ScrollArea className="max-h-[70vh]">
          <div className="p-3">{body}</div>
        </ScrollArea>
      </PopoverContent>
    </Popover>
  );
}

function FilterPanelBody({
  module,
  draft,
  setDraft,
  fields,
  loading,
  onApply,
  onClear,
}: {
  module: string;
  draft: FilterGroup;
  setDraft: (value: FilterGroup) => void;
  fields: FilterFieldMeta[];
  loading: boolean;
  onApply: (value: FilterGroup) => void;
  onClear: () => void;
}) {
  const { can } = useSession();
  const queryClient = useQueryClient();
  const [saveName, setSaveName] = useState("");
  const [shareIt, setShareIt] = useState(false);
  const [savingOpen, setSavingOpen] = useState(false);

  const canShare = can("user.manage") || can("role.manage");

  const saved = useQuery({
    queryKey: ["saved-filters", module],
    queryFn: () => api.get<{ rows: SavedFilterDto[] }>("/api/saved-filters", { module }),
  });

  const invalidate = () =>
    queryClient.invalidateQueries({ queryKey: ["saved-filters", module] });

  const save = useMutation({
    mutationFn: () =>
      api.post("/api/saved-filters", {
        name: saveName,
        module,
        filter: draft,
        isShared: shareIt,
      }),
    onSuccess: () => {
      toast.success("Filter saved");
      setSaveName("");
      setSavingOpen(false);
      invalidate();
    },
    onError: (error) => toast.error(error.message),
  });

  const remove = useMutation({
    mutationFn: (id: string) => api.delete(`/api/saved-filters/${id}`),
    onSuccess: () => {
      toast.success("Saved filter deleted");
      invalidate();
    },
    onError: (error) => toast.error(error.message),
  });

  if (loading) {
    return (
      <div className="flex items-center justify-center py-10">
        <Loader2 className="size-5 animate-spin text-muted-foreground" />
      </div>
    );
  }

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between gap-2">
        <h3 className="text-sm font-medium">Filters</h3>
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="ghost" size="sm" className="h-7 gap-1.5">
              <Bookmark className="size-3.5" />
              Saved
              {saved.data?.rows.length ? (
                <span className="text-xs text-muted-foreground">
                  ({saved.data.rows.length})
                </span>
              ) : null}
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-64">
            <DropdownMenuLabel>Saved filters</DropdownMenuLabel>
            <DropdownMenuSeparator />
            {saved.data?.rows.length === 0 ? (
              <p className="px-2 py-3 text-center text-xs text-muted-foreground">
                No saved filters yet.
              </p>
            ) : (
              saved.data?.rows.map((entry) => (
                <DropdownMenuItem
                  key={entry.id}
                  className="gap-2"
                  onSelect={() => setDraft(entry.filter)}
                >
                  <span className="min-w-0 flex-1 truncate">{entry.name}</span>
                  {entry.isShared ? (
                    <Users className="size-3.5 shrink-0 text-muted-foreground" />
                  ) : null}
                  {entry.isOwn ? (
                    <Button
                      variant="ghost"
                      size="icon"
                      className="size-5 shrink-0 text-muted-foreground hover:text-destructive"
                      onClick={(event) => {
                        event.stopPropagation();
                        remove.mutate(entry.id);
                      }}
                    >
                      <Trash2 className="size-3" />
                      <span className="sr-only">Delete {entry.name}</span>
                    </Button>
                  ) : null}
                </DropdownMenuItem>
              ))
            )}
          </DropdownMenuContent>
        </DropdownMenu>
      </div>

      <FilterBuilder value={draft} onChange={setDraft} fields={fields} />

      <Separator />

      {savingOpen ? (
        <div className="space-y-2 rounded-md border p-2.5">
          <Label htmlFor="filter-name" className="text-xs">
            Save this filter as
          </Label>
          <div className="flex gap-2">
            <Input
              id="filter-name"
              className="h-9 sm:h-8"
              placeholder="e.g. Low stock electronics"
              value={saveName}
              onChange={(event) => setSaveName(event.target.value)}
              autoFocus
            />
            <Button
              size="sm"
              className="h-9 sm:h-8"
              disabled={!saveName.trim() || save.isPending}
              onClick={() => save.mutate()}
            >
              {save.isPending ? (
                <Loader2 className="size-3.5 animate-spin" />
              ) : (
                <Check className="size-3.5" />
              )}
              Save
            </Button>
          </div>
          {canShare ? (
            <div className="flex items-center gap-2">
              <Switch id="filter-share" checked={shareIt} onCheckedChange={setShareIt} />
              <Label htmlFor="filter-share" className="text-xs font-normal">
                Share with everyone
              </Label>
            </div>
          ) : null}
        </div>
      ) : null}

      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex gap-2">
          <Button variant="ghost" size="sm" className="h-9 sm:h-8" onClick={onClear}>
            Clear
          </Button>
          <Button
            variant="outline"
            size="sm"
            className={cn("h-8", draft.rules.length === 0 && "hidden")}
            onClick={() => setSavingOpen((open) => !open)}
          >
            <Bookmark className="size-3.5" />
            Save filter
          </Button>
        </div>
        <Button size="sm" className="h-9 sm:h-8" onClick={() => onApply(draft)}>
          Apply filters
        </Button>
      </div>
    </div>
  );
}
