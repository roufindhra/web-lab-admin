import { useMemo, useState } from "react";
import { ChevronDown } from "lucide-react";
import {
  kemahKerjaService,
  type AlokasiPelanggaran,
  type KemahKerja,
  type KemahKerjaAlokasiHarian,
  type KemahKerjaAturanPelanggaran,
  type KemahKerjaKejadianPelanggaran,
  type KemahKerjaKejadianPayload,
  type KemahKerjaKelompok,
  type KemahKerjaPeserta,
  type RekapKegiatan,
  type SesiPenilaian,
} from "@/services";
import {
  SESI_LABELS,
  SESI_TONES,
  labelKeparahan,
} from "@/components/kemahKerja/status";
import { formatTanggal } from "@/utils/format-date";
import { cn } from "@/utils/cn";
import { ActionIconButton } from "@/components/ui/ActionIconButton";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Buttons";
import { Card } from "@/components/ui/Card";
import { Collapsible } from "@/components/ui/Collapsible";
import { Dialog } from "@/components/ui/Dialog";
import { Input } from "@/components/ui/Input";
import { Select } from "@/components/ui/Select";

interface FormState {
  sesi: SesiPenilaian;
  aturan_id: string;
  kelompok_id: string;
  alokasi: AlokasiPelanggaran;
  /** Khusus laporan alokasi kelompok: bobot persentase per anggota. */
  bobot_anggota: Record<string, string>;
  keparahan: string;
  catatan: string;
}

function formatAngka(nilai: number): string {
  return nilai.toLocaleString("id-ID", { maximumFractionDigits: 2 });
}

function BobotAnggotaEditor({
  anggota,
  values,
  onChange,
  emptyMeansEqual = false,
}: {
  anggota: KemahKerjaPeserta[];
  values: Record<string, string>;
  onChange: (id: string, value: string) => void;
  emptyMeansEqual?: boolean;
}) {
  const total = anggota.reduce((sum, peserta) => {
    const raw = (values[String(peserta.mahasiswa_id)] ?? "").trim();
    if (raw === "") return sum;
    const nilai = Number(raw);
    return sum + (Number.isNaN(nilai) ? 0 : nilai);
  }, 0);

  return (
    <div className="space-y-2 rounded-(--md-sys-shape-corner-medium) border border-(--md-sys-color-outline-variant) p-3">
      <p className="text-xs font-semibold text-(--md-sys-color-on-surface)">
        Bobot per anggota (total harus 100%)
      </p>
      {emptyMeansEqual && (
        <p className="text-[11px] text-(--md-sys-color-on-surface-variant)">
          Kosongkan semua untuk membagi rata anggota kelompok.
        </p>
      )}
      {anggota.length === 0 ? (
        <p className="text-xs text-(--md-sys-color-on-surface-variant)">
          Kelompok ini belum punya anggota.
        </p>
      ) : (
        <>
          {anggota.map((peserta) => (
            <div
              key={peserta.mahasiswa_id}
              className="flex items-center justify-between gap-3"
            >
              <span className="min-w-0 truncate text-sm text-(--md-sys-color-on-surface)">
                {peserta.nama}{" "}
                <span className="font-mono text-xs text-(--md-sys-color-on-surface-variant)">
                  ({peserta.nim})
                </span>
              </span>
              <div className="flex shrink-0 items-center gap-1.5">
                <Input
                  type="number"
                  inputMode="decimal"
                  min={0}
                  max={100}
                  title="Isi bobot 0-100"
                  aria-label={`Bobot ${peserta.nama}`}
                  containerClassName="w-20"
                  value={values[String(peserta.mahasiswa_id)] ?? ""}
                  onChange={(event) =>
                    onChange(String(peserta.mahasiswa_id), event.target.value)
                  }
                />
                <span className="text-xs text-(--md-sys-color-on-surface-variant)">
                  %
                </span>
              </div>
            </div>
          ))}
          <p className="text-right text-xs font-semibold text-(--md-sys-color-on-surface)">
            Total: {formatAngka(total)}%
          </p>
        </>
      )}
    </div>
  );
}

function StatBox({
  label,
  value,
  accent = false,
}: {
  label: string;
  value: string;
  accent?: boolean;
}) {
  return (
    <div
      className={cn(
        "rounded-(--md-sys-shape-corner-medium) px-3 py-2",
        accent
          ? "bg-(--md-sys-color-primary-container)"
          : "bg-(--md-sys-color-surface-container-high)",
      )}
    >
      <p className="text-[11px] font-medium text-(--md-sys-color-on-surface-variant)">
        {label}
      </p>
      <p
        className={cn(
          "mt-0.5 tabular-nums",
          accent
            ? "text-lg font-bold text-(--md-sys-color-on-primary-container)"
            : "text-sm font-semibold text-(--md-sys-color-on-surface)",
        )}
      >
        {value}
      </p>
    </div>
  );
}

const ALOKASI_LAPORAN_OPTIONS = [
  { value: "rata", label: "Bebankan ke angkatan (bagi rata)" },
  { value: "kelompok", label: "Bebankan ke kelompok" },
];

export default function CatatanPelanggaranSection({
  kegiatan,
  aturanList,
  kejadianList,
  alokasiList,
  kelompokList,
  pesertaList,
  rekap,
  onChanged,
}: {
  kegiatan: KemahKerja;
  aturanList: KemahKerjaAturanPelanggaran[];
  kejadianList: KemahKerjaKejadianPelanggaran[];
  alokasiList: KemahKerjaAlokasiHarian[];
  kelompokList: KemahKerjaKelompok[];
  pesertaList: KemahKerjaPeserta[];
  rekap: RekapKegiatan;
  onChanged: () => void;
}) {
  const hariList = rekap.hari;
  const [hariKe, setHariKe] = useState(1);
  const hariAktif = Math.min(hariKe, hariList.length || 1);
  const sesiHariIni = hariList[hariAktif - 1];

  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editing, setEditing] =
    useState<KemahKerjaKejadianPelanggaran | null>(null);
  const [form, setForm] = useState<FormState>({
    sesi: "pengukuran",
    aturan_id: "",
    kelompok_id: "",
    alokasi: "rata",
    bobot_anggota: {},
    keparahan: "",
    catatan: "",
  });
  const [formError, setFormError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [deleteTarget, setDeleteTarget] =
    useState<KemahKerjaKejadianPelanggaran | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  // Modal pembagian global per kelompok per hari.
  const [alokasiTarget, setAlokasiTarget] =
    useState<KemahKerjaKelompok | null>(null);
  const [alokasiMode, setAlokasiMode] = useState<"rata" | "anggota">("rata");
  const [alokasiBobot, setAlokasiBobot] = useState<Record<string, string>>({});
  const [alokasiError, setAlokasiError] = useState<string | null>(null);
  const [isSavingAlokasi, setIsSavingAlokasi] = useState(false);

  // Kartu kelompok / evaluasi bisa dibuka-tutup seperti accordion.
  const [expandedKey, setExpandedKey] = useState<string | null | "auto">("auto");

  const aturanById = useMemo(
    () => new Map(aturanList.map((aturan) => [aturan.id, aturan])),
    [aturanList],
  );
  const pesertaByMahasiswaId = useMemo(
    () => new Map(pesertaList.map((peserta) => [peserta.mahasiswa_id, peserta])),
    [pesertaList],
  );
  const kelompokById = useMemo(
    () => new Map(kelompokList.map((kelompok) => [kelompok.id, kelompok])),
    [kelompokList],
  );
  const alokasiById = useMemo(
    () =>
      new Map(
        alokasiList
          .filter((item) => item.hari_ke === hariAktif)
          .map((item) => [item.kelompok_id, item]),
      ),
    [alokasiList, hariAktif],
  );

  const rekapHari = rekap.hari[hariAktif - 1];

  const kejadianHariIni = useMemo(
    () => kejadianList.filter((item) => item.hari_ke === hariAktif),
    [kejadianList, hariAktif],
  );

  const firstGroupId = rekapHari.pengukuranKelompok[0]?.kelompok.id ?? null;
  const activeExpandedKey =
    expandedKey === "auto"
      ? firstGroupId !== null
        ? `group:${firstGroupId}`
        : null
      : expandedKey;
  const toggleExpand = (key: string) => {
    setExpandedKey(activeExpandedKey === key ? null : key);
  };

  const aturanSesi = (sesi: SesiPenilaian) =>
    aturanList.filter((aturan) => aturan.sesi === sesi);

  const defaultForm = (
    sesi: SesiPenilaian,
    kelompokId?: number,
  ): FormState => {
    const aturanPertama = aturanSesi(sesi)[0];
    return {
      sesi,
      aturan_id: aturanPertama ? String(aturanPertama.id) : "",
      kelompok_id: kelompokId !== undefined ? String(kelompokId) : "",
      alokasi: "rata",
      bobot_anggota: {},
      keparahan: "5",
      catatan: "",
    };
  };

  const openCreate = (sesi: SesiPenilaian, kelompokId?: number) => {
    setEditing(null);
    setForm(defaultForm(sesi, kelompokId));
    setFormError(null);
    setIsFormOpen(true);
  };

  const openEdit = (kejadian: KemahKerjaKejadianPelanggaran) => {
    setEditing(kejadian);
    setForm({
      sesi: kejadian.sesi,
      aturan_id: String(kejadian.aturan_id),
      kelompok_id: kejadian.kelompok_id !== null ? String(kejadian.kelompok_id) : "",
      alokasi: kejadian.sesi === "laporan" ? kejadian.alokasi : "rata",
      bobot_anggota: Object.fromEntries(
        Object.entries(kejadian.bobot_anggota).map(([id, bobot]) => [
          id,
          String(bobot),
        ]),
      ),
      keparahan: /^[1-5]$/.test(kejadian.keparahan ?? "")
        ? (kejadian.keparahan as string)
        : "5",
      catatan: kejadian.catatan,
    });
    setFormError(null);
    setIsFormOpen(true);
  };

  const handleSesiChange = (sesi: SesiPenilaian) => {
    setForm(defaultForm(sesi));
  };

  const handleSave = async () => {
    if (!form.aturan_id) {
      setFormError("Pilih aturan pelanggaran terlebih dahulu.");
      return;
    }

    if (!/^[1-5]$/.test(form.keparahan)) {
      setFormError("Pilih tingkat keparahan 1–5.");
      return;
    }

    if (form.sesi === "pengukuran" && !form.kelompok_id) {
      setFormError("Pilih kelompok yang melakukan pelanggaran.");
      return;
    }

    if (form.sesi === "laporan" && form.alokasi === "kelompok" && !form.kelompok_id) {
      setFormError("Pilih kelompok yang dibebankan.");
      return;
    }

    const bobotAnggotaPayload: Record<string, number> = {};
    if (form.sesi === "laporan" && form.alokasi === "kelompok") {
      const anggota = pesertaList.filter(
        (peserta) => peserta.kelompok_id === Number(form.kelompok_id),
      );
      if (anggota.length === 0) {
        setFormError("Kelompok ini belum punya anggota.");
        return;
      }

      let total = 0;
      for (const peserta of anggota) {
        const raw = (form.bobot_anggota[String(peserta.mahasiswa_id)] ?? "").trim();
        if (raw === "") continue;
        const nilai = Number(raw);
        if (Number.isNaN(nilai) || nilai < 0 || nilai > 100) {
          setFormError(
            `Bobot untuk ${peserta.nama} harus berupa angka 0–100.`,
          );
          return;
        }
        if (nilai > 0) {
          bobotAnggotaPayload[String(peserta.mahasiswa_id)] = nilai;
          total += nilai;
        }
      }

      // Boleh dikosongkan (artinya bagi rata); jika diisi, total harus 100%.
      if (total > 0 && Math.abs(total - 100) > 0.01) {
        setFormError(
          `Total persentase bobot anggota harus 100% (saat ini ${formatAngka(total)}%).`,
        );
        return;
      }
    }

    const payload: KemahKerjaKejadianPayload = {
      hari_ke: editing ? editing.hari_ke : hariAktif,
      sesi: form.sesi,
      aturan_id: Number(form.aturan_id),
      kelompok_id: form.kelompok_id ? Number(form.kelompok_id) : null,
      alokasi: form.sesi === "laporan" ? form.alokasi : "rata",
      bobot_anggota: bobotAnggotaPayload,
      keparahan: form.keparahan,
      catatan: form.catatan.trim(),
    };

    setIsSaving(true);
    setFormError(null);
    try {
      if (editing) {
        await kemahKerjaService.updateKejadian(kegiatan.slug, editing.id, payload);
      } else {
        await kemahKerjaService.createKejadian(kegiatan.slug, payload);
      }
      setIsFormOpen(false);
      onChanged();
    } catch (err) {
      setFormError(
        err instanceof Error ? err.message : "Gagal menyimpan pelanggaran.",
      );
    } finally {
      setIsSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setIsDeleting(true);
    try {
      await kemahKerjaService.deleteKejadian(kegiatan.slug, deleteTarget.id);
      setDeleteTarget(null);
      onChanged();
    } catch {
      // Error ditangani modal global.
    } finally {
      setIsDeleting(false);
    }
  };

  const openAlokasi = (kelompok: KemahKerjaKelompok) => {
    const current = alokasiById.get(kelompok.id);
    setAlokasiTarget(kelompok);
    setAlokasiMode(current?.alokasi ?? "rata");
    setAlokasiBobot(
      Object.fromEntries(
        Object.entries(current?.bobot_anggota ?? {}).map(([id, bobot]) => [
          id,
          String(bobot),
        ]),
      ),
    );
    setAlokasiError(null);
  };

  const anggotaAlokasi = alokasiTarget
    ? pesertaList.filter((peserta) => peserta.kelompok_id === alokasiTarget.id)
    : [];

  const anggotaLaporanForm = form.kelompok_id
    ? pesertaList.filter(
        (peserta) => peserta.kelompok_id === Number(form.kelompok_id),
      )
    : [];

  const aturanTerpilih = aturanById.get(Number(form.aturan_id));

  const handleSaveAlokasi = async () => {
    if (!alokasiTarget) return;

    const bobotPayload: Record<string, number> = {};
    if (alokasiMode === "anggota") {
      if (anggotaAlokasi.length === 0) {
        setAlokasiError("Kelompok ini belum punya anggota.");
        return;
      }
      let total = 0;
      for (const peserta of anggotaAlokasi) {
        const raw = (alokasiBobot[String(peserta.mahasiswa_id)] ?? "").trim();
        if (raw === "") continue;
        const nilai = Number(raw);
        if (Number.isNaN(nilai) || nilai < 0 || nilai > 100) {
          setAlokasiError(
            `Bobot untuk ${peserta.nama} harus berupa angka 0–100.`,
          );
          return;
        }
        if (nilai > 0) {
          bobotPayload[String(peserta.mahasiswa_id)] = nilai;
          total += nilai;
        }
      }
      if (Math.abs(total - 100) > 0.01) {
        setAlokasiError(
          `Total persentase bobot harus 100% (saat ini ${formatAngka(total)}%).`,
        );
        return;
      }
    }

    setIsSavingAlokasi(true);
    setAlokasiError(null);
    try {
      await kemahKerjaService.saveAlokasi(kegiatan.slug, {
        hari_ke: hariAktif,
        kelompok_id: alokasiTarget.id,
        alokasi: alokasiMode,
        bobot_anggota: bobotPayload,
      });
      setAlokasiTarget(null);
      onChanged();
    } catch (err) {
      setAlokasiError(
        err instanceof Error ? err.message : "Gagal menyimpan pembagian.",
      );
    } finally {
      setIsSavingAlokasi(false);
    }
  };

  const deskripsiAlokasiKelompok = (kelompokId: number) => {
    const alokasi = alokasiById.get(kelompokId);
    if (!alokasi || alokasi.alokasi !== "anggota") {
      return "Bagi rata anggota kelompok";
    }
    const bagian = Object.entries(alokasi.bobot_anggota)
      .filter(([, bobot]) => bobot > 0)
      .map(([id, bobot]) => {
        const anggota = pesertaByMahasiswaId.get(Number(id));
        return `${anggota ? anggota.nama : "Anggota"} ${formatAngka(bobot)}%`;
      });
    return bagian.length > 0
      ? `Bobot anggota: ${bagian.join(", ")}`
      : "Bagi rata anggota kelompok";
  };

  const deskripsiAlokasiLaporan = (kejadian: KemahKerjaKejadianPelanggaran) => {
    if (kejadian.alokasi === "kelompok" && kejadian.kelompok_id !== null) {
      const namaKelompok =
        kelompokById.get(kejadian.kelompok_id)?.nama ?? "kelompok";
      const bagian = Object.entries(kejadian.bobot_anggota)
        .filter(([, bobot]) => bobot > 0)
        .map(([id, bobot]) => {
          const anggota = pesertaByMahasiswaId.get(Number(id));
          return `${anggota ? anggota.nama : "Anggota"} ${formatAngka(bobot)}%`;
        });
      return bagian.length > 0
        ? `Dibebankan ke ${namaKelompok} (${bagian.join(", ")})`
        : `Dibebankan ke ${namaKelompok} (bagi rata)`;
    }
    return "Dibebankan ke angkatan (bagi rata)";
  };

  const renderKejadianItem = (kejadian: KemahKerjaKejadianPelanggaran) => {
    const aturan = aturanById.get(kejadian.aturan_id);
    const keterangan =
      kejadian.sesi === "laporan"
        ? [
            deskripsiAlokasiLaporan(kejadian),
            kejadian.catatan ? kejadian.catatan : null,
          ]
            .filter(Boolean)
            .join(" · ")
        : kejadian.catatan;

    return (
      <li
        key={kejadian.id}
        className="flex items-start justify-between gap-3 border-t border-(--md-sys-color-outline-variant) px-4 py-3 transition-colors first:border-t-0 hover:bg-(--md-sys-color-surface-container-high)"
      >
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            {aturan && <Badge tone="neutral">{aturan.kode}</Badge>}
            <p className="text-sm font-medium text-(--md-sys-color-on-surface)">
              {aturan ? aturan.nama : "Aturan dihapus"}
            </p>
            {kejadian.keparahan && (
              <Badge tone="neutral">{labelKeparahan(kejadian.keparahan)}</Badge>
            )}
            {aturan && (
              <span className="text-xs tabular-nums text-(--md-sys-color-on-surface-variant)">
                -{kejadian.bobot_efektif ?? aturan.bobot}%
              </span>
            )}
          </div>
          {keterangan && (
            <p className="mt-0.5 text-xs text-(--md-sys-color-on-surface-variant)">
              {keterangan}
            </p>
          )}
        </div>
        <div className="flex shrink-0 items-center gap-1">
          <ActionIconButton
            symbol="✎"
            label="Edit pelanggaran"
            onClick={() => openEdit(kejadian)}
          />
          <ActionIconButton
            symbol="🗑"
            label="Hapus pelanggaran"
            tone="danger"
            onClick={() => setDeleteTarget(kejadian)}
          />
        </div>
      </li>
    );
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h3 className="text-base font-bold text-(--md-sys-color-on-surface)">
            Catatan Pelanggaran Harian
          </h3>
          <p className="text-sm text-(--md-sys-color-on-surface-variant)">
            Catat semua pelanggaran kelompok pada hari ini terlebih dahulu, lalu
            atur pembagian pengurangannya sekali untuk total pelanggaran kelompok
            tersebut.
          </p>
        </div>
        <Select
          label="Hari"
          value={String(hariAktif)}
          onValueChange={(value) => setHariKe(Number(value))}
          options={hariList.map((sesi) => ({
            value: String(sesi.hari_ke),
            label: `Hari ${sesi.hari_ke} · ${formatTanggal(sesi.tanggal)}`,
          }))}
          containerClassName="w-full sm:w-56"
        />
      </div>

      {/* ---- Sesi Pengukuran (per kelompok) ---- */}
      <div className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <h4 className="text-sm font-bold text-(--md-sys-color-on-surface)">
              {SESI_LABELS.pengukuran}
            </h4>
            <Badge tone={SESI_TONES.pengukuran}>Level kelompok</Badge>
          </div>
          <Button
            size="sm"
            variant="outlined"
            onClick={() => openCreate("pengukuran")}
            disabled={
              kelompokList.length === 0 || aturanSesi("pengukuran").length === 0
            }
          >
            + Catat Pelanggaran Pengukuran
          </Button>
        </div>

        {kelompokList.length === 0 ? (
          <p className="rounded-(--md-sys-shape-corner-medium) border border-dashed border-(--md-sys-color-outline-variant) px-4 py-6 text-center text-sm text-(--md-sys-color-on-surface-variant)">
            Belum ada kelompok.
          </p>
        ) : aturanSesi("pengukuran").length === 0 ? (
          <p className="text-xs text-(--md-sys-color-on-surface-variant)">
            Tambahkan aturan sesi Pengukuran di sub-tab Aturan Pelanggaran.
          </p>
        ) : (
          <div className="grid grid-cols-1 gap-3">
            {rekapHari.pengukuranKelompok.map((rekap) => {
              const kejadianKelompok = kejadianHariIni.filter(
                (item) =>
                  item.sesi === "pengukuran" &&
                  item.kelompok_id === rekap.kelompok.id,
              );
              const expandKey = `group:${rekap.kelompok.id}`;
              const isExpanded = activeExpandedKey === expandKey;
              return (
                <Card
                  key={rekap.kelompok.id}
                  variant="outlined"
                  className="overflow-hidden p-0"
                >
                  <div className="flex items-center justify-between gap-2 px-4 py-3">
                    <button
                      type="button"
                      onClick={() => toggleExpand(expandKey)}
                      aria-expanded={isExpanded}
                      className="flex min-w-0 flex-1 cursor-pointer items-center justify-between gap-2 text-left"
                    >
                      <div className="min-w-0">
                        <p className="font-semibold text-(--md-sys-color-on-surface)">
                          {rekap.kelompok.nama}
                        </p>
                        <p className="truncate text-xs text-(--md-sys-color-on-surface-variant)">
                          {rekap.kelompok.area || "Area belum ditentukan"} ·{" "}
                          {rekap.jumlahAnggota} anggota · Sisa{" "}
                          {formatAngka(rekap.sisa)}
                        </p>
                      </div>
                      <ChevronDown
                        className={cn(
                          "size-4 shrink-0 text-(--md-sys-color-on-surface-variant) transition-transform duration-200",
                          isExpanded && "rotate-180",
                        )}
                        aria-hidden="true"
                      />
                    </button>
                    <Button
                      size="sm"
                      variant="text"
                      onClick={() => openCreate("pengukuran", rekap.kelompok.id)}
                      className="shrink-0"
                    >
                      + Catat
                    </Button>
                  </div>

                  <Collapsible open={isExpanded}>
                    <div className="border-t border-(--md-sys-color-outline-variant)">
                      <div className="grid grid-cols-2 gap-2 px-4 py-3 sm:grid-cols-4">
                        <StatBox
                          label="Sisa Nilai"
                          value={formatAngka(rekap.sisa)}
                          accent
                        />
                        <StatBox label="Kuota" value={formatAngka(rekap.pool)} />
                        <StatBox
                          label="Total Pelanggaran"
                          value={`${formatAngka(rekap.totalPersen)}%`}
                        />
                        <StatBox
                          label="Potongan"
                          value={formatAngka(rekap.totalPotongan)}
                        />
                      </div>

                      <div className="flex items-center justify-between gap-2 border-t border-(--md-sys-color-outline-variant) px-4 py-2">
                        <p className="min-w-0 truncate text-xs text-(--md-sys-color-on-surface-variant)">
                          Pembagian:{" "}
                          <span className="font-medium text-(--md-sys-color-on-surface)">
                            {deskripsiAlokasiKelompok(rekap.kelompok.id)}
                          </span>
                        </p>
                        <Button
                          size="sm"
                          variant="text"
                          onClick={() => openAlokasi(rekap.kelompok)}
                          disabled={rekap.jumlahAnggota === 0}
                          className="shrink-0 px-2"
                        >
                          Atur
                        </Button>
                      </div>

                      {kejadianKelompok.length === 0 ? (
                        <p className="border-t border-(--md-sys-color-outline-variant) px-4 py-3 text-xs text-(--md-sys-color-on-surface-variant)">
                          Belum ada pelanggaran.
                        </p>
                      ) : (
                        <ul className="border-t border-(--md-sys-color-outline-variant)">
                          {kejadianKelompok.map((kejadian) =>
                            renderKejadianItem(kejadian),
                          )}
                        </ul>
                      )}
                    </div>
                  </Collapsible>
                </Card>
              );
            })}
          </div>
        )}
      </div>

      {/* ---- Sesi Laporan Progress Harian (angkatan) ---- */}
      <div className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <h4 className="text-sm font-bold text-(--md-sys-color-on-surface)">
              {SESI_LABELS.laporan}
            </h4>
            <Badge tone={SESI_TONES.laporan}>Level angkatan</Badge>
          </div>
          <Button
            size="sm"
            variant="outlined"
            onClick={() => openCreate("laporan")}
            disabled={
              pesertaList.length === 0 || aturanSesi("laporan").length === 0
            }
          >
            + Catat Pelanggaran Laporan
          </Button>
        </div>

        {aturanSesi("laporan").length === 0 ? (
          <p className="text-xs text-(--md-sys-color-on-surface-variant)">
            Tambahkan aturan sesi Laporan Progress Harian di sub-tab Aturan
            Pelanggaran.
          </p>
        ) : (
          <Card variant="outlined" className="overflow-hidden p-0">
            <button
              type="button"
              onClick={() => toggleExpand("laporan")}
              aria-expanded={activeExpandedKey === "laporan"}
              className="flex w-full cursor-pointer items-center justify-between gap-2 px-4 py-3 text-left transition-colors hover:bg-(--md-sys-color-surface-container-high)"
            >
              <div className="min-w-0">
                <p className="text-sm font-semibold text-(--md-sys-color-on-surface)">
                  Evaluasi Angkatan
                </p>
                <p className="text-xs text-(--md-sys-color-on-surface-variant)">
                  {pesertaList.length} peserta · Sisa{" "}
                  {formatAngka(rekapHari.laporan.sisa)}
                </p>
              </div>
              <ChevronDown
                className={cn(
                  "size-4 shrink-0 text-(--md-sys-color-on-surface-variant) transition-transform duration-200",
                  activeExpandedKey === "laporan" && "rotate-180",
                )}
                aria-hidden="true"
              />
            </button>

            <Collapsible open={activeExpandedKey === "laporan"}>
              <div className="border-t border-(--md-sys-color-outline-variant)">
                <div className="grid grid-cols-2 gap-2 px-4 py-3 sm:grid-cols-4">
                  <StatBox
                    label="Sisa Nilai"
                    value={formatAngka(rekapHari.laporan.sisa)}
                    accent
                  />
                  <StatBox
                    label="Kuota"
                    value={formatAngka(rekapHari.laporan.pool)}
                  />
                  <StatBox
                    label="Total Pelanggaran"
                    value={`${formatAngka(rekapHari.laporan.totalPersen)}%`}
                  />
                  <StatBox
                    label="Potongan"
                    value={formatAngka(rekapHari.laporan.totalPotongan)}
                  />
                </div>

                {kejadianHariIni.filter((item) => item.sesi === "laporan")
                  .length === 0 ? (
                  <p className="border-t border-(--md-sys-color-outline-variant) px-4 py-3 text-xs text-(--md-sys-color-on-surface-variant)">
                    Belum ada pelanggaran laporan pada hari ini.
                  </p>
                ) : (
                  <ul className="border-t border-(--md-sys-color-outline-variant)">
                    {kejadianHariIni
                      .filter((item) => item.sesi === "laporan")
                      .map((kejadian) => renderKejadianItem(kejadian))}
                  </ul>
                )}
              </div>
            </Collapsible>
          </Card>
        )}
      </div>

      {/* ---- Dialog catat/edit pelanggaran ---- */}
      <Dialog
        isOpen={isFormOpen}
        onClose={() => setIsFormOpen(false)}
        title={editing ? "Edit Pelanggaran" : "Catat Pelanggaran"}
        className="sm:max-w-lg"
      >
        <div className="space-y-4">
          {formError && <p className="text-xs text-red-500">{formError}</p>}

          <div className="text-xs text-(--md-sys-color-on-surface-variant)">
            Hari ke-{editing ? editing.hari_ke : hariAktif}
            {sesiHariIni ? ` · ${formatTanggal(sesiHariIni.tanggal)}` : ""}
          </div>

          <Select
            label="Sesi"
            value={form.sesi}
            onValueChange={(value) => handleSesiChange(value as SesiPenilaian)}
            options={[
              { value: "pengukuran", label: "Pengukuran" },
              { value: "laporan", label: "Laporan Progress Harian" },
            ]}
          />

          {aturanSesi(form.sesi).length === 0 ? (
            <p className="text-sm text-red-500">
              Belum ada aturan untuk sesi ini. Tambahkan di sub-tab Aturan
              Pelanggaran.
            </p>
          ) : (
            <>
              <Select
                label="Aturan Pelanggaran"
                value={form.aturan_id}
                onValueChange={(value) =>
                  setForm((current) => ({ ...current, aturan_id: value }))
                }
                options={aturanSesi(form.sesi).map((aturan) => ({
                  value: String(aturan.id),
                  label: `${aturan.kode} · ${aturan.nama} (-${aturan.bobot}%)`,
                }))}
              />
              {aturanTerpilih && (
                <div className="space-y-1">
                  <p className="text-xs font-semibold text-(--md-sys-color-on-surface)">
                    Tingkat Keparahan (1–5)
                  </p>
                  <div className="grid grid-cols-5 gap-1.5">
                    {[1, 2, 3, 4, 5].map((level) => {
                      const levelValue = String(level);
                      const checked = form.keparahan === levelValue;
                      return (
                        <button
                          key={level}
                          type="button"
                          aria-pressed={checked}
                          onClick={() =>
                            setForm((current) => ({
                              ...current,
                              keparahan: levelValue,
                            }))
                          }
                          className={cn(
                            "cursor-pointer rounded-(--md-sys-shape-corner-medium) border px-1 py-2 text-center text-xs transition-colors",
                            checked
                              ? "border-(--md-sys-color-primary) bg-(--md-sys-color-primary-container) font-semibold text-(--md-sys-color-on-primary-container)"
                              : "border-(--md-sys-color-outline-variant) text-(--md-sys-color-on-surface-variant) hover:bg-(--md-sys-color-surface-container-high)",
                          )}
                        >
                          <span className="block">Tingkat {level}</span>
                          <span className="block text-[11px] tabular-nums">
                            {formatAngka((aturanTerpilih.bobot * level) / 5)}%
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </>
          )}

          {form.sesi === "pengukuran" && (
            <Select
              label="Kelompok"
              value={form.kelompok_id}
              onValueChange={(value) =>
                setForm((current) => ({ ...current, kelompok_id: value }))
              }
              options={[
                { value: "", label: "Pilih kelompok" },
                ...kelompokList.map((kelompok) => ({
                  value: String(kelompok.id),
                  label: kelompok.nama,
                })),
              ]}
            />
          )}

          {form.sesi === "laporan" && (
            <>
              <Select
                label="Alokasi Pengurangan"
                value={form.alokasi}
                onValueChange={(value) =>
                  setForm((current) => ({
                    ...current,
                    alokasi: value as AlokasiPelanggaran,
                    kelompok_id: value === "kelompok" ? current.kelompok_id : "",
                    bobot_anggota: value === "kelompok" ? current.bobot_anggota : {},
                  }))
                }
                options={ALOKASI_LAPORAN_OPTIONS}
              />
              {form.alokasi === "kelompok" && (
                <Select
                  label="Kelompok yang Dibebankan"
                  value={form.kelompok_id}
                  onValueChange={(value) =>
                    setForm((current) => ({
                      ...current,
                      kelompok_id: value,
                      bobot_anggota: {},
                    }))
                  }
                  options={[
                    { value: "", label: "Pilih kelompok" },
                    ...kelompokList.map((kelompok) => ({
                      value: String(kelompok.id),
                      label: kelompok.nama,
                    })),
                  ]}
                />
              )}
              {form.alokasi === "kelompok" && form.kelompok_id && (
                <BobotAnggotaEditor
                  anggota={anggotaLaporanForm}
                  values={form.bobot_anggota}
                  emptyMeansEqual
                  onChange={(id, value) =>
                    setForm((current) => ({
                      ...current,
                      bobot_anggota: {
                        ...current.bobot_anggota,
                        [id]: value,
                      },
                    }))
                  }
                />
              )}
            </>
          )}

          <Input
            label="Catatan (opsional)"
            value={form.catatan}
            onChange={(event) =>
              setForm((current) => ({ ...current, catatan: event.target.value }))
            }
            title="Contoh: Terlambat mengumpulkan laporan"
          />

          <div className="flex flex-wrap justify-end gap-2 pt-2">
            <Button
              variant="text"
              onClick={() => setIsFormOpen(false)}
              disabled={isSaving}
            >
              Batal
            </Button>
            <Button onClick={handleSave} disabled={isSaving}>
              {isSaving ? "Menyimpan..." : "Simpan"}
            </Button>
          </div>
        </div>
      </Dialog>

      {/* ---- Dialog pembagian global kelompok per hari ---- */}
      <Dialog
        isOpen={alokasiTarget !== null}
        onClose={() => setAlokasiTarget(null)}
        title={`Atur Pembagian — ${alokasiTarget?.nama ?? ""}`}
        className="sm:max-w-lg"
      >
        <div className="space-y-4">
          {alokasiError && <p className="text-xs text-red-500">{alokasiError}</p>}

          <p className="text-xs text-(--md-sys-color-on-surface-variant)">
            Pembagian ini berlaku untuk total potongan seluruh pelanggaran{" "}
            <strong>{alokasiTarget?.nama}</strong> pada Hari ke-{hariAktif}
            {sesiHariIni ? ` (${formatTanggal(sesiHariIni.tanggal)})` : ""}.
            Pelanggaran boleh dicatat/dihapus setelah ini; pembagian tetap dipakai.
          </p>

          <Select
            label="Mode Pembagian"
            value={alokasiMode}
            onValueChange={(value) =>
              setAlokasiMode(value as "rata" | "anggota")
            }
            options={[
              { value: "rata", label: "Bagi rata anggota kelompok" },
              { value: "anggota", label: "Bebankan ke anggota (atur bobot)" },
            ]}
          />

          {alokasiMode === "anggota" && (
            <BobotAnggotaEditor
              anggota={anggotaAlokasi}
              values={alokasiBobot}
              onChange={(id, value) =>
                setAlokasiBobot((current) => ({
                  ...current,
                  [id]: value,
                }))
              }
            />
          )}

          <div className="flex flex-wrap justify-end gap-2 pt-2">
            <Button
              variant="text"
              onClick={() => setAlokasiTarget(null)}
              disabled={isSavingAlokasi}
            >
              Batal
            </Button>
            <Button onClick={handleSaveAlokasi} disabled={isSavingAlokasi}>
              {isSavingAlokasi ? "Menyimpan..." : "Simpan Pembagian"}
            </Button>
          </div>
        </div>
      </Dialog>

      <Dialog
        isOpen={deleteTarget !== null}
        onClose={() => setDeleteTarget(null)}
        title="Hapus Catatan Pelanggaran"
      >
        <div className="space-y-4">
          <p className="text-sm text-(--md-sys-color-on-surface)">
            Hapus catatan pelanggaran ini? Kuota nilai akan dihitung ulang.
          </p>
          <div className="flex flex-wrap justify-end gap-2">
            <Button
              variant="text"
              onClick={() => setDeleteTarget(null)}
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
