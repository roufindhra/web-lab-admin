import { useState } from "react";
import { Dialog } from "@/components/ui/Dialog";
import { Input } from "@/components/ui/Input";
import { DatePicker } from "@/components/ui/DatePicker";
import { Select, type SelectOption } from "@/components/ui/Select";
import { Button } from "@/components/ui/Buttons";
import {
  LABEL_STATUS_UJIAN,
  LABEL_TIPE_UJIAN,
  type TipeUjian,
  type UjianInfo,
  type UjianStatus,
} from "@/utils/ujian";
import type { ApiUjian } from "@/services";

interface UjianFormDialogProps {
  ujian?: ApiUjian | null;
  /** Semua plug praktikum + opsi "Semua plug". */
  plugOptions: SelectOption[];
  /** Plug yang diampu asisten (untuk ujian non-UTS/UAS). */
  plugAmpuOptions: SelectOption[];
  isDosen: boolean;
  /** Edit ujian yang sudah boleh diakses: UTS/UAS tidak dibatasi plug. */
  lintasPlug?: boolean;
  error?: string | null;
  onClose: () => void;
  onSubmit: (info: UjianInfo) => void;
}

function opsiUntukTipe(
  tipe: TipeUjian,
  isDosen: boolean,
  lintasPlug: boolean,
  plugOptions: SelectOption[],
  plugAmpuOptions: SelectOption[],
): SelectOption[] {
  const bolehSemuaPlug = isDosen || (lintasPlug && (tipe === "uts" || tipe === "uas"));

  return bolehSemuaPlug ? plugOptions : plugAmpuOptions;
}

export function UjianFormDialog({
  ujian,
  plugOptions,
  plugAmpuOptions,
  isDosen,
  lintasPlug = false,
  error: errorProp,
  onClose,
  onSubmit,
}: UjianFormDialogProps) {
  const [nama, setNama] = useState(ujian?.nama ?? "");
  const [tipe, setTipe] = useState<TipeUjian>(ujian?.tipe ?? "uas");
  const [plug, setPlug] = useState(() => {
    if (ujian) return ujian.plug ?? "";

    if (isDosen) return "";

    return plugAmpuOptions.find((option) => option.value !== "")?.value ?? "";
  });
  const [tanggal, setTanggal] = useState(ujian?.tanggal ?? "");
  const [status, setStatus] = useState<UjianStatus>(ujian?.status ?? "draft");
  const [error, setError] = useState<string | null>(null);

  const pilihanPlug = opsiUntukTipe(
    tipe,
    isDosen,
    lintasPlug,
    plugOptions,
    plugAmpuOptions,
  );

  const gantiTipe = (value: TipeUjian) => {
    setTipe(value);

    const opsi = opsiUntukTipe(
      value,
      isDosen,
      lintasPlug,
      plugOptions,
      plugAmpuOptions,
    );

    if (plug !== "" && !opsi.some((option) => option.value === plug)) {
      setPlug(opsi.find((option) => option.value !== "")?.value ?? "");
    }
  };

  const simpan = () => {
    if (nama.trim() === "") {
      setError("Nama ujian wajib diisi.");
      return;
    }

    onSubmit({
      nama: nama.trim(),
      tipe,
      plug: plug === "" ? null : plug,
      tanggal: tanggal === "" ? null : tanggal,
      status,
    });
  };

  return (
    <Dialog
      isOpen
      onClose={onClose}
      title={ujian ? "Edit Info Ujian" : "Buat Ujian Baru"}
    >
      <div className="space-y-4">
        <Input
          label="Nama Ujian"
          value={nama}
          onChange={(event) => setNama(event.target.value)}
          title="Mis. UAS Praktikum Pengukuran"
          autoFocus
        />

        <div className="grid gap-3 sm:grid-cols-2">
          <Select
            label="Tipe"
            value={tipe}
            onValueChange={(value) => gantiTipe(value as TipeUjian)}
            options={Object.entries(LABEL_TIPE_UJIAN).map(([value, label]) => ({
              value,
              label,
            }))}
          />
          <Select
            label="Plug"
            value={plug}
            onValueChange={setPlug}
            options={pilihanPlug}
          />
          <DatePicker
            label="Tanggal Ujian"
            value={tanggal}
            onChange={setTanggal}
          />
          <Select
            label="Status"
            value={status}
            onValueChange={(value) => setStatus(value as UjianStatus)}
            options={Object.entries(LABEL_STATUS_UJIAN).map(
              ([value, label]) => ({ value, label }),
            )}
          />
        </div>

        <p className="text-xs text-(--md-sys-color-on-surface-variant)">
          Plug &quot;Semua plug&quot; berarti ujian mencakup seluruh kelas
          praktikum ini.
        </p>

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
