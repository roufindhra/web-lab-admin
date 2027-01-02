import { useEffect, useState } from "react";
import {
  kemahKerjaService,
  type KemahKerjaAlokasiHarian,
  type KemahKerjaAturanPelanggaran,
  type KemahKerjaKejadianPelanggaran,
  type KemahKerjaKelompok,
  type KemahKerjaPeserta,
  type RekapKegiatan,
} from "@/services";
import { useKemahKerjaOutlet } from "@/hooks/useKemahKerjaOutlet";
import AturanPelanggaranSection from "@/components/kemahKerja/AturanPelanggaranSection";
import CatatanPelanggaranSection from "@/components/kemahKerja/CatatanPelanggaranSection";
import RekapNilaiSection from "@/components/kemahKerja/RekapNilaiSection";

type SubTab = "aturan" | "catatan" | "rekap";

const SUB_TABS: Array<{ id: SubTab; label: string }> = [
  { id: "aturan", label: "Aturan Pelanggaran" },
  { id: "catatan", label: "Catatan Harian" },
  { id: "rekap", label: "Rekap Nilai" },
];

export default function KemahKerjaPenilaian() {
  const { kegiatan } = useKemahKerjaOutlet();

  const [aturanList, setAturanList] = useState<KemahKerjaAturanPelanggaran[]>([]);
  const [kejadianList, setKejadianList] = useState<KemahKerjaKejadianPelanggaran[]>(
    [],
  );
  const [alokasiList, setAlokasiList] = useState<KemahKerjaAlokasiHarian[]>([]);
  const [kelompokList, setKelompokList] = useState<KemahKerjaKelompok[]>([]);
  const [pesertaList, setPesertaList] = useState<KemahKerjaPeserta[]>([]);
  const [rekap, setRekap] = useState<RekapKegiatan | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [reloadKey, setReloadKey] = useState(0);
  const [subTab, setSubTab] = useState<SubTab>("aturan");

  useEffect(() => {
    let cancelled = false;

    Promise.all([
      kemahKerjaService.listAturan(kegiatan.slug),
      kemahKerjaService.listKejadian(kegiatan.slug),
      kemahKerjaService.listAlokasi(kegiatan.slug),
      kemahKerjaService.listKelompok(kegiatan.slug),
      kemahKerjaService.listPeserta(kegiatan.slug),
      kemahKerjaService.getRekap(kegiatan.slug),
    ])
      .then(([aturan, kejadian, alokasi, kelompok, peserta, rekapData]) => {
        if (cancelled) return;
        setAturanList(aturan);
        setKejadianList(kejadian);
        setAlokasiList(alokasi);
        setKelompokList(kelompok);
        setPesertaList(peserta);
        setRekap(rekapData);
      })
      .catch(() => {
        // Error ditangani modal global.
      })
      .finally(() => {
        if (!cancelled) setIsLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [kegiatan.slug, reloadKey]);

  const reload = () => setReloadKey((key) => key + 1);

  return (
    <div className="space-y-4">
      <div>
        <h2 className="text-lg font-bold text-(--md-sys-color-on-surface)">
          Penilaian Kemah Kerja
        </h2>
        <p className="text-sm text-(--md-sys-color-on-surface-variant)">
          Sistem lump-sum per hari: pengukuran memakai kuota 100 × anggota
          kelompok, laporan progress harian memakai kuota 100 × peserta angkatan.
          Pelanggaran mengurangi kuota sesuai bobot, lalu sisanya dibagi rata
          atau dibebankan ke pelaku/kelompok.
        </p>
      </div>

      <div className="-mx-4 sm:-mx-6">
        <nav aria-label="Sub-tab penilaian" className="chrome-tabs">
          {SUB_TABS.map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setSubTab(tab.id)}
              className="chrome-tab cursor-pointer"
              aria-current={subTab === tab.id ? "page" : undefined}
            >
              <span className="chrome-tab-outline" aria-hidden="true" />
              {tab.label}
            </button>
          ))}
        </nav>
      </div>

      <div className="chrome-tab-panel">
        {isLoading || rekap === null ? (
          <p className="text-sm text-(--md-sys-color-on-surface-variant)">
            Memuat...
          </p>
        ) : subTab === "aturan" ? (
          <AturanPelanggaranSection
            kegiatanSlug={kegiatan.slug}
            aturanList={aturanList}
            onChanged={reload}
          />
        ) : subTab === "catatan" ? (
          <CatatanPelanggaranSection
            kegiatan={kegiatan}
            aturanList={aturanList}
            kejadianList={kejadianList}
            alokasiList={alokasiList}
            kelompokList={kelompokList}
            pesertaList={pesertaList}
            rekap={rekap}
            onChanged={reload}
          />
        ) : (
          <RekapNilaiSection
            kegiatan={kegiatan}
            aturanList={aturanList}
            kelompokList={kelompokList}
            pesertaList={pesertaList}
            rekap={rekap}
          />
        )}
      </div>
    </div>
  );
}
