import { useState } from "react";
import {
  kemahKerjaService,
  type KemahKerjaAturanPelanggaran,
  type SesiPenilaian,
} from "@/services";
import { SESI_LABELS, SESI_TONES } from "@/components/kemahKerja/status";
import { ActionIconButton } from "@/components/ui/ActionIconButton";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Buttons";
import { Card } from "@/components/ui/Card";
import { Dialog } from "@/components/ui/Dialog";
import { Input } from "@/components/ui/Input";
import { Select } from "@/components/ui/Select";

interface FormState {
  kode: string;
  sesi: SesiPenilaian;
  nama: string;
  bobot: string;
  deskripsi: string;
}

const EMPTY_FORM: FormState = {
  kode: "",
  sesi: "pengukuran",
  nama: "",
  bobot: "",
  deskripsi: "",
};

const SESI_OPTIONS = [
  { value: "pengukuran", label: "Pengukuran (pagi–sore)" },
  { value: "laporan", label: "Laporan Progress Harian (malam)" },
];

const SESI_ORDER: SesiPenilaian[] = ["pengukuran", "laporan"];

export default function AturanPelanggaranSection({
  kegiatanSlug,
  aturanList,
  onChanged,
}: {
  kegiatanSlug: string;
  aturanList: KemahKerjaAturanPelanggaran[];
  onChanged: () => void;
}) {
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editing, setEditing] = useState<KemahKerjaAturanPelanggaran | null>(null);
  const [form, setForm] = useState<FormState>(EMPTY_FORM);
  const [formError, setFormError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [deleteTarget, setDeleteTarget] =
    useState<KemahKerjaAturanPelanggaran | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  const openCreate = () => {
    setEditing(null);
    setForm(EMPTY_FORM);
    setFormError(null);
    setIsFormOpen(true);
  };

  const openEdit = (aturan: KemahKerjaAturanPelanggaran) => {
    setEditing(aturan);
    setForm({
      kode: aturan.kode,
      sesi: aturan.sesi,
      nama: aturan.nama,
      bobot: String(aturan.bobot),
      deskripsi: aturan.deskripsi,
    });
    setFormError(null);
    setIsFormOpen(true);
  };

  const handleSave = async () => {
    if (!form.kode.trim()) {
      setFormError("Kode pelanggaran wajib diisi.");
      return;
    }
    if (!form.nama.trim()) {
      setFormError("Nama pelanggaran wajib diisi.");
      return;
    }
    const bobot = Number(form.bobot);
    if (form.bobot.trim() === "" || Number.isNaN(bobot)) {
      setFormError("Bobot pengurangan wajib diisi berupa angka.");
      return;
    }
    if (bobot <= 0 || bobot > 100) {
      setFormError("Bobot pengurangan harus lebih dari 0 dan maksimal 100.");
      return;
    }

    const payload = {
      kode: form.kode.trim(),
      sesi: form.sesi,
      nama: form.nama.trim(),
      bobot,
      deskripsi: form.deskripsi.trim(),
    };

    setIsSaving(true);
    setFormError(null);
    try {
      if (editing) {
        await kemahKerjaService.updateAturan(kegiatanSlug, editing.id, payload);
      } else {
        await kemahKerjaService.createAturan(kegiatanSlug, payload);
      }
      setIsFormOpen(false);
      onChanged();
    } catch (err) {
      setFormError(err instanceof Error ? err.message : "Gagal menyimpan aturan.");
    } finally {
      setIsSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setIsDeleting(true);
    try {
      await kemahKerjaService.deleteAturan(kegiatanSlug, deleteTarget.id);
      setDeleteTarget(null);
      onChanged();
    } catch {
      // Error ditangani modal global.
    } finally {
      setIsDeleting(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h3 className="text-base font-bold text-(--md-sys-color-on-surface)">
            Aturan Pelanggaran
          </h3>
          <p className="text-sm text-(--md-sys-color-on-surface-variant)">
            Bobot maksimum pengurangan dalam persen dari kuota nilai sesi. Saat
            mencatat pelanggaran, tingkat keparahan 1–5 di-scale dari 20% sampai
            100% bobot ini.
          </p>
        </div>
        <Button size="sm" onClick={openCreate}>
          + Tambah Aturan
        </Button>
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        {SESI_ORDER.map((sesi) => {
          const rules = aturanList.filter((aturan) => aturan.sesi === sesi);

          return (
            <Card key={sesi} variant="outlined" className="p-0 overflow-hidden">
              <div className="flex items-center justify-between gap-2 border-b border-(--md-sys-color-outline-variant) px-4 py-3">
                <span className="text-sm font-semibold text-(--md-sys-color-on-surface)">
                  {SESI_LABELS[sesi]}
                </span>
                <Badge tone={SESI_TONES[sesi]}>{rules.length} aturan</Badge>
              </div>
              {rules.length === 0 ? (
                <p className="px-4 py-10 text-center text-xs text-(--md-sys-color-on-surface-variant)">
                  Belum ada aturan untuk sesi ini.
                </p>
              ) : (
                <ul className="divide-y divide-(--md-sys-color-outline-variant)">
                  {rules.map((aturan) => (
                    <li
                      key={aturan.id}
                      className="flex items-start justify-between gap-3 px-4 py-3 transition-colors hover:bg-(--md-sys-color-surface-container-high)"
                    >
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <Badge tone="neutral">{aturan.kode}</Badge>
                          <p className="font-semibold text-(--md-sys-color-on-surface)">
                            {aturan.nama}
                          </p>
                        </div>
                        {aturan.deskripsi && (
                          <p className="mt-0.5 text-xs text-(--md-sys-color-on-surface-variant)">
                            {aturan.deskripsi}
                          </p>
                        )}
                      </div>
                      <div className="flex shrink-0 items-center gap-1">
                        <Badge tone="neutral">-{aturan.bobot}%</Badge>
                        <ActionIconButton
                          symbol="✎"
                          label="Edit aturan"
                          onClick={() => openEdit(aturan)}
                        />
                        <ActionIconButton
                          symbol="🗑"
                          label="Hapus aturan"
                          tone="danger"
                          onClick={() => setDeleteTarget(aturan)}
                        />
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </Card>
          );
        })}
      </div>

      <Dialog
        isOpen={isFormOpen}
        onClose={() => setIsFormOpen(false)}
        title={editing ? "Edit Aturan Pelanggaran" : "Tambah Aturan Pelanggaran"}
      >
        <div className="space-y-4">
          {formError && <p className="text-xs text-red-500">{formError}</p>}

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Select
              label="Sesi Penilaian"
              value={form.sesi}
              onValueChange={(value) =>
                setForm((current) => ({ ...current, sesi: value as SesiPenilaian }))
              }
              options={SESI_OPTIONS}
            />
            <Input
              label="Kode / Nomor"
              value={form.kode}
              onChange={(event) =>
                setForm((current) => ({ ...current, kode: event.target.value }))
              }
              placeholder={form.sesi === "pengukuran" ? "L.1" : "P.1"}
            />
          </div>
          <Input
            label="Nama Pelanggaran"
            value={form.nama}
            onChange={(event) =>
              setForm((current) => ({ ...current, nama: event.target.value }))
            }
            placeholder="Contoh: Safety"
          />
          <Input
            label="Bobot Maksimum Pengurangan (%)"
            type="number"
            inputMode="decimal"
            min={0}
            max={100}
            value={form.bobot}
            onChange={(event) =>
              setForm((current) => ({ ...current, bobot: event.target.value }))
            }
            placeholder="Contoh: 5"
          />
          <p className="text-[11px] text-(--md-sys-color-on-surface-variant)">
            Tingkat 1 = 20%, 2 = 40%, 3 = 60%, 4 = 80%, 5 = 100% dari bobot ini.
          </p>
          <div className="space-y-1">
            <label
              htmlFor="kemah-kerja-aturan-deskripsi"
              className="block text-xs font-semibold text-(--md-sys-color-on-surface)"
            >
              Deskripsi (opsional)
            </label>
            <textarea
              id="kemah-kerja-aturan-deskripsi"
              rows={3}
              value={form.deskripsi}
              onChange={(event) =>
                setForm((current) => ({
                  ...current,
                  deskripsi: event.target.value,
                }))
              }
              className="w-full rounded-(--md-sys-shape-corner-medium) border border-(--md-sys-color-outline) bg-(--md-sys-color-surface) px-3.5 py-2 text-sm text-(--md-sys-color-on-surface) transition-all focus:border-(--md-sys-color-primary) focus:outline-none focus:ring-1 focus:ring-(--md-sys-color-primary)"
            />
          </div>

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

      <Dialog
        isOpen={deleteTarget !== null}
        onClose={() => setDeleteTarget(null)}
        title="Hapus Aturan Pelanggaran"
      >
        <div className="space-y-4">
          <p className="text-sm text-(--md-sys-color-on-surface)">
            Hapus aturan <strong>{deleteTarget?.kode} · {deleteTarget?.nama}</strong>? Semua catatan
            pelanggaran yang memakai aturan ini juga akan dihapus.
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
