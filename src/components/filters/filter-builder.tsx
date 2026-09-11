"use client";

import { useCallback } from "react";
import { Plus, Trash2, X } from "lucide-react";
import { cn } from "@/lib/utils";
import {
  countConditions,
  emptyGroup,
  isGroup,
  type FilterCondition,
  type FilterGroup,
  type FilterNode,
} from "@/lib/filters/types";
import type { FilterFieldMeta } from "@/components/filters/types";
import { FilterConditionRow } from "@/components/filters/filter-condition-row";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

const newId = () => Math.random().toString(36).slice(2, 10);

export function createCondition(fields: FilterFieldMeta[]): FilterCondition {
  const field = fields[0];
  return {
    type: "condition",
    id: newId(),
    field: field?.key ?? "name",
    operator: field?.operators[0] ?? "contains",
    value: "",
  };
}

export function createGroup(fields: FilterFieldMeta[]): FilterGroup {
  return { ...emptyGroup(), id: newId(), match: "ANY", rules: [createCondition(fields)] };
}

interface FilterBuilderProps {
  value: FilterGroup;
  onChange: (value: FilterGroup) => void;
  fields: FilterFieldMeta[];
  depth?: number;
  onRemove?: () => void;
}

export function FilterBuilder({
  value,
  onChange,
  fields,
  depth = 0,
  onRemove,
}: FilterBuilderProps) {
  const updateRule = useCallback(
    (index: number, rule: FilterNode) => {
      const rules = [...value.rules];
      rules[index] = rule;
      onChange({ ...value, rules });
    },
    [value, onChange],
  );

  const removeRule = useCallback(
    (index: number) => {
      onChange({ ...value, rules: value.rules.filter((_, i) => i !== index) });
    },
    [value, onChange],
  );

  const joiner = value.match === "ALL" ? "AND" : "OR";

  return (
    <div
      className={cn(
        "space-y-2",
        depth > 0 && "rounded-md border border-dashed bg-muted/30 p-2.5",
      )}
    >
      <div className="flex items-center gap-2">
        <span className="text-xs font-medium text-muted-foreground">Match</span>
        <Select
          value={value.match}
          onValueChange={(next) =>
            onChange({ ...value, match: next as FilterGroup["match"] })
          }
        >
          <SelectTrigger size="sm" className="h-7 w-[92px]">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="ALL">ALL</SelectItem>
            <SelectItem value="ANY">ANY</SelectItem>
          </SelectContent>
        </Select>
        <span className="text-xs text-muted-foreground">
          {value.match === "ALL"
            ? "every condition must match"
            : "at least one condition must match"}
        </span>

        {onRemove ? (
          <Button
            variant="ghost"
            size="icon"
            className="ml-auto size-6 text-muted-foreground"
            onClick={onRemove}
          >
            <X className="size-3.5" />
            <span className="sr-only">Remove group</span>
          </Button>
        ) : null}
      </div>

      {value.rules.length === 0 ? (
        <p className="rounded-md border border-dashed px-3 py-4 text-center text-xs text-muted-foreground">
          No conditions yet. Add one below to start narrowing the list.
        </p>
      ) : (
        <div className="space-y-1.5">
          {value.rules.map((rule, index) => (
            <div key={rule.id ?? index} className="space-y-1.5">
              {index > 0 ? (
                <div className="flex items-center gap-2 pl-1">
                  <span className="rounded border bg-muted px-1.5 py-0.5 text-[10px] font-semibold tracking-wide text-muted-foreground">
                    {joiner}
                  </span>
                  <span className="h-px flex-1 bg-border" />
                </div>
              ) : null}

              {isGroup(rule) ? (
                <FilterBuilder
                  value={rule}
                  onChange={(next) => updateRule(index, next)}
                  fields={fields}
                  depth={depth + 1}
                  onRemove={() => removeRule(index)}
                />
              ) : (
                <FilterConditionRow
                  condition={rule}
                  fields={fields}
                  onChange={(next) => updateRule(index, next)}
                  onRemove={() => removeRule(index)}
                />
              )}
            </div>
          ))}
        </div>
      )}

      <div className="flex flex-wrap items-center gap-2 pt-0.5">
        <Button
          variant="outline"
          size="sm"
          className="h-7"
          onClick={() =>
            onChange({ ...value, rules: [...value.rules, createCondition(fields)] })
          }
        >
          <Plus className="size-3.5" />
          Add condition
        </Button>
        {depth < 3 ? (
          <Button
            variant="ghost"
            size="sm"
            className="h-7"
            onClick={() =>
              onChange({ ...value, rules: [...value.rules, createGroup(fields)] })
            }
          >
            <Plus className="size-3.5" />
            Add group
          </Button>
        ) : null}
        {depth === 0 && value.rules.length > 0 ? (
          <Button
            variant="ghost"
            size="sm"
            className="ml-auto h-7 text-muted-foreground"
            onClick={() => onChange(emptyGroup())}
          >
            <Trash2 className="size-3.5" />
            Clear all
          </Button>
        ) : null}
      </div>
    </div>
  );
}

export { countConditions };
