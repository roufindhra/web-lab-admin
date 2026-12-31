import { useState } from "react";
import {
  kemahKerjaService,
  type KemahKerja,
  type KemahKerjaPayload,
  type KemahKerjaStatus,
} from "@/services";
import { Button } from "@/components/ui/Buttons";
import { Dialog } from "@/components/ui/Dialog";
import { Input } from "@/components/ui/Input";
import { Select } from "@/components/ui/Select";

interface FormState {
  nama: string;
  angkatan: string;
  desa: string;
  tanggal_mulai: string;
  tanggal_selesai: string;
  status: KemahKerjaStatus;
  deskripsi: string;
}

const STATUS_OPTIONS = [
  { value: "draft", label: "Draft" },
  { value: "aktif", label: "Aktif" },
  { value: "selesai", label: "Selesai" },
];

type FormField = "nama" | "angkatan" | "desa" | "tanggal_mulai" | "tanggal_selesai";
type FormErrors = Partial<Record<FormField, string>>;

function validate(form: FormState): FormErrors {
  const errors: FormErrors = {};
  if (!form.nama.trim()) errors.nama = "Nama kegiatan wajib diisi.";
  if (!form.angkatan.trim()) {
    errors.angkatan = "Angkatan wajib diisi.";
  } else if (!/^\d{4}$/.test(form.angkatan.trim())) {
    errors.angkatan = "Angkatan harus berupa 4 digit tahun.";
  }
  if (!form.desa.trim()) errors.desa = "Desa/lokasi wajib diisi.";
  if (!form.tanggal_mulai) errors.tanggal_mulai = "Tanggal mulai wajib diisi.";
  if (!form.tanggal_selesai) errors.tanggal_selesai = "Tanggal selesai wajib diisi.";
  if (
    form.tanggal_mulai &&
    form.tanggal_selesai &&
    form.tanggal_selesai < form.tanggal_mulai
  ) {
    errors.tanggal_selesai = "Tanggal selesai tidak boleh sebelum tanggal mulai.";
  }
  return errors;
}

interface KemahKerjaFormDialogProps {
  isOpen: boolean;
  onClose: () => void;
  kegiatan: KemahKerja | null;
  onSaved: (kegiatan: KemahKerja) => void;
}

export function KemahKerjaFormDialog({
  isOpen,
  onClose,
  kegiatan,
  onSaved,
}: KemahKerjaFormDialogProps) {
  return (
    <Dialog
      isOpen={isOpen}
      onClose={onClose}
      title={kegiatan ? "Edit Kegiatan" : "Tambah Kegiatan"}
      className="sm:max-w-xl"
    >
      {isOpen && (
        <FormBody
          key={kegiatan?.id ?? "baru"}
          kegiatan={kegiatan}
          onClose={onClose}
          onSaved={onSaved}
        />
      )}
    </Dialog>
  );
}

function FormBody({
  kegiatan,
  onClose,
  onSaved,
}: {
  kegiatan: KemahKerja | null;
  onClose: () => void;
  onSaved: (kegiatan: KemahKerja) => void;
}) {
  const [form, setForm] = useState<FormState>(() =>
    kegiatan
      ? {
          nama: kegiatan.nama,
          angkatan: String(kegiatan.angkatan),
          desa: kegiatan.desa,
          tanggal_mulai: kegiatan.tanggal_mulai,
          tanggal_selesai: kegiatan.tanggal_selesai,
          status: kegiatan.status,
          deskripsi: kegiatan.deskripsi,
        }
      : {
          nama: "",
          angkatan: "",
          desa: "",
          tanggal_mulai: "",
          tanggal_selesai: "",
          status: "draft",
          deskripsi: "",
        },
  );
  const [errors, setErrors] = useState<FormErrors>({});
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  const update = <K extends keyof FormState>(key: K, value: FormState[K]) => {
    setForm((current) => ({ ...current, [key]: value }));
  };

  const handleSave = async () => {
    const nextErrors = validate(form);
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) return;

    const payload: KemahKerjaPayload = {
      nama: form.nama.trim(),
      angkatan: Number(form.angkatan.trim()),
      desa: form.desa.trim(),
      tanggal_mulai: form.tanggal_mulai,
      tanggal_selesai: form.tanggal_selesai,
      status: form.status,
      deskripsi: form.deskripsi.trim(),
    };

    setIsSaving(true);
    setSubmitError(null);
    try {
      const saved = kegiatan
        ? await kemahKerjaService.updateKegiatan(kegiatan.id, payload)
        : await kemahKerjaService.createKegiatan(payload);
      onSaved(saved);
      onClose();
    } catch (err) {
      setSubmitError(err instanceof Error ? err.message : "Gagal menyimpan kegiatan.");
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="space-y-4">
      {submitError && (
        <p className="rounded-(--md-sys-shape-corner-medium) bg-red-50 px-3 py-2 text-xs text-red-700 dark:bg-red-950/40 dark:text-red-300">
          {submitError}
        </p>
      )}

      <Input
        label="Nama Kegiatan"
        value={form.nama}
        onChange={(event) => update("nama", event.target.value)}
        placeholder="Contoh: Kemah Kerja Desa Girikerto"
        error={errors.nama}
      />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <Input
          label="Angkatan"
          type="number"
          inputMode="numeric"
          value={form.angkatan}
          onChange={(event) => update("angkatan", event.target.value)}
          placeholder="2024"
          error={errors.angkatan}
        />
        <Select
          label="Status"
          value={form.status}
          onValueChange={(value) => update("status", value as KemahKerjaStatus)}
          options={STATUS_OPTIONS}
        />
      </div>

      <Input
        label="Desa / Lokasi"
        value={form.desa}
        onChange={(event) => update("desa", event.target.value)}
        placeholder="Contoh: Desa Girikerto, Kapanewon Turi"
        error={errors.desa}
      />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <Input
          label="Tanggal Mulai"
          type="date"
          value={form.tanggal_mulai}
          onChange={(event) => update("tanggal_mulai", event.target.value)}
          error={errors.tanggal_mulai}
        />
        <Input
          label="Tanggal Selesai"
          type="date"
          value={form.tanggal_selesai}
          min={form.tanggal_mulai || undefined}
          onChange={(event) => update("tanggal_selesai", event.target.value)}
          error={errors.tanggal_selesai}
        />
      </div>

      <div className="space-y-1">
        <label
          htmlFor="kemah-kerja-deskripsi"
          className="block text-xs font-semibold text-(--md-sys-color-on-surface)"
        >
          Deskripsi
        </label>
        <textarea
          id="kemah-kerja-deskripsi"
          rows={4}
          value={form.deskripsi}
          onChange={(event) => update("deskripsi", event.target.value)}
          placeholder="Informasi singkat pelaksanaan Kemah Kerja"
          className="w-full rounded-(--md-sys-shape-corner-medium) border border-(--md-sys-color-outline) bg-(--md-sys-color-surface) px-3.5 py-2 text-sm text-(--md-sys-color-on-surface) transition-all focus:border-(--md-sys-color-primary) focus:outline-none focus:ring-1 focus:ring-(--md-sys-color-primary)"
        />
      </div>

      <div className="flex flex-wrap justify-end gap-2 pt-2">
        <Button variant="text" onClick={onClose} disabled={isSaving}>
          Batal
        </Button>
        <Button onClick={handleSave} disabled={isSaving}>
          {isSaving ? "Menyimpan..." : "Simpan"}
        </Button>
      </div>
    </div>
  );
}
