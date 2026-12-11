import { cn } from "@/utils/cn";
import type { SortSpec } from "@/utils/tableSort";
import { Button } from "./Buttons";
import { Select } from "./Select";

export interface MobileSortOption {
  value: string;
  label: string;
}

interface MobileSortBarProps {
  options: MobileSortOption[];
  sorts: SortSpec[];
  onSort: (column: string) => void;
  onReset: () => void;
  className?: string;
}

/**
 * Pengganti header tabel yang bisa diklik saat tabel disembunyikan di layar kecil.
 * Memakai handler sort yang sama dengan tabel desktop.
 */
export function MobileSortBar({
  options,
  sorts,
  onSort,
  onReset,
  className,
}: MobileSortBarProps) {
  const primary = sorts[0];

  return (
    <div className={cn("flex items-center gap-2 md:hidden", className)}>
      <Select
        aria-label="Urutkan data"
        value={primary?.column ?? ""}
        onValueChange={onSort}
        containerClassName="min-w-0 flex-1"
        options={options.map((option) => ({
          value: option.value,
          label: `${option.label} ${
            primary?.column === option.value
              ? primary.direction === "asc"
                ? "▲"
                : "▼"
              : ""
          }`.trim(),
        }))}
      />
      <Button
        type="button"
        variant="text"
        size="sm"
        onClick={onReset}
        className="shrink-0"
      >
        Reset
      </Button>
    </div>
  );
}
