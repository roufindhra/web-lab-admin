import { useCallback, useEffect, useState } from "react";
import { Link, Navigate, Outlet, useParams } from "react-router-dom";
import { useAdminAuth } from "@/contexts/AdminAuthContext";
import { kemahKerjaService, type KemahKerja } from "@/services";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Buttons";
import { Tabs } from "@/components/ui/Tabs";
import {
  STATUS_LABELS,
  STATUS_TONES,
} from "@/components/kemahKerja/status";
import { formatTanggal } from "@/utils/format-date";

export default function KemahKerjaDetail() {
  const { slug } = useParams<{ slug: string }>();
  const { canAccessKemahKerja, isLoading } = useAdminAuth();

  if (!isLoading && slug && !canAccessKemahKerja(slug)) {
    return <Navigate to="/kemahkerja" replace />;
  }

  return <Layout key={slug} slug={slug} />;
}

function Layout({ slug }: { slug?: string }) {
  const [kegiatan, setKegiatan] = useState<KemahKerja | null>(null);
  const [isLoading, setIsLoading] = useState(Boolean(slug));
  const [error, setError] = useState<string | null>(
    slug ? null : "Kegiatan Kemah Kerja tidak ditemukan.",
  );
  const [reloadKey, setReloadKey] = useState(0);

  const reloadKegiatan = useCallback(() => {
    setReloadKey((key) => key + 1);
  }, []);

  useEffect(() => {
    if (!slug) return;

    let cancelled = false;

    kemahKerjaService
      .getKegiatan(slug)
      .then((data) => {
        if (cancelled) return;
        if (!data) {
          setKegiatan(null);
          setError("Kegiatan Kemah Kerja tidak ditemukan.");
        } else {
          setKegiatan(data);
          setError(null);
        }
      })
      .catch(() => {
        if (cancelled) return;
        setError("Gagal memuat kegiatan Kemah Kerja.");
      })
      .finally(() => {
        if (!cancelled) setIsLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [slug, reloadKey]);

  if (isLoading) {
    return (
      <p className="text-sm text-(--md-sys-color-on-surface-variant)">Memuat...</p>
    );
  }

  if (error || kegiatan === null) {
    return (
      <div className="space-y-3">
        <p className="text-sm text-red-500">
          {error ?? "Kegiatan Kemah Kerja tidak ditemukan."}
        </p>
        <Link to="/kemahkerja">
          <Button variant="outlined" size="sm">
            ← Kembali ke Daftar Kemah Kerja
          </Button>
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="min-w-0">
        <Link
          to="/kemahkerja"
          className="text-xs font-semibold text-(--md-sys-color-primary) hover:underline"
        >
          ← Kembali ke Daftar Kemah Kerja
        </Link>

        <div className="mt-2 flex flex-wrap items-center gap-3">
          <h1 className="break-words text-2xl font-bold text-(--md-sys-color-on-surface)">
            {kegiatan.nama}
          </h1>
          <Badge tone={STATUS_TONES[kegiatan.status]}>
            {STATUS_LABELS[kegiatan.status]}
          </Badge>
        </div>
        <p className="mt-1 text-sm text-(--md-sys-color-on-surface-variant)">
          Angkatan {kegiatan.angkatan} · {kegiatan.desa} ·{" "}
          {formatTanggal(kegiatan.tanggal_mulai)} –{" "}
          {formatTanggal(kegiatan.tanggal_selesai)}
        </p>
      </div>

      <div>
        <div className="-mx-4 sm:-mx-6">
          <Tabs
            items={[
              { label: "Kegiatan", to: `/kemahkerja/${kegiatan.slug}`, end: true },
              { label: "Peserta", to: `/kemahkerja/${kegiatan.slug}/peserta` },
              { label: "Kelompok", to: `/kemahkerja/${kegiatan.slug}/kelompok` },
              { label: "Penilaian", to: `/kemahkerja/${kegiatan.slug}/penilaian` },
            ]}
          />
        </div>

        <div className="chrome-tab-panel">
          <Outlet context={{ kegiatan, reloadKegiatan }} />
        </div>
      </div>
    </div>
  );
}
