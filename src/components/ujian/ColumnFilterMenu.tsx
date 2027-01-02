import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Filter } from "lucide-react";
import { Button } from "@/components/ui/Buttons";
import { cn } from "@/utils/cn";

export interface SortKolom {
  direction: "asc" | "desc";
  priority: number;
}

interface ColumnFilterMenuProps {
  label: string;
  options: string[];
  filter: string[] | null;
  sort: SortKolom | null;
  onApplyFilter: (values: string[] | null) => void;
  onSort: (direction: "asc" | "desc") => void;
  onClearSort: () => void;
}

function labelNilai(value: string): string {
  return value === "" ? "(kosong)" : value;
}

export function ColumnFilterMenu({
  label,
  options,
  filter,
  sort,
  onApplyFilter,
  onSort,
  onClearSort,
}: ColumnFilterMenuProps) {
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState<Set<string>>(new Set());
  const [cari, setCari] = useState("");
  const [posisi, setPosisi] = useState({ top: 0, left: 0 });
  const triggerRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const semuaRef = useRef<HTMLInputElement>(null);

  const filterAktif = filter !== null;
  const semuaTerpilih = options.every((item) => draft.has(item));
  const sebagianTerpilih =
    draft.size > 0 && draft.size < options.length;

  useEffect(() => {
    if (!open) return;

    const tutup = (event: MouseEvent) => {
      if (
        !menuRef.current?.contains(event.target as Node) &&
        !triggerRef.current?.contains(event.target as Node)
      ) {
        setOpen(false);
      }
    };
    const tombol = (event: globalThis.KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    const gulir = (event: Event) => {
      // Jangan tutup saat user menggulir daftar nilai di dalam menu.
      if (menuRef.current?.contains(event.target as Node)) return;
      setOpen(false);
    };

    document.addEventListener("mousedown", tutup);
    document.addEventListener("keydown", tombol);
    window.addEventListener("scroll", gulir, true);
    window.addEventListener("resize", gulir);

    return () => {
      document.removeEventListener("mousedown", tutup);
      document.removeEventListener("keydown", tombol);
      window.removeEventListener("scroll", gulir, true);
      window.removeEventListener("resize", gulir);
    };
  }, [open]);

  useEffect(() => {
    if (semuaRef.current) {
      semuaRef.current.indeterminate = sebagianTerpilih;
    }
  }, [sebagianTerpilih]);

  const buka = () => {
    const rect = triggerRef.current?.getBoundingClientRect();
    if (!rect) return;

    const lebar = 288;
    const tinggi = 420;
    const left = Math.min(
      Math.max(8, rect.left),
      window.innerWidth - lebar - 8,
    );
    const top =
      rect.bottom + 4 + tinggi > window.innerHeight
        ? Math.max(8, rect.top - tinggi - 4)
        : rect.bottom + 4;

    setPosisi({ top, left });
    setDraft(new Set(filter ?? options));
    setCari("");
    setOpen(true);
  };

  const terapkan = () => {
    const terpilih = options.filter((item) => draft.has(item));
    onApplyFilter(
      terpilih.length === options.length ? null : terpilih,
    );
    setOpen(false);
  };

  const opsiTampil = options.filter((item) =>
    labelNilai(item).toLowerCase().includes(cari.trim().toLowerCase()),
  );

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        onClick={() => (open ? setOpen(false) : buka())}
        aria-label={`Filter ${label}`}
        title={`Filter / urutkan ${label}`}
        className={cn(
          "inline-flex shrink-0 items-center gap-0.5 rounded p-0.5 text-(--md-sys-color-on-surface-variant) transition-colors hover:bg-(--md-sys-color-surface-container-high)",
          (filterAktif || sort) && "text-(--md-sys-color-primary)",
        )}
      >
        <Filter className="size-3.5" />
        {sort && (
          <span className="text-[9px] font-bold leading-none">
            {sort.direction === "asc" ? "↑" : "↓"}
            {sort.priority}
          </span>
        )}
      </button>

      {open &&
        createPortal(
          <div
            ref={menuRef}
            role="dialog"
            aria-label={`Filter ${label}`}
            style={{ top: posisi.top, left: posisi.left }}
            className="animate-popover-in fixed z-[100] w-72 rounded-(--md-sys-shape-corner-medium) border border-(--md-sys-color-outline-variant) bg-(--md-sys-color-surface-container-high) p-2 text-(--md-sys-color-on-surface) shadow-2xl"
          >
            <p className="px-1 pb-1 text-xs font-bold">
              Filter: {label}
            </p>

            <div className="space-y-0.5">
              <button
                type="button"
                onClick={() => {
                  onSort("asc");
                  setOpen(false);
                }}
                className={cn(
                  "flex w-full items-center gap-2 rounded px-2 py-1.5 text-left text-xs hover:bg-(--md-sys-color-surface-container)",
                  sort?.direction === "asc" &&
                    "bg-(--md-sys-color-surface-container) font-semibold text-(--md-sys-color-primary)",
                )}
              >
                <span className="w-3 text-center">↑</span>
                Sort Ascending
              </button>
              <button
                type="button"
                onClick={() => {
                  onSort("desc");
                  setOpen(false);
                }}
                className={cn(
                  "flex w-full items-center gap-2 rounded px-2 py-1.5 text-left text-xs hover:bg-(--md-sys-color-surface-container)",
                  sort?.direction === "desc" &&
                    "bg-(--md-sys-color-surface-container) font-semibold text-(--md-sys-color-primary)",
                )}
              >
                <span className="w-3 text-center">↓</span>
                Sort Descending
              </button>
              {sort && (
                <button
                  type="button"
                  onClick={() => {
                    onClearSort();
                    setOpen(false);
                  }}
                  className="flex w-full items-center gap-2 rounded px-2 py-1.5 text-left text-xs text-red-600 hover:bg-red-50 dark:text-red-400 dark:hover:bg-red-950/30"
                >
                  <span className="w-3 text-center">×</span>
                  Hapus dari urutan (prioritas {sort.priority})
                </button>
              )}
            </div>

            <div className="my-2 border-t border-(--md-sys-color-outline-variant)" />

            <input
              type="search"
              value={cari}
              onChange={(event) => setCari(event.target.value)}
              title="Cari nilai..."
              className="w-full rounded-(--md-sys-shape-corner-small) border border-(--md-sys-color-outline) bg-(--md-sys-color-surface) px-2 py-1.5 text-xs text-(--md-sys-color-on-surface) focus:border-(--md-sys-color-primary) focus:outline-none"
            />

            <label className="mt-2 flex cursor-pointer items-center gap-2 rounded px-2 py-1.5 text-xs font-semibold hover:bg-(--md-sys-color-surface-container)">
              <input
                ref={semuaRef}
                type="checkbox"
                checked={semuaTerpilih}
                onChange={() =>
                  setDraft(
                    semuaTerpilih
                      ? new Set()
                      : new Set(options),
                  )
                }
                className="size-3.5 cursor-pointer accent-(--md-sys-color-primary)"
              />
              <span>Select All</span>
            </label>

            <div className="max-h-48 overflow-y-auto">
              {opsiTampil.length === 0 ? (
                <p className="px-2 py-2 text-xs text-(--md-sys-color-on-surface-variant)">
                  Tidak ada nilai yang cocok.
                </p>
              ) : (
                opsiTampil.map((item) => (
                  <label
                    key={item}
                    className="flex cursor-pointer items-center gap-2 rounded px-2 py-1.5 text-xs hover:bg-(--md-sys-color-surface-container)"
                  >
                    <input
                      type="checkbox"
                      checked={draft.has(item)}
                      onChange={() =>
                        setDraft((current) => {
                          const next = new Set(current);
                          if (next.has(item)) next.delete(item);
                          else next.add(item);
                          return next;
                        })
                      }
                      className="size-3.5 cursor-pointer accent-(--md-sys-color-primary)"
                    />
                    <span className="truncate">{labelNilai(item)}</span>
                  </label>
                ))
              )}
            </div>

            <div className="mt-2 flex items-center justify-between border-t border-(--md-sys-color-outline-variant) pt-2">
              <Button
                variant="text"
                size="sm"
                onClick={() => {
                  onApplyFilter(null);
                  setOpen(false);
                }}
              >
                Clear Filter
              </Button>
              <Button variant="filled" size="sm" onClick={terapkan}>
                Apply
              </Button>
            </div>
          </div>,
          document.body,
        )}
    </>
  );
}
