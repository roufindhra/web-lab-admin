import { useState } from "react";
import { Dialog } from "@/components/ui/Dialog";
import { Input } from "@/components/ui/Input";
import { Select } from "@/components/ui/Select";
import { Button } from "@/components/ui/Buttons";
import type { UjianTemplate } from "@/utils/ujian";

interface TemplateSimpanDialogProps {
  defaultNama: string;
  bolehGlobal: boolean;
  onClose: () => void;
  onSubmit: (input: {
    nama: string;
    scope: UjianTemplate["scope"];
  }) => void;
}

export function TemplateSimpanDialog({
  defaultNama,
  bolehGlobal,
  onClose,
  onSubmit,
}: TemplateSimpanDialogProps) {
  const [nama, setNama] = useState(defaultNama);
  const [scope, setScope] = useState<UjianTemplate["scope"]>("praktikum");
  const [error, setError] = useState<string | null>(null);

  const simpan = () => {
    if (nama.trim() === "") {
      setError("Nama template wajib diisi.");
      return;
    }

    onSubmit({ nama: nama.trim(), scope });
  };

  return (
    <Dialog isOpen onClose={onClose} title="Simpan sebagai Template">
      <div className="space-y-4">
        <Input
          label="Nama Template"
          value={nama}
          onChange={(event) => setNama(event.target.value)}
          autoFocus
        />

        <Select
          label="Berlaku untuk"
          value={scope}
          onValueChange={(value) => setScope(value as UjianTemplate["scope"])}
          options={[
            { value: "praktikum", label: "Praktikum ini saja" },
            ...(bolehGlobal
              ? [{ value: "global", label: "Semua praktikum" }]
              : []),
          ]}
        />

        <p className="text-xs text-(--md-sys-color-on-surface-variant)">
          Template menyimpan susunan kolom dan logika penilaian saat ini.
          Nilai mahasiswa tidak ikut disimpan.
        </p>

        {error && <p className="text-xs text-red-500">{error}</p>}

        <div className="flex flex-wrap justify-end gap-2 pt-2">
          <Button variant="text" onClick={onClose}>
            Batal
          </Button>
          <Button variant="filled" onClick={simpan}>
            Simpan Template
          </Button>
        </div>
      </div>
    </Dialog>
  );
}
