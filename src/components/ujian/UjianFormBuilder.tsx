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
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { GripVertical } from "lucide-react";
import { Card } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Buttons";
import { ActionIconButton } from "@/components/ui/ActionIconButton";
import {
  LABEL_CAKUPAN,
  LABEL_KATEGORI_RESMI,
  LABEL_KOMPONEN_TIPE,
  TIPE_BERBOBOT,
  type UjianKomponen,
} from "@/utils/ujian";

interface UjianFormBuilderProps {
  komponen: UjianKomponen[];
  bisaUbah: boolean;
  onChange: (komponen: UjianKomponen[]) => void;
  onAdd: () => void;
  onEdit: (komponen: UjianKomponen) => void;
  onDelete: (komponen: UjianKomponen) => void;
}

export function UjianFormBuilder({
  komponen,
  bisaUbah,
  onChange,
  onAdd,
  onEdit,
  onDelete,
}: UjianFormBuilderProps) {
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 4 } }),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
    }),
  );

  const handleDragEnd = ({ active, over }: DragEndEvent) => {
    if (!over || active.id === over.id) return;

    const oldIndex = komponen.findIndex((item) => item.id === active.id);
    const newIndex = komponen.findIndex((item) => item.id === over.id);
    if (oldIndex === -1 || newIndex === -1) return;

    onChange(arrayMove(komponen, oldIndex, newIndex));
  };

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-lg font-bold text-(--md-sys-color-on-surface)">
            Kolom Penilaian
          </h2>
          <p className="text-xs text-(--md-sys-color-on-surface-variant)">
            Geser kartu untuk mengubah urutan kolom pada tabel nilai.
          </p>
        </div>
        <Button variant="filled" size="sm" onClick={onAdd} disabled={!bisaUbah}>
          + Tambah Kolom
        </Button>
      </div>

      {komponen.length === 0 ? (
        <Card
          variant="outlined"
          className="flex flex-col items-center gap-3 border-dashed py-10 text-center"
        >
          <p className="text-sm text-(--md-sys-color-on-surface-variant)">
            Belum ada kolom penilaian. Mulai dengan menambahkan satu kolom.
          </p>
          <Button
            variant="outlined"
            size="sm"
            onClick={onAdd}
            disabled={!bisaUbah}
          >
            + Tambah Kolom Pertama
          </Button>
        </Card>
      ) : (
        <DndContext
          sensors={sensors}
          collisionDetection={closestCenter}
          onDragEnd={handleDragEnd}
        >
          <SortableContext
            items={komponen.map((item) => item.id)}
            strategy={verticalListSortingStrategy}
          >
            <div className="space-y-2">
              {komponen.map((item, index) => (
                <SortableKomponenCard
                  key={item.id}
                  komponen={item}
                  nomor={index + 1}
                  bisaUbah={bisaUbah}
                  onEdit={() => onEdit(item)}
                  onDelete={() => onDelete(item)}
                />
              ))}
            </div>
          </SortableContext>
        </DndContext>
      )}
    </div>
  );
}

function SortableKomponenCard({
  komponen,
  nomor,
  bisaUbah,
  onEdit,
  onDelete,
}: {
  komponen: UjianKomponen;
  nomor: number;
  bisaUbah: boolean;
  onEdit: () => void;
  onDelete: () => void;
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
    <Card
      ref={setNodeRef}
      variant="outlined"
      style={{
        transform: CSS.Transform.toString(transform),
        transition,
      }}
      className={`flex items-start gap-3 ${
        isDragging ? "z-10 opacity-70 shadow-lg" : ""
      }`}
    >
      <button
        type="button"
        className="mt-0.5 cursor-grab touch-none rounded p-1 text-(--md-sys-color-on-surface-variant) hover:bg-(--md-sys-color-surface-container-high) active:cursor-grabbing disabled:cursor-not-allowed disabled:opacity-40"
        aria-label={`Geser kolom ${komponen.label}`}
        disabled={!bisaUbah}
        {...attributes}
        {...listeners}
      >
        <GripVertical className="size-4" />
      </button>

      <div className="min-w-0 flex-1 space-y-1.5">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs font-semibold text-(--md-sys-color-on-surface-variant)">
            {nomor}.
          </span>
          <span className="font-semibold text-(--md-sys-color-on-surface)">
            {komponen.label}
          </span>
          {/* <span className="font-mono text-[11px] text-(--md-sys-color-on-surface-variant)">
            {komponen.key}
          </span> */}
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <Badge
            tone={
              komponen.cakupan === "kelompok"
                ? "warning"
                : komponen.cakupan === "plug"
                  ? "info"
                  : "neutral"
            }
          >
            {LABEL_CAKUPAN[komponen.cakupan]}
          </Badge>
          <Badge tone="info">{LABEL_KOMPONEN_TIPE[komponen.tipe]}</Badge>
          {TIPE_BERBOBOT.includes(komponen.tipe) && (
            <Badge tone="neutral">Bobot {komponen.bobot}%</Badge>
          )}
          {(komponen.tipe === "angka" || komponen.tipe === "rentang") && (
            <Badge tone="neutral">0–100</Badge>
          )}
          {komponen.tipe === "rentang" &&
            (komponen.labelMin || komponen.labelMax) && (
              <Badge tone="neutral">
                {komponen.labelMin || "Min"} → {komponen.labelMax || "Max"}
              </Badge>
            )}
          {komponen.tipe === "timer" && (
            <Badge tone="neutral">
              {komponen.aturanWaktu.length} aturan waktu
            </Badge>
          )}
          {komponen.kategoriResmi && (
            <Badge tone="info">
              {LABEL_KATEGORI_RESMI[komponen.kategoriResmi]}
            </Badge>
          )}
          {komponen.wajib ? (
            <Badge tone="warning">Wajib</Badge>
          ) : (
            <Badge tone="neutral">Opsional</Badge>
          )}
        </div>

        {komponen.deskripsi && (
          <p className="text-xs text-(--md-sys-color-on-surface-variant)">
            {komponen.deskripsi}
          </p>
        )}
      </div>

      <div className="flex shrink-0 gap-1">
        <ActionIconButton
          symbol="✎"
          label={`Edit kolom ${komponen.label}`}
          onClick={onEdit}
          disabled={!bisaUbah}
        />
        <ActionIconButton
          symbol="🗑"
          label={`Hapus kolom ${komponen.label}`}
          tone="danger"
          onClick={onDelete}
          disabled={!bisaUbah}
        />
      </div>
    </Card>
  );
}
