import {
  useEffect,
  useRef,
  useState,
  type KeyboardEvent,
} from "react";
import {
  DndContext,
  KeyboardSensor,
  PointerSensor,
  closestCenter,
  useSensor,
  useSensors,
  type DragEndEvent,
} from "@dnd-kit/core";
import {
  SortableContext,
  arrayMove,
  horizontalListSortingStrategy,
  sortableKeyboardCoordinates,
  useSortable,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { GripVertical } from "lucide-react";
import { Badge, type BadgeTone } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Buttons";
import { Card } from "@/components/ui/Card";
import { Input } from "@/components/ui/Input";
import {
  ColumnFilterMenu,
  type SortKolom,
} from "@/components/ujian/ColumnFilterMenu";
import type {
  FilterState,
  SheetParams,
  SheetSection,
  SortState,
} from "@/services/ujian";
import { cn } from "@/utils/cn";
import {
  LABEL_CAKUPAN,
  LABEL_STATUS_PENILAIAN,
  formatDurasi,
  nilaiValid,
  parseDurasi,
  parseRentang,
  totalBobot,
  type CakupanPenilaian,
  type NilaiKomponen,
  type UjianKomponen,
} from "@/utils/ujian";

interface UjianNilaiTableProps {
  sections: SheetSection[];
  params: SheetParams;
  isLoading: boolean;
  bisaIsi: boolean;
  bisaUbah: boolean;
  onParamsChange: (params: SheetParams) => void;
  onNilaiChange: (
    cakupan: CakupanPenilaian,
    entitas: string,
    key: string,
    value: NilaiKomponen | "",
  ) => void;
  onReorder: (
    cakupan: CakupanPenilaian,
    urutan: UjianKomponen[],
  ) => void;
}

const STICKY_HEADER =
  "sticky left-0 top-0 z-30 bg-(--md-sys-color-surface-container-high)";
const STICKY_BODY = "sticky left-0 z-10 bg-(--md-sys-color-surface)";

const CAKUPAN_TONE: Record<CakupanPenilaian, BadgeTone> = {
  individu: "neutral",
  kelompok: "warning",
  plug: "info",
};

interface KolomEntitas {
  key: string;
  label: string;
  className?: string;
  align?: "left" | "center";
}

function kolomEntitas(cakupan: CakupanPenilaian): KolomEntitas[] {
  if (cakupan === "individu") {
    return [
      { key: "nim", label: "NIM", className: "w-[1%] whitespace-nowrap", align: "center" },
      { key: "nama", label: "Nama", className: "w-[1%] whitespace-nowrap" },
      { key: "kelompok", label: "Kelompok", className: "w-[1%] whitespace-nowrap" },
      { key: "plug", label: "Plug", className: "w-[1%] whitespace-nowrap", align: "center" },
    ];
  }

  if (cakupan === "kelompok") {
    return [
      { key: "kelompok", label: "Kelompok", className: "w-[1%] whitespace-nowrap" },
      { key: "plug", label: "Plug", className: "w-[1%] whitespace-nowrap", align: "center" },
      { key: "anggota", label: "Anggota", className: "w-[1%] whitespace-nowrap", align: "center" },
    ];
  }

  return [
    { key: "plug", label: "Plug", className: "w-[1%] whitespace-nowrap" },
    { key: "jumlah", label: "Mahasiswa", className: "w-[1%] whitespace-nowrap", align: "center" },
  ];
}

/** Navigasi sel seperti worksheet: panah, Enter, Home/End, Escape. */
function navigasiSel(
  event: KeyboardEvent<HTMLElement>,
  totalBaris: number,
  totalKolom: number,
): void {
  const element = event.currentTarget;
  const table = element.closest("table");
  const isSelect = element.tagName === "SELECT";
  const isRange =
    element instanceof HTMLInputElement && element.type === "range";
  const kontrolSendiri = isSelect || isRange;
  let row = Number(element.dataset.row);
  let col = Number(element.dataset.col);

  if (!table || Number.isNaN(row) || Number.isNaN(col)) return;

  switch (event.key) {
    case "ArrowUp":
      if (kontrolSendiri) return;
      row -= 1;
      break;
    case "ArrowDown":
      if (kontrolSendiri) return;
      row += 1;
      break;
    case "Enter":
      row += event.shiftKey ? -1 : 1;
      break;
    case "ArrowLeft":
      if (kontrolSendiri) return;
      col -= 1;
      break;
    case "ArrowRight":
      if (kontrolSendiri) return;
      col += 1;
      break;
    case "Home":
      if (kontrolSendiri) return;
      col = 0;
      break;
    case "End":
      if (kontrolSendiri) return;
      col = totalKolom - 1;
      break;
    case "Escape":
      event.preventDefault();
      element.blur();
      return;
    default:
      return;
  }

  event.preventDefault();

  if (row < 0 || row >= totalBaris || col < 0 || col >= totalKolom) return;

  const target = table.querySelector<HTMLElement>(
    `[data-cell="${row}-${col}"]`,
  );
  if (!target) return;

  target.focus();
  if (target instanceof HTMLInputElement && target.type !== "checkbox") {
    target.select();
  }
}

export function UjianNilaiTable({
  sections,
  params,
  isLoading,
  bisaIsi,
  bisaUbah,
  onParamsChange,
  onNilaiChange,
  onReorder,
}: UjianNilaiTableProps) {
  const [search, setSearch] = useState(params.search);
  const [filters, setFilters] = useState<FilterState>(params.filters);
  const [sorts, setSorts] = useState<SortState>(params.sorts);

  const kirimParams = (
    nextSearch = search,
    nextFilters = filters,
    nextSorts = sorts,
  ) => {
    onParamsChange({
      search: nextSearch,
      filters: nextFilters,
      sorts: nextSorts,
    });
  };

  const ubahFilter = (
    cakupan: CakupanPenilaian,
    key: string,
    values: string[] | null,
  ) => {
    const sectionFilters = { ...(filters[cakupan] ?? {}) };

    if (values === null) delete sectionFilters[key];
    else sectionFilters[key] = values;

    const next = { ...filters, [cakupan]: sectionFilters };
    setFilters(next);
    kirimParams(search, next, sorts);
  };

  const ubahSort = (
    cakupan: CakupanPenilaian,
    key: string,
    direction: "asc" | "desc",
  ) => {
    const current = sorts[cakupan] ?? [];
    const ada = current.find((item) => item.key === key);
    const nextSection = ada
      ? current.map((item) =>
          item.key === key ? { ...item, direction } : item,
        )
      : [...current, { key, direction }];
    const next = { ...sorts, [cakupan]: nextSection };
    setSorts(next);
    kirimParams(search, filters, next);
  };

  const hapusSort = (cakupan: CakupanPenilaian, key: string) => {
    const nextSection = (sorts[cakupan] ?? []).filter(
      (item) => item.key !== key,
    );
    const next = { ...sorts, [cakupan]: nextSection };
    setSorts(next);
    kirimParams(search, filters, next);
  };

  const resetSection = (cakupan: CakupanPenilaian) => {
    const nextFilters = { ...filters };
    const nextSorts = { ...sorts };
    delete nextFilters[cakupan];
    delete nextSorts[cakupan];
    setFilters(nextFilters);
    setSorts(nextSorts);
    kirimParams(search, nextFilters, nextSorts);
  };

  const cari = (value: string) => {
    setSearch(value);
    kirimParams(value, filters, sorts);
  };

  if (sections.length === 0) {
    return (
      <Card
        variant="outlined"
        className="border-dashed py-10 text-center text-sm text-(--md-sys-color-on-surface-variant)"
      >
        {isLoading
          ? "Memuat data penilaian..."
          : "Belum ada kolom penilaian. Tambahkan kolom di tab Susun Form."}
      </Card>
    );
  }

  const ringkasan = sections
    .map(
      (section) =>
        `${section.baris.length} ${LABEL_CAKUPAN[section.cakupan].toLowerCase()}`,
    )
    .join(" · ");

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-xs text-(--md-sys-color-on-surface-variant)">
          {ringkasan}
          {isLoading && " · memuat..."}
          {bisaUbah &&
            " · klik ikon filter di header untuk filter/sort · panah/Enter untuk pindah sel"}
        </p>
        <Input
          type="search"
          value={search}
          onChange={(event) => cari(event.target.value)}
          title="Cari nama, NIM, kelompok, plug, atau nilai..."
          containerClassName="w-full sm:w-80"
        />
      </div>

      {sections.map((section) => (
        <SectionTable
          key={section.cakupan}
          section={section}
          isLoading={isLoading}
          bisaIsi={bisaIsi}
          bisaUbah={bisaUbah}
          filters={filters[section.cakupan] ?? {}}
          sorts={sorts[section.cakupan] ?? []}
          onFilterChange={(key, values) =>
            ubahFilter(section.cakupan, key, values)
          }
          onSortChange={(key, direction) =>
            ubahSort(section.cakupan, key, direction)
          }
          onClearSort={(key) => hapusSort(section.cakupan, key)}
          onReset={() => resetSection(section.cakupan)}
          onNilaiChange={onNilaiChange}
          onReorder={onReorder}
        />
      ))}
    </div>
  );
}

function SectionTable({
  section,
  isLoading,
  bisaIsi,
  bisaUbah,
  filters,
  sorts,
  onFilterChange,
  onSortChange,
  onClearSort,
  onReset,
  onNilaiChange,
  onReorder,
}: {
  section: SheetSection;
  isLoading: boolean;
  bisaIsi: boolean;
  bisaUbah: boolean;
  filters: Record<string, string[]>;
  sorts: Array<{ key: string; direction: "asc" | "desc" }>;
  onFilterChange: (key: string, values: string[] | null) => void;
  onSortChange: (key: string, direction: "asc" | "desc") => void;
  onClearSort: (key: string) => void;
  onReset: () => void;
  onNilaiChange: UjianNilaiTableProps["onNilaiChange"];
  onReorder: UjianNilaiTableProps["onReorder"];
}) {
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 4 } }),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
    }),
  );

  const handleDragEnd = ({ active, over }: DragEndEvent) => {
    if (!bisaUbah || !over || active.id === over.id) return;

    const oldIndex = section.komponen.findIndex(
      (item) => item.id === active.id,
    );
    const newIndex = section.komponen.findIndex((item) => item.id === over.id);
    if (oldIndex === -1 || newIndex === -1) return;

    onReorder(
      section.cakupan,
      arrayMove(section.komponen, oldIndex, newIndex),
    );
  };

  const entitas = kolomEntitas(section.cakupan);
  const filterAktif = Object.keys(filters).length > 0 || sorts.length > 0;

  const sortUntuk = (key: string): SortKolom | null => {
    const index = sorts.findIndex((item) => item.key === key);
    if (index === -1) return null;
    return { direction: sorts[index].direction, priority: index + 1 };
  };

  const labelKolom = (key: string): string => {
    const entitasItem = entitas.find((item) => item.key === key);
    if (entitasItem) return entitasItem.label;

    const komponen = section.komponen.find(
      (item) => `komponen:${item.id}` === key,
    );
    return komponen?.label ?? key;
  };

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center gap-2">
        <h3 className="text-sm font-bold text-(--md-sys-color-on-surface)">
          {section.judul}
        </h3>
        <Badge tone={CAKUPAN_TONE[section.cakupan]}>
          {section.komponen.length} kolom
        </Badge>
        <span className="text-xs text-(--md-sys-color-on-surface-variant)">
          bobot {totalBobot(section.komponen)}%
        </span>
        <span className="text-xs text-(--md-sys-color-on-surface-variant)">
          {section.baris.length}/{section.totalBaris} baris
        </span>
        {filterAktif && (
          <Button
            variant="text"
            size="sm"
            onClick={onReset}
            className="ml-auto"
          >
            Reset filter & sort
          </Button>
        )}
        {isLoading && (
          <span className="text-[11px] text-(--md-sys-color-on-surface-variant)">
            Memuat...
          </span>
        )}
      </div>

      {sorts.length > 0 && (
        <p className="text-[11px] text-(--md-sys-color-on-surface-variant)">
          Urut:{" "}
          {sorts
            .map(
              (sort, index) =>
                `${index + 1}. ${labelKolom(sort.key)} ${
                  sort.direction === "asc" ? "↑" : "↓"
                }`,
            )
            .join(" · ")}
        </p>
      )}

      <Card variant="outlined" className="max-h-[60vh] overflow-auto p-0">
        <DndContext
          sensors={sensors}
          collisionDetection={closestCenter}
          onDragEnd={handleDragEnd}
        >
          <table className="w-max min-w-full border-separate border-spacing-0 text-left text-sm">
            <thead className="text-xs uppercase text-(--md-sys-color-on-surface-variant)">
              <tr>
                {entitas.map((item, index) => (
                  <th
                    key={item.key}
                    className={cn(
                      "sticky top-0 z-20 border-b border-r border-(--md-sys-color-outline-variant) bg-(--md-sys-color-surface-container-high) px-3 py-2 font-semibold",
                      item.className,
                      index === 0 && STICKY_HEADER,
                    )}
                  >
                    <div
                      className={cn(
                        "flex items-center gap-1",
                        item.align === "center" && "justify-center",
                      )}
                    >
                      <span className="whitespace-nowrap">{item.label}</span>
                      <ColumnFilterMenu
                        label={item.label}
                        options={section.filterOptions[item.key] ?? []}
                        filter={filters[item.key] ?? null}
                        sort={sortUntuk(item.key)}
                        onApplyFilter={(values) =>
                          onFilterChange(item.key, values)
                        }
                        onSort={(direction) =>
                          onSortChange(item.key, direction)
                        }
                        onClearSort={() => onClearSort(item.key)}
                      />
                    </div>
                  </th>
                ))}

                <SortableContext
                  items={section.komponen.map((item) => item.id)}
                  strategy={horizontalListSortingStrategy}
                >
                  {section.komponen.map((item) => (
                    <SortableKolomTh
                      key={item.id}
                      komponen={item}
                      bisaUbah={bisaUbah}
                      options={
                        section.filterOptions[`komponen:${item.id}`] ?? []
                      }
                      filter={filters[`komponen:${item.id}`] ?? null}
                      sort={sortUntuk(`komponen:${item.id}`)}
                      onApplyFilter={(values) =>
                        onFilterChange(`komponen:${item.id}`, values)
                      }
                      onSort={(direction) =>
                        onSortChange(`komponen:${item.id}`, direction)
                      }
                      onClearSort={() =>
                        onClearSort(`komponen:${item.id}`)
                      }
                    />
                  ))}
                </SortableContext>

                <th className="sticky top-0 z-20 min-w-20 border-b border-r border-(--md-sys-color-outline-variant) bg-(--md-sys-color-surface-container-high) px-3 py-3 text-center font-semibold">
                  Subtotal
                </th>
                <th className="sticky top-0 z-20 min-w-28 border-b border-r border-(--md-sys-color-outline-variant) bg-(--md-sys-color-surface-container-high) px-3 py-3 text-center font-semibold">
                  Status
                </th>
              </tr>
            </thead>

            <tbody className="text-(--md-sys-color-on-surface)">
              {section.baris.length === 0 ? (
                <tr>
                  <td
                    colSpan={entitas.length + section.komponen.length + 2}
                    className="border-b border-(--md-sys-color-outline-variant) px-4 py-8 text-center text-xs text-(--md-sys-color-on-surface-variant)"
                  >
                    Tidak ada data yang cocok dengan pencarian/filter.
                  </td>
                </tr>
              ) : (
                section.baris.map((row, rowIndex) => (
                  <tr
                    key={row.key}
                    className="hover:bg-(--md-sys-color-surface-container-high)"
                  >
                    {entitas.map((column, index) => (
                      <td
                        key={column.key}
                        className={cn(
                          "border-b border-r border-(--md-sys-color-outline-variant) px-3 py-1.5",
                          column.className,
                          column.align === "center" && "text-center",
                          index === 0 && STICKY_BODY,
                        )}
                      >
                        {row.tampilan[column.key] ?? ""}
                      </td>
                    ))}

                    {section.komponen.map((komponen, colIndex) => (
                      <td
                        key={komponen.id}
                        className={cn(
                          "border-b border-r border-(--md-sys-color-outline-variant) p-0 text-center",
                          komponen.tipe === "rentang" && "min-w-52",
                          komponen.tipe === "timer" && "min-w-36",
                        )}
                      >
                        <NilaiCell
                          komponen={komponen}
                          value={row.nilai[komponen.key]}
                          disabled={!bisaIsi}
                          row={rowIndex}
                          col={colIndex}
                          totalBaris={section.baris.length}
                          totalKolom={section.komponen.length}
                          onChange={(value) =>
                            onNilaiChange(
                              section.cakupan,
                              row.key,
                              komponen.key,
                              value,
                            )
                          }
                        />
                      </td>
                    ))}

                    <td className="border-b border-r border-(--md-sys-color-outline-variant) px-3 py-1.5 text-center font-bold">
                      {row.subtotal ?? "-"}
                    </td>
                    <td className="border-b border-r border-(--md-sys-color-outline-variant) px-3 py-1.5 text-center">
                      <Badge
                        tone={
                          row.status === "lulus"
                            ? "success"
                            : row.status === "gagal"
                              ? "danger"
                              : "neutral"
                        }
                      >
                        {LABEL_STATUS_PENILAIAN[row.status]}
                      </Badge>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </DndContext>
      </Card>
    </div>
  );
}

function SortableKolomTh({
  komponen,
  bisaUbah,
  options,
  filter,
  sort,
  onApplyFilter,
  onSort,
  onClearSort,
}: {
  komponen: UjianKomponen;
  bisaUbah: boolean;
  options: string[];
  filter: string[] | null;
  sort: SortKolom | null;
  onApplyFilter: (values: string[] | null) => void;
  onSort: (direction: "asc" | "desc") => void;
  onClearSort: () => void;
}) {
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id: komponen.id, disabled: !bisaUbah });

  return (
    <th
      ref={setNodeRef}
      style={{
        transform: CSS.Transform.toString(transform),
        transition,
      }}
      className={cn(
        "sticky top-0 z-20 min-w-28 border-b border-r border-(--md-sys-color-outline-variant) bg-(--md-sys-color-surface-container-high) px-2 py-2 text-center font-semibold",
        komponen.tipe === "rentang" && "min-w-52",
        komponen.tipe === "timer" && "min-w-36",
        isDragging && "opacity-70",
      )}
    >
      <div className="flex items-center justify-center gap-1">
        {bisaUbah && (
          <button
            type="button"
            className="cursor-grab touch-none rounded p-0.5 text-(--md-sys-color-on-surface-variant) hover:bg-(--md-sys-color-surface-container-high) active:cursor-grabbing"
            aria-label={`Geser kolom ${komponen.label}`}
            {...attributes}
            {...listeners}
          >
            <GripVertical className="size-3.5" />
          </button>
        )}
        <span className="whitespace-nowrap">{komponen.label}</span>
        {komponen.bobot > 0 && (
          <span className="text-[10px] font-normal normal-case text-(--md-sys-color-on-surface-variant)">
            {komponen.bobot}%
          </span>
        )}
        <ColumnFilterMenu
          label={komponen.label}
          options={options}
          filter={filter}
          sort={sort}
          onApplyFilter={onApplyFilter}
          onSort={onSort}
          onClearSort={onClearSort}
        />
      </div>
    </th>
  );
}

function NilaiCell({
  komponen,
  value,
  disabled,
  row,
  col,
  totalBaris,
  totalKolom,
  onChange,
}: {
  komponen: UjianKomponen;
  value: NilaiKomponen | undefined;
  disabled: boolean;
  row: number;
  col: number;
  totalBaris: number;
  totalKolom: number;
  onChange: (value: NilaiKomponen | "") => void;
}) {
  const invalid = !nilaiValid(komponen, value);
  const dataSel = {
    "data-row": row,
    "data-col": col,
    "data-cell": `${row}-${col}`,
  };
  const handleKeyDown = (event: KeyboardEvent<HTMLElement>) =>
    navigasiSel(event, totalBaris, totalKolom);

  if (komponen.tipe === "timer") {
    return (
      <TimerCell
        komponen={komponen}
        value={value}
        disabled={disabled}
        row={row}
        col={col}
        totalBaris={totalBaris}
        totalKolom={totalKolom}
        onChange={onChange}
      />
    );
  }

  if (komponen.tipe === "rentang") {
    return (
      <RangeCell
        komponen={komponen}
        value={value}
        disabled={disabled}
        row={row}
        col={col}
        totalBaris={totalBaris}
        totalKolom={totalKolom}
        onChange={onChange}
      />
    );
  }

  if (komponen.tipe === "checkbox") {
    return (
      <input
        type="checkbox"
        checked={value === true}
        disabled={disabled}
        onChange={(event) => onChange(event.target.checked)}
        onKeyDown={handleKeyDown}
        aria-label={komponen.label}
        {...dataSel}
        className="mx-auto my-2 size-4 cursor-pointer accent-(--md-sys-color-primary) disabled:cursor-not-allowed"
      />
    );
  }

  if (komponen.tipe === "pilihan") {
    return (
      <select
        value={typeof value === "string" ? value : ""}
        disabled={disabled}
        onChange={(event) => onChange(event.target.value)}
        onKeyDown={handleKeyDown}
        aria-label={komponen.label}
        {...dataSel}
        className={cn(
          "sheet-cell h-9 w-full min-w-20 border-0 bg-transparent px-1.5 text-center text-xs text-(--md-sys-color-on-surface) outline-none transition-colors focus:bg-(--md-sys-color-surface-container-high) focus:ring-2 focus:ring-inset focus:ring-(--md-sys-color-primary) disabled:cursor-not-allowed disabled:opacity-60",
          invalid &&
            "bg-red-50 text-red-700 ring-1 ring-inset ring-red-400 dark:bg-red-950/30 dark:text-red-300",
        )}
      >
        <option value="">-</option>
        {komponen.opsi.map((opsi) => (
          <option key={opsi.label} value={opsi.label}>
            {opsi.label}
          </option>
        ))}
      </select>
    );
  }

  const isAngka = komponen.tipe === "angka";

  const ubahNilai = (mentah: string) => {
    if (isAngka && mentah.trim() !== "") {
      const angka = Number(mentah);
      if (Number.isFinite(angka)) {
        if (angka < 0) {
          onChange("0");
          return;
        }
        if (angka > 100) {
          onChange("100");
          return;
        }
      }
    }

    onChange(mentah);
  };

  return (
    <input
      type={isAngka ? "number" : "text"}
      inputMode={isAngka ? "decimal" : undefined}
      step={isAngka ? "any" : undefined}
      min={isAngka ? 0 : undefined}
      max={isAngka ? 100 : undefined}
      value={typeof value === "string" ? value : ""}
      disabled={disabled}
      onChange={(event) => ubahNilai(event.target.value)}
      onFocus={(event) => event.currentTarget.select()}
      onKeyDown={handleKeyDown}
      title={isAngka ? "Contoh: 85" : komponen.label}
      aria-label={komponen.label}
      {...dataSel}
      className={cn(
        "sheet-cell h-9 w-full min-w-20 border-0 bg-transparent px-2 text-center text-sm text-(--md-sys-color-on-surface) outline-none transition-colors focus:bg-(--md-sys-color-surface-container-high) focus:ring-2 focus:ring-inset focus:ring-(--md-sys-color-primary) disabled:cursor-not-allowed disabled:opacity-60",
        isAngka && "font-mono tabular-nums",
        invalid &&
          "bg-red-50 text-red-700 ring-1 ring-inset ring-red-400 dark:bg-red-950/30 dark:text-red-300",
        "[appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none",
      )}
    />
  );
}

function TimerCell({
  komponen,
  value,
  disabled,
  row,
  col,
  totalBaris,
  totalKolom,
  onChange,
}: {
  komponen: UjianKomponen;
  value: NilaiKomponen | undefined;
  disabled: boolean;
  row: number;
  col: number;
  totalBaris: number;
  totalKolom: number;
  onChange: (value: NilaiKomponen | "") => void;
}) {
  const detikAwal = typeof value === "string" ? Number(value) : NaN;
  const [draft, setDraft] = useState(() =>
    Number.isFinite(detikAwal) && detikAwal >= 0
      ? formatDurasi(detikAwal)
      : "",
  );
  const [berjalan, setBerjalan] = useState(false);
  const [detikJalan, setDetikJalan] = useState(0);
  const mulaiRef = useRef<number | null>(null);
  const invalid = !nilaiValid(komponen, value);

  const ubahDraft = (teks: string) => {
    setDraft(teks);
  };
  const dataSel = {
    "data-row": row,
    "data-col": col,
    "data-cell": `${row}-${col}`,
  };

  useEffect(() => {
    if (!berjalan) return;

    const timer = window.setInterval(() => {
      if (mulaiRef.current !== null) {
        setDetikJalan(
          Math.floor((Date.now() - mulaiRef.current) / 1000),
        );
      }
    }, 250);

    return () => window.clearInterval(timer);
  }, [berjalan]);

  const kembaliKeNilai = () => {
    const angka = typeof value === "string" ? Number(value) : NaN;
    return Number.isFinite(angka) ? formatDurasi(angka) : "";
  };

  const commit = (teks: string) => {
    const detik = parseDurasi(teks);
    if (detik === null) {
      ubahDraft(kembaliKeNilai());
      return;
    }

    ubahDraft(formatDurasi(detik));
    onChange(String(detik));
  };

  const toggleStopwatch = () => {
    if (disabled) return;

    if (!berjalan) {
      mulaiRef.current = Date.now();
      setDetikJalan(0);
      setBerjalan(true);
      return;
    }

    const total = mulaiRef.current
      ? Math.floor((Date.now() - mulaiRef.current) / 1000)
      : detikJalan;

    mulaiRef.current = null;
    setBerjalan(false);
    setDetikJalan(0);
    ubahDraft(formatDurasi(total));
    onChange(String(total));
  };

  return (
    <div className="flex items-center">
      <input
        type="text"
        value={berjalan ? formatDurasi(detikJalan) : draft}
        disabled={disabled}
        readOnly={berjalan}
        onChange={(event) => {
          const teks = event.target.value;
          ubahDraft(teks);

          if (!berjalan) {
            const detik = parseDurasi(teks);
            if (detik !== null) onChange(String(detik));
          }
        }}
        onBlur={(event) => {
          if (!berjalan) commit(event.currentTarget.value);
        }}
        onFocus={(event) => event.currentTarget.select()}
        onKeyDown={(event) => {
          if (!berjalan && event.key === "Enter") {
            commit(event.currentTarget.value);
          }
          navigasiSel(event, totalBaris, totalKolom);
        }}
        title="Contoh: 00:00"
        aria-label={komponen.label}
        {...dataSel}
        className={cn(
          "sheet-cell h-9 w-full min-w-16 border-0 bg-transparent px-2 text-center font-mono text-sm tabular-nums text-(--md-sys-color-on-surface) outline-none transition-colors focus:bg-(--md-sys-color-surface-container-high) focus:ring-2 focus:ring-inset focus:ring-(--md-sys-color-primary) disabled:cursor-not-allowed disabled:opacity-60",
          invalid &&
            "bg-red-50 text-red-700 ring-1 ring-inset ring-red-400 dark:bg-red-950/30 dark:text-red-300",
        )}
      />
      <button
        type="button"
        tabIndex={-1}
        disabled={disabled}
        onClick={toggleStopwatch}
        title={berjalan ? "Stop stopwatch" : "Mulai stopwatch"}
        aria-label={berjalan ? "Stop stopwatch" : "Mulai stopwatch"}
        className={cn(
          "flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs transition-colors disabled:cursor-not-allowed disabled:opacity-40",
          berjalan
            ? "bg-red-100 text-red-700 dark:bg-red-950/40 dark:text-red-300"
            : "text-(--md-sys-color-on-surface-variant) hover:bg-(--md-sys-color-surface-container-high)",
        )}
      >
        {berjalan ? "■" : "⏱"}
      </button>
    </div>
  );
}

function RangeCell({
  komponen,
  value,
  disabled,
  row,
  col,
  totalBaris,
  totalKolom,
  onChange,
}: {
  komponen: UjianKomponen;
  value: NilaiKomponen | undefined;
  disabled: boolean;
  row: number;
  col: number;
  totalBaris: number;
  totalKolom: number;
  onChange: (value: NilaiKomponen | "") => void;
}) {
  const awal = typeof value === "string" ? parseRentang(value) : null;
  const awalNilai = awal ? Math.round((awal.min + awal.max) / 2) : 50;
  const [nilai, setNilai] = useState(awalNilai);
  const [terisi, setTerisi] = useState(awal !== null);
  const invalid = !nilaiValid(komponen, value);
  const dataSel = {
    "data-row": row,
    "data-col": col,
    "data-cell": `${row}-${col}`,
  };
  const handleKeyDown = (event: KeyboardEvent<HTMLElement>) =>
    navigasiSel(event, totalBaris, totalKolom);

  const ubah = (next: number) => {
    setNilai(next);
    setTerisi(true);
    onChange(String(next));
  };

  return (
    <div className={cn("px-2 py-1", disabled && "opacity-60")}>
      <div className="flex items-center justify-between gap-1 text-[10px] text-(--md-sys-color-on-surface-variant)">
        <span className="truncate">{komponen.labelMin || "Min"}</span>
        <span
          className={cn(
            "shrink-0 font-mono text-xs font-semibold",
            invalid ? "text-red-500" : "text-(--md-sys-color-on-surface)",
          )}
        >
          {terisi ? nilai : "-"}
        </span>
        <span className="truncate text-right">
          {komponen.labelMax || "Max"}
        </span>
      </div>
      <input
        type="range"
        min={0}
        max={100}
        step={1}
        value={nilai}
        disabled={disabled}
        onChange={(event) => ubah(Number(event.target.value))}
        onKeyDown={handleKeyDown}
        aria-label={komponen.label}
        {...dataSel}
        className={cn(
          "h-4 w-full cursor-pointer accent-(--md-sys-color-primary)",
          disabled && "cursor-not-allowed",
        )}
      />
    </div>
  );
}
