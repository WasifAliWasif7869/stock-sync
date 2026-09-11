"use client";

import { useMemo } from "react";
import { X } from "lucide-react";
import {
  BINARY_OPERATORS,
  LIST_OPERATORS,
  NULLARY_OPERATORS,
  type FilterCondition,
  type FilterOperator,
} from "@/lib/filters/types";
import { OPERATOR_LABELS, type FilterFieldMeta } from "@/components/filters/types";
import { useBrands } from "@/modules/brands/api";
import { flattenCategories, useCategoryTree } from "@/modules/categories/api";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectLabel,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

interface FilterConditionRowProps {
  condition: FilterCondition;
  fields: FilterFieldMeta[];
  onChange: (condition: FilterCondition) => void;
  onRemove: () => void;
}

export function FilterConditionRow({
  condition,
  fields,
  onChange,
  onRemove,
}: FilterConditionRowProps) {
  const field = fields.find((entry) => entry.key === condition.field) ?? fields[0];

  const grouped = useMemo(() => {
    const map = new Map<string, FilterFieldMeta[]>();
    for (const entry of fields) {
      const list = map.get(entry.group) ?? [];
      list.push(entry);
      map.set(entry.group, list);
    }
    return [...map.entries()];
  }, [fields]);

  const changeField = (key: string) => {
    const next = fields.find((entry) => entry.key === key);
    if (!next) return;
    onChange({
      ...condition,
      field: key,
      operator: next.operators[0],
      value: "",
      value2: undefined,
    });
  };

  const changeOperator = (operator: FilterOperator) => {
    onChange({
      ...condition,
      operator,
      ...(NULLARY_OPERATORS.includes(operator)
        ? { value: undefined, value2: undefined }
        : {}),
      ...(BINARY_OPERATORS.includes(operator) ? {} : { value2: undefined }),
    });
  };

  const needsValue = field && !NULLARY_OPERATORS.includes(condition.operator);
  const needsSecond = BINARY_OPERATORS.includes(condition.operator);

  return (
    <div className="flex flex-wrap items-center gap-1.5 rounded-md border bg-background p-1.5">
      <Select value={field?.key} onValueChange={changeField}>
        <SelectTrigger size="sm" className="h-7 w-[150px] shrink-0">
          <SelectValue placeholder="Field" />
        </SelectTrigger>
        <SelectContent>
          {grouped.map(([group, entries]) => (
            <SelectGroup key={group}>
              <SelectLabel>{group}</SelectLabel>
              {entries.map((entry) => (
                <SelectItem key={entry.key} value={entry.key}>
                  {entry.label}
                </SelectItem>
              ))}
            </SelectGroup>
          ))}
        </SelectContent>
      </Select>

      <Select
        value={condition.operator}
        onValueChange={(value) => changeOperator(value as FilterOperator)}
      >
        <SelectTrigger size="sm" className="h-7 w-[170px] shrink-0">
          <SelectValue placeholder="Condition" />
        </SelectTrigger>
        <SelectContent>
          {(field?.operators ?? []).map((operator) => (
            <SelectItem key={operator} value={operator}>
              {OPERATOR_LABELS[operator]}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>

      {needsValue && field ? (
        <ValueInput
          field={field}
          operator={condition.operator}
          value={condition.value}
          onChange={(value) => onChange({ ...condition, value })}
        />
      ) : null}

      {needsSecond && field ? (
        <>
          <span className="text-xs text-muted-foreground">and</span>
          <ValueInput
            field={field}
            operator={condition.operator}
            value={condition.value2}
            onChange={(value) => onChange({ ...condition, value2: value })}
          />
        </>
      ) : null}

      <Button
        variant="ghost"
        size="icon"
        className="ml-auto size-7 shrink-0 text-muted-foreground"
        onClick={onRemove}
      >
        <X className="size-3.5" />
        <span className="sr-only">Remove condition</span>
      </Button>
    </div>
  );
}

function ValueInput({
  field,
  operator,
  value,
  onChange,
}: {
  field: FilterFieldMeta;
  operator: FilterOperator;
  value: FilterCondition["value"];
  onChange: (value: FilterCondition["value"]) => void;
}) {
  const categories = useCategoryTree();
  const brands = useBrands();

  const asText = Array.isArray(value) ? value.join(",") : (value ?? "");

  if (field.optionsSource === "categories" || field.kind === "category") {
    const options = flattenCategories(categories.data?.tree ?? []);
    if (LIST_OPERATORS.includes(operator)) {
      return (
        <Input
          className="h-7 min-w-[160px] flex-1"
          placeholder="Comma-separated category ids"
          value={String(asText)}
          onChange={(event) => onChange(event.target.value)}
        />
      );
    }
    return (
      <Select value={String(value ?? "")} onValueChange={onChange}>
        <SelectTrigger size="sm" className="h-7 min-w-[160px] flex-1">
          <SelectValue placeholder="Select category" />
        </SelectTrigger>
        <SelectContent>
          {options.map((option) => (
            <SelectItem key={option.id} value={option.id}>
              {option.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    );
  }

  if (field.optionsSource === "brands") {
    if (LIST_OPERATORS.includes(operator)) {
      return (
        <Input
          className="h-7 min-w-[160px] flex-1"
          placeholder="Comma-separated brand ids"
          value={String(asText)}
          onChange={(event) => onChange(event.target.value)}
        />
      );
    }
    return (
      <Select value={String(value ?? "")} onValueChange={onChange}>
        <SelectTrigger size="sm" className="h-7 min-w-[160px] flex-1">
          <SelectValue placeholder="Select brand" />
        </SelectTrigger>
        <SelectContent>
          {(brands.data?.rows ?? []).map((brand) => (
            <SelectItem key={brand.id} value={brand.id}>
              {brand.name}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    );
  }

  if (field.options && field.options.length > 0) {
    return (
      <Select value={String(value ?? "")} onValueChange={onChange}>
        <SelectTrigger size="sm" className="h-7 min-w-[140px] flex-1">
          <SelectValue placeholder="Select value" />
        </SelectTrigger>
        <SelectContent>
          {field.options.map((option) => (
            <SelectItem key={option.value} value={option.value}>
              {option.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    );
  }

  if (field.kind === "date") {
    return (
      <Input
        type="date"
        className="h-7 min-w-[140px]"
        value={String(asText)}
        onChange={(event) => onChange(event.target.value)}
      />
    );
  }

  if (field.kind === "number" || field.kind === "money" || field.kind === "stock") {
    return (
      <Input
        type="number"
        inputMode="decimal"
        step="any"
        className="h-7 min-w-[110px]"
        placeholder="0"
        value={String(asText)}
        onChange={(event) => onChange(event.target.value)}
      />
    );
  }

  return (
    <Input
      className="h-7 min-w-[160px] flex-1"
      placeholder="Value"
      value={String(asText)}
      onChange={(event) => onChange(event.target.value)}
    />
  );
}
