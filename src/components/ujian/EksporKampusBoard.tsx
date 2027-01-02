import { useState } from "react";
import {
  DndContext,
  KeyboardSensor,
  PointerSensor,
  useDraggable,
  useDroppable,
  useSensor,
  useSensors,
  type DragEndEvent,
} from "@dnd-kit/core";
import { CSS } from "@dnd-kit/utilities";
import { GripVertical, RotateCcw } from "lucide-react";
import { Badge } from "@/components/ui/Badge";
import { LABEL_KATEGORI_RESMI } from "@/utils/ujian";
import type { KategoriKampus, TipeAgendaEkspor } from "@/services";

export interface KartuAgenda {
  key: string;
  tipe: TipeAgendaEkspor;
  id: number;
  kode: string;
  label: string;
  bobot: number;
  kategoriSaran: KategoriKampus | null;
  jumlahItem: number;
  plug: string | null;
  kategori: KategoriKampus | null;
  bobotCard: number;
}

interface EksporKampusBoardProps {
  kartu: KartuAgenda[];
  bisaUbah: boolean;
  onPindah: (key: string, kategori: KategoriKampus | null) => void;
  onBobotCard: (key: string, bobot: number) => void;
}

const KATEGORI: KategoriKampus[] = [
  "case_based",
  "project_based",
  "tugas",
  "kuis",
  "ets",
  "eas",
];

function KartuItem({
  kartu,
  bisaUbah,
  onBobotCard,
  onPindah,
}: {
  kartu: KartuAgenda;
  bisaUbah: boolean;
  onBobotCard: (key: string, bobot: number) => void;
  onPindah: (key: string, kategori: KategoriKampus | null) => void;
}) {
  const { attributes, listeners, setNodeRef, transform, isDragging } =
    useDraggable({ id: kartu.key, disabled: !bisaUbah });

  return (
    <div
      ref={setNodeRef}
      style={{ transform: CSS.Translate.toString(transform) }}
      className={`rounded-lg border border-(--md-sys-color-outline-variant) bg-(--md-sys-color-surface) p-2.5 shadow-sm ${
        isDragging ? "z-20 opacity-60" : ""
      }`}
    >
      <div className="flex items-start gap-1.5">
        <button
          type="button"
          className="mt-0.5 hidden cursor-grab text-(--md-sys-color-on-surface-variant) active:cursor-grabbing disabled:cursor-not-allowed disabled:opacity-40 sm:inline-flex"
          disabled={!bisaUbah}
          aria-label={`Geser ${kartu.kode} ${kartu.label}`}
          {...attributes}
          {...listeners}
        >
          <GripVertical className="size-4" />
        </button>

        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-1">
            <span className="rounded bg-(--md-sys-color-surface-container-high) px-1.5 py-0.5 font-mono text-[10px] font-semibold text-(--md-sys-color-on-surface-variant)">
              {kartu.kode}
            </span>
            <span className="truncate text-xs font-semibold text-(--md-sys-color-on-surface)">
              {kartu.label}
            </span>
          </div>

          <p className="mt-0.5 text-[10px] text-(--md-sys-color-on-surface-variant)">
            {kartu.tipe === "pertemuan"
              ? "Pertemuan"
              : kartu.tipe === "ujian"
                ? "Ujian"
                : "Tugas"}
            {kartu.plug ? ` · Plug ${kartu.plug}` : ""}
            {` · ${kartu.jumlahItem} item`}
          </p>

          {kartu.kategori === null && kartu.kategoriSaran && (
            <Badge tone="info" className="mt-1">
              Saran: {LABEL_KATEGORI_RESMI[kartu.kategoriSaran]}
            </Badge>
          )}

          {kartu.kategori !== null && (
            <div className="mt-1.5 flex items-center gap-1.5">
              <label className="text-[10px] font-semibold text-(--md-sys-color-on-surface-variant)">
                Bobot
              </label>
              <input
                type="number"
                min={0}
                max={100}
                step={1}
                value={kartu.bobotCard}
                disabled={!bisaUbah}
                onChange={(event) =>
                  onBobotCard(kartu.key, Number(event.target.value) || 0)
                }
                className="w-16 rounded border border-(--md-sys-color-outline) bg-(--md-sys-color-surface) px-1.5 py-1 text-right text-xs text-(--md-sys-color-on-surface)"
              />
              <button
                type="button"
                className="ml-auto rounded p-1 text-(--md-sys-color-on-surface-variant) hover:bg-(--md-sys-color-surface-container-high) disabled:opacity-40"
                title="Kembalikan ke belum dipetakan"
                disabled={!bisaUbah}
                onClick={() => onPindah(kartu.key, null)}
              >
                <RotateCcw className="size-3" />
              </button>
            </div>
          )}

          <div className="mt-2 sm:hidden">
            <label className="text-[10px] font-semibold text-(--md-sys-color-on-surface-variant)">
              Pindah kategori
            </label>
            <select
              value={kartu.kategori ?? ""}
              disabled={!bisaUbah}
              onChange={(event) =>
                onPindah(
                  kartu.key,
                  (event.target.value || null) as KategoriKampus | null,
                )
              }
              className="mt-0.5 w-full rounded border border-(--md-sys-color-outline) bg-(--md-sys-color-surface) px-2 py-1.5 text-xs text-(--md-sys-color-on-surface)"
            >
              <option value="">Belum dipetakan</option>
              {KATEGORI.map((kategori) => (
                <option key={kategori} value={kategori}>
                  {LABEL_KATEGORI_RESMI[kategori]}
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>
    </div>
  );
}

function Kolom({
  kategori,
  judul,
  kartu,
  bisaUbah,
  onBobotCard,
  onPindah,
}: {
  kategori: KategoriKampus | null;
  judul: string;
  kartu: KartuAgenda[];
  bisaUbah: boolean;
  onBobotCard: (key: string, bobot: number) => void;
  onPindah: (key: string, kategori: KategoriKampus | null) => void;
}) {
  const { setNodeRef, isOver } = useDroppable({ id: kategori ?? "pool" });
  const totalBobot = kartu.reduce((total, item) => total + item.bobotCard, 0);

  return (
    <div
      ref={setNodeRef}
      className={`flex min-h-72 w-64 shrink-0 flex-col rounded-xl border p-2.5 transition-colors ${
        isOver
          ? "border-(--md-sys-color-primary) bg-(--md-sys-color-primary-container)"
          : "border-(--md-sys-color-outline-variant) bg-(--md-sys-color-surface-container-low)"
      }`}
    >
      <div className="mb-2 flex items-start justify-between gap-2 border-b border-(--md-sys-color-outline-variant) pb-2">
        <div>
          <p className="text-xs font-bold text-(--md-sys-color-on-surface)">
            {judul}
          </p>
          <p className="text-[10px] text-(--md-sys-color-on-surface-variant)">
            {kartu.length} card · bobot card {totalBobot}
          </p>
        </div>
        {kategori === null ? (
          <Badge tone="warning">{kartu.length}</Badge>
        ) : (
          <Badge tone="neutral">{kartu.length}</Badge>
        )}
      </div>

      <div className="flex flex-1 flex-col gap-2">
        {kartu.length === 0 ? (
          <p className="rounded-lg border border-dashed border-(--md-sys-color-outline-variant) px-3 py-6 text-center text-[11px] text-(--md-sys-color-on-surface-variant)">
            Tarik card ke sini
          </p>
        ) : (
          kartu.map((item) => (
            <KartuItem
              key={item.key}
              kartu={item}
              bisaUbah={bisaUbah}
              onBobotCard={onBobotCard}
              onPindah={onPindah}
            />
          ))
        )}
      </div>
    </div>
  );
}

export function EksporKampusBoard({
  kartu,
  bisaUbah,
  onPindah,
  onBobotCard,
}: EksporKampusBoardProps) {
  const [activeId, setActiveId] = useState<string | null>(null);
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 4 } }),
    useSensor(KeyboardSensor),
  );

  const handleDragEnd = ({ active, over }: DragEndEvent) => {
    setActiveId(null);

    if (!over) return;

    const target = String(over.id);
    const kategori =
      target === "pool"
        ? null
        : KATEGORI.includes(target as KategoriKampus)
          ? (target as KategoriKampus)
          : null;

    onPindah(String(active.id), kategori);
  };

  const belumDipetakan = kartu.filter((item) => item.kategori === null);

  return (
    <DndContext
      sensors={sensors}
      onDragStart={({ active }) => setActiveId(String(active.id))}
      onDragCancel={() => setActiveId(null)}
      onDragEnd={handleDragEnd}
    >
      <div className="space-y-3">
        {activeId && (
          <p className="text-xs text-(--md-sys-color-on-surface-variant)">
            Lepas card pada kolom tujuan.
          </p>
        )}

        <div className="flex gap-3 overflow-x-auto pb-2">
          <Kolom
            kategori={null}
            judul="Belum dipetakan"
            kartu={belumDipetakan}
            bisaUbah={bisaUbah}
            onBobotCard={onBobotCard}
            onPindah={onPindah}
          />

          {KATEGORI.map((kategori) => (
            <Kolom
              key={kategori}
              kategori={kategori}
              judul={LABEL_KATEGORI_RESMI[kategori]}
              kartu={kartu.filter((item) => item.kategori === kategori)}
              bisaUbah={bisaUbah}
              onBobotCard={onBobotCard}
              onPindah={onPindah}
            />
          ))}
        </div>
      </div>
    </DndContext>
  );
}
