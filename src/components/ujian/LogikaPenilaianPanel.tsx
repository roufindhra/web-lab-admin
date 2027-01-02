import { Card } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { Input } from "@/components/ui/Input";
import { Select } from "@/components/ui/Select";
import {
  LABEL_CAKUPAN,
  LABEL_STATUS_PENILAIAN,
  TIPE_BERBOBOT,
  totalBobot,
  type CakupanPenilaian,
  type StatusPenilaian,
  type UjianKomponen,
  type UjianLogika,
} from "@/utils/ujian";

interface LogikaPenilaianPanelProps {
  komponen: UjianKomponen[];
  logika: UjianLogika;
  bisaUbah: boolean;
  onChange: (logika: UjianLogika) => void;
  contoh: {
    nama: string;
    nilai: number | null;
    status: StatusPenilaian;
  } | null;
}

export function LogikaPenilaianPanel({
  komponen,
  logika,
  bisaUbah,
  onChange,
  contoh,
}: LogikaPenilaianPanelProps) {
  const bobot = totalBobot(komponen);

  const cakupanUrut: CakupanPenilaian[] = ["individu", "kelompok", "plug"];
  const bobotCakupan = cakupanUrut
    .map((cakupan) => ({
      cakupan,
      bobot: totalBobot(
        komponen.filter((item) => item.cakupan === cakupan),
      ),
      jumlah: komponen.filter((item) => item.cakupan === cakupan).length,
    }))
    .filter((item) => item.jumlah > 0);

  return (
    <Card variant="outlined" className="space-y-4 lg:sticky lg:top-4">
      <div>
        <h2 className="text-lg font-bold text-(--md-sys-color-on-surface)">
          Logika Penilaian
        </h2>
        <p className="text-xs text-(--md-sys-color-on-surface-variant)">
          Nilai akhir dihitung dari rata-rata berbobot kolom angka, timer,
          slider, pilihan, dan centang. Kolom teks tidak dihitung.
        </p>
      </div>

      <div className="flex items-center justify-between rounded-lg bg-(--md-sys-color-surface-container-low) px-3 py-2">
        <span className="text-xs font-semibold text-(--md-sys-color-on-surface-variant)">
          Total bobot
        </span>
        <Badge tone={bobot === 100 ? "success" : "warning"}>{bobot}%</Badge>
      </div>

      {bobot !== 100 &&
        komponen.some((item) => TIPE_BERBOBOT.includes(item.tipe)) && (
        <p className="text-xs text-amber-600 dark:text-amber-400">
          Total bobot belum 100%. Nilai tetap dihitung sebagai rata-rata
          berbobot, tetapi sebaiknya genapkan ke 100%.
        </p>
      )}

      {bobotCakupan.length > 1 && (
        <div className="space-y-1 rounded-lg bg-(--md-sys-color-surface-container-low) px-3 py-2">
          {bobotCakupan.map((item) => (
            <div
              key={item.cakupan}
              className="flex items-center justify-between text-xs text-(--md-sys-color-on-surface-variant)"
            >
              <span>
                {LABEL_CAKUPAN[item.cakupan]} ({item.jumlah} kolom)
              </span>
              <span className="font-semibold">{item.bobot}%</span>
            </div>
          ))}
        </div>
      )}

      <Select
        label="Normalisasi"
        value={logika.normalisasi}
        disabled={!bisaUbah}
        onValueChange={(value) =>
          onChange({
            ...logika,
            normalisasi: value as UjianLogika["normalisasi"],
          })
        }
        options={[
          { value: "0-100", label: "Normalisasi ke 0–100" },
          { value: "mentah", label: "Gunakan nilai mentah" },
        ]}
      />

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <Select
          label="Pembulatan"
          value={String(logika.pembulatan)}
          disabled={!bisaUbah}
          onValueChange={(value) =>
            onChange({ ...logika, pembulatan: Number(value) })
          }
          options={[
            { value: "0", label: "0 desimal" },
            { value: "1", label: "1 desimal" },
            { value: "2", label: "2 desimal" },
          ]}
        />
        <Input
          label="KKM (opsional)"
          type="number"
          min={0}
          max={100}
          disabled={!bisaUbah}
          value={logika.kkm ?? ""}
          onChange={(event) =>
            onChange({
              ...logika,
              kkm:
                event.target.value === "" ? null : Number(event.target.value),
            })
          }
          title="Kosongkan jika tanpa KKM"
        />
      </div>

      <div className="space-y-1.5 border-t border-(--md-sys-color-outline-variant) pt-3">
        <p className="text-xs font-semibold text-(--md-sys-color-on-surface-variant)">
          Pratinjau
        </p>
        {contoh ? (
          <div className="flex items-center justify-between gap-2">
            <span className="truncate text-sm text-(--md-sys-color-on-surface)">
              {contoh.nama}
            </span>
            <div className="flex items-center gap-2">
              <span className="text-lg font-bold text-(--md-sys-color-on-surface)">
                {contoh.nilai ?? "-"}
              </span>
              <Badge
                tone={
                  contoh.status === "lulus"
                    ? "success"
                    : contoh.status === "gagal"
                      ? "danger"
                      : "neutral"
                }
              >
                {LABEL_STATUS_PENILAIAN[contoh.status]}
              </Badge>
            </div>
          </div>
        ) : (
          <p className="text-xs text-(--md-sys-color-on-surface-variant)">
            Belum ada nilai untuk dipratinjau.
          </p>
        )}
        <p className="text-[11px] text-(--md-sys-color-on-surface-variant)">
          Kolom teks, pilihan, dan centang tidak memengaruhi nilai akhir.
        </p>
      </div>
    </Card>
  );
}
