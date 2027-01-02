import { useEffect, useRef, useState, type KeyboardEvent } from "react";
import {
  ApiError,
  praktikumService,
  type AssignMahasiswa,
  type Pertemuan,
} from "@/services";
import { ChevronDown } from "lucide-react";
import { cn } from "@/utils/cn";
import { Button } from "@/components/ui/Buttons";
import { Card } from "@/components/ui/Card";
import { Input } from "@/components/ui/Input";
import { MobileCard, MobileCardList } from "@/components/ui/MobileCardList";
import { Collapsible } from "@/components/ui/Collapsible";
import { SortSummary } from "@/components/ui/SortSummary";
import { SortableTh } from "@/components/ui/SortableTh";
import { useTableSort } from "@/hooks/useTableSort";
import { sortRows } from "@/utils/tableSort";
import { formatTanggal } from "@/utils/format-date";

interface PraktikumInfo {
  id: number;
  slug: string;
  label: string;
}

// mahasiswaId -> pertemuanId -> nama parameter -> nilai mentah (string agar enak diketik)
type NilaiState = Record<string, Record<string, Record<string, string>>>;
type PendingEntry = {
  mahasiswaId: number;
  pertemuanId: number;
  params: Set<string>;
};

const STICKY_HEADER_BG = "bg-(--md-sys-color-surface-container-high)";
const STICKY_BODY_BG = "bg-(--md-sys-color-surface)";

function isInvalidScore(raw: string): boolean {
  if (raw.trim() === "") return false;
  const value = Number(raw.replace(",", "."));
  return !Number.isFinite(value) || value < 0 || value > 100;
}

export default function NilaiSidePanel({
  praktikum,
  plug,
  pertemuan,
  canEdit,
  onClose,
  onSaved,
}: {
  praktikum: PraktikumInfo;
  plug: string;
  pertemuan: Pertemuan[];
  canEdit: boolean;
  onClose: () => void;
  onSaved: () => void;
}) {
  const [students, setStudents] = useState<AssignMahasiswa[]>([]);
  const [nilai, setNilai] = useState<NilaiState>({});
  const [expandedId, setExpandedId] = useState<number | null>(
    pertemuan[0]?.id ?? null,
  );
  const [isLoading, setIsLoading] = useState(true);
  const [status, setStatus] = useState<"idle" | "saving" | "saved" | "error">(
    "idle",
  );
  const [saveError, setSaveError] = useState<string | null>(null);
  const [loadVersion, setLoadVersion] = useState(0);
  const [closing, setClosing] = useState(false);
  const closingRef = useRef(false);
  const closeTimerRef = useRef<number | null>(null);

  const nilaiRef = useRef<NilaiState>({});
  const revisiRef = useRef<Record<string, Record<string, number>>>({});
  const pendingRef = useRef<Map<string, PendingEntry>>(new Map());
  const saveTimerRef = useRef<number | null>(null);
  const savingRef = useRef(false);
  const inFlightRef = useRef<Promise<void> | null>(null);

  const { sorts, toggleSort, removeSort, resetSort } = useTableSort({
    column: "nim",
    direction: "asc",
  });

  useEffect(() => {
    let cancelled = false;

    Promise.all([
      praktikumService.listMahasiswa(praktikum.slug, plug, true),
      praktikumService.listNilaiPlug(praktikum.slug, plug),
    ])
      .then(([studentList, nilaiList]) => {
        if (cancelled) return;
        setStudents(studentList);

        const matrix: NilaiState = {};
        const revisiMatrix: Record<string, Record<string, number>> = {};

        for (const row of nilaiList) {
          const mahasiswaKey = String(row.mahasiswa_id);
          for (const [pertemuanId, values] of Object.entries(row.nilai)) {
            for (const [param, value] of Object.entries(values)) {
              matrix[mahasiswaKey] ??= {};
              matrix[mahasiswaKey][pertemuanId] ??= {};
              matrix[mahasiswaKey][pertemuanId][param] = String(value);
            }
          }
          for (const [pertemuanId, revisi] of Object.entries(row.revisi ?? {})) {
            revisiMatrix[mahasiswaKey] ??= {};
            revisiMatrix[mahasiswaKey][pertemuanId] = Number(revisi) || 0;
          }
        }

        pendingRef.current.clear();
        if (saveTimerRef.current) {
          window.clearTimeout(saveTimerRef.current);
          saveTimerRef.current = null;
        }
        nilaiRef.current = matrix;
        setNilai(matrix);
        revisiRef.current = revisiMatrix;
        setStatus("idle");
      })
      .catch((err) => {
        if (cancelled) return;
        // Error ditampilkan modal global; state lokal sebagai fallback.
        setSaveError(
          err instanceof ApiError
            ? err.message
            : "Gagal memuat nilai pertemuan.",
        );
        setStatus("error");
      })
      .finally(() => {
        if (!cancelled) setIsLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [praktikum.id, praktikum.slug, plug, loadVersion]);

  useEffect(() => {
    const segarkan = () => {
      if (
        pendingRef.current.size === 0 &&
        !savingRef.current &&
        !document.hidden
      ) {
        setLoadVersion((value) => value + 1);
      }
    };

    window.addEventListener("focus", segarkan);
    return () => window.removeEventListener("focus", segarkan);
  }, []);

  const getInput = (
    mahasiswaId: number,
    pertemuanId: number,
    param: string,
  ): string =>
    nilai[String(mahasiswaId)]?.[String(pertemuanId)]?.[param] ?? "";

  const sortedStudentsFor = (item: Pertemuan): AssignMahasiswa[] =>
    sortRows(students, sorts, (student, column) => {
      if (column === "nim") return student.nim;
      if (column === "nama") return student.nama;
      if (column.startsWith("nilai:")) {
        const raw = getInput(student.id, item.id, column.slice(6));
        return raw === "" ? null : Number(raw);
      }

      return null;
    });

  const jadwalkanSimpan = () => {
    if (saveTimerRef.current) window.clearTimeout(saveTimerRef.current);
    saveTimerRef.current = window.setTimeout(() => {
      saveTimerRef.current = null;
      void flushSave();
    }, 450);
  };

  const setInput = (
    mahasiswaId: number,
    pertemuanId: number,
    param: string,
    value: string,
  ) => {
    const mahasiswaKey = String(mahasiswaId);
    const pertemuanKey = String(pertemuanId);
    const next: NilaiState = {
      ...nilaiRef.current,
      [mahasiswaKey]: {
        ...nilaiRef.current[mahasiswaKey],
        [pertemuanKey]: {
          ...nilaiRef.current[mahasiswaKey]?.[pertemuanKey],
          [param]: value,
        },
      },
    };

    nilaiRef.current = next;
    setNilai(next);

    const rowKey = `${mahasiswaId}:${pertemuanId}`;
    const entry = pendingRef.current.get(rowKey) ?? {
      mahasiswaId,
      pertemuanId,
      params: new Set<string>(),
    };
    entry.params.add(param);
    pendingRef.current.set(rowKey, entry);
    setStatus("saving");
    setSaveError(null);
    jadwalkanSimpan();
  };

  const flushSave = async (): Promise<void> => {
    if (!canEdit) return;

    if (savingRef.current) {
      if (inFlightRef.current) await inFlightRef.current;
      if (pendingRef.current.size === 0) return;
    }

    if (pendingRef.current.size === 0) return;
    if (saveTimerRef.current) {
      window.clearTimeout(saveTimerRef.current);
      saveTimerRef.current = null;
    }

    const entries = Array.from(pendingRef.current.values());
    pendingRef.current.clear();

    const perPertemuan = new Map<
      number,
      {
        nilai: Record<string, Record<string, number | null>>;
        revisi: Record<string, number>;
      }
    >();
    let pesanInvalid: string | null = null;

    for (const entry of entries) {
      const mahasiswaKey = String(entry.mahasiswaId);
      const pertemuanKey = String(entry.pertemuanId);
      const group = perPertemuan.get(entry.pertemuanId) ?? {
        nilai: {},
        revisi: {},
      };
      const values: Record<string, number | null> = {};

      for (const param of entry.params) {
        const raw = (
          nilaiRef.current[mahasiswaKey]?.[pertemuanKey]?.[param] ?? ""
        )
          .trim()
          .replace(",", ".");

        if (raw === "") {
          values[param] = null;
          continue;
        }

        if (isInvalidScore(raw)) {
          pesanInvalid = "Ada nilai yang tidak valid (harus 0-100). Perbaiki sebelum disimpan.";
          continue;
        }

        values[param] = Number(raw);
      }

      if (Object.keys(values).length === 0) continue;

      group.nilai[mahasiswaKey] = values;
      group.revisi[mahasiswaKey] =
        revisiRef.current[mahasiswaKey]?.[pertemuanKey] ?? 0;
      perPertemuan.set(entry.pertemuanId, group);
    }

    if (pesanInvalid) setSaveError(pesanInvalid);

    if (perPertemuan.size === 0) {
      if (pesanInvalid) {
        setStatus("error");
      } else {
        setStatus("saved");
        setSaveError(null);
      }
      return;
    }

    savingRef.current = true;
    setStatus("saving");
    let gagal = false;

    const proses = (async () => {
      try {
        for (const [pertemuanId, payload] of perPertemuan.entries()) {
          const revisiBaru = await praktikumService.saveNilaiPlug(
            praktikum.slug,
            plug,
            pertemuanId,
            payload.nilai,
            payload.revisi,
          );

          for (const [mahasiswaKey, revisi] of Object.entries(revisiBaru)) {
            revisiRef.current[mahasiswaKey] ??= {};
            revisiRef.current[mahasiswaKey][String(pertemuanId)] =
              Number(revisi) || 0;
          }
        }

        setStatus(pesanInvalid ? "error" : "saved");
        if (!pesanInvalid) setSaveError(null);
        onSaved();
      } catch (err) {
        gagal = true;

        if (err instanceof ApiError && err.status === 409) {
          pendingRef.current.clear();
          if (saveTimerRef.current) {
            window.clearTimeout(saveTimerRef.current);
            saveTimerRef.current = null;
          }
          setSaveError(
            "Nilai pertemuan sudah diubah pengguna lain. Data terbaru dimuat, silakan periksa kembali.",
          );
          setStatus("error");
          setIsLoading(true);
          setLoadVersion((value) => value + 1);
        } else {
          for (const entry of entries) {
            const rowKey = `${entry.mahasiswaId}:${entry.pertemuanId}`;
            const existing = pendingRef.current.get(rowKey) ?? {
              mahasiswaId: entry.mahasiswaId,
              pertemuanId: entry.pertemuanId,
              params: new Set<string>(),
            };
            for (const param of entry.params) existing.params.add(param);
            pendingRef.current.set(rowKey, existing);
          }
          setSaveError(
            "Gagal menyimpan nilai. Perubahan akan dikirim ulang, atau klik Coba Lagi.",
          );
          setStatus("error");
        }
      } finally {
        savingRef.current = false;
        inFlightRef.current = null;
        if (!gagal && pendingRef.current.size > 0) {
          jadwalkanSimpan();
        }
      }
    })();

    inFlightRef.current = proses;
    await proses;
  };

  useEffect(() => {
    return () => {
      if (closeTimerRef.current) window.clearTimeout(closeTimerRef.current);
    };
  }, []);

  const handleClose = async () => {
    if (closingRef.current) return;
    if (saveTimerRef.current) {
      window.clearTimeout(saveTimerRef.current);
      saveTimerRef.current = null;
    }
    if (savingRef.current && inFlightRef.current) {
      await inFlightRef.current;
    }
    if (pendingRef.current.size > 0) {
      await flushSave();
    }
    if (savingRef.current && inFlightRef.current) {
      await inFlightRef.current;
    }
    if (pendingRef.current.size > 0) {
      setSaveError(
        "Masih ada nilai yang belum tersimpan. Periksa nilai lalu klik Coba Lagi.",
      );
      setStatus("error");
      return;
    }

    closingRef.current = true;
    setClosing(true);
    closeTimerRef.current = window.setTimeout(() => {
      closeTimerRef.current = null;
      onClose();
    }, 300);
  };

  const handleCellKeyDown = (
    event: KeyboardEvent<HTMLInputElement>,
    paramCount: number,
  ) => {
    const input = event.currentTarget;
    const row = Number(input.dataset.row);
    const col = Number(input.dataset.col);

    if (Number.isNaN(row) || Number.isNaN(col)) return;

    const table = input.closest("table");
    if (!table) return;

    let nextRow = row;
    let nextCol = col;

    switch (event.key) {
      case "ArrowUp":
        nextRow -= 1;
        break;
      case "ArrowDown":
      case "Enter":
        nextRow += event.shiftKey ? -1 : 1;
        break;
      case "ArrowLeft":
        nextCol -= 1;
        break;
      case "ArrowRight":
        nextCol += 1;
        break;
      case "Home":
        nextCol = 0;
        break;
      case "End":
        nextCol = paramCount - 1;
        break;
      case "Escape":
        event.preventDefault();
        input.blur();
        return;
      default:
        return;
    }

    if (nextCol < 0 || nextCol >= paramCount || nextRow < 0) return;

    const next = table.querySelector<HTMLInputElement>(
      `input[data-cell="${nextRow}-${nextCol}"]`,
    );

    if (!next) return;

    event.preventDefault();
    next.focus();
    next.select();
  };

  return (
    <div
      className={`fixed inset-0 z-50 ${closing ? "pointer-events-none" : ""}`}
      aria-hidden={closing}
    >
      <div
        className={`absolute inset-0 bg-black/40 backdrop-blur-xs ${
          closing ? "animate-fade-out" : "animate-fade-in"
        }`}
        onClick={() => void handleClose()}
      />

      <div
        className={`absolute inset-y-0 right-0 flex w-full max-w-4xl flex-col bg-(--md-sys-color-surface-container-high) shadow-2xl ${
          closing ? "animate-slide-out-right" : "animate-slide-in-right"
        }`}
      >
        <div className="flex items-center justify-between gap-3 border-b border-(--md-sys-color-outline-variant) px-4 py-4 sm:px-6 bg-(--md-sys-color-surface-container-high)">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-lg font-bold text-(--md-sys-color-on-surface)">
                Input Nilai
              </h2>
              {status === "saving" && (
                <span className="text-[11px] text-(--md-sys-color-on-surface-variant)">
                  Menyimpan...
                </span>
              )}
              {status === "saved" && (
                <span className="text-[11px] font-semibold text-emerald-600 dark:text-emerald-400">
                  Tersimpan otomatis
                </span>
              )}
            </div>
            <p className="truncate text-xs text-(--md-sys-color-on-surface-variant)">
              {praktikum.label} &middot; {plug}
            </p>
          </div>
          <button
            onClick={() => void handleClose()}
            className="shrink-0 rounded-full p-2 text-lg leading-none text-(--md-sys-color-on-surface) hover:bg-(--md-sys-color-surface-container) transition-colors"
            aria-label="Tutup panel nilai"
          >
            ✕
          </button>
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto px-4 py-4 sm:px-6 space-y-4">
          {saveError && (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-amber-300 bg-amber-50 px-3 py-2 text-xs text-amber-800 dark:border-amber-900 dark:bg-amber-950/30 dark:text-amber-300">
              <span>{saveError}</span>
              {canEdit && (
                <Button
                  variant="outlined"
                  size="sm"
                  onClick={() => void flushSave()}
                >
                  Coba Lagi
                </Button>
              )}
            </div>
          )}

          {isLoading ? (
            <p className="py-12 text-center text-xs text-(--md-sys-color-on-surface-variant)">
              Memuat...
            </p>
          ) : students.length === 0 ? (
            <p className="py-12 text-center text-xs text-(--md-sys-color-on-surface-variant)">
              Belum ada mahasiswa yang di-assign ke plug ini.
            </p>
          ) : pertemuan.length === 0 ? (
            <p className="py-12 text-center text-xs text-(--md-sys-color-on-surface-variant)">
              Belum ada rule penilaian. Tambahkan pertemuan terlebih dulu.
            </p>
          ) : (
            <div className="space-y-3">
              {pertemuan.map((item) => {
                const rows = sortedStudentsFor(item);

                return (
                  <Card
                    key={item.id}
                    variant="outlined"
                    className="p-0 overflow-hidden"
                  >
                    <button
                      onClick={() =>
                        setExpandedId(expandedId === item.id ? null : item.id)
                      }
                      className="flex w-full items-center justify-between px-4 py-3 text-left hover:bg-(--md-sys-color-surface-container-high) transition-colors"
                    >
                      <div>
                        <span className="font-semibold text-sm text-(--md-sys-color-on-surface)">
                          Pertemuan {item.nomor}
                        </span>
                        {item.materi && (
                          <span className="ml-2 text-xs text-(--md-sys-color-on-surface-variant)">
                            <span className="mr-1 font-mono">
                              M{item.materi.materi_id}
                            </span>
                            {item.materi.materi_nama}
                          </span>
                        )}
                        <div className="mt-0.5 text-xs text-(--md-sys-color-on-surface-variant)">
                          {formatTanggal(item.tanggal_mulai)}
                          {item.tanggal_selesai
                            ? ` – ${formatTanggal(item.tanggal_selesai)}`
                            : ""}
                          {` · ${item.parameter.length} parameter`}
                        </div>
                      </div>
                      <ChevronDown
                        className={cn(
                          "size-4 shrink-0 text-(--md-sys-color-on-surface-variant) transition-transform duration-200",
                          expandedId === item.id && "rotate-180",
                        )}
                        aria-hidden="true"
                      />
                    </button>

                    <Collapsible open={expandedId === item.id}>
                      <div className="border-t border-(--md-sys-color-outline-variant) bg-(--md-sys-color-surface)">
                        <div className="px-4 pt-3">
                          <SortSummary
                            sorts={sorts}
                            onRemove={removeSort}
                            onReset={resetSort}
                            labels={Object.fromEntries(
                              pertemuan.flatMap((row) =>
                                row.parameter.map((param) => [
                                  `nilai:${param.nama}`,
                                  param.nama,
                                ]),
                              ),
                            )}
                          />
                        </div>

                        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 px-4 py-2 text-[11px] text-(--md-sys-color-on-surface-variant)">
                          {item.parameter.map((param, index) => (
                            <span key={param.nama}>
                              <span className="font-semibold text-(--md-sys-color-on-surface)">
                                P{index + 1}
                              </span>
                              : {param.nama}{" "}
                              <span className="opacity-70">
                                ({param.bobot}%)
                              </span>
                            </span>
                          ))}
                        </div>

                        <div className="hidden max-h-[55vh] overflow-auto border-y border-(--md-sys-color-outline-variant) md:block">
                          <table className="min-w-full border-separate border-spacing-0 text-left text-sm">
                            <thead className="text-xs uppercase text-(--md-sys-color-on-surface-variant)">
                              <tr>
                                <SortableTh
                                  label="NIM"
                                  column="nim"
                                  sorts={sorts}
                                  onSort={toggleSort}
                                  align="center"
                                  className={cn(
                                    "sticky left-0 top-0 z-40 w-20 border-b border-r border-(--md-sys-color-outline-variant) px-1.5 py-2 sm:w-28 sm:px-3",
                                    STICKY_HEADER_BG,
                                  )}
                                />
                                <SortableTh
                                  label="Nama"
                                  column="nama"
                                  sorts={sorts}
                                  onSort={toggleSort}
                                  className={cn(
                                    "sticky top-0 z-30 w-32 border-b border-r border-(--md-sys-color-outline-variant) py-2 sm:left-28 sm:w-48",
                                    STICKY_HEADER_BG,
                                  )}
                                />
                                {item.parameter.map((param, index) => (
                                  <SortableTh
                                    key={param.nama}
                                    label={`P${index + 1}`}
                                    column={`nilai:${param.nama}`}
                                    sorts={sorts}
                                    onSort={toggleSort}
                                    align="center"
                                    className={cn(
                                      "sticky top-0 z-20 w-24 border-b border-r border-(--md-sys-color-outline-variant) py-2",
                                      STICKY_HEADER_BG,
                                    )}
                                  />
                                ))}
                              </tr>
                            </thead>
                            <tbody className="text-(--md-sys-color-on-surface)">
                              {rows.map((student, rowIndex) => (
                                <tr key={student.id}>
                                  <td
                                    className={cn(
                                      "sticky left-0 z-20 w-20 border-b border-r border-(--md-sys-color-outline-variant) px-1.5 py-0 text-center font-mono text-[11px] text-(--md-sys-color-on-surface-variant) shadow-[2px_0_4px_-2px_rgba(0,0,0,0.18)] sm:w-28 sm:px-3 sm:text-xs",
                                      STICKY_BODY_BG,
                                    )}
                                  >
                                    {student.nim}
                                  </td>
                                  <td
                                    className={cn(
                                      "w-32 border-b border-r border-(--md-sys-color-outline-variant) px-3 py-0 font-medium sm:sticky sm:left-28 sm:z-10 sm:w-48 sm:overflow-hidden",
                                      STICKY_BODY_BG,
                                    )}
                                  >
                                    <span className="block whitespace-nowrap sm:truncate">
                                      {student.nama}
                                    </span>
                                  </td>
                                  {item.parameter.map((param, colIndex) => {
                                    const raw = getInput(
                                      student.id,
                                      item.id,
                                      param.nama,
                                    );
                                    const invalid = isInvalidScore(raw);

                                    return (
                                      <td
                                        key={param.nama}
                                        className="border-b border-r border-(--md-sys-color-outline-variant) p-0"
                                      >
                                        <input
                                          type="number"
                                          min={0}
                                          max={100}
                                          step="0.5"
                                          data-row={rowIndex}
                                          data-col={colIndex}
                                          data-cell={`${rowIndex}-${colIndex}`}
                                          disabled={!canEdit}
                                          value={raw}
                                          onChange={(event) =>
                                            setInput(
                                              student.id,
                                              item.id,
                                              param.nama,
                                              event.target.value,
                                            )
                                          }
                                          onFocus={(event) =>
                                            event.currentTarget.select()
                                          }
                                          onKeyDown={(event) =>
                                            handleCellKeyDown(
                                              event,
                                              item.parameter.length,
                                            )
                                          }
                                          aria-label={`P${colIndex + 1} ${student.nama}`}
                                          className={cn(
                                            "sheet-cell h-9 w-full min-w-20 border-0 bg-transparent px-2 text-right font-mono text-sm tabular-nums text-(--md-sys-color-on-surface) outline-none transition-colors focus:bg-(--md-sys-color-surface-container-high) focus:ring-2 focus:ring-inset focus:ring-(--md-sys-color-primary) disabled:cursor-not-allowed disabled:opacity-60",
                                            invalid &&
                                              "bg-red-50 text-red-700 ring-1 ring-inset ring-red-400 dark:bg-red-950/30 dark:text-red-300",
                                          )}
                                        />
                                      </td>
                                    );
                                  })}
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>

                        <MobileCardList className="border-t border-(--md-sys-color-outline-variant) p-3">
                          {rows.map((student) => (
                            <MobileCard key={student.id} className="space-y-2">
                              <div>
                                <p className="font-semibold text-(--md-sys-color-on-surface)">
                                  {student.nama}
                                </p>
                                <p className="text-xs text-(--md-sys-color-on-surface-variant)">
                                  NIM {student.nim}
                                  {student.kelompok ? ` · Kelompok ${student.kelompok}` : ""}
                                </p>
                              </div>
                              <div className="grid grid-cols-2 gap-2">
                                {item.parameter.map((param) => {
                                  const raw = getInput(student.id, item.id, param.nama);
                                  const invalid = isInvalidScore(raw);

                                  return (
                                    <Input
                                      key={param.nama}
                                      label={`${param.nama} (${param.bobot}%)`}
                                      type="number"
                                      min={0}
                                      max={100}
                                      step={0.5}
                                      inputMode="decimal"
                                      disabled={!canEdit}
                                      value={raw}
                                      onChange={(event) =>
                                        setInput(
                                          student.id,
                                          item.id,
                                          param.nama,
                                          event.target.value,
                                        )
                                      }
                                      className={cn(
                                        invalid && "border-red-500 focus:ring-red-500",
                                      )}
                                    />
                                  );
                                })}
                              </div>
                            </MobileCard>
                          ))}
                        </MobileCardList>
                      </div>
                    </Collapsible>
                  </Card>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
