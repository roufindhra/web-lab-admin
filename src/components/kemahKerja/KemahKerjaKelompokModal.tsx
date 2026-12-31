import { useEffect, useMemo, useState } from "react";
import {
  DndContext,
  KeyboardSensor,
  PointerSensor,
  closestCorners,
  useDroppable,
  useSensor,
  useSensors,
  type DragEndEvent,
  type DragOverEvent,
} from "@dnd-kit/core";
import {
  SortableContext,
  arrayMove,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import {
  kemahKerjaService,
  type KemahKerjaKelompok,
  type KemahKerjaPeserta,
} from "@/services";
import { cn } from "@/utils/cn";
import { Button } from "@/components/ui/Buttons";
import { Dialog } from "@/components/ui/Dialog";

const UNASSIGNED = "";
const UNASSIGNED_LABEL = "Belum berkelompok";

type Sections = Record<string, KemahKerjaPeserta[]>;

const compareNim = (a: KemahKerjaPeserta, b: KemahKerjaPeserta) =>
  String(a.nim).localeCompare(String(b.nim), "id", { numeric: true });

function SortablePesertaCard({
  peserta,
  container,
}: {
  peserta: KemahKerjaPeserta;
  container: string;
}) {
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({
    id: `peserta:${peserta.id}`,
    data: { container },
  });

  return (
    <div
      ref={setNodeRef}
      style={{
        transform: CSS.Transform.toString(transform),
        transition,
      }}
      {...attributes}
      {...listeners}
      className={cn(
        "flex min-w-0 cursor-grab touch-none items-center justify-between gap-2 rounded-(--md-sys-shape-corner-medium) border border-(--md-sys-color-outline-variant) bg-(--md-sys-color-surface) px-3 py-1.5 text-sm active:cursor-grabbing",
        isDragging && "z-10 opacity-70 shadow-lg",
      )}
    >
      <div className="flex min-w-0 flex-1 items-center gap-2">
        <span className="shrink-0 font-mono text-xs text-(--md-sys-color-on-surface-variant)">
          {peserta.nim}
        </span>
        <span className="min-w-0 truncate font-medium">{peserta.nama}</span>
      </div>
      <span
        className="shrink-0 text-xs text-(--md-sys-color-on-surface-variant) opacity-60"
        aria-hidden="true"
      >
        ⋮⋮
      </span>
    </div>
  );
}

function GroupSection({
  label,
  title,
  subtitle,
  participants,
}: {
  label: string;
  title: string;
  subtitle?: string;
  participants: KemahKerjaPeserta[];
}) {
  const { setNodeRef, isOver } = useDroppable({
    id: `container:${label}`,
    data: { container: label },
  });

  return (
    <div
      ref={setNodeRef}
      className={cn(
        "min-w-0 overflow-hidden rounded-(--md-sys-shape-corner-medium) border border-(--md-sys-color-outline-variant) bg-(--md-sys-color-surface-container-low) p-2",
        isOver &&
          "border-(--md-sys-color-primary) bg-(--md-sys-color-surface-container-high)",
      )}
    >
      <div className="mb-2 flex items-start justify-between gap-2 px-1">
        <div className="min-w-0">
          <span className="block text-xs font-semibold text-(--md-sys-color-on-surface)">
            {title}
          </span>
          {subtitle && (
            <span className="block truncate text-[11px] text-(--md-sys-color-on-surface-variant)">
              {subtitle}
            </span>
          )}
        </div>
        <span className="shrink-0 text-[11px] text-(--md-sys-color-on-surface-variant)">
          {participants.length}
        </span>
      </div>

      <SortableContext
        items={participants.map((peserta) => `peserta:${peserta.id}`)}
        strategy={verticalListSortingStrategy}
      >
        <div className="min-h-14 space-y-1.5">
          {participants.map((peserta) => (
            <SortablePesertaCard
              key={peserta.id}
              peserta={peserta}
              container={label}
            />
          ))}

          {participants.length === 0 && (
            <p className="px-2 py-4 text-center text-[11px] text-(--md-sys-color-on-surface-variant) opacity-70">
              Tarik mahasiswa ke sini.
            </p>
          )}
        </div>
      </SortableContext>
    </div>
  );
}

export default function KemahKerjaKelompokModal({
  kegiatanSlug,
  onClose,
  onSaved,
}: {
  kegiatanSlug: string;
  onClose: () => void;
  onSaved: () => void;
}) {
  const [sections, setSections] = useState<Sections>({});
  const [kelompokList, setKelompokList] = useState<KemahKerjaKelompok[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 4 } }),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
    }),
  );

  useEffect(() => {
    let cancelled = false;

    Promise.all([
      kemahKerjaService.listPeserta(kegiatanSlug),
      kemahKerjaService.listKelompok(kegiatanSlug),
    ])
      .then(([peserta, kelompok]) => {
        if (cancelled) return;

        const next: Sections = { [UNASSIGNED]: [] };
        for (const item of kelompok) next[String(item.id)] = [];

        for (const item of peserta) {
          const key =
            item.kelompok_id !== null ? String(item.kelompok_id) : UNASSIGNED;
          (next[key] ??= []).push(item);
        }

        for (const key of Object.keys(next)) next[key].sort(compareNim);

        setKelompokList(kelompok);
        setSections(next);
      })
      .catch(() => {
        if (!cancelled) setError("Gagal memuat peserta dan kelompok.");
      })
      .finally(() => {
        if (!cancelled) setIsLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [kegiatanSlug]);

  const groupKeys = useMemo(
    () => kelompokList.map((kelompok) => String(kelompok.id)),
    [kelompokList],
  );

  const kelompokById = useMemo(
    () => new Map(kelompokList.map((kelompok) => [kelompok.id, kelompok])),
    [kelompokList],
  );

  const findGroupByPeserta = (pesertaId: number): string | undefined => {
    for (const [group, list] of Object.entries(sections)) {
      if (list.some((peserta) => peserta.id === pesertaId)) return group;
    }
    return undefined;
  };

  const handleDragOver = (event: DragOverEvent) => {
    const { active, over } = event;
    if (!over) return;

    const activeId = String(active.id);
    if (!activeId.startsWith("peserta:")) return;

    const activePesertaId = Number(activeId.slice("peserta:".length));
    const overIsContainer = String(over.id).startsWith("container:");
    const activeGroup = findGroupByPeserta(activePesertaId);
    const overPesertaId = overIsContainer
      ? null
      : Number(String(over.id).slice("peserta:".length));
    const overGroup = overIsContainer
      ? String(over.id).slice("container:".length)
      : overPesertaId === null
        ? undefined
        : findGroupByPeserta(overPesertaId);

    if (
      activeGroup === undefined ||
      overGroup === undefined ||
      activeGroup === overGroup
    ) {
      return;
    }

    setSections((current) => {
      const source = current[activeGroup] ?? [];
      const peserta = source.find((item) => item.id === activePesertaId);
      if (!peserta) return current;

      const sourceNext = source.filter((item) => item.id !== activePesertaId);
      const target = [...(current[overGroup] ?? [])];
      let insertIndex = target.length;

      if (overPesertaId !== null) {
        const index = target.findIndex((item) => item.id === overPesertaId);
        if (index >= 0) insertIndex = index;
      }

      target.splice(insertIndex, 0, peserta);

      return {
        ...current,
        [activeGroup]: sourceNext,
        [overGroup]: target,
      };
    });
  };

  const handleDragEnd = (event: DragEndEvent) => {
    const { active, over } = event;
    if (!over) return;

    const activeId = String(active.id);
    if (!activeId.startsWith("peserta:")) return;

    const activePesertaId = Number(activeId.slice("peserta:".length));
    const overIsContainer = String(over.id).startsWith("container:");
    const activeGroup = findGroupByPeserta(activePesertaId);
    const overPesertaId = overIsContainer
      ? null
      : Number(String(over.id).slice("peserta:".length));
    const overGroup = overIsContainer
      ? String(over.id).slice("container:".length)
      : overPesertaId === null
        ? undefined
        : findGroupByPeserta(overPesertaId);

    if (
      activeGroup === undefined ||
      overGroup === undefined ||
      activeGroup !== overGroup
    ) {
      return;
    }

    setSections((current) => {
      const list = current[activeGroup] ?? [];
      const oldIndex = list.findIndex(
        (peserta) => peserta.id === activePesertaId,
      );
      const newIndex =
        overPesertaId === null
          ? list.length - 1
          : list.findIndex((peserta) => peserta.id === overPesertaId);

      if (oldIndex === -1 || newIndex === -1 || oldIndex === newIndex) {
        return current;
      }

      return {
        ...current,
        [activeGroup]: arrayMove(list, oldIndex, newIndex),
      };
    });
  };

  const handleSave = async () => {
    const payload: Record<number, number | null> = {};
    for (const [group, list] of Object.entries(sections)) {
      for (const peserta of list) {
        payload[peserta.id] = group === UNASSIGNED ? null : Number(group);
      }
    }

    setIsSaving(true);
    setError(null);
    try {
      await kemahKerjaService.syncPesertaKelompok(kegiatanSlug, payload);
      onSaved();
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal menyimpan kelompok.");
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <Dialog
      isOpen
      onClose={onClose}
      title="Pengaturan Kelompok"
      className="max-w-3xl"
    >
      <div className="space-y-4">
        <div>
          <p className="text-xs text-(--md-sys-color-on-surface-variant)">
            Tarik mahasiswa ke kelompok yang sesuai, lalu simpan. Nama dan area
            kelompok dikelola di tab Kelompok.
          </p>
        </div>

        {error && <p className="text-xs text-red-500">{error}</p>}

        {isLoading ? (
          <p className="py-10 text-center text-xs text-(--md-sys-color-on-surface-variant)">
            Memuat peserta...
          </p>
        ) : kelompokList.length === 0 ? (
          <p className="rounded-(--md-sys-shape-corner-medium) border border-dashed border-(--md-sys-color-outline-variant) px-4 py-10 text-center text-sm text-(--md-sys-color-on-surface-variant)">
            Belum ada kelompok. Tambahkan kelompok di tab Kelompok terlebih dahulu.
          </p>
        ) : (
          <DndContext
            sensors={sensors}
            onDragOver={handleDragOver}
            onDragEnd={handleDragEnd}
            collisionDetection={closestCorners}
          >
            <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">
              {groupKeys.map((key) => {
                const kelompok = kelompokById.get(Number(key));
                return (
                  <GroupSection
                    key={key}
                    label={key}
                    title={kelompok?.nama ?? "Kelompok"}
                    subtitle={kelompok?.area}
                    participants={sections[key] ?? []}
                  />
                );
              })}

              <GroupSection
                label={UNASSIGNED}
                title={UNASSIGNED_LABEL}
                participants={sections[UNASSIGNED] ?? []}
              />
            </div>
          </DndContext>
        )}

        <div className="flex items-center justify-between gap-3 border-t border-(--md-sys-color-outline-variant) pt-3">
          <span className="text-xs text-(--md-sys-color-on-surface-variant)">
            {Object.values(sections).reduce(
              (total, list) => total + list.length,
              0,
            )}{" "}
            mahasiswa
          </span>
          <div className="flex gap-2">
            <Button variant="outlined" onClick={onClose} disabled={isSaving}>
              Batal
            </Button>
            <Button
              variant="filled"
              onClick={handleSave}
              disabled={
                isLoading || isSaving || kelompokList.length === 0
              }
            >
              {isSaving ? "Menyimpan..." : "Simpan"}
            </Button>
          </div>
        </div>
      </div>
    </Dialog>
  );
}
