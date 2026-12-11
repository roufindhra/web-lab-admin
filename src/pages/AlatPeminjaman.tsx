import { useEffect, useState } from "react";
import {
  PEMINJAMAN_STATUSES,
  peminjamanService,
  praktikumService,
  type AlatListMeta,
  type Peminjaman,
  type PeminjamanStatus,
} from "@/services";
import ConfirmActionModal from "../components/modals/ConfirmActionModal";
import KembalikanModal from "../components/modals/KembalikanModal";
import RevisiModal from "../components/modals/RevisiModal";
import TolakModal from "../components/modals/TolakModal";
import { ActionIconButton } from "@/components/ui/ActionIconButton";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Buttons";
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
import { useAdminAuth } from "@/contexts/AdminAuthContext";
import { useLocation } from "react-router-dom";
import { driver } from "driver.js";
import "driver.js/dist/driver.css";

const SEARCH_DEBOUNCE_MS = 400;

const ALAT_PEMINJAMAN_STORAGE_KEY = "sudah_lihat_walkthrough_alat_peminjaman";

const STATUS_LABELS: Record<PeminjamanStatus, string> = {
  pending: "Menunggu",
  disetujui: "Disetujui",
  ditolak: "Ditolak",
};

const STATUS_TONES: Record<
  PeminjamanStatus,
  "success" | "warning" | "danger"
> = {
  pending: "warning",
  disetujui: "success",
  ditolak: "danger",
};

function formatWaktu(value: string): string {
  return new Date(value).toLocaleString("id-ID", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export default function PeminjamanPage() {
  const { user } = useAdminAuth();
  const location = useLocation();
  const [peminjamanList, setPeminjamanList] = useState<Peminjaman[]>([]);
  const [praktikumLabels, setPraktikumLabels] = useState<Record<string, string>>(
    {},
  );
  const [meta, setMeta] = useState<AlatListMeta | null>(null);
  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [status, setStatus] = useState("");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [page, setPage] = useState(1);
  const { sorts, toggleSort, removeSort, resetSort } = useTableSort(
    { column: "created_at", direction: "desc" },
    () => setPage(1),
  );
  const [isLoading, setIsLoading] = useState(true);
  const [refreshKey, setRefreshKey] = useState(0);
  const [approveTarget, setApproveTarget] = useState<Peminjaman | null>(null);
  const [tolakTarget, setTolakTarget] = useState<Peminjaman | null>(null);
  const [kembalikanTarget, setKembalikanTarget] = useState<Peminjaman | null>(
    null,
  );
  const [revisiTarget, setRevisiTarget] = useState<Peminjaman | null>(null);

  useEffect(() => {
    const timer = setTimeout(() => {
      setPage(1);
      setDebouncedSearch(search);
    }, SEARCH_DEBOUNCE_MS);
    return () => clearTimeout(timer);
  }, [search]);

  // driver.js buat walkthrough

  useEffect(() => {
    if (!user || location.pathname !== "/alat-peminjaman") return;

    const hasSeenTour = localStorage.getItem(ALAT_PEMINJAMAN_STORAGE_KEY);
    if (hasSeenTour === "true") return;

    const driverObj = driver({
      showProgress: false,
      onDestroyStarted: () => {
        localStorage.setItem(ALAT_PEMINJAMAN_STORAGE_KEY, "true");
        driverObj.destroy();
      },
      steps: [
        {
          popover: {
            title: "Peminjaman Alat",
            description:
              "Lihat peminjaman alat laboratorium yang sedang berlangsung serta mahasiswa yang menjadi penanggung jawab peminjaman alat.",
            side: "left",
            align: "start",
          },
        },
        {
          element: "#cari-pengajuan",
          popover: {
            title: "Cari Pengajuan Alat Praktikum",
            description:
              "Cari daftar riwayat alat tertentu melalui filter nama peminjam, keperluan, atau nama alat. Atau tampilkan pengajuan peminjaman alat berdasarkan status atau waktu pengajuan.",
            side: "right",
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
  }, [location.pathname, user]);

  useEffect(() => {
    let cancelled = false;
    setIsLoading(true);

    peminjamanService
      .getAll({
        search: debouncedSearch || undefined,
        status: (status || undefined) as PeminjamanStatus | undefined,
        dateFrom: dateFrom || undefined,
        dateTo: dateTo || undefined,
        page,
        sorts,
      })
      .then((response) => {
        if (cancelled) return;
        setPeminjamanList(response.data);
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
  }, [debouncedSearch, status, dateFrom, dateTo, page, sorts, refreshKey]);

  useEffect(() => {
    let cancelled = false;

    praktikumService
      .getAll()
      .then((list) => {
        if (cancelled) return;
        setPraktikumLabels(
          Object.fromEntries(list.map((item) => [item.slug, item.label])),
        );
      })
      .catch(() => {
        // Error sudah ditampilkan otomatis di modal global.
      });

    return () => {
      cancelled = true;
    };
  }, []);

  const hasActiveFilter = debouncedSearch || status || dateFrom || dateTo;

  const statusOptions = [
    { value: "", label: "Semua status" },
    ...PEMINJAMAN_STATUSES.map((value) => ({
      value,
      label: STATUS_LABELS[value],
    })),
  ];

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-bold text-(--md-sys-color-on-surface)">
        Peminjaman Alat
      </h1>

      <div
        id="cari-pengajuan"
        className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center"
      >
        <Input
          type="search"
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          placeholder="Cari nama, NIM, keperluan, inventaris..."
          containerClassName="w-full sm:w-64"
        />
        <Select
          options={statusOptions}
          value={status}
          onValueChange={(val) => {
            setPage(1);
            setStatus(val);
          }}
          containerClassName="w-full sm:w-48"
        />
        <Input
          type="date"
          value={dateFrom}
          onChange={(event) => {
            setPage(1);
            setDateFrom(event.target.value);
          }}
          containerClassName="w-full sm:w-40"
          title="Dari tanggal"
        />
        <span className="hidden text-(--md-sys-color-on-surface-variant) sm:inline">
          —
        </span>
        <Input
          type="date"
          value={dateTo}
          onChange={(event) => {
            setPage(1);
            setDateTo(event.target.value);
          }}
          containerClassName="w-full sm:w-40"
          title="Sampai tanggal"
        />
        {hasActiveFilter && (
          <Button
            variant="text"
            size="sm"
            onClick={() => {
              setSearch("");
              setStatus("");
              setDateFrom("");
              setDateTo("");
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
                  label="Diajukan"
                  column="created_at"
                  sorts={sorts}
                  onSort={toggleSort}
                  align="center"
                />
                <SortableTh
                  label="Peminjam"
                  column="nama"
                  sorts={sorts}
                  onSort={toggleSort}
                  align="center"
                />
                <SortableTh
                  label="Keperluan"
                  column="keperluan"
                  sorts={sorts}
                  onSort={toggleSort}
                  align="center"
                />
                <th className="px-4 py-3 text-center">Alat</th>
                <SortableTh
                  label="Status"
                  column="status"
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
                    colSpan={6}
                    className="px-4 py-12 text-center text-(--md-sys-color-on-surface-variant)"
                  >
                    Memuat...
                  </td>
                </tr>
              ) : peminjamanList.length === 0 ? (
                <tr>
                  <td
                    colSpan={6}
                    className="px-4 py-12 text-center text-(--md-sys-color-on-surface-variant)"
                  >
                    {hasActiveFilter
                      ? "Tidak ada peminjaman yang cocok dengan filter."
                      : "Belum ada pengajuan peminjaman."}
                  </td>
                </tr>
              ) : (
                peminjamanList.map((peminjaman) => {
                  const sedangBerjalan =
                    peminjaman.status === "disetujui" &&
                    peminjaman.returned_at === null;

                  return (
                    <tr
                      key={peminjaman.id}
                      className="hover:bg-(--md-sys-color-surface-container-high) transition-colors"
                    >
                      <td className="whitespace-nowrap px-4 py-3 text-center text-(--md-sys-color-on-surface-variant)">
                        {formatWaktu(peminjaman.dibuat_pada)}
                      </td>
                      <td className="px-4 py-3 text-center">
                        <span className="font-medium">{peminjaman.nama}</span>
                        {peminjaman.keperluan === "penyewaan_komersil" ? (
                          <span className="block text-xs text-(--md-sys-color-on-surface-variant)">
                            {peminjaman.no_hp ?? "-"}
                            {peminjaman.institusi && ` · ${peminjaman.institusi}`}
                          </span>
                        ) : (
                          <span className="block font-mono text-xs text-(--md-sys-color-on-surface-variant)">
                            {peminjaman.nim}
                          </span>
                        )}
                      </td>
                      <td className="max-w-48 px-4 py-3 text-center">
                        {peminjaman.keperluan_label}
                        {peminjaman.praktikum_slug &&
                          praktikumLabels[peminjaman.praktikum_slug] && (
                            <span className="block text-xs text-(--md-sys-color-on-surface-variant)">
                              {praktikumLabels[peminjaman.praktikum_slug]}
                            </span>
                          )}
                        {peminjaman.keperluan === "penyewaan_komersil" &&
                          peminjaman.tanggal_pinjam &&
                          peminjaman.tanggal_kembali && (
                            <span className="block text-xs text-(--md-sys-color-on-surface-variant)">
                              {peminjaman.tanggal_pinjam} →{" "}
                              {peminjaman.tanggal_kembali}
                            </span>
                          )}
                      </td>
                      <td className="px-4 py-3 text-center">
                        <ul className="space-y-0.5">
                          {peminjaman.items.map((item) => (
                            <li
                              key={item.id}
                              className="text-(--md-sys-color-on-surface-variant)"
                            >
                              <span className="font-mono text-xs">
                                {item.inventaris}
                              </span>{" "}
                              {item.nama_alat ?? "-"} ×{item.jumlah}
                            </li>
                          ))}
                        </ul>
                      </td>
                      <td className="px-4 py-3 text-center">
                        <Badge tone={STATUS_TONES[peminjaman.status]}>
                          {STATUS_LABELS[peminjaman.status]}
                        </Badge>
                        {peminjaman.status === "disetujui" && (
                          <span className="mt-1 block text-xs text-(--md-sys-color-on-surface-variant)">
                            {peminjaman.returned_at
                              ? `Dikembalikan ${formatWaktu(peminjaman.returned_at)}`
                              : `Disetujui ${peminjaman.approved_by ?? "-"} — sedang dipinjam`}
                          </span>
                        )}
                        {peminjaman.status === "ditolak" &&
                          peminjaman.catatan && (
                            <span className="mt-1 block text-xs text-red-500">
                              {peminjaman.catatan}
                            </span>
                          )}
                      </td>
                      <td className="px-4 py-3 text-center">
                        <div className="flex flex-wrap items-center justify-center gap-1">
                          {peminjaman.status === "pending" &&
                            (peminjaman.can_process ? (
                              <>
                                <ActionIconButton
                                  symbol="✓"
                                  label="Setujui"
                                  tone="success"
                                  onClick={() => setApproveTarget(peminjaman)}
                                />
                                <ActionIconButton
                                  symbol="✎"
                                  label="Revisi"
                                  onClick={() => setRevisiTarget(peminjaman)}
                                />
                                <ActionIconButton
                                  symbol="✕"
                                  label="Tolak"
                                  tone="danger"
                                  onClick={() => setTolakTarget(peminjaman)}
                                />
                              </>
                            ) : (
                              <span
                                className="text-xs text-(--md-sys-color-on-surface-variant) opacity-60"
                                title="Di luar plug ampuan Anda"
                              >
                                Menunggu persetujuan dosen
                              </span>
                            ))}
                          {sedangBerjalan &&
                            (peminjaman.can_process ? (
                              <ActionIconButton
                                symbol="↩"
                                label="Konfirmasi Pengembalian"
                                onClick={() => setKembalikanTarget(peminjaman)}
                              />
                            ) : (
                              <span
                                className="text-xs text-(--md-sys-color-on-surface-variant) opacity-60"
                                title="Di luar plug ampuan Anda"
                              >
                                Menunggu dosen
                              </span>
                            ))}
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
          { value: "created_at", label: "Diajukan" },
          { value: "nama", label: "Peminjam" },
          { value: "keperluan", label: "Keperluan" },
          { value: "status", label: "Status" },
        ]}
        sorts={sorts}
        onSort={toggleSort}
        onReset={resetSort}
      />

      <MobileCardList>
        {isLoading ? (
          <MobileEmpty>Memuat...</MobileEmpty>
        ) : peminjamanList.length === 0 ? (
          <MobileEmpty>
            {hasActiveFilter
              ? "Tidak ada peminjaman yang cocok dengan filter."
              : "Belum ada pengajuan peminjaman."}
          </MobileEmpty>
        ) : (
          peminjamanList.map((peminjaman) => {
            const sedangBerjalan =
              peminjaman.status === "disetujui" &&
              peminjaman.returned_at === null;

            return (
              <MobileCard key={peminjaman.id}>
                <MobileField label="Diajukan">
                  <span className="text-(--md-sys-color-on-surface-variant)">
                    {formatWaktu(peminjaman.dibuat_pada)}
                  </span>
                </MobileField>
                <MobileField label="Peminjam">
                  <span className="block">{peminjaman.nama}</span>
                  {peminjaman.keperluan === "penyewaan_komersil" ? (
                    <span className="block text-xs font-normal text-(--md-sys-color-on-surface-variant)">
                      {peminjaman.no_hp ?? "-"}
                      {peminjaman.institusi && ` · ${peminjaman.institusi}`}
                    </span>
                  ) : (
                    <span className="block font-mono text-xs font-normal text-(--md-sys-color-on-surface-variant)">
                      {peminjaman.nim}
                    </span>
                  )}
                </MobileField>
                <MobileField label="Keperluan">
                  <span className="block">{peminjaman.keperluan_label}</span>
                  {peminjaman.praktikum_slug &&
                    praktikumLabels[peminjaman.praktikum_slug] && (
                      <span className="block text-xs font-normal text-(--md-sys-color-on-surface-variant)">
                        {praktikumLabels[peminjaman.praktikum_slug]}
                      </span>
                    )}
                  {peminjaman.keperluan === "penyewaan_komersil" &&
                    peminjaman.tanggal_pinjam &&
                    peminjaman.tanggal_kembali && (
                      <span className="block text-xs font-normal text-(--md-sys-color-on-surface-variant)">
                        {peminjaman.tanggal_pinjam} →{" "}
                        {peminjaman.tanggal_kembali}
                      </span>
                    )}
                </MobileField>
                <MobileField label="Alat">
                  <span className="block text-left">
                    {peminjaman.items.map((item) => (
                      <span
                        key={item.id}
                        className="block text-(--md-sys-color-on-surface-variant)"
                      >
                        <span className="font-mono text-xs">
                          {item.inventaris}
                        </span>{" "}
                        {item.nama_alat ?? "-"} ×{item.jumlah}
                      </span>
                    ))}
                  </span>
                </MobileField>
                <MobileField label="Status">
                  <span className="block">
                    <Badge tone={STATUS_TONES[peminjaman.status]}>
                      {STATUS_LABELS[peminjaman.status]}
                    </Badge>
                  </span>
                  {peminjaman.status === "disetujui" && (
                    <span className="mt-1 block text-xs font-normal text-(--md-sys-color-on-surface-variant)">
                      {peminjaman.returned_at
                        ? `Dikembalikan ${formatWaktu(peminjaman.returned_at)}`
                        : `Disetujui ${peminjaman.approved_by ?? "-"} — sedang dipinjam`}
                    </span>
                  )}
                  {peminjaman.status === "ditolak" && peminjaman.catatan && (
                    <span className="mt-1 block text-xs font-normal text-red-500">
                      {peminjaman.catatan}
                    </span>
                  )}
                </MobileField>
                <MobileActions>
                  {peminjaman.status === "pending" &&
                    (peminjaman.can_process ? (
                      <>
                        <ActionIconButton
                          symbol="✓"
                          label="Setujui"
                          tone="success"
                          onClick={() => setApproveTarget(peminjaman)}
                        />
                        <ActionIconButton
                          symbol="✎"
                          label="Revisi"
                          onClick={() => setRevisiTarget(peminjaman)}
                        />
                        <ActionIconButton
                          symbol="✕"
                          label="Tolak"
                          tone="danger"
                          onClick={() => setTolakTarget(peminjaman)}
                        />
                      </>
                    ) : (
                      <span
                        className="text-xs text-(--md-sys-color-on-surface-variant) opacity-60"
                        title="Di luar plug ampuan Anda"
                      >
                        Menunggu persetujuan dosen
                      </span>
                    ))}
                  {sedangBerjalan &&
                    (peminjaman.can_process ? (
                      <ActionIconButton
                        symbol="↩"
                        label="Konfirmasi Pengembalian"
                        onClick={() => setKembalikanTarget(peminjaman)}
                      />
                    ) : (
                      <span
                        className="text-xs text-(--md-sys-color-on-surface-variant) opacity-60"
                        title="Di luar plug ampuan Anda"
                      >
                        Menunggu dosen
                      </span>
                    ))}
                </MobileActions>
              </MobileCard>
            );
          })
        )}
      </MobileCardList>

      {meta && (
        <div className="flex flex-col gap-2 text-sm text-(--md-sys-color-on-surface-variant) sm:flex-row sm:items-center sm:justify-between">
          <span>
            Menampilkan {peminjamanList.length} dari {meta.total} peminjaman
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

      {approveTarget && (
        <ConfirmActionModal
          title="Setujui Pengajuan"
          description={`Setujui peminjaman ${approveTarget.items.length} alat oleh ${approveTarget.nama}${approveTarget.nim !== null ? ` (${approveTarget.nim})` : ""}? Stok alat akan dicek dan log pengeluaran tercatat otomatis.`}
          confirmLabel="Setujui"
          confirmClass="bg-green-600 hover:bg-green-500"
          onConfirm={() =>
            peminjamanService.setujui(approveTarget.id).then(() => undefined)
          }
          onClose={() => setApproveTarget(null)}
          onSuccess={() => {
            setApproveTarget(null);
            setRefreshKey((key) => key + 1);
          }}
        />
      )}

      {revisiTarget && (
        <RevisiModal
          peminjaman={revisiTarget}
          onClose={() => setRevisiTarget(null)}
          onSuccess={() => {
            setRevisiTarget(null);
            setRefreshKey((key) => key + 1);
          }}
        />
      )}

      {tolakTarget && (
        <TolakModal
          peminjaman={tolakTarget}
          onClose={() => setTolakTarget(null)}
          onSuccess={() => {
            setTolakTarget(null);
            setRefreshKey((key) => key + 1);
          }}
        />
      )}

      {kembalikanTarget && (
        <KembalikanModal
          peminjaman={kembalikanTarget}
          onClose={() => setKembalikanTarget(null)}
          onSuccess={() => {
            setKembalikanTarget(null);
            setRefreshKey((key) => key + 1);
          }}
        />
      )}
    </div>
  );
}
