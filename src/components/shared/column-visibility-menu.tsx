"use client";

import type { VisibilityState } from "@tanstack/react-table";
import { SlidersHorizontal } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

export interface ToggleableColumn {
  id: string;
  label: string;
}

interface ColumnVisibilityMenuProps {
  columns: ToggleableColumn[];
  value: VisibilityState;
  onChange: (value: VisibilityState) => void;
}

export function ColumnVisibilityMenu({
  columns,
  value,
  onChange,
}: ColumnVisibilityMenuProps) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          variant="outline"
          size="sm"
          className="hidden h-9 gap-1.5 md:inline-flex sm:h-8"
        >
          <SlidersHorizontal className="size-3.5" />
          <span className="hidden sm:inline">Columns</span>
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-48">
        <DropdownMenuLabel>Visible columns</DropdownMenuLabel>
        <DropdownMenuSeparator />
        {columns.map((column) => (
          <DropdownMenuCheckboxItem
            key={column.id}
            checked={value[column.id] !== false}
            onCheckedChange={(checked) =>
              onChange({ ...value, [column.id]: Boolean(checked) })
            }
            onSelect={(event) => event.preventDefault()}
          >
            {column.label}
          </DropdownMenuCheckboxItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
