import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { kemahKerjaService, type KemahKerja } from "@/services";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Buttons";
import { Card } from "@/components/ui/Card";
import { KemahKerjaFormDialog } from "@/components/kemahKerja/KemahKerjaFormDialog";
import { STATUS_LABELS, STATUS_TONES } from "@/components/kemahKerja/status";
import { formatTanggal } from "@/utils/format-date";
import { useAdminAuth } from "@/contexts/AdminAuthContext";

export default function KemahKerjaPage() {
  const { isDosen } = useAdminAuth();
  const [items, setItems] = useState<KemahKerja[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isFormOpen, setIsFormOpen] = useState(false);

  const load = () => {
    setIsLoading(true);
    kemahKerjaService
      .listKegiatan()
      .then((data) => {
        setItems(
          [...data].sort((a, b) => b.angkatan - a.angkatan || a.nama.localeCompare(b.nama)),
        );
      })
      .catch(() => {
        // Error ditangani modal global / data mock tetap kosong.
      })
      .finally(() => setIsLoading(false));
  };

  useEffect(() => {
    let cancelled = false;

    kemahKerjaService
      .listKegiatan()
      .then((data) => {
        if (cancelled) return;
        setItems(
          [...data].sort((a, b) => b.angkatan - a.angkatan || a.nama.localeCompare(b.nama)),
        );
      })
      .catch(() => {
        // Error ditangani modal global / data mock tetap kosong.
      })
      .finally(() => {
        if (!cancelled) setIsLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-(--md-sys-color-on-surface)">
            Kemah Kerja
          </h1>
          <p className="mt-1 text-sm text-(--md-sys-color-on-surface-variant)">
            Kuliah lapangan pemetaan desa per angkatan selama 10 hari non-stop.
          </p>
        </div>

        {isDosen && (
          <Button onClick={() => setIsFormOpen(true)} className="sm:shrink-0">
            + Tambah Kegiatan
          </Button>
        )}
      </div>

      {isLoading ? (
        <p className="text-sm text-(--md-sys-color-on-surface-variant)">Memuat...</p>
      ) : items.length === 0 ? (
        <div className="rounded-(--md-sys-shape-corner-medium) border border-dashed border-(--md-sys-color-outline-variant) px-4 py-10 text-center text-sm text-(--md-sys-color-on-surface-variant)">
          {isDosen
            ? "Belum ada kegiatan Kemah Kerja. Tambahkan kegiatan pertama untuk mulai."
            : "Belum ada kegiatan Kemah Kerja yang Anda ampu."}
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {items.map((item) => (
            <Link
              key={item.id}
              to={`/kemahkerja/${item.slug}`}
              className="block transition-transform active:scale-[0.99]"
            >
              <Card
                variant="outlined"
                className="flex h-full flex-col transition-all hover:border-(--md-sys-color-primary) hover:shadow-md"
              >
                <div className="flex items-start justify-between gap-3">
                  <h2 className="break-words font-semibold text-(--md-sys-color-on-surface)">
                    {item.nama}
                  </h2>
                  <Badge tone={STATUS_TONES[item.status]}>
                    {STATUS_LABELS[item.status]}
                  </Badge>
                </div>

                <div className="mt-3 space-y-1 text-sm text-(--md-sys-color-on-surface-variant)">
                  <p>Angkatan {item.angkatan}</p>
                  <p>{item.desa}</p>
                  <p>
                    {formatTanggal(item.tanggal_mulai)} –{" "}
                    {formatTanggal(item.tanggal_selesai)}
                  </p>
                </div>

                <span className="mt-4 text-xs font-semibold text-(--md-sys-color-primary)">
                  Kelola kegiatan →
                </span>
              </Card>
            </Link>
          ))}
        </div>
      )}

      <KemahKerjaFormDialog
        isOpen={isFormOpen}
        onClose={() => setIsFormOpen(false)}
        kegiatan={null}
        onSaved={load}
      />
    </div>
  );
}
