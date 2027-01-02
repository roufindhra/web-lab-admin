import { useState } from "react";
import { Dialog } from "@/components/ui/Dialog";
import { Input } from "@/components/ui/Input";
import { Checkbox } from "@/components/ui/Checkbox";
import { DatePicker } from "@/components/ui/DatePicker";
import { Select, type SelectOption } from "@/components/ui/Select";
import { Button } from "@/components/ui/Buttons";
import { ActionIconButton } from "@/components/ui/ActionIconButton";
import { formatTanggal } from "@/utils/format-date";
import {
  LABEL_CAKUPAN_TUGAS,
  LABEL_JENIS_TUGAS,
  LABEL_MODE_PENILAIAN,
  LABEL_STATUS_TUGAS,
  type CakupanTugas,
  type JenisTugas,
  type ModePenilaianTugas,
  type StatusTugas,
  type TugasParameter,
} from "@/utils/tugas";
import { LABEL_KATEGORI_RESMI } from "@/utils/ujian";
import type { ApiTugas, Pertemuan, TugasInput } from "@/services";

const KATEGORI_OPTIONS: SelectOption[] = [
  { value: "", label: "Tanpa kategori" },
  ...Object.entries(LABEL_KATEGORI_RESMI).map(([value, label]) => ({
    value,
    label,
  })),
];

interface ParameterForm {
  nama: string;
  bobot: string;
  kategoriResmi: string;
}

interface FormState {
  nama: string;
  deskripsi: string;
  jenis: JenisTugas;
  cakupan: CakupanTugas;
  pertemuanId: string;
  plug: string;
  tanggal: string;
  status: StatusTugas;
  modePenilaian: ModePenilaianTugas;
  pakaiBobotKontribusi: boolean;
  parameter: ParameterForm[];
}

const PARAMETER_BARU: ParameterForm = {
  nama: "",
  bobot: "",
  kategoriResmi: "",
};

function formDariTugas(
  tugas: ApiTugas | null | undefined,
  isDosen: boolean,
  plugAmpuOptions: SelectOption[],
): FormState {
  if (tugas) {
    return {
      nama: tugas.nama,
      deskripsi: tugas.deskripsi ?? "",
      jenis: tugas.jenis,
      cakupan: tugas.cakupan,
      pertemuanId: tugas.pertemuan_id ? String(tugas.pertemuan_id) : "",
      plug: tugas.plug ?? "",
      tanggal: tugas.tanggal ? tugas.tanggal.slice(0, 10) : "",
      status: tugas.status,
      modePenilaian: tugas.mode_penilaian,
      pakaiBobotKontribusi: tugas.pakai_bobot_kontribusi,
      parameter:
        tugas.parameter.length > 0
          ? tugas.parameter.map((item) => ({
              nama: item.nama,
              bobot: String(item.bobot),
              kategoriResmi: item.kategoriResmi ?? "",
            }))
          : [{ ...PARAMETER_BARU }],
    };
  }

  return {
    nama: "",
    deskripsi: "",
    jenis: "laporan_praktikum",
    cakupan: "individu",
    pertemuanId: "",
    plug: isDosen
      ? ""
      : (plugAmpuOptions.find((option) => option.value !== "")?.value ?? ""),
    tanggal: "",
    status: "draft",
    modePenilaian: "nilai",
    pakaiBobotKontribusi: false,
    parameter: [{ ...PARAMETER_BARU }],
  };
}

interface TugasFormDialogProps {
  tugas?: ApiTugas | null;
  pertemuanList: Pertemuan[];
  plugOptions: SelectOption[];
  plugAmpuOptions: SelectOption[];
  isDosen: boolean;
  error?: string | null;
  onClose: () => void;
  onSubmit: (payload: TugasInput) => void;
}

export function TugasFormDialog({
  tugas,
  pertemuanList,
  plugOptions,
  plugAmpuOptions,
  isDosen,
  error: errorProp,
  onClose,
  onSubmit,
}: TugasFormDialogProps) {
  const [form, setForm] = useState<FormState>(() =>
    formDariTugas(tugas, isDosen, plugAmpuOptions),
  );
  const [error, setError] = useState<string | null>(null);

  const pilihanPlug = isDosen ? plugOptions : plugAmpuOptions;

  const totalBobot = form.parameter.reduce(
    (total, item) => total + (Number(item.bobot) || 0),
    0,
  );

  const ubah = <K extends keyof FormState>(key: K, value: FormState[K]) => {
    setForm((current) => ({ ...current, [key]: value }));
  };

  const ubahParameter = (index: number, patch: Partial<ParameterForm>) => {
    setForm((current) => ({
      ...current,
      parameter: current.parameter.map((item, i) =>
        i === index ? { ...item, ...patch } : item,
      ),
    }));
  };

  const tambahParameter = () => {
    setForm((current) => ({
      ...current,
      parameter: [...current.parameter, { ...PARAMETER_BARU }],
    }));
  };

  const hapusParameter = (index: number) => {
    setForm((current) => ({
      ...current,
      parameter: current.parameter.filter((_, i) => i !== index),
    }));
  };

  const gantiMode = (value: ModePenilaianTugas) => {
    setForm((current) => ({
      ...current,
      modePenilaian: value,
      parameter:
        value === "nilai" && current.parameter.length === 0
          ? [{ ...PARAMETER_BARU }]
          : current.parameter,
    }));
  };

  const simpan = () => {
    setError(null);

    if (form.nama.trim() === "") {
      setError("Nama tugas wajib diisi.");
      return;
    }

    const parameter: TugasParameter[] = [];

    if (form.modePenilaian === "nilai") {
      const terisi = form.parameter.filter(
        (item) => item.nama.trim() !== "" || item.bobot.trim() !== "",
      );

      if (terisi.length === 0) {
        setError("Tambahkan minimal satu parameter rubrik penilaian.");
        return;
      }

      const namaTerpakai = new Set<string>();
      for (const [index, item] of terisi.entries()) {
        const nama = item.nama.trim();
        if (nama === "") {
          setError(`Nama parameter baris ${index + 1} wajib diisi.`);
          return;
        }
        if (namaTerpakai.has(nama.toLowerCase())) {
          setError(`Nama parameter "${nama}" tidak boleh sama.`);
          return;
        }
        namaTerpakai.add(nama.toLowerCase());

        const bobot = Number(item.bobot);
        if (!Number.isInteger(bobot) || bobot < 1 || bobot > 100) {
          setError(`Bobot parameter "${nama}" harus bilangan bulat 1-100.`);
          return;
        }

        parameter.push({
          nama,
          bobot,
          kategoriResmi:
            item.kategoriResmi === ""
              ? null
              : (item.kategoriResmi as TugasParameter["kategoriResmi"]),
        });
      }

      const total = parameter.reduce((sum, item) => sum + item.bobot, 0);
      if (total !== 100) {
        setError(`Total bobot parameter harus 100, sekarang ${total}.`);
        return;
      }
    }

    if (!isDosen && form.plug === "") {
      setError("Pilih plug yang Anda ampu.");
      return;
    }

    onSubmit({
      nama: form.nama.trim(),
      deskripsi: form.deskripsi.trim() === "" ? null : form.deskripsi.trim(),
      jenis: form.jenis,
      cakupan: form.cakupan,
      pertemuan_id: form.pertemuanId === "" ? null : Number(form.pertemuanId),
      plug: form.plug === "" ? null : form.plug,
      tanggal: form.tanggal === "" ? null : form.tanggal,
      status: form.status,
      mode_penilaian: form.modePenilaian,
      pakai_bobot_kontribusi:
        form.cakupan === "kelompok" && form.modePenilaian === "nilai"
          ? form.pakaiBobotKontribusi
          : false,
      parameter,
    });
  };

  return (
    <Dialog
      isOpen
      onClose={onClose}
      title={tugas ? "Edit Tugas" : "Buat Tugas Baru"}
      className="sm:max-w-2xl"
    >
      <div className="space-y-4">
        <Input
          label="Nama Tugas"
          value={form.nama}
          onChange={(event) => ubah("nama", event.target.value)}
          title="Mis. Laporan Praktikum 1 — Pengukuran Polygon"
          autoFocus
        />

        <div className="space-y-1">
          <label
            htmlFor="tugas-deskripsi"
            className="block text-xs font-semibold text-(--md-sys-color-on-surface)"
          >
            Deskripsi / Instruksi (opsional)
          </label>
          <textarea
            id="tugas-deskripsi"
            rows={2}
            value={form.deskripsi}
            onChange={(event) => ubah("deskripsi", event.target.value)}
            title="Keterangan singkat mengenai tugas atau laporan."
            className="w-full rounded-(--md-sys-shape-corner-medium) border border-(--md-sys-color-outline) bg-(--md-sys-color-surface) px-3.5 py-2 text-base text-(--md-sys-color-on-surface) transition-all focus:border-(--md-sys-color-primary) focus:outline-none focus:ring-1 focus:ring-(--md-sys-color-primary) sm:text-sm"
          />
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <Select
            label="Jenis"
            value={form.jenis}
            onValueChange={(value) => ubah("jenis", value as JenisTugas)}
            options={Object.entries(LABEL_JENIS_TUGAS).map(
              ([value, label]) => ({ value, label }),
            )}
          />
          <Select
            label="Cakupan"
            value={form.cakupan}
            onValueChange={(value) => ubah("cakupan", value as CakupanTugas)}
            options={Object.entries(LABEL_CAKUPAN_TUGAS).map(
              ([value, label]) => ({ value, label }),
            )}
          />
          <Select
            label="Pertemuan (opsional)"
            value={form.pertemuanId}
            onValueChange={(value) => ubah("pertemuanId", value)}
            options={[
              { value: "", label: "Tidak terikat pertemuan" },
              ...pertemuanList.map((item) => ({
                value: String(item.id),
                label: `Pertemuan ${item.nomor}${
                  item.materi?.materi_nama
                    ? ` — ${item.materi.materi_nama}`
                    : ""
                }`,
              })),
            ]}
          />
          <Select
            label="Plug"
            value={form.plug}
            onValueChange={(value) => ubah("plug", value)}
            options={
              isDosen
                ? pilihanPlug
                : pilihanPlug.filter((option) => option.value !== "")
            }
          />
          <DatePicker
            label="Tenggat / Tanggal"
            value={form.tanggal}
            onChange={(value) => ubah("tanggal", value)}
          />
          <Select
            label="Status"
            value={form.status}
            onValueChange={(value) => ubah("status", value as StatusTugas)}
            options={Object.entries(LABEL_STATUS_TUGAS).map(
              ([value, label]) => ({ value, label }),
            )}
          />
          <div className="sm:col-span-2">
            <Select
              label="Mode Penilaian"
              value={form.modePenilaian}
              onValueChange={(value) =>
                gantiMode(value as ModePenilaianTugas)
              }
              options={Object.entries(LABEL_MODE_PENILAIAN).map(
                ([value, label]) => ({ value, label }),
              )}
            />
          </div>
        </div>

        {form.cakupan === "kelompok" && form.modePenilaian === "nilai" && (
          <div className="space-y-2 rounded-(--md-sys-shape-corner-medium) border border-(--md-sys-color-outline-variant) p-3">
            <Checkbox
              label="Gunakan bobot kontribusi anggota kelompok"
              checked={form.pakaiBobotKontribusi}
              onCheckedChange={(checked) =>
                ubah("pakaiBobotKontribusi", checked)
              }
            />
            <p className="text-xs text-(--md-sys-color-on-surface-variant)">
              Jika aktif, nilai tiap anggota = nilai kelompok × bobot kontribusi
              (0–100). Bobot diatur lewat popup di baris kelompok. Menonaktifkan
              tidak menghapus bobot yang sudah tersimpan.
            </p>
          </div>
        )}

        <p className="text-xs text-(--md-sys-color-on-surface-variant)">
          {isDosen
            ? "Plug \"Semua plug\" berarti tugas mencakup seluruh kelas praktikum ini."
            : "Anda hanya dapat membuat tugas untuk plug yang Anda ampu."}
        </p>

        {form.modePenilaian === "nilai" ? (
          <div className="space-y-2 rounded-(--md-sys-shape-corner-medium) border border-(--md-sys-color-outline-variant) p-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <p className="text-sm font-semibold text-(--md-sys-color-on-surface)">
                  Rubrik Penilaian
                </p>
                <p className="text-xs text-(--md-sys-color-on-surface-variant)">
                  Parameter dan bobot (total wajib 100).
                </p>
              </div>
              <Button variant="outlined" size="sm" onClick={tambahParameter}>
                + Parameter
              </Button>
            </div>

            <div className="space-y-2">
              {form.parameter.map((item, index) => (
                <div
                  key={index}
                  className="grid gap-2 rounded-(--md-sys-shape-corner-small) bg-(--md-sys-color-surface-container-low) p-2 sm:grid-cols-[1fr_5.5rem_10rem_auto] sm:items-end"
                >
                  <Input
                    label="Nama parameter"
                    value={item.nama}
                    onChange={(event) =>
                      ubahParameter(index, { nama: event.target.value })
                    }
                    title="Mis. Isi laporan"
                  />
                  <Input
                    label="Bobot"
                    type="number"
                    min={1}
                    max={100}
                    value={item.bobot}
                    onChange={(event) =>
                      ubahParameter(index, { bobot: event.target.value })
                    }
                  />
                  <Select
                    label="Kategori resmi"
                    value={item.kategoriResmi}
                    onValueChange={(value) =>
                      ubahParameter(index, { kategoriResmi: value })
                    }
                    options={KATEGORI_OPTIONS}
                  />
                  <ActionIconButton
                    symbol="🗑"
                    label={`Hapus parameter ${index + 1}`}
                    tone="danger"
                    onClick={() => hapusParameter(index)}
                    disabled={form.parameter.length <= 1}
                    className="justify-self-end"
                  />
                </div>
              ))}
            </div>

            <p
              className={`text-xs font-semibold ${
                totalBobot === 100
                  ? "text-emerald-600 dark:text-emerald-400"
                  : "text-red-500"
              }`}
            >
              Total bobot: {totalBobot} / 100
            </p>
          </div>
        ) : (
          <div className="rounded-(--md-sys-shape-corner-medium) border border-dashed border-(--md-sys-color-outline-variant) p-3 text-xs text-(--md-sys-color-on-surface-variant)">
            Mode persetujuan hanya mencatat status{" "}
            <span className="font-semibold">Disetujui</span> /{" "}
            <span className="font-semibold">Ditolak</span> beserta catatan,
            tanpa nilai angka. Tugas mode ini tidak dihitung ke nilai akhir.
          </div>
        )}

        {tugas?.tanggal && (
          <p className="text-xs text-(--md-sys-color-on-surface-variant)">
            Tenggat saat ini: {formatTanggal(tugas.tanggal)}
          </p>
        )}

        {(error ?? errorProp) && (
          <p className="text-xs text-red-500">{error ?? errorProp}</p>
        )}

        <div className="flex flex-wrap justify-end gap-2 pt-2">
          <Button variant="text" onClick={onClose}>
            Batal
          </Button>
          <Button variant="filled" onClick={simpan}>
            Simpan
          </Button>
        </div>
      </div>
    </Dialog>
  );
}
