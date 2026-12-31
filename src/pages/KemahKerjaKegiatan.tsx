import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { kemahKerjaService } from "@/services";
import { useKemahKerjaOutlet } from "@/hooks/useKemahKerjaOutlet";
import { Button } from "@/components/ui/Buttons";
import { Card } from "@/components/ui/Card";
import { Dialog } from "@/components/ui/Dialog";
import { KemahKerjaFormDialog } from "@/components/kemahKerja/KemahKerjaFormDialog";
import { STATUS_LABELS } from "@/components/kemahKerja/status";
import { formatTanggal } from "@/utils/format-date";
import { hitungDurasiHari } from "@/utils/kemahKerja";
import { useAdminAuth } from "@/contexts/AdminAuthContext";

interface Ringkasan {
  kelompok: number;
  peserta: number;
  aturan: number;
}

export default function KemahKerjaKegiatan() {
  const { kegiatan, reloadKegiatan } = useKemahKerjaOutlet();
  const { isDosen } = useAdminAuth();
  const navigate = useNavigate();

  const [isEditOpen, setIsEditOpen] = useState(false);
  const [isDeleteOpen, setIsDeleteOpen] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [ringkasan, setRingkasan] = useState<Ringkasan>({
    kelompok: 0,
    peserta: 0,
    aturan: 0,
  });

  useEffect(() => {
    let cancelled = false;

    Promise.all([
      kemahKerjaService.listKelompok(kegiatan.slug),
      kemahKerjaService.listPeserta(kegiatan.slug),
      kemahKerjaService.listAturan(kegiatan.slug),
    ])
      .then(([kelompok, peserta, aturan]) => {
        if (cancelled) return;
        setRingkasan({
          kelompok: kelompok.length,
          peserta: peserta.length,
          aturan: aturan.length,
        });
      })
      .catch(() => {
        // Ringkasan gagal dimuat — biarkan angka default.
      });

    return () => {
      cancelled = true;
    };
  }, [kegiatan.slug, kegiatan.nama, kegiatan.status]);

  const durasiHari = hitungDurasiHari(
    kegiatan.tanggal_mulai,
    kegiatan.tanggal_selesai,
  );

  const handleDelete = async () => {
    setIsDeleting(true);
    setDeleteError(null);
    try {
      await kemahKerjaService.deleteKegiatan(kegiatan.id);
      navigate("/kemahkerja");
    } catch (err) {
      setDeleteError(
        err instanceof Error ? err.message : "Gagal menghapus kegiatan.",
      );
    } finally {
      setIsDeleting(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-lg font-bold text-(--md-sys-color-on-surface)">
          Informasi Kegiatan
        </h2>
        <div className="flex flex-wrap gap-2">
          <Button variant="outlined" size="sm" onClick={() => setIsEditOpen(true)}>
            Edit Kegiatan
          </Button>
          {isDosen && (
            <Button
              variant="outlined"
              size="sm"
              onClick={() => {
                setDeleteError(null);
                setIsDeleteOpen(true);
              }}
              className="text-red-600 dark:text-red-400"
            >
              Hapus Kegiatan
            </Button>
          )}
        </div>
      </div>

      <Card variant="outlined">
        <dl className="grid grid-cols-1 gap-x-6 gap-y-4 sm:grid-cols-2">
          <div>
            <dt className="text-xs font-medium text-(--md-sys-color-on-surface-variant)">
              Angkatan
            </dt>
            <dd className="mt-0.5 text-sm font-semibold text-(--md-sys-color-on-surface)">
              {kegiatan.angkatan}
            </dd>
          </div>
          <div>
            <dt className="text-xs font-medium text-(--md-sys-color-on-surface-variant)">
              Status
            </dt>
            <dd className="mt-0.5 text-sm font-semibold text-(--md-sys-color-on-surface)">
              {STATUS_LABELS[kegiatan.status]}
            </dd>
          </div>
          <div>
            <dt className="text-xs font-medium text-(--md-sys-color-on-surface-variant)">
              Desa / Lokasi
            </dt>
            <dd className="mt-0.5 text-sm font-semibold text-(--md-sys-color-on-surface)">
              {kegiatan.desa}
            </dd>
          </div>
          <div>
            <dt className="text-xs font-medium text-(--md-sys-color-on-surface-variant)">
              Pelaksanaan
            </dt>
            <dd className="mt-0.5 text-sm font-semibold text-(--md-sys-color-on-surface)">
              {formatTanggal(kegiatan.tanggal_mulai)} –{" "}
              {formatTanggal(kegiatan.tanggal_selesai)}
              {durasiHari !== null ? ` (${durasiHari} hari)` : ""}
            </dd>
          </div>
          <div className="sm:col-span-2">
            <dt className="text-xs font-medium text-(--md-sys-color-on-surface-variant)">
              Deskripsi
            </dt>
            <dd className="mt-1 whitespace-pre-line text-sm text-(--md-sys-color-on-surface)">
              {kegiatan.deskripsi || "-"}
            </dd>
          </div>
        </dl>
      </Card>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <Card variant="filled">
          <p className="text-xs font-medium text-(--md-sys-color-on-surface-variant)">
            Kelompok
          </p>
          <p className="mt-1 text-2xl font-bold text-(--md-sys-color-on-surface)">
            {ringkasan.kelompok}
          </p>
        </Card>
        <Card variant="filled">
          <p className="text-xs font-medium text-(--md-sys-color-on-surface-variant)">
            Peserta
          </p>
          <p className="mt-1 text-2xl font-bold text-(--md-sys-color-on-surface)">
            {ringkasan.peserta}
          </p>
        </Card>
        <Card variant="filled">
          <p className="text-xs font-medium text-(--md-sys-color-on-surface-variant)">
            Aturan Pelanggaran
          </p>
          <p className="mt-1 text-2xl font-bold text-(--md-sys-color-on-surface)">
            {ringkasan.aturan}
          </p>
        </Card>
      </div>

      <KemahKerjaFormDialog
        isOpen={isEditOpen}
        onClose={() => setIsEditOpen(false)}
        kegiatan={kegiatan}
        onSaved={reloadKegiatan}
      />

      <Dialog
        isOpen={isDeleteOpen}
        onClose={() => setIsDeleteOpen(false)}
        title="Hapus Kegiatan"
      >
        <div className="space-y-4">
          <p className="text-sm text-(--md-sys-color-on-surface)">
            Yakin ingin menghapus <strong>{kegiatan.nama}</strong>? Seluruh data
            kelompok, peserta, aturan, dan catatan pelanggaran kegiatan ini akan
            ikut terhapus.
          </p>
          {deleteError && <p className="text-xs text-red-500">{deleteError}</p>}
          <div className="flex flex-wrap justify-end gap-2">
            <Button
              variant="text"
              onClick={() => setIsDeleteOpen(false)}
              disabled={isDeleting}
            >
              Batal
            </Button>
            <Button
              onClick={handleDelete}
              disabled={isDeleting}
              className="bg-red-600 text-white hover:bg-red-700"
            >
              {isDeleting ? "Menghapus..." : "Hapus"}
            </Button>
          </div>
        </div>
      </Dialog>
    </div>
  );
}
