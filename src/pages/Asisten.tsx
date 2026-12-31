import { useAdminAuth } from "@/contexts/AdminAuthContext";
import { useEffect, useState } from "react";
import { useLocation } from "react-router-dom";
import {
  kemahKerjaService,
  mahasiswaService,
  praktikumService,
  type KemahKerja,
  type Mahasiswa,
  type MahasiswaListMeta,
  type Praktikum,
} from "@/services";
import { getFormErrorMessages } from "@/utils/errors";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Buttons";
import { ActionIconButton } from "@/components/ui/ActionIconButton";
import { Card } from "@/components/ui/Card";
import { Checkbox } from "@/components/ui/Checkbox";
import { Dialog } from "@/components/ui/Dialog";
import { Input } from "@/components/ui/Input";
import { SortSummary } from "@/components/ui/SortSummary";
import { SortableTh } from "@/components/ui/SortableTh";
import {
  MobileActions,
  MobileCard,
  MobileCardList,
  MobileEmpty,
  MobileField,
} from "@/components/ui/MobileCardList";
import { MobileSortBar } from "@/components/ui/MobileSortBar";
import { useTableSort } from "@/hooks/useTableSort";
import { driver } from "driver.js";
import "driver.js/dist/driver.css";

const SEARCH_DEBOUNCE_MS = 400;

const ASISTEN_STORAGE_KEY = "sudah_lihat_walkthrough_asisten";

type StatusFilter = "asisten" | "asisten_nonaktif" | "bukan" |  "semua" ;

const STATUS_FILTER_ROLE: Record<
  Exclude<StatusFilter, "semua">,
  "asisten" | "asisten_nonaktif" | "mahasiswa"
> = {
  asisten: "asisten",
  asisten_nonaktif: "asisten_nonaktif",
  bukan: "mahasiswa",
};

function StatusBadge({ mahasiswa }: { mahasiswa: Mahasiswa }) {
  if (!mahasiswa.is_asisten) {
    return <Badge tone="neutral">Bukan Asisten</Badge>;
  }
  return mahasiswa.is_active_asisten ? (
    <Badge tone="success">Asisten Aktif</Badge>
  ) : (
    <Badge tone="warning">Asisten Nonaktif</Badge>
  );
}

export default function Asisten() {
  const { isAuthenticated } = useAdminAuth();
  const location = useLocation();

  const [students, setStudents] = useState<Mahasiswa[]>([]);
  const [meta, setMeta] = useState<MahasiswaListMeta | null>(null);
  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("semua");
  const [page, setPage] = useState(1);
  const { sorts, toggleSort, removeSort, resetSort } = useTableSort(
    { column: "nim", direction: "asc" },
    () => setPage(1),
  );
  const [isLoading, setIsLoading] = useState(true);
  const [refreshKey, setRefreshKey] = useState(0);

  const [editingStudent, setEditingStudent] = useState<Mahasiswa | null>(null);
  const [praktikumOptions, setPraktikumOptions] = useState<Praktikum[]>([]);
  const [kemahKerjaOptions, setKemahKerjaOptions] = useState<KemahKerja[]>([]);
  const [isLoadingOptions, setIsLoadingOptions] = useState(false);
  const [editIsAsisten, setEditIsAsisten] = useState(false);
  const [editIsActive, setEditIsActive] = useState(false);
  const [editPlugs, setEditPlugs] = useState<Record<string, string[]>>({});
  const [editKemahKerja, setEditKemahKerja] = useState<string[]>([]);
  const [isSavingEdit, setIsSavingEdit] = useState(false);
  const [editError, setEditError] = useState<string | null>(null);

  useEffect(() => {
    const timer = setTimeout(() => {
      setPage(1);
      setDebouncedSearch(search);
    }, SEARCH_DEBOUNCE_MS);
    return () => clearTimeout(timer);
  }, [search]);

  useEffect(() => {
    let cancelled = false;
    setIsLoading(true);

    mahasiswaService
      .getAll({
        search: debouncedSearch || undefined,
        role:
          statusFilter === "semua"
            ? undefined
            : STATUS_FILTER_ROLE[statusFilter],
        page,
        sorts,
      })
      .then((response) => {
        if (cancelled) return;
        setStudents(response.data);
        setMeta(response.meta);
      })
      .catch(() => {
        // Error sudah ditampilkan otomatis di modal global.
      })
      .finally(() => {
        if (!cancelled) setIsLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [debouncedSearch, statusFilter, page, sorts, refreshKey]);

  useEffect(() => {
    let cancelled = false;

    Promise.all([
      praktikumService.getAll(),
      kemahKerjaService.listKegiatan(),
    ])
      .then(([praktikum, kemahKerja]) => {
        if (cancelled) return;
        setPraktikumOptions(praktikum);
        setKemahKerjaOptions(kemahKerja);
      })
      .catch(() => {
        // Error sudah ditampilkan otomatis di modal global.
      });

    return () => {
      cancelled = true;
    };
  }, []);

  // driver.js buat walkthrough

  useEffect(() => {
    if (!isAuthenticated || location.pathname !== "/asisten") return;

    const hasSeenTour = localStorage.getItem(ASISTEN_STORAGE_KEY);
    if (hasSeenTour === "true") return;

    const driverObj = driver({
      showProgress: true,
      onDestroyStarted: () => {
        localStorage.setItem(ASISTEN_STORAGE_KEY, "true");
        driverObj.destroy();
      },
      steps: [
        {
          popover: {
            title: "Manajemen Asisten",
            description:
              "Tetapkan mahasiswa Teknik Geomatika sebagai asisten dan atur praktikum yang diampu oleh masing-masing asisten laboratorium.",
          },
        },
        {
          element: window.matchMedia("(max-width: 767px)").matches
          ? "#atur-asisten-mobile"
          : "#atur-asisten",
          popover: {
            title: "Atur Status dan Ampuan Asisten Laboratorium",
            description:
              "Tombol untuk mengatur role, status, dan praktikum serta plug yang diampu oleh asisten laboratorium.",
            side: "left",
            align: "start",
          },
        },
        {
          element: "#filter-asisten",
          popover: {
            title: "Filter Berdasarkan Status",
            description:
              "Gunakan filter untuk mencari asisten atau melihat asisten berdasarkan status.",
            side: "bottom",
            align: "start",
          },
        },
      ],
    });

    const timer = setTimeout(() => {
      driverObj.drive();
    }, 100);

    return () => {
      clearTimeout(timer);
      driverObj.destroy();
    };
  }, [location.pathname, isAuthenticated]);

  const openEditModal = (student: Mahasiswa) => {
    setEditingStudent(student);
    setEditError(null);
    setEditIsAsisten(student.is_asisten);
    setEditIsActive(student.is_asisten && student.is_active_asisten);
    setIsLoadingOptions(true);

    const pengampu = student.pengampu_praktikum ?? [];
    setEditPlugs(
      Object.fromEntries(
        pengampu.map((slug) => [slug, student.pengampu_plug?.[slug] ?? []]),
      ),
    );
    setEditKemahKerja(student.pengampu_kemah_kerja ?? []);

    Promise.all([praktikumService.getAll(), kemahKerjaService.listKegiatan()])
      .then(([praktikum, kemahKerja]) => {
        setPraktikumOptions(praktikum);
        setKemahKerjaOptions(kemahKerja);
      })
      .catch(() => {
        // Error sudah ditampilkan otomatis di modal global.
      })
      .finally(() => setIsLoadingOptions(false));
  };

  const closeEditModal = () => {
    setEditingStudent(null);
    setEditPlugs({});
    setEditKemahKerja([]);
    setEditError(null);
  };

  const toggleKemahKerja = (slug: string) => {
    setEditKemahKerja((current) =>
      current.includes(slug)
        ? current.filter((item) => item !== slug)
        : [...current, slug],
    );
  };

  const togglePengampu = (slug: string) => {
    setEditPlugs((current) => {
      if (slug in current) {
        const next = { ...current };
        delete next[slug];
        return next;
      }
      return { ...current, [slug]: [] };
    });
  };

  const togglePlug = (slug: string, plug: string) => {
    setEditPlugs((current) => {
      const plugs = current[slug] ?? [];
      return {
        ...current,
        [slug]: plugs.includes(plug)
          ? plugs.filter((p) => p !== plug)
          : [...plugs, plug],
      };
    });
  };

  const handleSaveEdit = () => {
    if (!editingStudent) return;

    const plugs: Record<string, string[]> = {};
    for (const [slug, plugList] of Object.entries(editPlugs)) {
      const option = praktikumOptions.find((p) => p.slug === slug);
      const tersedia = option?.plugs.map((jadwal) => jadwal.plug) ?? [];
      if (
        !option ||
        plugList.length === 0 ||
        plugList.some((plug) => !tersedia.includes(plug))
      ) {
        setEditError(
          "Pilih minimal satu plug yang tersedia untuk setiap praktikum yang dipilih.",
        );
        return;
      }
      plugs[slug] = plugList;
    }

    setIsSavingEdit(true);
    setEditError(null);

    mahasiswaService
      .updateAsisten(editingStudent.id, {
        is_asisten: editIsAsisten,
        is_active_asisten: editIsActive,
        pengampu_praktikum: Object.keys(plugs),
        pengampu_plug: plugs,
        pengampu_kemah_kerja: editKemahKerja,
      })
      .then(() => {
        closeEditModal();
        setRefreshKey((key) => key + 1);
      })
      .catch((err) => {
        // Error validasi (422) tampil inline; error lain ditangani modal global.
        const messages = getFormErrorMessages(err);
        setEditError(messages.length > 0 ? messages.join(" ") : null);
      })
      .finally(() => {
        setIsSavingEdit(false);
      });
  };

  const hasActiveFilter = debouncedSearch || statusFilter !== "semua";

  const namaPraktikum = (slug: string) =>
    praktikumOptions.find((option) => option.slug === slug)?.label ??
    "Praktikum";

  const namaKemahKerja = (slug: string) =>
    kemahKerjaOptions.find((option) => option.slug === slug)?.nama ??
    "Kemah Kerja";

  const statusFilters: { value: StatusFilter; label: string }[] = [
    { value: "semua", label: "Semua" },
    { value: "asisten", label: "Asisten Aktif" },
    { value: "asisten_nonaktif", label: "Asisten Nonaktif" },
    { value: "bukan", label: "Bukan Asisten" },
  ];

  return (
    <div className="space-y-4">
      <div>
        <h1 className="break-words text-2xl font-bold text-(--md-sys-color-on-surface)">
          Manajemen Asisten
        </h1>
        <p className="mt-1 break-words text-sm text-(--md-sys-color-on-surface-variant)">
          Tetapkan mahasiswa sebagai asisten dan atur praktikum yang diampu.
        </p>
      </div>

      <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center">
        <Input
          type="search"
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          placeholder="Cari nama atau NIM..."
          containerClassName="w-full sm:w-64"
        />
        <div
          id="filter-asisten"
          className="flex flex-wrap items-center gap-1.5"
        >
          {statusFilters.map((filter) => (
            <Button
              key={filter.value}
              variant={statusFilter === filter.value ? "filled" : "outlined"}
              size="sm"
              onClick={() => {
                setPage(1);
                setStatusFilter(filter.value);
              }}
            >
              {filter.label}
            </Button>
          ))}
        </div>
        {hasActiveFilter && (
          <Button
            variant="text"
            size="sm"
            onClick={() => {
              setSearch("");
              setPage(1);
              setStatusFilter("semua");
            }}
          >
            Reset filter
          </Button>
        )}
      </div>

      <SortSummary
        sorts={sorts}
        onRemove={removeSort}
        onReset={resetSort}
      />

      <div className="hidden md:block">
        <Card variant="outlined" className="p-0 overflow-x-auto">
          <table className="w-full text-left text-sm">
          <thead className="border-b border-(--md-sys-color-outline-variant) bg-(--md-sys-color-surface-container-low) text-xs uppercase text-(--md-sys-color-on-surface-variant)">
            <tr>
              <SortableTh
                label="NIM"
                column="nim"
                sorts={sorts}
                onSort={toggleSort}
                align="center"
              />
              <SortableTh
                label="Nama"
                column="nama"
                sorts={sorts}
                onSort={toggleSort}
                align="center"
              />
              <SortableTh
                label="Angkatan"
                column="angkatan"
                sorts={sorts}
                onSort={toggleSort}
                align="center"
              />
              <SortableTh
                label="Status"
                column="is_active_asisten"
                sorts={sorts}
                onSort={toggleSort}
                align="center"
              />
              <th className="px-4 py-3 text-center">Pengampu</th>
              <th className="px-4 py-3 text-center">Aksi</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-(--md-sys-color-outline-variant) text-(--md-sys-color-on-surface)">
            {isLoading ? (
              <tr>
                <td
                  colSpan={6}
                  className="px-4 py-12 text-center text-(--md-sys-color-on-surface-variant)"
                >
                  Memuat...
                </td>
              </tr>
            ) : students.length === 0 ? (
              <tr>
                <td
                  colSpan={6}
                  className="px-4 py-12 text-center text-(--md-sys-color-on-surface-variant)"
                >
                  {hasActiveFilter
                    ? "Tidak ada mahasiswa yang cocok dengan filter."
                    : "Belum ada data mahasiswa."}
                </td>
              </tr>
            ) : (
              students.map((student) => {
                const pengampu = student.pengampu_praktikum ?? [];
                const pengampuKemah = student.pengampu_kemah_kerja ?? [];
                return (
                  <tr
                    key={student.id}
                    className="hover:bg-(--md-sys-color-surface-container-high) transition-colors"
                  >
                    <td className="px-4 py-3 text-center font-mono">{student.nim}</td>
                    <td className="px-4 py-3 font-medium">{student.nama}</td>
                    <td className="px-4 py-3 text-center">{student.angkatan}</td>
                    <td className="px-4 py-3 text-center">
                      <StatusBadge mahasiswa={student} />
                    </td>
                    <td className="px-4 py-3 text-center">
                      {pengampu.length === 0 && pengampuKemah.length === 0 ? (
                        <span className="text-(--md-sys-color-on-surface-variant) opacity-50">
                          -
                        </span>
                      ) : (
                        <ul className="space-y-0.5">
                          {pengampu.map((slug) => {
                            const plugs = student.pengampu_plug?.[slug] ?? [];

                            return (
                              <li
                                key={slug}
                                className="text-xs text-(--md-sys-color-on-surface-variant)"
                              >
                                {namaPraktikum(slug)}
                                {plugs.length > 0 && (
                                  <span className="opacity-70">
                                    {" : ("}
                                    {plugs.join(", ")}
                                    {")"}
                                  </span>
                                )}
                              </li>
                            );
                          })}
                          {pengampuKemah.map((slug) => (
                            <li
                              key={`kemah-${slug}`}
                              className="text-xs text-(--md-sys-color-on-surface-variant)"
                            >
                              {namaKemahKerja(slug)}
                              <span className="opacity-70"> (Kemah Kerja)</span>
                            </li>
                          ))}
                        </ul>
                      )}
                    </td>
                    <td className="px-4 py-3 text-center">
                      <div className="flex justify-center">
                        <ActionIconButton
                          id="atur-asisten"
                          symbol="✎"
                          label="Atur"
                          onClick={() => openEditModal(student)}
                        />
                      </div>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
        </Card>
      </div>

      <MobileSortBar
        options={[
          { value: "nim", label: "NIM" },
          { value: "nama", label: "Nama" },
          { value: "angkatan", label: "Angkatan" },
          { value: "is_active_asisten", label: "Status" },
        ]}
        sorts={sorts}
        onSort={toggleSort}
        onReset={resetSort}
      />

      <MobileCardList>
        {isLoading ? (
          <MobileEmpty>Memuat...</MobileEmpty>
        ) : students.length === 0 ? (
          <MobileEmpty>
            {hasActiveFilter
              ? "Tidak ada mahasiswa yang cocok dengan filter."
              : "Belum ada data mahasiswa."}
          </MobileEmpty>
        ) : (
          students.map((student, index) => {
            const pengampu = student.pengampu_praktikum ?? [];
            const pengampuKemah = student.pengampu_kemah_kerja ?? [];
            return (
              <MobileCard key={student.id}>
                <div className="font-semibold break-words text-(--md-sys-color-on-surface)">
                  {student.nama}
                </div>
                <div className="mt-1">
                  <MobileField label="NIM">
                    <span className="font-mono">{student.nim}</span>
                  </MobileField>
                  <MobileField label="Angkatan">{student.angkatan}</MobileField>
                  <MobileField label="Status">
                    <StatusBadge mahasiswa={student} />
                  </MobileField>
                  <div className="flex items-start justify-between gap-3 py-1 text-sm">
                    <span className="shrink-0 text-xs font-medium text-(--md-sys-color-on-surface-variant)">
                      Pengampu
                    </span>
                    <div className="min-w-0 text-right">
                      {pengampu.length === 0 && pengampuKemah.length === 0 ? (
                        <span className="text-(--md-sys-color-on-surface-variant) opacity-50">
                          -
                        </span>
                      ) : (
                        <ul className="space-y-0.5">
                          {pengampu.map((slug) => {
                            const plugs = student.pengampu_plug?.[slug] ?? [];

                            return (
                              <li
                                key={slug}
                                className="break-words text-xs text-(--md-sys-color-on-surface-variant)"
                              >
                                {namaPraktikum(slug)}
                                {plugs.length > 0 && (
                                  <span className="opacity-70">
                                    {" : ("}
                                    {plugs.join(", ")}
                                    {")"}
                                  </span>
                                )}
                              </li>
                            );
                          })}
                          {pengampuKemah.map((slug) => (
                            <li
                              key={`kemah-${slug}`}
                              className="break-words text-xs text-(--md-sys-color-on-surface-variant)"
                            >
                              {namaKemahKerja(slug)}
                              <span className="opacity-70"> (Kemah Kerja)</span>
                            </li>
                          ))}
                        </ul>
                      )}
                    </div>
                  </div>
                </div>
                <MobileActions>
                  <ActionIconButton
                    id={index === 0 ? "atur-asisten-mobile" : undefined}
                    symbol="✎"
                    label="Atur"
                    onClick={() => openEditModal(student)}
                  />
                </MobileActions>
              </MobileCard>
            );
          })
        )}
      </MobileCardList>

      {meta && (
        <div className="flex flex-col gap-2 text-sm text-(--md-sys-color-on-surface-variant) sm:flex-row sm:items-center sm:justify-between">
          <span>
            Menampilkan {students.length} dari {meta.total} mahasiswa
          </span>
          <div className="flex flex-wrap items-center gap-2">
            <Button
              variant="outlined"
              size="sm"
              disabled={page <= 1 || isLoading}
              onClick={() => setPage((current) => current - 1)}
            >
              Sebelumnya
            </Button>
            <span className="whitespace-nowrap">
              Halaman {meta.current_page} / {meta.last_page}
            </span>
            <Button
              variant="outlined"
              size="sm"
              disabled={page >= meta.last_page || isLoading}
              onClick={() => setPage((current) => current + 1)}
            >
              Berikutnya
            </Button>
          </div>
        </div>
      )}

      {/* Modal Edit Asisten */}
      <Dialog
        isOpen={!!editingStudent}
        onClose={closeEditModal}
        title="Atur Asisten"
      >
        {editingStudent && (
          <div className="space-y-4">
            <p className="text-xs text-(--md-sys-color-on-surface-variant)">
              {editingStudent.nama} ({editingStudent.nim})
            </p>

            <div className="space-y-2">
              <Checkbox
                label="Asisten (Mahasiswa ini adalah asisten)"
                checked={editIsAsisten}
                onCheckedChange={(checked) => {
                  setEditIsAsisten(checked);
                  if (!checked) setEditIsActive(false);
                }}
              />
              <div className={editIsAsisten ? "" : "opacity-40"}>
                <Checkbox
                  label="Aktif (Boleh login ke panel admin)"
                  checked={editIsActive}
                  disabled={!editIsAsisten}
                  onCheckedChange={(checked) => setEditIsActive(checked)}
                />
              </div>
            </div>

            <h3 className="text-sm font-semibold text-(--md-sys-color-on-surface) pt-2">
              Pengampu Praktikum
            </h3>
            {isLoadingOptions ? (
              <p className="text-xs text-(--md-sys-color-on-surface-variant)">
                Memuat daftar praktikum...
              </p>
            ) : praktikumOptions.length === 0 ? (
              <p className="text-xs text-(--md-sys-color-on-surface-variant)">
                Belum ada praktikum terdaftar.
              </p>
            ) : (
              <ul className="space-y-2">
                {praktikumOptions.map((option) => {
                  const checked = option.slug in editPlugs;
                  const adaJadwal = option.plugs.length > 0;
                  return (
                    <li
                      key={option.id}
                      className="rounded-(--md-sys-shape-corner-medium) border border-(--md-sys-color-outline-variant) p-3"
                    >
                      <Checkbox
                        label={option.label}
                        checked={checked}
                        disabled={!checked && !adaJadwal}
                        onCheckedChange={() => togglePengampu(option.slug)}
                      />
                      {checked &&
                        (adaJadwal ? (
                          <div className="mt-2 space-y-1 pl-6">
                            <span className="text-xs text-(--md-sys-color-on-surface-variant)">
                              Plug yang diampu:
                            </span>
                            {option.plugs.map((jadwal) => (
                              <Checkbox
                                key={jadwal.id}
                                label={`Plug ${jadwal.plug} (${jadwal.hari} ${jadwal.jam_mulai}–${jadwal.jam_selesai})`}
                                checked={(
                                  editPlugs[option.slug] ?? []
                                ).includes(jadwal.plug)}
                                onCheckedChange={() =>
                                  togglePlug(option.slug, jadwal.plug)
                                }
                              />
                            ))}
                          </div>
                        ) : (
                          <p className="mt-2 text-xs text-red-500 pl-6">
                            Jadwal belum tersedia untuk praktikum ini.
                          </p>
                        ))}
                    </li>
                  );
                })}
              </ul>
            )}

            <h3 className="text-sm font-semibold text-(--md-sys-color-on-surface) pt-2">
              Pengampu Kemah Kerja
            </h3>
            {isLoadingOptions ? (
              <p className="text-xs text-(--md-sys-color-on-surface-variant)">
                Memuat daftar kegiatan...
              </p>
            ) : kemahKerjaOptions.length === 0 ? (
              <p className="text-xs text-(--md-sys-color-on-surface-variant)">
                Belum ada kegiatan Kemah Kerja terdaftar.
              </p>
            ) : (
              <ul className="space-y-2">
                {kemahKerjaOptions.map((option) => {
                  const checked = editKemahKerja.includes(option.slug);
                  return (
                    <li
                      key={option.id}
                      className="rounded-(--md-sys-shape-corner-medium) border border-(--md-sys-color-outline-variant) p-3"
                    >
                      <Checkbox
                        label={`${option.nama} (${option.angkatan})`}
                        checked={checked}
                        onCheckedChange={() => toggleKemahKerja(option.slug)}
                      />
                      <p className="mt-1 pl-6 text-xs text-(--md-sys-color-on-surface-variant)">
                        {option.desa}
                      </p>
                    </li>
                  );
                })}
              </ul>
            )}

            {editError && <p className="text-xs text-red-500">{editError}</p>}

            <div className="pt-2 flex justify-end gap-2">
              <Button
                variant="outlined"
                onClick={closeEditModal}
                disabled={isSavingEdit}
              >
                Batal
              </Button>
              <Button
                variant="filled"
                onClick={handleSaveEdit}
                disabled={isSavingEdit || isLoadingOptions}
              >
                {isSavingEdit ? "Menyimpan..." : "Simpan"}
              </Button>
            </div>
          </div>
        )}
      </Dialog>
    </div>
  );
}
