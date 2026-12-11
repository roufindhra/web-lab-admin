import { useEffect, useState } from "react";
import {
  alatService,
  KETERSEDIAAN_STATUSES,
  KONDISI_STATUSES,
  type Alat,
  type AlatListMeta,
  type KondisiStatus,
  type KetersediaanStatus,
} from "@/services";
import AlatFormModal from "../components/modals/AlatFormModal";
import DeleteConfirmModal from "../components/modals/DeleteConfirmModal";
import KondisiDetailModal from "../components/modals/KondisiDetailModal";
import { useAdminAuth } from "@/contexts/AdminAuthContext";
import { Button } from "@/components/ui/Buttons";
import { ActionIconButton } from "@/components/ui/ActionIconButton";
import { Badge } from "@/components/ui/Badge";
import { Card } from "@/components/ui/Card";
import {
  MobileActions,
  MobileCard,
  MobileCardList,
  MobileEmpty,
  MobileField,
} from "@/components/ui/MobileCardList";
import { MobileSortBar } from "@/components/ui/MobileSortBar";
import { Input } from "@/components/ui/Input";
import { Select } from "@/components/ui/Select";
import { SortSummary } from "@/components/ui/SortSummary";
import { SortableTh } from "@/components/ui/SortableTh";
import { useTableSort } from "@/hooks/useTableSort";
import { useLocation } from "react-router-dom";
import { driver } from "driver.js";
import "driver.js/dist/driver.css";

const SEARCH_DEBOUNCE_MS = 400;

const ALAT_INVENTARIS_STORAGE_KEY = "sudah_lihat_walkthrough_alat_inventaris";

const KONDISI_LABELS: Record<KondisiStatus, string> = {
  baik: "baik",
  rusak_ringan: "rusak ringan",
  rusak_berat: "rusak berat",
  maintenance: "maintenance",
};

const KETERSEDIAAN_LABELS: Record<KetersediaanStatus, string> = {
  tersedia: "Tersedia",
  dipinjam: "Dipinjam",
  perbaikan: "Perbaikan",
};

const KETERSEDIAAN_TONES: Record<
  KetersediaanStatus,
  "success" | "warning" | "danger"
> = {
  tersedia: "success",
  dipinjam: "warning",
  perbaikan: "danger",
};

export default function AlatPage() {
  const { canAlat } = useAdminAuth();
  const location = useLocation();
  const canCrud = canAlat("crud_inventaris");
  const canEditKondisi = canAlat("edit_kondisi");
  const canEditStatus = canAlat("edit_status");
  const canEditSomething = canCrud || canEditKondisi || canEditStatus;

  const [alatList, setAlatList] = useState<Alat[]>([]);
  const [meta, setMeta] = useState<AlatListMeta | null>(null);
  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [ketersediaan, setKetersediaan] = useState("");
  const [page, setPage] = useState(1);
  const { sorts, toggleSort, removeSort, resetSort } = useTableSort(
    { column: "nama_alat", direction: "asc" },
    () => setPage(1),
  );
  const [isLoading, setIsLoading] = useState(true);
  const [refreshKey, setRefreshKey] = useState(0);
  const [formTarget, setFormTarget] = useState<Alat | null | undefined>(
    undefined,
  );
  const [detailTarget, setDetailTarget] = useState<Alat | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Alat | null>(null);

  useEffect(() => {
    const timer = setTimeout(() => {
      setPage(1);
      setDebouncedSearch(search);
    }, SEARCH_DEBOUNCE_MS);
    return () => clearTimeout(timer);
  }, [search]);

  // driver.js buat walkthrough

  useEffect(() => {
    if (!canAlat || location.pathname !== "/alat-invent") return;

    const hasSeenTour = localStorage.getItem(ALAT_INVENTARIS_STORAGE_KEY);
    if (hasSeenTour === "true") return;

    const driverObj = driver({
      showProgress: true,
      onDestroyStarted: () => {
        localStorage.setItem(ALAT_INVENTARIS_STORAGE_KEY, "true");
        driverObj.destroy();
      },
      steps: [
        {
          popover: {
            title: "Inventarisasi Alat",
            description:
              "Lihat daftar semua alat praktikum, termasuk kesediaan alat, kondisi fisik, lokasi penyimpanan, dan status alat.",
            side: "left",
            align: "start",
          },
        },
        {
          element: "#tambah-alat",
          popover: {
            title: "Tambah Alat Praktikum",
            description:
              "Tambahkan alat laboratorium melalui tombol Tambah Alat.",
            side: "right",
            align: "start",
          },
        },
        {
          element: "#filter-alat",
          popover: {
            title: "Filter Alat Praktikum",
            description:
              "Cari alat laboratorium melalui filter, atau cari alat berdasarkan status melalui *dropdown* ketersediaan.",
            side: "left",
            align: "start",
          },
        },
        {
          element: "#detail-inventarisasi",
          popover: {
            title: "Detail Inventarisasi Alat",
            description: "Lihat detail kondisi alat melalui tombol Detail.",
            side: "left",
            align: "start",
          },
        },
        {
          element: "#edit-inventarisasi",
          popover: {
            title: "Edit Inventarisasi Alat",
            description:
              "Edit data alat laboratorium melalui tombol Edit dan sesuaikan dengan status quo.",
            side: "left",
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
  }, [location.pathname, canAlat]);

  useEffect(() => {
    let cancelled = false;
    setIsLoading(true);

    alatService
      .getAll({
        search: debouncedSearch || undefined,
        ketersediaan: (ketersediaan || undefined) as
          | KetersediaanStatus
          | undefined,
        page,
        sorts,
      })
      .then((response) => {
        if (cancelled) return;
        setAlatList(response.data);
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
  }, [debouncedSearch, ketersediaan, page, sorts, refreshKey]);

  const hasActiveFilter = debouncedSearch || ketersediaan;

  const handleCloseForm = () => setFormTarget(undefined);

  const handleFormSuccess = () => {
    setFormTarget(undefined);
    setRefreshKey((key) => key + 1);
  };

  const kondisiRingkas = (alat: Alat) =>
    KONDISI_STATUSES.filter((status) => (alat.kondisi_ringkas[status] ?? 0) > 0)
      .map(
        (status) => `${alat.kondisi_ringkas[status]} ${KONDISI_LABELS[status]}`,
      )
      .join(" · ");

  const ketersediaanOptions = [
    { value: "", label: "Semua ketersediaan" },
    ...KETERSEDIAAN_STATUSES.map((status) => ({
      value: status,
      label: KETERSEDIAAN_LABELS[status],
    })),
  ];

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-bold text-(--md-sys-color-on-surface)">
        Inventarisasi Alat
      </h1>

      <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center">
        <Button
          id="tambah-alat"
          variant="filled"
          onClick={() => setFormTarget(null)}
          disabled={!canCrud}
          title={canCrud ? undefined : "Klaim token izin untuk mengedit"}
        >
          + Tambah Alat
        </Button>
        <Input
          type="search"
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          placeholder="Cari alat, merk, kode inventaris..."
          containerClassName="w-full sm:w-64"
        />
        <Select
          id="filter-alat"
          options={ketersediaanOptions}
          value={ketersediaan}
          onValueChange={(val) => {
            setPage(1);
            setKetersediaan(val);
          }}
          containerClassName="w-full sm:w-52"
        />
        {hasActiveFilter && (
          <Button
            variant="text"
            size="sm"
            onClick={() => {
              setSearch("");
              setKetersediaan("");
              setPage(1);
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
                  label="Inventaris"
                  column="inventaris"
                  sorts={sorts}
                  onSort={toggleSort}
                />
                <SortableTh
                  label="Nama Alat"
                  column="nama_alat"
                  sorts={sorts}
                  onSort={toggleSort}
                  align="center"
                />
                <SortableTh
                  label="Serial Number"
                  column="serial_number"
                  sorts={sorts}
                  onSort={toggleSort}
                  align="center"
                />
                <SortableTh
                  label="Jumlah"
                  column="jumlah"
                  sorts={sorts}
                  onSort={toggleSort}
                  align="center"
                />
                <th className="px-4 py-3 text-center">Kondisi</th>
                <SortableTh
                  label="Lokasi"
                  column="lokasi_penyimpanan"
                  sorts={sorts}
                  onSort={toggleSort}
                  align="center"
                />
                <SortableTh
                  label="Ketersediaan"
                  column="ketersediaan"
                  sorts={sorts}
                  onSort={toggleSort}
                  align="center"
                />
                <th className="px-4 py-3 text-center">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-(--md-sys-color-outline-variant) text-(--md-sys-color-on-surface)">
              {isLoading ? (
                <tr>
                  <td
                    colSpan={8}
                    className="px-4 py-12 text-center text-(--md-sys-color-on-surface-variant)"
                  >
                    Memuat...
                  </td>
                </tr>
              ) : alatList.length === 0 ? (
                <tr>
                  <td
                    colSpan={8}
                    className="px-4 py-12 text-center text-(--md-sys-color-on-surface-variant)"
                  >
                    {hasActiveFilter
                      ? "Tidak ada alat yang cocok dengan filter."
                      : "Belum ada data alat."}
                  </td>
                </tr>
              ) : (
                alatList.map((alat) => (
                  <tr
                    key={alat.id}
                    className="hover:bg-(--md-sys-color-surface-container-high) transition-colors"
                  >
                    <td className="px-4 py-3 font-mono">{alat.inventaris}</td>
                    <td className="px-4 py-3 text-center">
                      <span className="font-medium">{alat.nama_alat}</span>
                      <span className="block text-xs text-(--md-sys-color-on-surface-variant)">
                        {alat.merk} {alat.tipe}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-center font-mono text-(--md-sys-color-on-surface-variant)">
                      {alat.serial_number}
                    </td>
                    <td className="px-4 py-3 text-center">{alat.jumlah}</td>
                    <td className="px-4 py-3 text-center">
                      <span className="text-(--md-sys-color-on-surface-variant)">
                        {kondisiRingkas(alat) || "-"}
                      </span>
                      <Button
                        id="detail-inventarisasi"
                        variant="text"
                        size="sm"
                        onClick={() => setDetailTarget(alat)}
                        className="ml-1 hover:underline px-2 py-0.5 inline-flex"
                      >
                        Detail
                      </Button>
                    </td>
                    <td className="px-4 py-3 text-center text-(--md-sys-color-on-surface-variant)">
                      {alat.lokasi_penyimpanan}
                    </td>
                    <td className="px-4 py-3 text-center">
                      <Badge
                        tone={KETERSEDIAAN_TONES[alat.ketersediaan] ?? "neutral"}
                      >
                        {KETERSEDIAAN_LABELS[alat.ketersediaan] ??
                          alat.ketersediaan}
                      </Badge>
                    </td>
                    <td className="px-4 py-3 text-center">
                      <div id="edit-inventarisasi" className="flex justify-center gap-1">
                        <ActionIconButton
                          symbol="✎"
                          label="Edit"
                          onClick={() => setFormTarget(alat)}
                          disabled={!canEditSomething}
                          title={
                            canEditSomething
                              ? undefined
                              : "Klaim token izin untuk mengedit"
                          }
                        />
                        <ActionIconButton
                          symbol="🗑"
                          label="Hapus"
                          tone="danger"
                          onClick={() => setDeleteTarget(alat)}
                          disabled={!canCrud}
                          title={
                            canCrud
                              ? undefined
                              : "Klaim token izin untuk mengedit"
                          }
                        />
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </Card>
      </div>

      <MobileSortBar
        options={[
          { value: "inventaris", label: "Inventaris" },
          { value: "nama_alat", label: "Nama Alat" },
          { value: "serial_number", label: "Serial Number" },
          { value: "jumlah", label: "Jumlah" },
          { value: "lokasi_penyimpanan", label: "Lokasi" },
          { value: "ketersediaan", label: "Ketersediaan" },
        ]}
        sorts={sorts}
        onSort={toggleSort}
        onReset={resetSort}
      />

      <MobileCardList>
        {isLoading ? (
          <MobileEmpty>Memuat...</MobileEmpty>
        ) : alatList.length === 0 ? (
          <MobileEmpty>
            {hasActiveFilter
              ? "Tidak ada alat yang cocok dengan filter."
              : "Belum ada data alat."}
          </MobileEmpty>
        ) : (
          alatList.map((alat) => (
            <MobileCard key={alat.id}>
              <MobileField label="Inventaris">
                <span className="font-mono">{alat.inventaris}</span>
              </MobileField>
              <MobileField label="Nama Alat">
                <span className="block">{alat.nama_alat}</span>
                <span className="block text-xs font-normal text-(--md-sys-color-on-surface-variant)">
                  {alat.merk} {alat.tipe}
                </span>
              </MobileField>
              <MobileField label="Serial Number">
                <span className="font-mono">{alat.serial_number}</span>
              </MobileField>
              <MobileField label="Jumlah">{alat.jumlah}</MobileField>
              <MobileField label="Kondisi">
                <span className="text-(--md-sys-color-on-surface-variant)">
                  {kondisiRingkas(alat) || "-"}
                </span>
                <Button
                  variant="text"
                  size="sm"
                  onClick={() => setDetailTarget(alat)}
                  className="ml-1 hover:underline px-2 py-0.5 inline-flex"
                >
                  Detail
                </Button>
              </MobileField>
              <MobileField label="Lokasi">
                {alat.lokasi_penyimpanan}
              </MobileField>
              <MobileField label="Ketersediaan">
                <Badge tone={KETERSEDIAAN_TONES[alat.ketersediaan] ?? "neutral"}>
                  {KETERSEDIAAN_LABELS[alat.ketersediaan] ?? alat.ketersediaan}
                </Badge>
              </MobileField>
              <MobileActions>
                <ActionIconButton
                  symbol="✎"
                  label="Edit"
                  onClick={() => setFormTarget(alat)}
                  disabled={!canEditSomething}
                  title={
                    canEditSomething
                      ? undefined
                      : "Klaim token izin untuk mengedit"
                  }
                />
                <ActionIconButton
                  symbol="🗑"
                  label="Hapus"
                  tone="danger"
                  onClick={() => setDeleteTarget(alat)}
                  disabled={!canCrud}
                  title={
                    canCrud ? undefined : "Klaim token izin untuk mengedit"
                  }
                />
              </MobileActions>
            </MobileCard>
          ))
        )}
      </MobileCardList>

      {meta && (
        <div className="flex flex-col gap-2 text-sm text-(--md-sys-color-on-surface-variant) sm:flex-row sm:items-center sm:justify-between">
          <span>
            Menampilkan {alatList.length} dari {meta.total} alat
          </span>
          <div className="flex flex-wrap items-center justify-center gap-2 sm:justify-end">
            <Button
              variant="outlined"
              size="sm"
              disabled={page <= 1 || isLoading}
              onClick={() => setPage((current) => current - 1)}
            >
              Sebelumnya
            </Button>
            <span>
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

      {formTarget !== undefined && (
        <AlatFormModal
          alat={formTarget}
          canCrud={canCrud}
          canEditKondisi={canEditKondisi}
          canEditStatus={canEditStatus}
          onClose={handleCloseForm}
          onSuccess={handleFormSuccess}
        />
      )}

      {detailTarget && (
        <KondisiDetailModal
          alat={detailTarget}
          onClose={() => setDetailTarget(null)}
        />
      )}

      {deleteTarget && (
        <DeleteConfirmModal
          alat={deleteTarget}
          onClose={() => setDeleteTarget(null)}
          onSuccess={() => {
            setDeleteTarget(null);
            setRefreshKey((key) => key + 1);
          }}
        />
      )}
    </div>
  );
}
