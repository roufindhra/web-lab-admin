import { useEffect, useState } from "react";
import { Dialog } from "@/components/ui/Dialog";
import { Input } from "@/components/ui/Input";
import { Button } from "@/components/ui/Buttons";
import {
  eksporKampusService,
  type BobotKampus,
  type MappingAgenda,
  type ModeEkspor,
} from "@/services";
import { getFormErrorMessages } from "@/utils/errors";

interface PengaturanEksporKampusDialogProps {
  slug: string;
  onClose: () => void;
}

const LABEL: Record<keyof BobotKampus, string> = {
  case_based: "Case-based",
  project_based: "Project-based",
  tugas: "Tugas",
  kuis: "Kuis",
  ets: "ETS",
  eas: "EAS",
};

const KUNCI: Array<keyof BobotKampus> = [
  "case_based",
  "project_based",
  "tugas",
  "kuis",
  "ets",
  "eas",
];

export function PengaturanEksporKampusDialog({
  slug,
  onClose,
}: PengaturanEksporKampusDialogProps) {
  const [bobot, setBobot] = useState<Record<keyof BobotKampus, string>>({
    case_based: "10",
    project_based: "20",
    tugas: "20",
    kuis: "10",
    ets: "20",
    eas: "20",
  });
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [mode, setMode] = useState<ModeEkspor>("komponen");
  const [mapping, setMapping] = useState<MappingAgenda[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);

  useEffect(() => {
    let cancelled = false;

    eksporKampusService
      .pengaturan(slug)
      .then((data) => {
        if (cancelled) return;
        setMode(data.mode);
        setMapping(data.mapping);
        setBobot({
          case_based: String(data.bobot.case_based),
          project_based: String(data.bobot.project_based),
          tugas: String(data.bobot.tugas),
          kuis: String(data.bobot.kuis),
          ets: String(data.bobot.ets),
          eas: String(data.bobot.eas),
        });
      })
      .catch(() => {
        // Error sudah ditampilkan otomatis di modal global.
      })
      .finally(() => {
        if (!cancelled) setIsLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [slug]);

  const total = KUNCI.reduce(
    (jumlah, kunci) => jumlah + (Number(bobot[kunci]) || 0),
    0,
  );

  const simpan = () => {
    if (Math.abs(total - 100) > 0.01) {
      setError(`Total bobot harus 100, sekarang ${total}.`);
      return;
    }

    setIsSaving(true);
    setError(null);
    setSuccess(false);

    eksporKampusService
      .simpanPengaturan(slug, {
        mode,
        bobot: Object.fromEntries(
          KUNCI.map((kunci) => [kunci, Number(bobot[kunci]) || 0]),
        ) as unknown as BobotKampus,
        mapping,
      })
      .then(() => {
        setSuccess(true);
      })
      .catch((err) => {
        const messages = getFormErrorMessages(err);
        setError(messages.length > 0 ? messages.join(" ") : null);
      })
      .finally(() => setIsSaving(false));
  };

  return (
    <Dialog isOpen onClose={onClose} title="Pengaturan Ekspor Kampus">
      <div className="space-y-4">
        <p className="text-xs text-(--md-sys-color-on-surface-variant)">
          Bobot ini dipakai untuk menghitung Nilai Akhir pada file format
          kampus. Ambang huruf mutu diatur global di halaman Pengaturan Akun.
        </p>

        {isLoading ? (
          <p className="text-sm text-(--md-sys-color-on-surface-variant)">
            Memuat pengaturan...
          </p>
        ) : (
          <>
            <div className="grid gap-3 sm:grid-cols-3">
              {KUNCI.map((kunci) => (
                <Input
                  key={kunci}
                  label={`${LABEL[kunci]} (%)`}
                  type="number"
                  min={0}
                  max={100}
                  value={bobot[kunci]}
                  onChange={(event) =>
                    setBobot((current) => ({
                      ...current,
                      [kunci]: event.target.value,
                    }))
                  }
                />
              ))}
            </div>

            <p
              className={`text-xs font-semibold ${
                Math.abs(total - 100) <= 0.01
                  ? "text-emerald-600 dark:text-emerald-400"
                  : "text-red-500"
              }`}
            >
              Total bobot: {total} / 100
            </p>
          </>
        )}

        {error && <p className="text-xs text-red-500">{error}</p>}
        {success && (
          <p className="text-xs font-semibold text-emerald-600 dark:text-emerald-400">
            Pengaturan bobot tersimpan.
          </p>
        )}

        <div className="flex flex-wrap justify-end gap-2 pt-2">
          <Button variant="text" onClick={onClose}>
            Tutup
          </Button>
          <Button
            variant="filled"
            onClick={simpan}
            disabled={isLoading || isSaving}
          >
            {isSaving ? "Menyimpan..." : "Simpan"}
          </Button>
        </div>
      </div>
    </Dialog>
  );
}
